import { zblRequest } from "./zbl.client.js";

export async function verifyAccount(accountNumber) {
  return await zblRequest(
    "GET",
    `/api/v1/internal/accounts/${encodeURIComponent(accountNumber)}/verify`
  );
}