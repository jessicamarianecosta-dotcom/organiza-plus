import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireVerifiedSession } from '@/lib/jornadaAuth'

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = supabaseAdmin()
  const { journey, error } = await requireVerifiedSession(admin, req, token)
  if (!journey) return NextResponse.json({ error }, { status: 401 })

  const { data: plan } = await admin.from('workout_plans').select('*')
    .eq('patient_id', journey.patient_id).eq('shared_in_journey', true).maybeSingle()
  if (!plan) return NextResponse.json({ plan: null, days: [] })

  const { data: days } = await admin.from('workout_plan_days').select('*').eq('workout_plan_id', plan.id).order('sort_order')
  const dayIds = (days || []).map(d => d.id)
  const { data: items } = dayIds.length
    ? await admin.from('workout_plan_exercises').select('*, exercises(name, muscle_group, instructions, image_url, video_url)').in('day_id', dayIds).order('sort_order')
    : { data: [] }

  const daysWithExercises = (days || []).map(d => ({ ...d, exercises: (items || []).filter(it => it.day_id === d.id) }))
  return NextResponse.json({ plan, days: daysWithExercises })
}
