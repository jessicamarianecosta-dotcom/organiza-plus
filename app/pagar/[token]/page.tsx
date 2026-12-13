'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

type ChargeData = {
  charge: {
    amount: number
    description: string | null
    status: 'pending' | 'paid' | 'expired' | 'cancelled'
    provider: 'pix_manual' | 'mercadopago' | 'manual_link'
    pix_copy_paste: string | null
    manual_link: string | null
    paid_at: string | null
    created_at: string
  }
  appointment: {
    appt_date: string
    appt_time: string
    appointment_type: 'online' | 'presencial' | null
    client_name: string
    appointment_price: number | null
  } | null
  professional: { name: string, profession: string, photo_url: string | null, slug: string } | null
}

const sage = '#7A9E87', dark = '#2C3530', off = '#F7F5F0', nude = '#EDE8E0', muted = '#8A9690', cream = '#FAFAF7'

export default function PublicPaymentPage() {
  const params = useParams()
  const token = params?.token as string
  const [data, setData] = useState<ChargeData | null>(null)
  const [error, setError] = useState('')
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    fetch(`/api/charges/${token}`)
      .then(r => r.json())
      .then(d => { if (!active) return; if (d.error) setError(d.error); else setData(d) })
      .catch(() => { if (active) setError('Não foi possível carregar esta cobrança.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token])

  useEffect(() => {
    if (!data?.charge.pix_copy_paste) return
    let active = true
    import('qrcode').then((mod: any) => (mod.default ?? mod).toDataURL(data.charge.pix_copy_paste!, { width: 220, margin: 1 }))
      .then(url => { if (active) setQr(url) }).catch(() => {})
    return () => { active = false }
  }, [data?.charge.pix_copy_paste])

  // Re-poll status periodically while pending, so the page updates itself
  // once Mercado Pago confirms the payment — never flips to "paid" on its own.
  useEffect(() => {
    if (!data || data.charge.status !== 'pending' || data.charge.provider !== 'mercadopago') return
    const id = setInterval(() => {
      fetch(`/api/charges/${token}`).then(r => r.json()).then(d => { if (!d.error) setData(d) }).catch(() => {})
    }, 6000)
    return () => clearInterval(id)
  }, [data, token])

  if (loading) return <Shell><p style={{ color: muted, fontSize: 14 }}>Carregando...</p></Shell>
  if (error || !data) return (
    <Shell>
      <p style={{ fontSize: 40, marginBottom: 8 }}>⚠️</p>
      <p style={{ color: dark, fontWeight: 700, fontSize: 16, margin: '0 0 4px' }}>Link inválido ou expirado</p>
      <p style={{ color: muted, fontSize: 13 }}>{error || 'Esta cobrança não foi encontrada.'}</p>
    </Shell>
  )

  const { charge, appointment, professional } = data
  const amountFmt = `R$ ${Number(charge.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
  const balance = appointment?.appointment_price != null
    ? Math.max(appointment.appointment_price - charge.amount, 0)
    : null

  return (
    <Shell>
      {professional && (
        <div style={{ textAlign: 'center', marginBottom: 18 }}>
          <p style={{ fontSize: 13, color: muted, margin: '0 0 2px' }}>Cobrança de</p>
          <p style={{ fontSize: 17, fontWeight: 700, color: dark, margin: 0 }}>{professional.name}</p>
          {professional.profession && <p style={{ fontSize: 12, color: muted, margin: '2px 0 0' }}>{professional.profession}</p>}
        </div>
      )}

      {appointment && (
        <div style={{ background: off, borderRadius: 14, padding: '14px 16px', marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Row label="Paciente" value={appointment.client_name} />
          <Row label="Data" value={format(new Date(appointment.appt_date + 'T12:00'), "dd/MM/yyyy", { locale: ptBR })} />
          <Row label="Horário" value={appointment.appt_time.slice(0, 5)} />
          {appointment.appointment_type && <Row label="Modalidade" value={appointment.appointment_type === 'online' ? '💻 Online' : '📍 Presencial'} />}
          {appointment.appointment_price != null && <Row label="Valor total do serviço" value={`R$ ${appointment.appointment_price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} />}
        </div>
      )}

      <div style={{ textAlign: 'center', marginBottom: 18 }}>
        <p style={{ fontSize: 12, color: muted, margin: '0 0 2px', fontWeight: 600 }}>{charge.description || 'Valor a pagar agora'}</p>
        <p style={{ fontSize: 32, fontWeight: 800, color: dark, margin: 0 }}>{amountFmt}</p>
        {balance != null && balance > 0 && <p style={{ fontSize: 12, color: muted, margin: '2px 0 0' }}>Saldo restante de R$ {balance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} a pagar no atendimento</p>}
      </div>

      {charge.status === 'paid' && (
        <StatusBanner icon="✅" color={sage} bg="#EAF3EC" title="Pagamento confirmado!" text={charge.paid_at ? `Recebido em ${format(new Date(charge.paid_at), "dd/MM/yyyy 'às' HH:mm")}` : 'Seu agendamento está confirmado.'} />
      )}
      {charge.status === 'expired' && (
        <StatusBanner icon="⏳" color="#d97706" bg="#FFF8E6" title="Cobrança expirada" text="Peça um novo link de pagamento ao profissional." />
      )}
      {charge.status === 'cancelled' && (
        <StatusBanner icon="🚫" color="#ef4444" bg="#FEF2F2" title="Cobrança cancelada" text="Fale com o profissional para gerar uma nova cobrança." />
      )}

      {charge.status === 'pending' && (
        <>
          {charge.pix_copy_paste && (
            <div style={{ background: '#fff', border: `1px solid ${nude}`, borderRadius: 16, padding: 18, textAlign: 'center', marginBottom: 14 }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: dark, margin: '0 0 12px' }}>💸 Pague com Pix</p>
              {qr && <img src={qr} alt="QR Code Pix" style={{ width: 180, height: 180, margin: '0 auto 14px', display: 'block' }} />}
              <div style={{ display: 'flex', gap: 6 }}>
                <input readOnly value={charge.pix_copy_paste} style={{ flex: 1, fontSize: 10, padding: '8px 10px', borderRadius: 8, border: `1px solid ${nude}`, color: muted, fontFamily: 'monospace', background: off }} />
                <button onClick={() => { navigator.clipboard.writeText(charge.pix_copy_paste!).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }) }}
                  style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: sage, color: cream, fontSize: 12, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
                  {copied ? '✓ Copiado' : 'Copiar código Pix'}
                </button>
              </div>
              <p style={{ fontSize: 11, color: muted, margin: '12px 0 0' }}>Assim que o pagamento for identificado, esta página é atualizada automaticamente.</p>
            </div>
          )}
          {charge.manual_link && (
            <a href={charge.manual_link} target="_blank" rel="noopener noreferrer"
              style={{ display: 'block', textAlign: 'center', padding: 15, background: dark, color: cream, borderRadius: 14, fontWeight: 700, fontSize: 14, textDecoration: 'none' }}>
              💳 Pagar agora →
            </a>
          )}
        </>
      )}

      <p style={{ fontSize: 10, color: muted, textAlign: 'center', margin: '20px 0 0' }}>Organiza+ · pagamento seguro</p>
    </Shell>
  )
}

