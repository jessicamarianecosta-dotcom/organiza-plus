import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import crypto from 'crypto'

// Webhooks are public and their body is attacker-shapeable, so the body is
// never trusted for the actual payment status: it's only used to find which
// payment to re-check. The real status always comes from a fresh GET to
// Mercado Pago's own API, authenticated with the professional's own token —
// that's what makes a forged POST harmless.
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://organizaplusapp.com.br'

function verifySignature(req: NextRequest, body: string, secret: string | null): boolean {
  if (!secret) return true // no secret configured for this account: skip (re-fetch from MP still protects us)
  const signature = req.headers.get('x-signature')
  const requestId = req.headers.get('x-request-id')
  if (!signature) return false
  const parts = Object.fromEntries(signature.split(',').map(p => p.split('=').map(s => s.trim())))
  const ts = parts.ts
  const hash = parts.v1
  if (!ts || !hash) return false
  const url = new URL(req.url)
  const dataId = url.searchParams.get('data.id') || ''
  const manifest = `id:${dataId};request-id:${requestId || ''};ts:${ts};`
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex')
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(hash))
  } catch {
    return false
  }
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text()
    let body: any = {}
    try { body = JSON.parse(rawBody) } catch { /* ignore */ }

    const paymentId = body?.data?.id || new URL(req.url).searchParams.get('data.id')
    if (!paymentId) return NextResponse.json({ ok: true }) // nothing to do, ack anyway

    // Idempotency: if we've already marked this provider_charge_id as paid,
    // do not reprocess (no duplicate financial_transactions / duplicate e-mails).
    const { data: charge } = await supabaseAdmin
      .from('charges').select('*').eq('provider', 'mercadopago').eq('provider_charge_id', String(paymentId)).single()
    if (!charge) return NextResponse.json({ ok: true }) // unknown payment, ack
    if (charge.status === 'paid') return NextResponse.json({ ok: true, already: true })

    const { data: account } = await supabaseAdmin
      .from('payment_accounts').select('access_token, config_json')
      .eq('professional_id', charge.professional_id).eq('provider', 'mercadopago').single()
    if (!account?.access_token) return NextResponse.json({ ok: true })

    const webhookSecret = (account.config_json as any)?.webhook_secret || null
    if (!verifySignature(req, rawBody, webhookSecret)) {
      console.warn('[mp-webhook] invalid signature for payment', paymentId)
      return NextResponse.json({ ok: false, error: 'invalid signature' }, { status: 401 })
    }

    const res = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${account.access_token}` },
    })
    const payment = await res.json()
    if (!res.ok) {
      console.error('[mp-webhook] failed to fetch payment from Mercado Pago:', JSON.stringify(payment))
      return NextResponse.json({ ok: false }, { status: 502 })
    }

    if (payment.status !== 'approved') {
      // Pending/rejected/etc — nothing confirmed yet, never mark as paid on a guess.
      return NextResponse.json({ ok: true, status: payment.status })
    }

    const now = new Date().toISOString()
    await supabaseAdmin.from('charges').update({ status: 'paid', paid_at: now, updated_at: now }).eq('id', charge.id)

    if (charge.appointment_id) {
      const { data: appt } = await supabaseAdmin
        .from('appointments')
        .select('advance_paid, appointment_price, status, client_email, client_name, appt_date, appt_time, appointment_type, meeting_link')
        .eq('id', charge.appointment_id).single()
      if (appt) {
        const newPaid = Number(appt.advance_paid || 0) + Number(charge.amount)
        const newStatus = newPaid >= Number(appt.appointment_price || 0) ? 'paid_full' : 'advance_paid'
        await supabaseAdmin.from('appointments').update({
          advance_paid: newPaid, payment_status: newStatus, payment_method: 'pix', payment_date: now,
        }).eq('id', charge.appointment_id)

        await supabaseAdmin.from('financial_transactions').insert({
          professional_id: charge.professional_id,
          appointment_id: charge.appointment_id,
          type: 'receita',
          amount: charge.amount,
          description: `Pix (Mercado Pago) — ${charge.description || 'cobrança'}`,
          payment_method: 'pix',
          occurred_at: now.slice(0, 10),
        })

        // O pagamento do adiantamento é o que confirma o agendamento de fato
        // (regra D) — a partir daqui, sim, o cliente recebe "pagamento
        // identificado" e "agendamento confirmado" (nunca antes).
        if (appt.client_email) {
          const { data: professional } = await supabaseAdmin
            .from('profiles').select('name, clinic_name, clinic_address, clinic_maps_link').eq('id', charge.professional_id).single()
          const modality = appt.appointment_type === 'online' ? 'Online' : appt.appointment_type === 'presencial' ? 'Presencial' : undefined
          const balance = newStatus === 'paid_full' ? undefined
            : `R$ ${(Number(appt.appointment_price || 0) - newPaid).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`

          await fetch(`${APP_URL}/api/email`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: 'payment_received', appointment_id: charge.appointment_id, professional_id: charge.professional_id,
              client: appt.client_name, advance_value: `R$ ${Number(charge.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
              balance_value: balance,
            }),
          }).catch(e => console.error('[mp-webhook] payment_received email failed:', e))

          await fetch(`${APP_URL}/api/email`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: 'appointment_confirmed', appointment_id: charge.appointment_id, professional_id: charge.professional_id,
              client: appt.client_name, professional: professional?.name, date: appt.appt_date, time: appt.appt_time?.slice(0, 5),
              modality,
              meeting_link: modality === 'Online' ? appt.meeting_link || undefined : undefined,
              clinic_name: modality === 'Presencial' ? professional?.clinic_name || undefined : undefined,
              clinic_address: modality === 'Presencial' ? professional?.clinic_address || undefined : undefined,
              clinic_maps_link: modality === 'Presencial' ? professional?.clinic_maps_link || undefined : undefined,
            }),
          }).catch(e => console.error('[mp-webhook] appointment_confirmed email failed:', e))
        }
      }
    }

    return NextResponse.json({ ok: true })
  } catch (err: any) {
    console.error('[mp-webhook] Unhandled error:', err)
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 })
  }
}
