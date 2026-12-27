import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { resolveJourneyByToken, requireVerifiedSession } from '@/lib/jornadaAuth'
import { getTemplate } from '@/lib/journeyTemplates'

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = supabaseAdmin()
  const { journey, error } = await resolveJourneyByToken(admin, token)
  if (!journey) return NextResponse.json({ error }, { status: 404 })

  const { data: professional } = await admin.from('profiles').select('name, photo_url').eq('id', journey.professional_id).single()

  // Antes da verificação, nunca expor dado do paciente — apenas o
  // suficiente para montar a tela de "quem está te chamando" + o tipo de
  // verificação que será pedido.
  const { journey: verified } = await requireVerifiedSession(admin, req, token)

  const base = {
    needsVerification: !verified,
    verificationMethod: journey.verification_method,
    professionalName: professional?.name || null,
    professionalPhoto: professional?.photo_url || null,
    template: getTemplate(journey.profession_template),
    consentAccepted: !!journey.consent_accepted_at,
    gamificationEnabled: journey.gamification_enabled,
    guardianAccessEnabled: journey.guardian_access_enabled,
  }

  if (!verified) return NextResponse.json(base)

  const { data: patient } = await admin.from('patients').select('name').eq('id', journey.patient_id).single()
  const { data: activityTypes } = await admin.from('journey_activity_types').select('*').eq('journey_id', journey.id).eq('enabled', true).order('sort_order')

  return NextResponse.json({ ...base, patientName: patient?.name || null, activityTypes: activityTypes || [] })
}
