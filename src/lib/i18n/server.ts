import "server-only"
import { cookies } from "next/headers"
import { LOCALE_COOKIE, resolveLocale } from "./locale"
import { messages } from "./public"

export async function getLocale() {
  return resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value)
}

export async function getMessages() {
  return messages[await getLocale()]
}
