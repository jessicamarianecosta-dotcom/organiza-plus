import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const KEY  = process.env.RESEND_API_KEY
const FROM = 'Organiza+ <noreply@organizaplusapp.com.br>'

// ── Recipient resolution ────────────────────────────────────────────────────
// This endpoint has no login of its own (it must be callable by an
// unauthenticated visitor right after booking), so it must never trust a
// client-supplied `to` address — otherwise anyone could make the platform's
// real domain send arbitrary email to arbitrary addresses (an open relay).
// Instead, every send is tied to a real appointment: we look the appointment
// up ourselves with the service-role key and derive the recipient from it,
// so the caller can only ever reach the two people already party to that
// appointment (the client who booked it, or the professional it was booked
// with) — never anyone else.
if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
  // Without the service-role key, every lookup below runs as an anonymous
  // request and RLS blocks it — appointments/profiles will look "not found"
  // even though they exist, and every confirmation e-mail will be skipped.
  console.error('[email] SUPABASE_SERVICE_ROLE_KEY not set — falling back to anon key, RLS will block every lookup')
}
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

const PROFESSIONAL_FACING_TYPES = new Set(['new_booking'])

async function resolveRecipient(type: string, appointmentId: string, professionalId?: string) {
  const { data: appt, error: apptErr } = await supabaseAdmin
    .from('appointments')
    .select('id, professional_id, client_email')
    .eq('id', appointmentId)
    .single()

  if (apptErr) {
    // A query error here (as opposed to a genuine 0-row result) usually means
    // SUPABASE_SERVICE_ROLE_KEY is missing/invalid/mismatched and RLS is
    // blocking the lookup — surface the real reason instead of masking every
    // failure as "not found", which makes this impossible to diagnose in prod.
    console.error('[email] resolveRecipient query error:', apptErr)
    return { error: `Appointment lookup failed: ${apptErr.message}` }
  }
  if (!appt) return { error: 'Appointment not found' }
  if (professionalId && appt.professional_id !== professionalId) {
    return { error: 'professional_id does not match appointment' }
  }

  if (PROFESSIONAL_FACING_TYPES.has(type)) {
    const { data: prof, error: profErr } = await supabaseAdmin
      .from('profiles').select('email').eq('id', appt.professional_id).single()
    if (profErr) { console.error('[email] resolveRecipient professional lookup error:', profErr); return { error: `Professional lookup failed: ${profErr.message}` } }
    if (!prof?.email) return { error: 'Professional has no email on file' }
    return { to: prof.email }
  }

  if (!appt.client_email) return { error: 'Appointment has no client email on file' }
  return { to: appt.client_email }
}

// ── Minimal best-effort rate limiting ──────────────────────────────────────
// In-memory, per server instance — it resets on cold start and doesn't share
// state across instances, so it's not a complete defense on serverless, but
// it stops a trivial burst from one connection/IP while a durable limiter
// (e.g. an Upstash/Redis-backed one) isn't in place.
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000
const RATE_LIMIT_MAX = 30
const rateLimitHits = new Map<string, number[]>()

function rateLimited(ip: string): boolean {
  const now = Date.now()
  const hits = (rateLimitHits.get(ip) || []).filter(t => now - t < RATE_LIMIT_WINDOW_MS)
  hits.push(now)
  rateLimitHits.set(ip, hits)
  if (rateLimitHits.size > 5000) rateLimitHits.clear() // guard against unbounded growth
  return hits.length > RATE_LIMIT_MAX
}

// ── Resend send ────────────────────────────────────────────────────────────
async function sendEmail(to: string, subject: string, html: string) {
  if (!KEY) {
    console.warn('[email] RESEND_API_KEY not set — skipping send')
    return { ok: false, error: 'RESEND_API_KEY not configured' }
  }

  const payload = { from: FROM, to, subject, html }
  console.log('[email] Sending to Resend:', { to, subject, from: FROM })

  let res: Response
  try {
    res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
      body: JSON.stringify(payload),
    })
  } catch (networkErr) {
    console.error('[email] Network error calling Resend:', networkErr)
    return { ok: false, error: `Network error: ${String(networkErr)}` }
  }

  const data = await res.json()

  if (!res.ok) {
    console.error('[email] Resend error:', JSON.stringify(data))
    return { ok: false, error: JSON.stringify(data), data }
  }

  console.log('[email] Resend success:', JSON.stringify(data))
  return { ok: true, data }
}

