import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { PageShell } from "@/components/page-shell"

export default function NotFound() {
  return (
    <PageShell className="py-24 text-center">
      <h1 className="text-2xl font-bold">Página no encontrada</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        La página que buscas no existe o fue movida.
      </p>
      <Link
        href="/"
        className="text-accent mt-6 inline-flex items-center gap-1 text-sm hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Volver al inicio
      </Link>
    </PageShell>
  )
}
