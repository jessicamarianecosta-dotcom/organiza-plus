import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireVerifiedSession } from '@/lib/jornadaAuth'
import { awardAchievements } from '@/lib/gamification'

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = supabaseAdmin()
  const { journey, error } = await requireVerifiedSession(admin, req, token)
  if (!journey) return NextResponse.json({ error }, { status: 401 })

  const [{ data: entries }, { data: goals }, { data: achievements }] = await Promise.all([
    admin.from('journey_entries').select('*').eq('journey_id', journey.id).order('created_at', { ascending: false }).limit(50),
    admin.from('journey_goals').select('*').eq('journey_id', journey.id).eq('status', 'active').order('created_at'),
    admin.from('journey_achievements').select('*').eq('journey_id', journey.id).order('earned_at', { ascending: false }),
  ])

  return NextResponse.json({ entries: entries || [], goals: goals || [], achievements: achievements || [] })
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = supabaseAdmin()
  const { journey, error } = await requireVerifiedSession(admin, req, token)
  if (!journey) return NextResponse.json({ error }, { status: 401 })

  if (!journey.consent_accepted_at) {
    return NextResponse.json({ error: 'É necessário aceitar o termo de consentimento antes de registrar.' }, { status: 403 })
  }

  const { type_key, data, note, entry_date, submitted_by } = await req.json().catch(() => ({}))
  if (!type_key) return NextResponse.json({ error: 'Tipo de atividade obrigatório.' }, { status: 400 })

  const { data: activity } = await admin.from('journey_activity_types')
    .select('id').eq('journey_id', journey.id).eq('type_key', type_key).eq('enabled', true).maybeSingle()
  if (!activity) return NextResponse.json({ error: 'Essa atividade não está disponível nesta Jornada.' }, { status: 400 })

  // "Sou responsável" só é aceito quando o profissional habilitou o
  // acesso do responsável para esta Jornada — senão, sempre 'paciente'.
  const effectiveSubmittedBy = journey.guardian_access_enabled && submitted_by === 'responsavel' ? 'responsavel' : 'paciente'

  const { data: entry, error: insErr } = await admin.from('journey_entries').insert({
    journey_id: journey.id, type_key, data: data || {}, note: note || null,
    entry_date: entry_date || new Date().toISOString().slice(0, 10),
    submitted_by: effectiveSubmittedBy,
  }).select('*').single()
  if (insErr) return NextResponse.json({ error: 'Erro ao salvar registro.' }, { status: 500 })

  await awardAchievements(admin, journey.id)

  return NextResponse.json({ entry })
}
