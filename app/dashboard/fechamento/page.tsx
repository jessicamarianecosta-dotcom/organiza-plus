'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, Appointment, Profile } from '@/lib/supabase'
import { T, GlobalStyles, Btn } from '@/lib/ds'
import { buildWaLink } from '@/lib/whatsapp'
import { ArrowLeft, MessageCircle, Check } from 'lucide-react'
import { format, subMonths, addMonths, startOfMonth, endOfMonth } from 'date-fns'
import { ptBR } from 'date-fns/locale'

type PatientClose = {
  phone: string
  name: string
  completed: Appointment[]
  faltas: number
  total: number
  allPaid: boolean
}

export default function Fechamento() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [month, setMonth] = useState(() => startOfMonth(subMonths(new Date(), 1)))
  const [appts, setAppts] = useState<Appointment[]>([])
  const [marking, setMarking] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }
    const [{ data: p }, { data: a }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('appointments').select('*').eq('professional_id', user.id)
        .gte('appt_date', format(startOfMonth(month), 'yyyy-MM-dd'))
        .lte('appt_date', format(endOfMonth(month), 'yyyy-MM-dd'))
        .in('status', ['completed', 'no_show']),
    ])
    setProfile(p as Profile)
    setAppts((a || []) as Appointment[])
    setLoading(false)
  }, [router, month])

  useEffect(() => { load() }, [load])

  async function markReceived(group: PatientClose) {
    setMarking(group.phone)
    const ids = group.completed.map(a => a.id)
    const { data: { user } } = await supabase.auth.getUser()
    await Promise.all([
      supabase.from('appointments').update({ payment_status: 'paid_full' }).in('id', ids),
      user ? supabase.from('patients').select('cpf').eq('professional_id', user.id).eq('phone', group.phone).maybeSingle().then(({ data: pat }) =>
        supabase.from('receipts').insert({
          professional_id: user.id, patient_name: group.name, patient_phone: group.phone,
          patient_cpf: pat?.cpf || null, amount: group.total, period_label: monthLabel,
        })
      ) : Promise.resolve(),
    ])
    setAppts(prev => prev.map(a => ids.includes(a.id) ? { ...a, payment_status: 'paid_full' } : a))
    setMarking(null)
  }

  const map = new Map<string, Appointment[]>()
  appts.forEach(a => { if (!map.has(a.client_phone)) map.set(a.client_phone, []); map.get(a.client_phone)!.push(a) })
  const groups: PatientClose[] = Array.from(map.entries()).map(([phone, list]) => {
    const completed = list.filter(a => a.status === 'completed')
    return {
      phone, name: list[0].client_name, completed,
      faltas: list.filter(a => a.status === 'no_show').length,
      total: completed.reduce((s, a) => s + (a.appointment_price || 0), 0),
      allPaid: completed.length > 0 && completed.every(a => a.payment_status === 'paid_full'),
    }
  }).sort((x, y) => x.name.localeCompare(y.name))

  const totalSessions = groups.reduce((s, g) => s + g.completed.length, 0)
  const totalFaltas = groups.reduce((s, g) => s + g.faltas, 0)
  const totalRevenue = groups.reduce((s, g) => s + g.total, 0)
  const totalPending = groups.filter(g => !g.allPaid).reduce((s, g) => s + g.total, 0)
  const monthLabel = format(month, 'MMMM yyyy', { locale: ptBR })

  if (loading) return <div style={{ minHeight: '100vh', background: T.off }} />

  return (
    <div style={{ minHeight: '100vh', background: T.off, fontFamily: T.fontSans }}>
      <GlobalStyles />
      <div style={{ background: T.white, borderBottom: `1px solid ${T.nude}`, padding: '0 24px', position: 'sticky', top: 0, zIndex: 10 }}>
        <div style={{ maxWidth: 960, margin: '0 auto', height: 60, display: 'flex', alignItems: 'center', gap: 16 }}>
          <Link href="/dashboard" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: T.muted, textDecoration: 'none', fontWeight: 500 }}>
            <ArrowLeft size={15} /> Dashboard
          </Link>
        </div>
      </div>

      <div style={{ maxWidth: 960, margin: '0 auto', padding: '32px 24px 64px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
          <h1 style={{ fontFamily: T.fontSerif, fontSize: 26, color: T.dark, margin: 0, textTransform: 'capitalize' }}>Fechamento — {monthLabel}</h1>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => setMonth(m => startOfMonth(subMonths(m, 1)))} style={{ background: T.white, border: `1px solid ${T.nude}`, borderRadius: T.r10, padding: '6px 12px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>← Mês anterior</button>
            <button onClick={() => setMonth(m => startOfMonth(addMonths(m, 1)))} style={{ background: T.white, border: `1px solid ${T.nude}`, borderRadius: T.r10, padding: '6px 12px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Mês seguinte →</button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 12, marginBottom: 24 }}>
          {[
            { label: 'Sessões feitas', value: totalSessions },
            { label: 'Faltas', value: totalFaltas },
            { label: 'Total do mês', value: `R$ ${totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` },
            { label: 'Falta receber', value: `R$ ${totalPending.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` },
          ].map(c => (
            <div key={c.label} style={{ background: T.white, borderRadius: T.r16, boxShadow: T.shadowCard, padding: '14px 16px' }}>
              <p style={{ fontFamily: T.fontSerif, fontSize: 22, color: T.dark, margin: '0 0 2px' }}>{c.value}</p>
              <p style={{ fontSize: 11, color: T.muted, margin: 0, fontWeight: 600 }}>{c.label}</p>
            </div>
          ))}
        </div>

        <div style={{ background: T.white, borderRadius: T.r20, boxShadow: T.shadowCard, overflow: 'hidden' }}>
          {!groups.length ? (
            <div style={{ padding: '64px', textAlign: 'center', color: T.muted }}>Nenhuma sessão feita ou falta registrada neste mês.</div>
          ) : groups.map(g => {
            const daysLabel = g.completed.map(a => format(new Date(a.appt_date + 'T12:00'), 'dd/MM')).join(', ')
            return (
              <div key={g.phone} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 20px', borderBottom: `1px solid ${T.nude}`, flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 160px', minWidth: 140 }}>
                  <p style={{ fontWeight: 700, fontSize: 14, color: T.dark, margin: 0 }}>{g.name}</p>
                  <p style={{ fontSize: 12, color: T.muted, margin: 0 }}>
                    {g.completed.length} sessão{g.completed.length !== 1 ? 'ões' : ''}
                    {g.faltas > 0 && <span style={{ color: T.red }}> · {g.faltas} falta{g.faltas !== 1 ? 's' : ''}</span>}
                  </p>
                </div>
                <p style={{ fontWeight: 700, fontSize: 15, color: T.dark, margin: 0, minWidth: 90 }}>R$ {g.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                {g.allPaid ? (
                  <span style={{ background: T.sageG, color: T.sage, border: `1px solid ${T.sageP}`, fontSize: 11, fontWeight: 700, padding: '5px 12px', borderRadius: T.r100 }}>Recebido</span>
                ) : (
                  <>
                    <button onClick={() => window.open(buildWaLink(g.phone, 'monthly_charge', {
                      client_name: g.name, month_label: monthLabel, sessions_count: g.completed.length, days_label: daysLabel,
                      price: `R$ ${g.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
                      pix_copia_cola: profile?.pix_key || undefined,
                    }), '_blank')} style={{ background: T.whatsapp, color: 'white', border: 'none', borderRadius: T.r100, padding: '7px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}>
                      <MessageCircle size={13} /> Cobrar
                    </button>
                    <Btn size="sm" variant="outline" loading={marking === g.phone} onClick={() => markReceived(g)}>
                      <Check size={13} /> Recebi
                    </Btn>
                  </>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
