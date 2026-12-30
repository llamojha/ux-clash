import { getMessages } from "@/lib/i18n/server"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

const colors = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "border",
  "input",
  "ring",
]

export default async function ThemePage() {
  const t = await getMessages()
  return (
    <div className="mx-auto max-w-4xl space-y-12 p-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {t.themeTitle}
        </h1>
        <p className="text-muted-foreground mt-2">
          {t.system}
        </p>
      </div>

      {/* Colors */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{t.colors}</h2>
        <div className="grid grid-cols-4 gap-3">
          {colors.map((name) => (
            <div key={name} className="space-y-1.5">
              <div
                className="border-border h-12 rounded-md border"
                style={{ backgroundColor: `var(--${name})` }}
              />
              <p className="font-mono text-xs text-muted-foreground">{name}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Typography */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{t.typography}</h2>
        <div className="space-y-3">
          <p className="text-4xl font-bold tracking-tight">
            {t.heading}
          </p>
          <p className="text-lg">{t.body}</p>
          <p className="text-muted-foreground text-sm">
            {t.muted}
          </p>
          <p className="font-mono text-sm">
            {t.mono}
          </p>
        </div>
      </section>

      {/* Components */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">{t.components}</h2>

        <div className="flex flex-wrap gap-3">
          <Button>{t.primary}</Button>
          <Button variant="secondary">{t.secondary}</Button>
          <Button variant="outline">{t.outline}</Button>
          <Button variant="ghost">{t.ghost}</Button>
          <Button variant="destructive">{t.destructive}</Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <Badge>{t.default}</Badge>
          <Badge variant="secondary">{t.secondary}</Badge>
          <Badge variant="outline">{t.outline}</Badge>
          <Badge variant="destructive">{t.destructive}</Badge>
        </div>

        <div className="max-w-sm">
          <Input placeholder={t.placeholder} />
        </div>

        <Card className="max-w-sm">
          <CardHeader>
            <CardTitle>{t.demo}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground text-sm">
              {t.example}
            </p>
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