function Row({ label, value }: { label: string, value: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
      <span style={{ fontSize: 12, color: muted }}>{label}</span>
      <span style={{ fontSize: 13, fontWeight: 600, color: dark, textAlign: 'right' }}>{value}</span>
    </div>
  )
}

function StatusBanner({ icon, color, bg, title, text }: { icon: string, color: string, bg: string, title: string, text: string }) {
  return (
    <div style={{ background: bg, border: `1px solid ${color}33`, borderRadius: 14, padding: '18px 16px', textAlign: 'center', marginBottom: 14 }}>
      <p style={{ fontSize: 28, margin: '0 0 6px' }}>{icon}</p>
      <p style={{ fontSize: 14, fontWeight: 700, color, margin: '0 0 4px' }}>{title}</p>
      <p style={{ fontSize: 12, color: dark, margin: 0 }}>{text}</p>
    </div>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: '100vh', background: off, fontFamily: 'system-ui,sans-serif', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '32px 16px' }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <span style={{ fontSize: 22, fontWeight: 800, color: dark, letterSpacing: '-0.02em' }}>Organiza<span style={{ color: sage }}>+</span></span>
        </div>
        <div style={{ background: '#fff', borderRadius: 20, padding: 24, boxShadow: '0 8px 30px rgba(0,0,0,0.06)' }}>
          {children}
        </div>
      </div>
    </div>
  )
}
