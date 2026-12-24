import { createClient } from '@supabase/supabase-js'

// Cliente com service role — ignora RLS. Usar SOMENTE em rotas de servidor
// que já validaram por conta própria quem está pedindo o quê (ex.: sessão
// de Jornada verificada, usuário autenticado dono do recurso). Nunca
// expor este cliente ao browser.
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) {
    console.error('[supabaseAdmin] SUPABASE_SERVICE_ROLE_KEY não configurada — chamadas administrativas vão falhar/ser bloqueadas por RLS.')
  }
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    key || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}
