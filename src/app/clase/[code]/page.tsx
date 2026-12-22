import type { Metadata } from "next"
import { RoomClient } from "@/components/rooms/room-client"

export const metadata: Metadata = { title: "Clase", robots: { index: false } }

export default async function ClassPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  return <RoomClient code={code.toUpperCase()} />
}
