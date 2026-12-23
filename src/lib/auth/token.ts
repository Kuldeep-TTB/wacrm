import jwt from "jsonwebtoken";
import { randomBytes } from "crypto";

export interface JwtPayload {
  id: number;
  token_hash: string;
}

export function createRandomTokenHash(length = 21): string {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = randomBytes(length);
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars.charAt(bytes[i]! % chars.length);
  }
  return result;
}

export function signAuthToken(payload: JwtPayload): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }
  return jwt.sign(payload, secret, { expiresIn: "12h" });
}

export function verifyAuthToken(token: string): JwtPayload {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }
  const decoded = jwt.verify(token, secret) as JwtPayload;
  if (!decoded?.id || !decoded?.token_hash) {
    throw new Error("Invalid token");
  }
  return decoded;
}
