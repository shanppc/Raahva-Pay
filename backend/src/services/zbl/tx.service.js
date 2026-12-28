import { zblRequest } from "./zbl.client.js";

export async function verifyTx(reference) {
  return await zblRequest(
    "GET",
    `/api/v1/internal/transactions/${encodeURIComponent(reference)}/verify`,
  );
}

export async function offRampPayout(accountNumber, amount, reference) {
  console.log(accountNumber);
  console.log(typeof accountNumber);
  return await zblRequest("POST", "/api/v1/payouts/off-ramp", {
    accountNumber,
    amount,
    reference,
  });
}
