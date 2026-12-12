import crypto from "crypto";
import { NextRequest } from "next/server";
import type { UserSession } from "@/types/catalog";

export const SESSION_COOKIE_NAME = "aturkata_session";

function getSigningSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "aturkata-local-preview-signing-key"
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

    if (sig !== expectedSig) return null;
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
