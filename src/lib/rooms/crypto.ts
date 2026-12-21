import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto"

export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // A-HJ-NP-Z2-9
export const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/

export function newCode(): string {
  let s = ""
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
  return s
}

/** Upper-cases and validates; returns null when the format is wrong. */
export function normalizeCode(raw: string): string | null {
  const c = raw.trim().toUpperCase()
  return CODE_RE.test(c) ? c : null
}

/** 256-bit random credential. Only its SHA-256 is stored. */
export function newToken(): string {
  return randomBytes(32).toString("base64url")
}

export function sha256Hex(s: string): string {
  return createHash("sha256").update(s).digest("hex")
}

export function safeEqualHex(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}
