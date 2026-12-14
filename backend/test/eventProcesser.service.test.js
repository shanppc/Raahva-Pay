import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
    processEvents,
    OUTCOME,
    HANDLED_EVENT_NAMES,
    AUDIT_ONLY_EVENT_NAMES
} from "../src/services/blockchain/event-processor.service.js";

const CHAIN_ID = 5042002;
const CONTRACT = "0xabc";
const WALLET = "0xuser";

const ALL_EVENTS = [
    "QuoteCreated", "QuoteFunded", "BankProofSumbitted", "LiquiditySupplied",
    "OnRampSettled", "OffRampSettled", "RefundIssued", "FeeWithdrawn",
    "OperatorChanged", "FeeRateChanged", "QuoteGotExpired",
    "OnRampSettlementExtended", "OracleChanged"
];

// Minimal in-memory stand-in for the Prisma calls the processor uses
function createFakeTx() {
    const db = {
        users: [{ id: "user-1", walletAddress: WALLET }],
        ramps: [],
        proofs: [],
        nextId: 1
    };

    const matches = (row, where) =>
        Object.entries(where).every(([key, value]) => {
            if (value && typeof value === "object" && "in" in value) {
                return value.in.includes(row[key]);
            }
            return row[key] === value;
        });

    const findRamp = (key) =>
        db.ramps.find(
            (r) =>
                r.chainId === key.chainId &&
                r.contractAddress === key.contractAddress &&
                r.onChainQuoteId === key.onChainQuoteId
        );

    const tx = {
        user: {
            findUnique: async ({ where }) =>
                db.users.find((u) => u.walletAddress === where.walletAddress) ?? null
        },
        rampRequest: {
            findUnique: async ({ where }) => {
                const row = findRamp(where.chainId_contractAddress_onChainQuoteId);
                return row ? { ...row } : null;
            },
            upsert: async ({ where, create }) => {
                const existing = findRamp(where.chainId_contractAddress_onChainQuoteId);
                if (existing) return { ...existing };
                const row = { id: `ramp-${db.nextId++}`, ...create };
                db.ramps.push(row);
                return { ...row };
            },
            updateMany: async ({ where, data }) => {
                const rows = db.ramps.filter((r) => matches(r, where));
                rows.forEach((r) => Object.assign(r, data));
                return { count: rows.length };
            }
        },
        paymentProof: {
            upsert: async ({ where, create }) => {
                const existing = db.proofs.find((p) => p.rampRequestId === where.rampRequestId);
                if (existing) return { ...existing };
                const row = { id: `proof-${db.nextId++}`, status: "PENDING", ...create };
                db.proofs.push(row);
                return { ...row };
            },
            updateMany: async ({ where, data }) => {
                const rows = db.proofs.filter((p) => matches(p, where));
                rows.forEach((p) => Object.assign(p, data));
                return { count: rows.length };
            }
        }
    };

    return { tx, db };
}

let logIndex = 0;

function ev(eventName, args = {}, extra = {}) {
    return {
        eventName,
        args,
        blockNumber: 100,
        transactionHash: "0xhash",
        logIndex: logIndex++,
        ...extra
    };
}

function quoteCreated(quoteId, rampType, overrides = {}) {
    return ev(
        "QuoteCreated",
        {
            quoteId: BigInt(quoteId),
            user: WALLET,
            pkrAmount: 28000n,
            usdcAmount: 100n,
            rampType,
            ...overrides
        },
        {
            quoteData: { fee: 1n, exchangeRate: 280n, feeRate: 50, expireAt: 1900000000 },
            quotedAt: new Date("2026-12-01T00:00:00Z")
        }
    );
}

function seedRamp(db, { quoteId = 1, rampType = "ON_RAMP", status = "QUOTE_CREATED" } = {}) {
    const row = {
        id: `ramp-seed-${quoteId}`,
        chainId: BigInt(CHAIN_ID),
        contractAddress: CONTRACT,
        onChainQuoteId: String(quoteId),
        rampType,
        status,
        extensionCount: 0,
        settlementDeadline: null
    };
    db.ramps.push(row);
    return row;
}

const run = (events, tx) =>
    processEvents(events, tx, { chainId: CHAIN_ID, contractAddress: CONTRACT });

const quoteArgs = (quoteId = 1) => ({ quoteId: BigInt(quoteId) });

describe("event coverage", () => {
    test("all 13 events are classified exactly once", () => {
        const classified = [...HANDLED_EVENT_NAMES, ...AUDIT_ONLY_EVENT_NAMES];

        assert.equal(classified.length, 13);
        assert.deepEqual(ALL_EVENTS.filter((e) => !classified.includes(e)), []);
        assert.deepEqual(classified.filter((e) => !ALL_EVENTS.includes(e)), []);
        assert.deepEqual(classified.filter((e, i) => classified.indexOf(e) !== i), []);
    });
});

