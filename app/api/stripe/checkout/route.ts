import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseAdmin } from '@/lib/supabaseAdmin'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://organizaplusapp.com.br'

export async function POST(req: NextRequest) {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) {
    return NextResponse.json(
      { error: 'Stripe não configurado. Adicione STRIPE_SECRET_KEY no Vercel.' },
      { status: 503 }
    )
  }

  try {
    // Never trust a client-supplied userId — a checkout paid for by anyone
    // must only ever activate the plan of the person actually authenticated
    // in this request, or an attacker could upgrade someone else's account
    // (or attribute their own payment to the wrong account).
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
    )
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })

    const stripe = new Stripe(key)
    const { plan } = await req.json()
    const userId = user.id
    const email = user.email

    if (plan !== 'basic' && plan !== 'premium') return NextResponse.json({ error: 'Plano inválido.' }, { status: 400 })

    // O valor cobrado vem sempre de plan_entitlements (configuração
    // comercial centralizada), nunca de um número fixo aqui — evita que o
    // preço mostrado em /planos fique dessincronizado do que é cobrado.
    const admin = supabaseAdmin()
    const { data: entitlement } = await admin.from('plan_entitlements').select('display_name, monthly_price_cents').eq('plan', plan).single()
    if (!entitlement) return NextResponse.json({ error: 'Plano não configurado.' }, { status: 500 })

    const priceIdEnv = plan === 'basic' ? process.env.STRIPE_PRICE_BASIC : process.env.STRIPE_PRICE_PREMIUM
    const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = priceIdEnv
      ? { price: priceIdEnv, quantity: 1 }
      : {
          price_data: {
            currency: 'brl',
            product_data: { name: `Organiza+ ${entitlement.display_name}` },
            recurring: { interval: 'month' },
            unit_amount: entitlement.monthly_price_cents,
          },
          quantity: 1,
        }

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      customer_email: email,
      line_items: [lineItem],
      success_url: `${APP_URL}/dashboard?payment=success&plan=${plan}`,
      cancel_url:  `${APP_URL}/planos?cancelled=1`,
      metadata:    { userId, plan },
      subscription_data: { metadata: { userId, plan } },
      locale: 'pt-BR',
      allow_promotion_codes: true,
    })

    return NextResponse.json({ url: session.url })
  } catch (err: any) {
    console.error('Stripe checkout error:', err)
    return NextResponse.json({ error: err.message || 'Erro interno.' }, { status: 500 })
  }
}
