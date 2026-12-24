import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { checkJourneyCapacity } from '@/lib/entitlements'
import { getTemplate, professionToTemplateKey, ACTIVITY_DEFS } from '@/lib/journeyTemplates'

export async function POST(req: NextRequest) {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })

  const { patient_id, verification_method, gamification_enabled } = await req.json().catch(() => ({}))
  if (!patient_id) return NextResponse.json({ error: 'Paciente obrigatório.' }, { status: 400 })

  const admin = supabaseAdmin()

  // Nunca confiar em professional_id vindo do cliente — o paciente precisa
  // pertencer a quem está autenticado.
  const { data: patient } = await admin.from('patients').select('id, professional_id, phone').eq('id', patient_id).single()
  if (!patient || patient.professional_id !== user.id) {
    return NextResponse.json({ error: 'Paciente não encontrado.' }, { status: 404 })
  }

  const capacity = await checkJourneyCapacity(admin, user.id)
  if (!capacity.allowed) return NextResponse.json({ error: capacity.reason }, { status: 403 })

  const { data: profile } = await admin.from('profiles').select('profession').eq('id', user.id).single()
  const templateKey = professionToTemplateKey(profile?.profession)
  const template = getTemplate(templateKey)

  const { data: journey, error } = await admin.from('journeys').insert({
    professional_id: user.id,
    patient_id,
    profession_template: templateKey,
    verification_method: verification_method || 'phone_last4',
    gamification_enabled: gamification_enabled ?? true,
  }).select('*').single()

  if (error) {
    if ((error as { code?: string }).code === '23505') {
      return NextResponse.json({ error: 'Este paciente já possui uma Jornada.' }, { status: 409 })
    }
    return NextResponse.json({ error: 'Erro ao criar Jornada.' }, { status: 500 })
  }

  const rows = template.activities.map((key, i) => ({
    journey_id: journey.id, type_key: key,
    label: ACTIVITY_DEFS[key].label, sort_order: i,
  }))
  await admin.from('journey_activity_types').insert(rows)

  return NextResponse.json({ journey })
}
