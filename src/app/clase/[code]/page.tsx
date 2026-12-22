import { getLocale } from "@/lib/i18n/server"
import { roomMessages } from "@/lib/i18n/rooms"
import type { Metadata } from "next"
import { RoomClient } from "@/components/rooms/room-client"

export async function generateMetadata(): Promise<Metadata> {
  return { title: roomMessages[await getLocale()].classroom, robots: { index: false } }
}

export default async function ClassPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  return <RoomClient key={code} code={code.toUpperCase()} />
}
