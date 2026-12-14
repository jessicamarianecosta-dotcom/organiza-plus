/**
 * Envio de e-mail transacional via API REST da Brevo (sem SDK — só fetch,
 * mesmo padrão usado hoje para o Resend em app/api/email/route.ts). Usa o
 * remetente autenticado contato@organizaplusapp.com.br (domínio verificado
 * via DKIM/DMARC na Brevo).
 *
 * Requer BREVO_API_KEY no ambiente (já configurada na Vercel). Falha de
 * forma silenciosa/best-effort — nunca derruba o fluxo que chamou.
 *
 * NOTA: para e-mails de autenticação do Supabase (confirmação de e-mail,
 * recuperação de senha), a forma correta de rotear pela Brevo é configurar
 * o SMTP customizado do Supabase Auth (Dashboard → Authentication → Emails
 * → SMTP Settings) com o relay da Brevo — não gerar tokens/links aqui.
 */
export async function sendBrevoEmail(params: {
  to: string
  subject: string
  html: string
  from?: string
  fromName?: string
}): Promise<{ ok: boolean; error?: string; messageId?: string }> {
  const apiKey = process.env.BREVO_API_KEY
  if (!apiKey) {
    console.warn('[brevo] BREVO_API_KEY not set — skipping send')
    return { ok: false, error: 'BREVO_API_KEY não configurada' }
  }

  const senderEmail = params.from ?? process.env.BREVO_SENDER_EMAIL ?? 'contato@organizaplusapp.com.br'
  const senderName = params.fromName ?? 'Organiza+'

  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: params.to }],
        subject: params.subject,
        htmlContent: params.html,
      }),
    })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      console.error('[brevo] error:', res.status, body)
      return { ok: false, error: `Brevo respondeu ${res.status}: ${body}` }
    }
    const data = await res.json().catch(() => ({}))
    console.log('[brevo] success:', JSON.stringify(data))
    return { ok: true, messageId: data?.messageId }
  } catch (err: any) {
    console.error('[brevo] network error:', err)
    return { ok: false, error: err?.message ?? 'Erro ao enviar e-mail' }
  }
}
