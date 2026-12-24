import { SupabaseClient } from '@supabase/supabase-js'
import { NextRequest } from 'next/server'

export const JORNADA_COOKIE = 'jornada_session'

export async function resolveJourneyByToken(admin: SupabaseClient, token: string) {
  const { data: journey, error } = await admin
    .from('journeys')
    .select('*')
    .eq('access_token', token)
    .single()
  if (error || !journey) return { journey: null, error: 'Link inválido ou não encontrado.' }
  if (journey.status !== 'active') return { journey: null, error: 'Este link de Jornada foi encerrado pelo profissional.' }
  if (journey.token_expires_at && new Date(journey.token_expires_at) < new Date()) {
    return { journey: null, error: 'Este link expirou. Peça um novo link ao seu profissional.' }
  }
  return { journey, error: null }
}

/**
 * Exige uma sessão verificada (cookie httpOnly, emitida em /verify após
 * conferir a data de nascimento ou os últimos dígitos do telefone) para
 * qualquer rota que leia ou escreva dado do paciente. A posse da URL
 * sozinha nunca é suficiente.
 */
export async function requireVerifiedSession(admin: SupabaseClient, req: NextRequest, token: string) {
  const { journey, error } = await resolveJourneyByToken(admin, token)
  if (!journey) return { journey: null, error }

  const sessionToken = req.cookies.get(JORNADA_COOKIE)?.value
  if (!sessionToken) return { journey: null, error: 'Verificação necessária.' }

  const { data: session } = await admin
    .from('journey_sessions')
    .select('*')
    .eq('session_token', sessionToken)
    .single()

  if (!session || session.journey_id !== journey.id || new Date(session.expires_at) < new Date()) {
    return { journey: null, error: 'Sessão expirada. Verifique sua identidade novamente.' }
  }

  return { journey, error: null }
}
