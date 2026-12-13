import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { randomBytes } from 'crypto'
import { buildPixPayload } from '@/lib/pix'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://organizaplusapp.com.br'

function computeAdvance(type: string, fixedValue: number | null, percent: number | null, price: number): number {
  if (type === 'full') return price
  if (type === 'fixed' && fixedValue) return Math.min(fixedValue, price)
  if (type === 'percent' && percent) return Math.round(price * (percent / 100) * 100) / 100
  return 0
}

export async function POST(req: NextRequest) {
  try {
    // The amount charged must never come from the client: it is always
    // re-derived here from the appointment's real price and the chosen
    // policy's stored fixed_value/percent, both read straight from the DB.
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
    )
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })

    const { appointment_id, billing_policy_id } = await req.json()
    if (!appointment_id || !billing_policy_id) {
      return NextResponse.json({ error: 'Faltam appointment_id ou billing_policy_id.' }, { status: 400 })
    }

    // These selects run under the caller's own session (RLS), so a
    // professional can only ever create a charge for their own appointment
    // and their own billing policy — never someone else's.
    const { data: appt, error: apptErr } = await supabase
      .from('appointments').select('id, professional_id, appointment_price, client_name, client_email')
      .eq('id', appointment_id).single()
    if (apptErr || !appt) return NextResponse.json({ error: 'Agendamento não encontrado.' }, { status: 404 })
    if (appt.professional_id !== user.id) return NextResponse.json({ error: 'Não autorizado.' }, { status: 403 })

    const { data: policy, error: policyErr } = await supabase
      .from('billing_policies').select('id, name, type, fixed_value, percent')
      .eq('id', billing_policy_id).single()
    if (policyErr || !policy) return NextResponse.json({ error: 'Política de cobrança não encontrada.' }, { status: 404 })

    const price = Number(appt.appointment_price || 0)
    const amount = computeAdvance(policy.type, policy.fixed_value, policy.percent, price)
    if (!(amount > 0)) return NextResponse.json({ error: 'Valor de cobrança inválido para esta política.' }, { status: 400 })

    const { data: profile } = await supabase.from('profiles').select('name, pix_key').eq('id', user.id).single()

    const { data: account } = await supabase
      .from('payment_accounts').select('provider, access_token, manual_link, status')
      .eq('professional_id', user.id).eq('status', 'active').order('provider', { ascending: true })

    const mpAccount = account?.find(a => a.provider === 'mercadopago' && a.access_token)
    const manualAccount = account?.find(a => a.provider === 'manual' && a.manual_link)

    const token = randomBytes(24).toString('hex')
    let provider: 'pix_manual' | 'mercadopago' | 'manual_link' = 'pix_manual'
    let pixCopyPaste: string | null = null
    let manualLink: string | null = null
    let providerChargeId: string | null = null

    if (mpAccount) {
      // Real Pix charge on the professional's own Mercado Pago account —
      // the money settles directly into their account, not Organiza+'s.
      try {
        const res = await fetch('https://api.mercadopago.com/v1/payments', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${mpAccount.access_token}`,
            'X-Idempotency-Key': `${appointment_id}:${billing_policy_id}:${token}`,
          },
          body: JSON.stringify({
            transaction_amount: amount,
            description: `Organiza+ · ${policy.name} · ${appt.client_name}`,
            payment_method_id: 'pix',
            payer: appt.client_email ? { email: appt.client_email } : undefined,
            external_reference: appointment_id,
            notification_url: `${APP_URL}/api/payments/webhook/mercadopago`,
          }),
        })
        const mpData = await res.json()
        if (res.ok && mpData?.point_of_interaction?.transaction_data?.qr_code) {
          provider = 'mercadopago'
          pixCopyPaste = mpData.point_of_interaction.transaction_data.qr_code
          providerChargeId = String(mpData.id)
        } else {
          console.error('[charges] Mercado Pago payment creation failed:', JSON.stringify(mpData))
        }
      } catch (e) {
        console.error('[charges] Mercado Pago network error:', e)
      }
    }

    if (provider === 'pix_manual' && profile?.pix_key) {
      pixCopyPaste = buildPixPayload({ pixKey: profile.pix_key, merchantName: profile.name || 'Organiza+', amount })
    }
    if (!pixCopyPaste && manualAccount?.manual_link) {
      provider = 'manual_link'
      manualLink = manualAccount.manual_link
    }
    if (!pixCopyPaste && !manualLink) {
      return NextResponse.json({ error: 'Nenhuma forma de recebimento configurada. Cadastre uma chave Pix ou um link de pagamento em Contas e integrações de pagamento.' }, { status: 422 })
    }

    const { data: charge, error: chargeErr } = await supabase.from('charges').insert({
      token,
      professional_id: user.id,
      appointment_id,
      amount,
      description: policy.name,
      status: 'pending',
      provider,
      provider_charge_id: providerChargeId,
      pix_copy_paste: pixCopyPaste,
      manual_link: manualLink,
      expires_at: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
    }).select('token').single()

    if (chargeErr || !charge) {
      console.error('[charges] insert error:', chargeErr)
      return NextResponse.json({ error: 'Não foi possível criar a cobrança.' }, { status: 500 })
    }

    return NextResponse.json({ ok: true, token: charge.token, url: `${APP_URL}/pagar/${charge.token}`, amount })
  } catch (err: any) {
    console.error('[charges] Unhandled error:', err)
    return NextResponse.json({ error: err.message || 'Erro interno.' }, { status: 500 })
  }
}
