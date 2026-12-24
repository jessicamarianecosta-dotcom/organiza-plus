import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireVerifiedSession } from '@/lib/jornadaAuth'

const CONSENT_VERSION = 'v1'

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = supabaseAdmin()
  const { journey, error } = await requireVerifiedSession(admin, req, token)
  if (!journey) return NextResponse.json({ error }, { status: 401 })

  const ua = req.headers.get('user-agent') || null
  await admin.from('journey_consents').insert({ journey_id: journey.id, consent_version: CONSENT_VERSION, user_agent: ua })
  await admin.from('journeys').update({ consent_accepted_at: new Date().toISOString(), consent_version: CONSENT_VERSION }).eq('id', journey.id)

  return NextResponse.json({ ok: true })
}
