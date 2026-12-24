import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import Stripe from 'stripe'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

export async function POST(req: NextRequest) {
  const key = process.env.STRIPE_SECRET_KEY
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  )
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })

  const { subscription_addon_id } = await req.json().catch(() => ({}))
  const admin = supabaseAdmin()

  const { data: row } = await admin.from('subscription_addons').select('*').eq('id', subscription_addon_id).single()
  if (!row || row.professional_id !== user.id) return NextResponse.json({ error: 'Adicional não encontrado.' }, { status: 404 })
  if (row.status === 'cancelled') return NextResponse.json({ ok: true })

  if (key && row.stripe_subscription_item_id) {
    const stripe = new Stripe(key)
    try { await stripe.subscriptionItems.del(row.stripe_subscription_item_id) } catch (e) { console.error('[addons/cancel] Stripe error (prosseguindo para marcar cancelado localmente):', e) }
  }

  // Cancelar nunca apaga dados nem derruba Jornadas já ativas — apenas
  // impede novas ativações acima do novo limite (checkJourneyCapacity, no
  // próximo /api/jornada/create, passa a considerar a capacidade reduzida).
  await admin.from('subscription_addons').update({ status: 'cancelled', cancelled_at: new Date().toISOString() }).eq('id', row.id)

  return NextResponse.json({ ok: true })
}
