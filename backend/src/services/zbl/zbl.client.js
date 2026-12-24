import { env } from "../../config/env.js";

export async function zblRequest(method, path, body = null) {
  const normalizedMethod = method.toUpperCase();
  const url = `${env.ZBL_API_BASE_URL}${path}`;
  const timeoutMs = 10000;

  const options = {
    method: normalizedMethod,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${env.ZBL_INTERNAL_API_KEY}`,
    },
    signal: AbortSignal.timeout(timeoutMs),
  };

  if (body !== null && normalizedMethod !== 'GET' && normalizedMethod !== 'HEAD') {
    options.body = typeof body === 'string' ? body : JSON.stringify(body);
  }

  let response;
  let rawBody;

  try {
    response = await fetch(url, options);
    // Keep body streaming inside the same timeout & network error boundary
    rawBody = await response.text();
  } catch (err) {
    // 1. Timeout error (during headers OR while downloading body)
    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      const error = new Error(`ZBL request timed out after ${timeoutMs}ms (${normalizedMethod} ${path})`);
      error.code = 'ZBL_TIMEOUT_ERROR';
      error.cause = err;
      throw error;
    }

    // 2. Network error (unreachable host, DNS failure, or connection dropped mid-stream)
    const error = new Error(
      `ZBL service unreachable (${normalizedMethod} ${path}): ${err.cause?.message || err.message}`
    );
    error.code = 'ZBL_NETWORK_ERROR';
    error.cause = err;
    throw error;
  }

  // 3. Safely parse text body (handles empty 204s and non-JSON HTML/text responses)
  let parsedBody = null;
  if (rawBody) {
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      parsedBody = rawBody;
    }
  }

  // 4. Handle HTTP 4xx/5xx errors while preserving status and response body
  if (!response.ok) {
    const message =
      (typeof parsedBody === 'object' && parsedBody?.message) ||
      `ZBL HTTP error ${response.status} (${normalizedMethod} ${path})`;

    const error = new Error(message);
    error.code = 'ZBL_HTTP_ERROR';
    error.status = response.status;
    error.data = parsedBody;
    error.rawBody = rawBody;
    throw error;
  }

  return parsedBody;
}

/* const result = await zblRequest("GET", "/api/customers/profile");
console.log("SUCCESS:", result); */