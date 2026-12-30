export function OgChallengeTitle({ title, label }: { title: string; label?: string }) {
  const chars = Array.from(title)
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: 24 }}>
      {label && <div style={{ fontSize: 28, color: "#a1a1aa" }}>{label}</div>}
      <div style={{ display: "flex", fontSize: 56, fontWeight: 700, wordBreak: "break-word" }}>
        {chars.length > 60 ? chars.slice(0, 57).join("") + "…" : title}
      </div>
    </div>
  )
}
