'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, Receipt } from '@/lib/supabase'
import { T, GlobalStyles, Btn } from '@/lib/ds'
import { ArrowLeft, Copy, Check, RotateCcw } from 'lucide-react'
import { format } from 'date-fns'

function maskCpf(cpf: string | null): string {
  if (!cpf) return '—'
  const digits = cpf.replace(/\D/g, '')
  if (digits.length < 11) return cpf
  return `${digits.slice(0,3)}.***.***-${digits.slice(-2)}`
}

export default function Recibos() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }
    const { data } = await supabase.from('receipts').select('*').eq('professional_id', user.id).order('created_at', { ascending: false })
    setReceipts((data || []) as Receipt[])
    setLoading(false)
  }, [router])

  useEffect(() => { load() }, [load])

  async function copyData(r: Receipt) {
    const text = `Nome: ${r.patient_name}\nCPF: ${r.patient_cpf || 'não informado'}\nValor: R$ ${r.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\nPeríodo: ${r.period_label}\nData: ${format(new Date(r.created_at), 'dd/MM/yyyy')}`
    await navigator.clipboard.writeText(text)
    setCopiedId(r.id)
    setTimeout(() => setCopiedId(null), 2500)
  }

  async function markIssued(id: string) {
    setBusy(id)
    await supabase.from('receipts').update({ status: 'issued', issued_at: new Date().toISOString() }).eq('id', id)
    setReceipts(p => p.map(r => r.id === id ? { ...r, status: 'issued', issued_at: new Date().toISOString() } : r))
    setBusy(null)
  }

  async function undo(id: string) {
    setBusy(id)
    await supabase.from('receipts').update({ status: 'to_issue', issued_at: null }).eq('id', id)
    setReceipts(p => p.map(r => r.id === id ? { ...r, status: 'to_issue', issued_at: null } : r))
    setBusy(null)
  }

  if (loading) return <div style={{ minHeight: '100vh', background: T.off }} />

  const toIssue = receipts.filter(r => r.status === 'to_issue')
  const issued = receipts.filter(r => r.status === 'issued')

  return (
    <div style={{ minHeight: '100vh', background: T.off, fontFamily: T.fontSans }}>
      <GlobalStyles />
      <div style={{ background: T.white, borderBottom: `1px solid ${T.nude}`, padding: '0 24px', position: 'sticky', top: 0, zIndex: 10 }}>
        <div style={{ maxWidth: 860, margin: '0 auto', height: 60, display: 'flex', alignItems: 'center', gap: 16 }}>
          <Link href="/dashboard" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: T.muted, textDecoration: 'none', fontWeight: 500 }}>
            <ArrowLeft size={15} /> Dashboard
          </Link>
        </div>
      </div>

      <div style={{ maxWidth: 860, margin: '0 auto', padding: '32px 24px 64px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <h1 style={{ fontFamily: T.fontSerif, fontSize: 26, color: T.dark, margin: 0 }}>Recibos</h1>

        <section style={{ background: T.white, borderRadius: T.r20, boxShadow: T.shadowCard, padding: 24 }}>
          <h2 style={{ fontFamily: T.fontSerif, fontSize: 17, color: T.dark, margin: '0 0 6px' }}>Para emitir ({toIssue.length})</h2>
          <p style={{ fontSize: 12, color: T.muted, margin: '0 0 14px' }}>1. Copie os dados aqui · 2. Emita no app Receita Saúde · 3. Marque como emitido.</p>
          {!toIssue.length ? <p style={{ fontSize: 13, color: T.muted }}>Nada pendente de emissão.</p> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {toIssue.map(r => (
                <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: T.off, borderRadius: T.r14, flexWrap: 'wrap' }}>
                  <div style={{ flex: '1 1 160px' }}>
                    <p style={{ fontWeight: 600, fontSize: 13, color: T.dark, margin: 0 }}>{r.patient_name}</p>
                    <p style={{ fontSize: 11, color: T.muted, margin: 0 }}>CPF {maskCpf(r.patient_cpf)} · R$ {r.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} · {r.period_label}</p>
                  </div>
                  <Btn size="sm" variant="outline" onClick={() => copyData(r)}><Copy size={13} /> {copiedId === r.id ? 'Copiado!' : 'Copiar dados'}</Btn>
                  <Btn size="sm" loading={busy === r.id} onClick={() => markIssued(r.id)}><Check size={13} /> Emitido</Btn>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ background: T.white, borderRadius: T.r20, boxShadow: T.shadowCard, padding: 24 }}>
          <h2 style={{ fontFamily: T.fontSerif, fontSize: 17, color: T.dark, margin: '0 0 14px' }}>Emitidos ({issued.length})</h2>
          {!issued.length ? <p style={{ fontSize: 13, color: T.muted }}>Nenhum recibo emitido ainda.</p> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {issued.map(r => (
                <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: `1px solid ${T.nude}`, flexWrap: 'wrap' }}>
                  <div style={{ flex: '1 1 160px' }}>
                    <p style={{ fontWeight: 600, fontSize: 13, color: T.dark, margin: 0 }}>{r.patient_name}</p>
                    <p style={{ fontSize: 11, color: T.muted, margin: 0 }}>R$ {r.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} · {r.period_label} · emitido {r.issued_at ? format(new Date(r.issued_at), 'dd/MM/yyyy') : ''}</p>
                  </div>
                  <button onClick={() => undo(r.id)} disabled={busy === r.id} style={{ background: 'none', border: 'none', color: T.muted, cursor: 'pointer', fontSize: 11, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <RotateCcw size={12} /> Desfazer
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
