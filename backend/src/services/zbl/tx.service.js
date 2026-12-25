import { zblRequest } from "./zbl.client.js";

export async function verifyTx(reference) {
    return await zblRequest(
        "GET",
    `/api/v1/internal/transactions/${encodeURIComponent(reference)}/verify`
    );
}