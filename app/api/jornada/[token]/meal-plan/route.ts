import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { requireVerifiedSession } from '@/lib/jornadaAuth'

export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const admin = supabaseAdmin()
  const { journey, error } = await requireVerifiedSession(admin, req, token)
  if (!journey) return NextResponse.json({ error }, { status: 401 })

  const { data: plan } = await admin.from('meal_plans').select('*')
    .eq('patient_id', journey.patient_id).eq('shared_in_journey', true).maybeSingle()
  if (!plan) return NextResponse.json({ plan: null, meals: [] })

  const { data: meals } = await admin.from('meal_plan_meals').select('*').eq('meal_plan_id', plan.id).order('sort_order')
  const mealIds = (meals || []).map(m => m.id)
  const { data: items } = mealIds.length
    ? await admin.from('meal_plan_items').select('*, food_items(name, kcal, protein_g, carb_g, fat_g)').in('meal_id', mealIds).order('sort_order')
    : { data: [] }

  const mealsWithItems = (meals || []).map(m => ({ ...m, items: (items || []).filter(it => it.meal_id === m.id) }))
  return NextResponse.json({ plan, meals: mealsWithItems })
}
