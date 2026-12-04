import jwt from "jsonwebtoken";
import {env} from "../config/env.js";
export function authenticate(req, res, next) {
  try {
    // 1. Read Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Authentication token required",
      });
    }

    // 2. Extract token
    const token = authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        error: "Authentication token required",
      });
    }

    // 3. Verify token
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: "raahva-pay",
      audience: "raahva-pay-api",
    });

    // 4. Validate JWT payload
    if (
      typeof decoded !== "object" ||
      typeof decoded.sub !== "string" ||
      !decoded.sub
    ) {
      return res.status(401).json({
        error: "Invalid authentication token",
      });
    }

    // 5. Attach authenticated identity
    req.auth = {
      userId: decoded.sub,
    };

    // 6. Continue
    return next();

  } catch (err) {
    if (
      err instanceof jwt.TokenExpiredError ||
      err instanceof jwt.JsonWebTokenError
    ) {
      return res.status(401).json({
        error: "Invalid or expired authentication token",
      });
    }

    return next(err);
  }
}