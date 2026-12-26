import { zblRequest } from "./zbl.client.js";

export async function verifyAccount(accountNumber) {
  return await zblRequest(
    "GET",
    `/api/v1/internal/accounts/${encodeURIComponent(accountNumber)}/verify`
  );
}

export async function verifyAccountLinkToken(token, challenge) {
  return await zblRequest(
    "POST",
    "/api/v1/account-link/verify", 
    { token, challenge }
  );
}