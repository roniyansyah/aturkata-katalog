import crypto from "crypto";
import { NextRequest } from "next/server";
import type { UserSession } from "@/types/catalog";

export const SESSION_COOKIE_NAME = "aturkata_session";

// Random ephemeral secret per runtime process if no env secret is provided (prevents hardcoded signing keys)
const EPHEMERAL_DEV_SECRET = crypto.randomBytes(32).toString("hex");

function getSigningSecret(): string {
  return (
    process.env.SESSION_SECRET?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    EPHEMERAL_DEV_SECRET
  );
}

export function signSessionToken(session: UserSession): string {
  const payload = Buffer.from(JSON.stringify(session), "utf-8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): UserSession | null {
  try {
    const [payload, sig] = token.split(".");
    if (!payload || !sig) return null;
    const expectedSig = crypto
      .createHmac("sha256", getSigningSecret())
      .update(payload)
      .digest("base64url");

    const sigBuf = Buffer.from(sig);
    const expectedBuf = Buffer.from(expectedSig);
    if (
      sigBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expectedBuf)
    ) {
      return null;
    }

    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf-8")
    ) as UserSession;
    if (!decoded || !decoded.id || !decoded.role) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function getSessionFromRequest(req: NextRequest): UserSession | null {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}