describe("QuoteCreated", () => {
    test("creates a RampRequest and a replay does not duplicate it", async () => {
        const { tx, db } = createFakeTx();

        const [first] = await run([quoteCreated(1, 0)], tx);
        assert.equal(first.outcome, OUTCOME.PROCESSED);
        assert.equal(db.ramps.length, 1);
        assert.equal(db.ramps[0].status, "QUOTE_CREATED");
        assert.equal(db.ramps[0].rampType, "ON_RAMP");
        assert.equal(db.ramps[0].userId, "user-1");

        await run([quoteCreated(1, 0)], tx);
        assert.equal(db.ramps.length, 1);
    });

    test("maps ramp type 1 to OFF_RAMP", async () => {
        const { tx, db } = createFakeTx();
        await run([quoteCreated(2, 1)], tx);
        assert.equal(db.ramps[0].rampType, "OFF_RAMP");
    });
});

describe("QuoteFunded", () => {
    test("OFF_RAMP moves QUOTE_CREATED to FUNDED", async () => {
        const { tx, db } = createFakeTx();
        seedRamp(db, { rampType: "OFF_RAMP" });

        const [result] = await run([ev("QuoteFunded", quoteArgs())], tx);

        assert.equal(result.outcome, OUTCOME.PROCESSED);
        assert.equal(db.ramps[0].status, "FUNDED");
    });

    test("replay is ALREADY_APPLIED", async () => {
        const { tx, db } = createFakeTx();
        seedRamp(db, { rampType: "OFF_RAMP", status: "FUNDED" });

        const [result] = await run([ev("QuoteFunded", quoteArgs())], tx);
        assert.equal(result.outcome, OUTCOME.ALREADY_APPLIED);
    });

    test("ON_RAMP quote throws and stays unchanged", async () => {
        const { tx, db } = createFakeTx();
        seedRamp(db, { rampType: "ON_RAMP" });

        await assert.rejects(run([ev("QuoteFunded", quoteArgs())], tx), /non off-ramp/);
        assert.equal(db.ramps[0].status, "QUOTE_CREATED");
    });
});

describe("BankProofSumbitted", () => {
    test("creates the PaymentProof and moves to PROOF_SUBMITTED", async () => {
        const { tx, db } = createFakeTx();
        seedRamp(db);

        const [result] = await run(
            [ev("BankProofSumbitted", { ...quoteArgs(), proofHash: "0xproof" })],
            tx
        );

        assert.equal(result.outcome, OUTCOME.PROCESSED);
        assert.equal(db.ramps[0].status, "PROOF_SUBMITTED");
        assert.equal(db.proofs.length, 1);
        assert.equal(db.proofs[0].bankTxIdHash, "0xproof");
        assert.equal(db.proofs[0].source, "CUSTOMER");
    });

    test("replay keeps a single proof and is ALREADY_APPLIED", async () => {
        const { tx, db } = createFakeTx();
        seedRamp(db);
        const e = () => ev("BankProofSumbitted", { ...quoteArgs(), proofHash: "0xproof" });

        await run([e()], tx);
        const [second] = await run([e()], tx);

        assert.equal(second.outcome, OUTCOME.ALREADY_APPLIED);
        assert.equal(db.proofs.length, 1);
    });
});

describe("OnRampSettled", () => {
    test("moves PROOF_SUBMITTED to SETTLED and consumes the proof", async () => {
        const { tx, db } = createFakeTx();
        const ramp = seedRamp(db, { status: "PROOF_SUBMITTED" });
        db.proofs.push({ id: "p1", rampRequestId: ramp.id, status: "PENDING" });

        const [result] = await run([ev("OnRampSettled", quoteArgs())], tx);

        assert.equal(result.outcome, OUTCOME.PROCESSED);
        assert.equal(db.ramps[0].status, "SETTLED");
        assert.equal(db.proofs[0].status, "CONSUMED");
    });

    test("wrong status throws", async () => {
        const { tx, db } = createFakeTx();
        seedRamp(db, { status: "QUOTE_CREATED" });

        await assert.rejects(run([ev("OnRampSettled", quoteArgs())], tx), /Unexpected status/);
    });
});

describe("OffRampSettled", () => {
    test("moves FUNDED to SETTLED and consumes the proof", async () => {
        const { tx, db } = createFakeTx();
        const ramp = seedRamp(db, { rampType: "OFF_RAMP", status: "FUNDED" });
        db.proofs.push({ id: "p1", rampRequestId: ramp.id, status: "PENDING" });

        const [result] = await run([ev("OffRampSettled", quoteArgs())], tx);

        assert.equal(result.outcome, OUTCOME.PROCESSED);
        assert.equal(db.ramps[0].status, "SETTLED");
        assert.equal(db.proofs[0].status, "CONSUMED");
    });
});

