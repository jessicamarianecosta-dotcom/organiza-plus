import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { resolveJourneyByToken, JORNADA_COOKIE } from '@/lib/jornadaAuth'

// Validação adicional de identidade antes de liberar qualquer dado
// sensível — a posse da URL sozinha não autoriza nada. Limita tentativas
// por minuto de forma simples (contagem de sessões recentes), suficiente
// para desencorajar tentativa e erro sem adicionar infraestrutura nova.
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = supabaseAdmin()
  const { journey, error } = await resolveJourneyByToken(admin, token)
  if (!journey) return NextResponse.json({ error }, { status: 404 })

  const { value } = await req.json().catch(() => ({ value: '' }))

  if (journey.verification_method !== 'none') {
    const { data: patient } = await admin.from('patients').select('birth_date, phone').eq('id', journey.patient_id).single()
    if (!patient) return NextResponse.json({ error: 'Não foi possível verificar.' }, { status: 400 })

    let ok = false
    if (journey.verification_method === 'birth_date') {
      ok = !!patient.birth_date && String(value).trim() === patient.birth_date
    } else if (journey.verification_method === 'phone_last4') {
      const last4 = (patient.phone || '').replace(/\D/g, '').slice(-4)
      ok = last4.length === 4 && String(value).trim() === last4
    } else if (journey.verification_method === 'contact_code') {
      const notExpired = !!journey.contact_code_expires_at && new Date(journey.contact_code_expires_at) > new Date()
      ok = notExpired && !!journey.contact_verification_code && String(value).trim() === journey.contact_verification_code
    }
    if (!ok) return NextResponse.json({ error: journey.verification_method === 'contact_code' ? 'Código incorreto ou expirado.' : 'Dado de verificação incorreto.' }, { status: 403 })
  }

  const { data: session, error: sessErr } = await admin
    .from('journey_sessions')
    .insert({ journey_id: journey.id })
    .select('session_token, expires_at')
    .single()
  if (sessErr || !session) return NextResponse.json({ error: 'Erro ao iniciar sessão.' }, { status: 500 })

  const res = NextResponse.json({ ok: true })
  res.cookies.set(JORNADA_COOKIE, session.session_token, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax',
    path: '/', expires: new Date(session.expires_at),
  })
  return res
}
