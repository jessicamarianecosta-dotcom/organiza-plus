import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireVerifiedSession } from '@/lib/jornadaAuth'
import { awardAchievements } from '@/lib/gamification'

export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = supabaseAdmin()
  const { journey, error } = await requireVerifiedSession(admin, req, token)
  if (!journey) return NextResponse.json({ error }, { status: 401 })

  if (!journey.consent_accepted_at) {
    return NextResponse.json({ error: 'É necessário aceitar o termo de consentimento antes de registrar.' }, { status: 403 })
  }

  const { workout_plan_day_id, note, difficulty, felt, items } = await req.json().catch(() => ({}))
  if (!Array.isArray(items) || !items.length) {
    return NextResponse.json({ error: 'Informe ao menos um exercício registrado.' }, { status: 400 })
  }

  // Busca o profissional dono da ficha deste aluno (patients.professional_id)
  // — o registro fica vinculado tanto à Jornada quanto à conta profissional.
  const { data: patient } = await admin.from('patients').select('professional_id').eq('id', journey.patient_id).single()
  if (!patient) return NextResponse.json({ error: 'Aluno não encontrado.' }, { status: 404 })

  const { data: log, error: logErr } = await admin.from('workout_session_logs').insert({
    journey_id: journey.id, patient_id: journey.patient_id, professional_id: patient.professional_id,
    workout_plan_day_id: workout_plan_day_id || null, note: note || null, difficulty: difficulty || null, felt: felt || null,
  }).select('*').single()
  if (logErr || !log) return NextResponse.json({ error: 'Erro ao salvar o treino do dia.' }, { status: 500 })

  type LogItemInput = {
    exercise_id?: string | null; custom_label?: string | null
    sets_done?: number | string | null; reps_done?: string | null
    load_kg_done?: number | string | null; completed?: boolean; notes?: string | null
  }
  const itemRows = (items as LogItemInput[]).map(it => ({
    session_log_id: log.id,
    exercise_id: it.exercise_id || null,
    custom_label: it.custom_label || null,
    sets_done: it.sets_done != null ? Number(it.sets_done) : null,
    reps_done: it.reps_done || null,
    load_kg_done: it.load_kg_done != null ? Number(it.load_kg_done) : null,
    completed: !!it.completed,
    notes: it.notes || null,
  })).filter(it => it.exercise_id || it.custom_label)

  if (itemRows.length) await admin.from('workout_session_log_items').insert(itemRows)

  await awardAchievements(admin, journey.id)

  return NextResponse.json({ log })
}
