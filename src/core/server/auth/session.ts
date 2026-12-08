import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME } from "@/core/shared/constants";
import type { UserDTO } from "@/core/shared/schemas/session";

const SESSION_SECRET =
  process.env.APP_SESSION_SECRET ?? "dev-only-nextjs16-agent-starter-secret-key";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 天

interface SignedSessionPayload {
  user: UserDTO;
  exp: number;
}

function signPayload(encodedPayload: string): string {
  return createHmac("sha256", SESSION_SECRET)
    .update(encodedPayload)
    .digest("base64url");
}

export function encodeSessionToken(user: UserDTO): string {
  const payload: SignedSessionPayload = {
    user,
    exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const signature = signPayload(encoded);
  return `${encoded}.${signature}`;
}

export function decodeSessionToken(token: string): UserDTO | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = signPayload(encoded);
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as SignedSessionPayload;

    if (!parsed?.user?.id || typeof parsed.exp !== "number") return null;
    if (Date.now() > parsed.exp) return null;

    return parsed.user;
  } catch {
    return null;
  }
}

export async function readSessionUserFromCookies(): Promise<UserDTO | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;
  return decodeSessionToken(rawToken);
}

export async function setSessionCookie(user: UserDTO): Promise<void> {
  const cookieStore = await cookies();
  const token = encodeSessionToken(user);

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
