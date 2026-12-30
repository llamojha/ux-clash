import { getMessages } from "@/lib/i18n/server"
export async function SiteFooter() {
  const t = await getMessages()
  return (
    <footer className="border-border/50 mt-auto border-t">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <p className="text-muted-foreground text-xs">
          {t.site}.
        </p>
      </div>
    </footer>
  )
}
