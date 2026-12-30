"use client"

import { useMessages } from "@/lib/i18n/provider"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"

export function LoginButton() {
  const t = useMessages()
  const handleLogin = () => {
    const supabase = createClient()
    supabase.auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
  }

  return (
    <Button variant="outline" size="sm" onClick={handleLogin}>
      {t.login}
    </Button>
  )
}