describe("RefundIssued", () => {
    for (const status of ["QUOTE_CREATED", "FUNDED", "PROOF_SUBMITTED"]) {
        test(`${status} becomes REFUNDED`, async () => {
            const { tx, db } = createFakeTx();
            seedRamp(db, { status });

            const [result] = await run([ev("RefundIssued", quoteArgs())], tx);

            assert.equal(result.outcome, OUTCOME.PROCESSED);
            assert.equal(db.ramps[0].status, "REFUNDED");
        });
    }

    test("a SETTLED quote throws and stays SETTLED", async () => {
        const { tx, db } = createFakeTx();
        seedRamp(db, { status: "SETTLED" });

        await assert.rejects(run([ev("RefundIssued", quoteArgs())], tx), /Unexpected status/);
        assert.equal(db.ramps[0].status, "SETTLED");
    });
});

describe("QuoteGotExpired", () => {
    test("QUOTE_CREATED becomes EXPIRED", async () => {
        const { tx, db } = createFakeTx();
        seedRamp(db);

        const [result] = await run([ev("QuoteGotExpired", quoteArgs())], tx);

        assert.equal(result.outcome, OUTCOME.PROCESSED);
        assert.equal(db.ramps[0].status, "EXPIRED");
    });

    test("a FUNDED quote throws and stays FUNDED", async () => {
        const { tx, db } = createFakeTx();
        seedRamp(db, { rampType: "OFF_RAMP", status: "FUNDED" });

        await assert.rejects(run([ev("QuoteGotExpired", quoteArgs())], tx), /Unexpected status/);
        assert.equal(db.ramps[0].status, "FUNDED");
    });
});

describe("OnRampSettlementExtended", () => {
    test("updates deadline and extension count", async () => {
        const { tx, db } = createFakeTx();
        seedRamp(db, { status: "PROOF_SUBMITTED" });

        const [result] = await run(
            [ev("OnRampSettlementExtended", {
                ...quoteArgs(),
                newSettlementDeadline: 1900000000,
                extensionCount: 2
            })],
            tx
        );

        assert.equal(result.outcome, OUTCOME.PROCESSED);
        assert.equal(db.ramps[0].extensionCount, 2);
        assert.equal(db.ramps[0].settlementDeadline.getTime(), 1900000000 * 1000);
        assert.equal(db.ramps[0].status, "PROOF_SUBMITTED");
    });

    test("wrong status throws", async () => {
        const { tx, db } = createFakeTx();
        seedRamp(db, { status: "QUOTE_CREATED" });

        await assert.rejects(
            run([ev("OnRampSettlementExtended", {
                ...quoteArgs(),
                newSettlementDeadline: 1900000000,
                extensionCount: 1
            })], tx),
            /Unexpected status/
        );
    });
});

describe("audit-only events", () => {
    for (const name of AUDIT_ONLY_EVENT_NAMES) {
        test(`${name} returns AUDIT_ONLY and touches nothing`, async () => {
            const { tx, db } = createFakeTx();
            seedRamp(db);
            const before = structuredClone(db);

            const [result] = await run([ev(name, {})], tx);

            assert.equal(result.outcome, OUTCOME.AUDIT_ONLY);
            assert.deepEqual(db, before);
        });
    }
});

describe("failures never become a success", () => {
    const quoteDependent = [
        "QuoteFunded", "BankProofSumbitted", "OnRampSettled", "OffRampSettled",
        "RefundIssued", "QuoteGotExpired", "OnRampSettlementExtended"
    ];

    for (const name of quoteDependent) {
        test(`${name} with no RampRequest throws`, async () => {
            const { tx } = createFakeTx();

            await assert.rejects(
                run([ev(name, { ...quoteArgs(99), proofHash: "0x", newSettlementDeadline: 1, extensionCount: 1 })], tx),
                /Ramp request not found/
            );
        });
    }

    test("unsupported event throws", async () => {
        const { tx } = createFakeTx();
        await assert.rejects(run([ev("SomethingNew", {})], tx), /Unsupported Raahva Pay event/);
    });

    test("QuoteCreated for an unregistered wallet throws and creates nothing", async () => {
        const { tx, db } = createFakeTx();

        await assert.rejects(
            run([quoteCreated(1, 0, { user: "0xstranger" })], tx),
            /User not found/
        );
        assert.equal(db.ramps.length, 0);
    });

    test("QuoteCreated with an unknown ramp type throws", async () => {
        const { tx } = createFakeTx();
        await assert.rejects(run([quoteCreated(1, 7)], tx), /Unknown ramp type/);
    });
});

describe("ordering", () => {
    test("events given out of order are processed by block then log index", async () => {
        const { tx, db } = createFakeTx();

        const created = { ...quoteCreated(1, 0), blockNumber: 100, logIndex: 0 };
        const proof = {
            ...ev("BankProofSumbitted", { ...quoteArgs(), proofHash: "0xp" }),
            blockNumber: 100,
            logIndex: 1
        };

        await run([proof, created], tx);

        assert.equal(db.ramps[0].status, "PROOF_SUBMITTED");
    });
});