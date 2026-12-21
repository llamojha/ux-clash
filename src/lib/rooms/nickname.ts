import { RoomError } from "./errors"

/** NFKC, control/format chars stripped, whitespace collapsed, 1..32 code points. Key is case-insensitive. */
export function normalizeNickname(raw: unknown): { nickname: string; key: string } {
  if (typeof raw !== "string" || raw.length > 200) throw new RoomError("nickname_invalid")
  const nickname = raw
    .normalize("NFKC")
    .replace(/\p{C}/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
  const len = [...nickname].length
  if (len < 1 || len > 32) throw new RoomError("nickname_invalid")
  const key = nickname.toLowerCase().normalize("NFKC")
  return { nickname, key }
}