// ── Notification log (direct REST — no cookie auth needed) ─────────────────
async function logNotification(entry: {
  appointment_id?: string | null
  professional_id?: string | null
  recipient: string
  event_type: string
  status: 'sent' | 'failed' | 'skipped'
  error_message?: string | null
}) {
  const url  = process.env.NEXT_PUBLIC_SUPABASE_URL
  const akey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !akey) return

  try {
    const res = await fetch(`${url}/rest/v1/notification_logs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': akey,
        'Authorization': `Bearer ${akey}`,
        'Prefer': 'return=minimal',
      },
      body: JSON.stringify({
        appointment_id: entry.appointment_id || null,
        professional_id: entry.professional_id || null,
        channel: 'email',
        recipient: entry.recipient,
        event_type: entry.event_type,
        status: entry.status,
        error_message: entry.error_message || null,
        metadata: {},
      }),
    })
    if (!res.ok) {
      const errBody = await res.text()
      console.warn('[email] notification_logs insert failed:', res.status, errBody)
    } else {
      console.log('[email] notification_logs insert ok — event:', entry.event_type, 'status:', entry.status)
    }
  } catch (e) {
    console.warn('[email] notification_logs error (non-fatal):', e)
  }
}

// ── HTML escaping ────────────────────────────────────────────────────────
// This endpoint has no authentication (it must be callable by unauthenticated
// clients booking a public appointment), so every field below can contain
// attacker-controlled text. Escape it before interpolating into the email
// HTML — otherwise a crafted client_name/notes/etc. could inject markup or
// links into an email sent from the platform's real domain.
function esc(v: unknown): string {
  if (v === null || v === undefined) return ''
  return String(v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// ── Templates ──────────────────────────────────────────────────────────────
function wrap(content: string) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:system-ui,sans-serif;background:#F7F5F0;margin:0;padding:24px 16px">
  <div style="max-width:520px;margin:0 auto">
    <div style="background:#2C3530;border-radius:20px 20px 0 0;padding:24px 32px;text-align:center">
      <span style="font-size:20px;color:#FAFAF7;font-weight:700;letter-spacing:-0.02em">Organiza<span style="color:#A8C4AD">+</span></span>
    </div>
    <div style="background:#ffffff;padding:32px;border:1px solid #EDE8E0;border-top:none">
      ${content}
    </div>
    <div style="background:#EDE8E0;border-radius:0 0 20px 20px;padding:14px;text-align:center">
      <p style="color:#8A9690;font-size:11px;margin:0">© 2025 Organiza+ · Todos os direitos reservados</p>
    </div>
  </div>
</body></html>`
}

function card(rows: { label: string; value: string }[]) {
  return `<div style="background:#EAF3EC;border-radius:14px;padding:18px 20px;margin:16px 0">
    ${rows.map(r => `<p style="margin:0 0 7px;color:#2C3530;font-size:14px"><strong>${r.label}</strong> ${esc(r.value)}</p>`).join('')}
  </div>`
}

function locationBlock(d: { modality?: string; meeting_link?: string; clinic_name?: string; clinic_address?: string; clinic_maps_link?: string }) {
  if (d.modality === 'Online' && d.meeting_link) {
    return `<div style="background:#E8F0FE;border:1px solid #C5D8FF;border-radius:14px;padding:18px 20px;margin:16px 0">
      <p style="margin:0 0 10px;color:#1A3A6E;font-size:14px;font-weight:700">🔗 Link da reunião</p>
      <a href="${esc(d.meeting_link)}" style="display:inline-block;background:#1A73E8;color:#ffffff;padding:11px 22px;border-radius:10px;font-size:14px;font-weight:700;text-decoration:none">Entrar na reunião →</a>
      <p style="margin:10px 0 0;color:#4A6FA5;font-size:12px;word-break:break-all">${esc(d.meeting_link)}</p>
    </div>`
  }
  if (d.modality === 'Presencial') {
    const rows: string[] = []
    if (d.clinic_name) rows.push(`<p style="margin:0 0 7px;color:#2C3530;font-size:14px"><strong>🏥 Local:</strong> ${esc(d.clinic_name)}</p>`)
    if (d.clinic_address) rows.push(`<p style="margin:0 0 7px;color:#2C3530;font-size:14px"><strong>📍 Endereço:</strong> ${esc(d.clinic_address)}</p>`)
    if (!rows.length) return ''
    const mapsBtn = d.clinic_maps_link
      ? `<a href="${esc(d.clinic_maps_link)}" style="display:inline-block;margin-top:10px;background:#34A853;color:#fff;padding:10px 20px;border-radius:10px;font-size:13px;font-weight:700;text-decoration:none">Abrir no Google Maps →</a>`
      : ''
    return `<div style="background:#F0F7F1;border:1px solid #C3DFC8;border-radius:14px;padding:18px 20px;margin:16px 0">
      <p style="margin:0 0 10px;color:#1D4A2A;font-size:14px;font-weight:700">📍 Local do atendimento</p>
      ${rows.join('')}${mapsBtn}
    </div>`
  }
  return ''
}

const templates: Record<string, (d: any) => { subject: string; html: string }> = {

  // Sent to client right after booking (status = pending)
  booking_received: (d) => ({
    subject: '📋 Agendamento recebido — aguardando confirmação',
    html: wrap(`
      <h2 style="color:#2C3530;margin:0 0 6px;font-size:21px">Solicitação recebida! 📋</h2>
      <p style="color:#5A6660;margin:0 0 4px;font-size:15px">Olá, <strong>${esc(d.client)}</strong>!</p>
      <p style="color:#5A6660;margin:0 0 16px;font-size:15px">Sua solicitação de agendamento foi recebida e está aguardando confirmação do profissional.</p>
      ${card([
        { label: '👨‍⚕️ Profissional:', value: d.professional },
        { label: '📅 Data:', value: d.date },
        { label: '🕐 Horário:', value: d.time },
        ...(d.modality ? [{ label: '📍 Modalidade:', value: d.modality }] : []),
        ...(d.price ? [{ label: '💰 Valor:', value: d.price }] : []),
      ])}
      <div style="background:#FFF8E6;border:1px solid #F5D878;border-radius:12px;padding:14px 18px;margin:16px 0">
        <p style="color:#92700A;font-size:13px;margin:0;line-height:1.6">⏳ <strong>Status: Aguardando confirmação.</strong> Você receberá um e-mail assim que o profissional confirmar sua consulta.</p>
      </div>
      <p style="color:#8A9690;font-size:13px;margin:12px 0 0;line-height:1.6">Em caso de dúvidas, entre em contato diretamente com o profissional.</p>
    `),
  }),

  // Sent to client when professional confirms
  appointment_confirmed: (d) => ({
    subject: '✅ Consulta confirmada!',
    html: wrap(`
      <h2 style="color:#2C3530;margin:0 0 6px;font-size:21px">Consulta confirmada! ✅</h2>
      <p style="color:#5A6660;margin:0 0 4px;font-size:15px">Olá, <strong>${esc(d.client)}</strong>!</p>
      <p style="color:#5A6660;margin:0 0 16px;font-size:15px"><strong>${esc(d.professional)}</strong> confirmou sua consulta. Anote os detalhes:</p>
      ${card([
        { label: '👨‍⚕️ Profissional:', value: d.professional },
        { label: '📅 Data:', value: d.date },
        { label: '🕐 Horário:', value: d.time },
        ...(d.modality ? [{ label: '📍 Modalidade:', value: d.modality }] : []),
        ...(d.price ? [{ label: '💰 Valor:', value: d.price }] : []),
      ])}
      ${locationBlock(d)}
      <div style="background:#EAF3EC;border-radius:12px;padding:14px 18px;margin:16px 0">
        <p style="color:#2C5F3A;font-size:13px;margin:0 0 8px;font-weight:700">📌 Lembre-se:</p>
        <p style="color:#3A6647;font-size:13px;margin:0;line-height:1.7">• Em caso de imprevisto, avise com pelo menos 24h de antecedência<br>${d.modality === 'Presencial' ? '• Chegue com alguns minutos de antecedência' : '• Teste o link de acesso com antecedência'}</p>
      </div>
      <p style="color:#8A9690;font-size:13px;margin:12px 0 0;line-height:1.6">Para cancelar ou reagendar, entre em contato diretamente com o profissional.</p>
    `),
  }),

  // Sent to client when professional cancels
  appointment_cancelled: (d) => ({
    subject: '❌ Agendamento cancelado',
    html: wrap(`
      <h2 style="color:#2C3530;margin:0 0 6px;font-size:21px">Agendamento cancelado ❌</h2>
      <p style="color:#5A6660;margin:0 0 4px;font-size:15px">Olá, <strong>${esc(d.client)}</strong>!</p>
      <p style="color:#5A6660;margin:0 0 16px;font-size:15px">Infelizmente <strong>${esc(d.professional)}</strong> precisou cancelar o agendamento abaixo:</p>
      ${card([
        { label: '📅 Data:', value: d.date },
        { label: '🕐 Horário:', value: d.time },
        ...(d.modality ? [{ label: '📍 Modalidade:', value: d.modality }] : []),
      ])}
      <div style="background:#FEF2F2;border:1px solid #FCA5A5;border-radius:12px;padding:14px 18px;margin:16px 0">
        <p style="color:#991B1B;font-size:13px;margin:0;line-height:1.6">Para reagendar, entre em contato diretamente com o profissional.</p>
      </div>
    `),
  }),

  // Sent to client when professional updates the meeting link
  meeting_link_updated: (d) => ({
    subject: '🔗 Link da consulta atualizado',
    html: wrap(`
      <h2 style="color:#2C3530;margin:0 0 6px;font-size:21px">Link da consulta atualizado 🔗</h2>
      <p style="color:#5A6660;margin:0 0 4px;font-size:15px">Olá, <strong>${esc(d.client)}</strong>!</p>
      <p style="color:#5A6660;margin:0 0 16px;font-size:15px"><strong>${esc(d.professional)}</strong> atualizou o link da sua consulta.</p>
      ${card([
        { label: '📅 Data:', value: d.date },
        { label: '🕐 Horário:', value: d.time },
      ])}
      ${locationBlock({ modality: 'Online', meeting_link: d.meeting_link })}
      <div style="background:#FFF8E6;border:1px solid #F5D878;border-radius:12px;padding:14px 18px;margin:16px 0">
        <p style="color:#92700A;font-size:13px;margin:0;line-height:1.6">⚠️ <strong>Atenção:</strong> o link anterior não está mais válido. Use somente o link acima.</p>
      </div>
    `),
  }),

  // Sent to professional when new patient books
  new_booking: (d) => ({
    subject: '📅 Novo agendamento recebido',
    html: wrap(`
      <h2 style="color:#2C3530;margin:0 0 6px;font-size:21px">Novo agendamento! 📅</h2>
      <p style="color:#5A6660;margin:0 0 16px;font-size:15px">Você recebeu um novo agendamento no Organiza+.</p>
      ${card([
        { label: '👤 Cliente:', value: d.client },
        { label: '📞 Telefone:', value: d.phone || 'Não informado' },
        { label: '📅 Data:', value: d.date },
        { label: '🕐 Horário:', value: d.time },
        ...(d.modality ? [{ label: '📍 Modalidade:', value: d.modality }] : []),
        ...(d.price ? [{ label: '💰 Valor:', value: d.price }] : []),
        ...(d.notes ? [{ label: '📝 Obs:', value: d.notes }] : []),
      ])}
      <a href="https://organizaplusapp.com.br/dashboard"
        style="display:inline-block;margin-top:16px;background:#2C3530;color:#FAFAF7;padding:13px 28px;border-radius:12px;font-size:14px;font-weight:700;text-decoration:none">
        Acessar painel →
      </a>
    `),
  }),

  // 24h reminder to client
  reminder: (d) => ({
    subject: '🔔 Lembrete: consulta amanhã',
    html: wrap(`
      <h2 style="color:#2C3530;margin:0 0 6px;font-size:21px">Lembrete de consulta 🔔</h2>
      <p style="color:#5A6660;margin:0 0 16px;font-size:15px">Olá, <strong>${esc(d.client)}</strong>! Sua consulta é amanhã.</p>
      ${card([
        { label: '👨‍⚕️ Profissional:', value: d.professional },
        { label: '📅 Data:', value: d.date },
        { label: '🕐 Horário:', value: d.time },
      ])}
      <p style="color:#8A9690;font-size:13px;margin:16px 0 0">Qualquer dúvida, entre em contato com o profissional.</p>
    `),
  }),

  // Sent to client when an advance payment is required before final confirmation
  payment_pending: (d) => ({
    subject: '💸 Pagamento pendente — confirme sua consulta',
    html: wrap(`
      <h2 style="color:#2C3530;margin:0 0 6px;font-size:21px">Falta pouco! 💸</h2>
      <p style="color:#5A6660;margin:0 0 4px;font-size:15px">Olá, <strong>${esc(d.client)}</strong>!</p>
      <p style="color:#5A6660;margin:0 0 16px;font-size:15px"><strong>${esc(d.professional)}</strong> pré-confirmou seu agendamento. Para garantir sua vaga, falta apenas o pagamento abaixo.</p>
      ${card([
        { label: '📅 Data:', value: d.date },
        { label: '🕐 Horário:', value: d.time },
        ...(d.modality ? [{ label: '📍 Modalidade:', value: d.modality }] : []),
        { label: '💰 Valor a pagar agora:', value: d.advance_value },
      ])}
      <div style="background:#FFF8E6;border:1px solid #F5D878;border-radius:12px;padding:14px 18px;margin:16px 0">
        <p style="color:#92700A;font-size:13px;margin:0;line-height:1.6">⏳ <strong>Status: Aguardando pagamento.</strong> Seu agendamento será confirmado automaticamente assim que o pagamento for identificado.</p>
      </div>
      ${d.payment_link ? `<a href="${esc(d.payment_link)}" style="display:inline-block;margin-top:4px;background:#2C3530;color:#FAFAF7;padding:13px 28px;border-radius:12px;font-size:14px;font-weight:700;text-decoration:none">Pagar agora →</a>` : ''}
    `),
  }),

  // Sent to client once the payment is actually confirmed by the provider
  payment_received: (d) => ({
    subject: '✅ Pagamento identificado!',
    html: wrap(`
      <h2 style="color:#2C3530;margin:0 0 6px;font-size:21px">Pagamento identificado! ✅</h2>
      <p style="color:#5A6660;margin:0 0 4px;font-size:15px">Olá, <strong>${esc(d.client)}</strong>!</p>
      <p style="color:#5A6660;margin:0 0 16px;font-size:15px">Recebemos seu pagamento de <strong>${esc(d.advance_value)}</strong>.</p>
      ${d.balance_value ? `<p style="color:#5A6660;margin:0 0 16px;font-size:14px">Saldo restante: <strong>${esc(d.balance_value)}</strong>, a ser pago no dia do atendimento.</p>` : ''}
      <div style="background:#EAF3EC;border-radius:12px;padding:14px 18px;margin:16px 0">
        <p style="color:#2C5F3A;font-size:13px;margin:0">Seu agendamento está confirmado. 🎉</p>
      </div>
    `),
  }),

  // NOTE: there used to be a `welcome` template here. It's removed — the
  // signup Edge Function sends its own welcome email directly via Resend, so
  // this copy was dead code (nothing ever called it) and, unlike every other
  // template below, it had no appointment to tie a recipient check to.
}

// ── Handler ────────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  console.log('[email] POST /api/email called')

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (rateLimited(ip)) {
    return NextResponse.json({ ok: false, error: 'Too many requests' }, { status: 429 })
  }

  try {
    const body = await req.json()
    console.log('[email] Request body:', JSON.stringify({ ...body, html: undefined }))

    // `to` is intentionally ignored if present — the recipient is always
    // resolved server-side from appointment_id, never taken from the caller.
    const { type, appointment_id, professional_id, ...data } = body

    if (!appointment_id) return NextResponse.json({ ok: false, error: 'Missing: appointment_id' }, { status: 400 })
    if (!type) return NextResponse.json({ ok: false, error: 'Missing: type' }, { status: 400 })

    const tmpl = templates[type]
    if (!tmpl) return NextResponse.json({ ok: false, error: `Unknown template type: ${type}` }, { status: 400 })

    const recipient = await resolveRecipient(type, appointment_id, professional_id)
    if ('error' in recipient) {
      await logNotification({
        appointment_id, professional_id: professional_id || null,
        recipient: 'unresolved', event_type: type, status: 'skipped', error_message: recipient.error,
      })
      return NextResponse.json({ ok: false, error: recipient.error }, { status: 400 })
    }
    const to = recipient.to

    const { subject, html } = tmpl(data)
    const result = await sendEmail(to, subject, html)

    const logStatus: 'sent' | 'failed' | 'skipped' = result.ok ? 'sent' : (KEY ? 'failed' : 'skipped')

    await logNotification({
      appointment_id: appointment_id || null,
      professional_id: professional_id || null,
      recipient: to,
      event_type: type,
      status: logStatus,
      error_message: result.error || null,
    })

    return NextResponse.json(result)

  } catch (err: any) {
    console.error('[email] Unhandled error:', err)
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 })
  }
}
