import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import Stripe from 'stripe'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

// Adicionais são sempre um complemento recorrente da assinatura principal
// no Stripe (subscription item), nunca uma cobrança paralela. Preço e
// price_id vêm do addon_catalog — nada fixo aqui.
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

  const { addon_id } = await req.json().catch(() => ({}))
  const admin = supabaseAdmin()

  const [{ data: profile }, { data: addon }, { data: existing }] = await Promise.all([
    admin.from('profiles').select('plan, plan_active, stripe_subscription_id').eq('id', user.id).single(),
    admin.from('addon_catalog').select('*').eq('id', addon_id).eq('active', true).single(),
    admin.from('subscription_addons').select('id').eq('professional_id', user.id).eq('addon_id', addon_id).eq('status', 'active').maybeSingle(),
  ])

  if (!(profile?.plan === 'premium' && profile?.plan_active)) {
    return NextResponse.json({ error: 'Pacotes adicionais exigem o plano Jornada ativo.' }, { status: 403 })
  }
  if (!addon) return NextResponse.json({ error: 'Pacote não encontrado.' }, { status: 404 })
  if (existing) return NextResponse.json({ error: 'Você já tem este pacote ativo.' }, { status: 409 })
  if (addon.monthly_price_cents === null || !addon.stripe_price_id) {
    return NextResponse.json({ error: 'Este pacote ainda não tem preço definido. Em breve.' }, { status: 400 })
  }
  if (!key || !profile.stripe_subscription_id) {
    return NextResponse.json({ error: 'Assinatura Stripe não encontrada para este profissional.' }, { status: 503 })
  }

  const stripe = new Stripe(key)
  const item = await stripe.subscriptionItems.create({
    subscription: profile.stripe_subscription_id,
    price: addon.stripe_price_id,
    quantity: 1,
  })

  const { data: row, error } = await admin.from('subscription_addons').insert({
    professional_id: user.id, addon_id, stripe_subscription_item_id: item.id,
  }).select('*').single()
  if (error) return NextResponse.json({ error: 'Erro ao registrar contratação.' }, { status: 500 })

  return NextResponse.json({ addon: row })
}
