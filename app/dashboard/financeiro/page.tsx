'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, FinancialTransaction, PAYMENT_METHOD_LABELS } from '@/lib/supabase'
import { T, GlobalStyles } from '@/lib/ds'
import { ArrowLeft, TrendingUp, TrendingDown, Wallet, Clock } from 'lucide-react'
import { format, subDays } from 'date-fns'
import { ptBR } from 'date-fns/locale'

type Period = '30' | '90' | 'month' | 'all'

export default function Financeiro() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [gated, setGated] = useState(false)
  const [profileName, setProfileName] = useState('')
  const [txs, setTxs] = useState<FinancialTransaction[]>([])
  const [pendingValue, setPendingValue] = useState(0)
  const [period, setPeriod] = useState<Period>('month')

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }

    const { data: profile } = await supabase.from('profiles').select('name,plan,plan_active').eq('id', user.id).single()
    setProfileName(profile?.name || '')
    if (!(profile?.plan === 'premium' && profile?.plan_active)) {
      setGated(true); setLoading(false); return
    }

    const [{ data: t }, { data: appts }] = await Promise.all([
      supabase.from('financial_transactions').select('*').eq('professional_id', user.id).order('occurred_at', { ascending: false }),
      supabase.from('appointments').select('appointment_price,advance_paid,payment_status').eq('professional_id', user.id).neq('status', 'cancelled'),
    ])
    setTxs(t || [])
    setPendingValue((appts || []).reduce((sum, a) => {
      if (a.payment_status === 'pending_advance' || a.payment_status === 'advance_paid') {
        return sum + Math.max((a.appointment_price || 0) - (a.advance_paid || 0), 0)
      }
      return sum
    }, 0))
    setLoading(false)
  }, [router])

  useEffect(() => { load() }, [load])

  if (loading) return (
    <div style={{ minHeight:'100vh', background:T.off, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <div style={{ textAlign:'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-square-dark.png" alt="Organiza+" style={{ height:52, width:'auto', marginBottom:12 }}/>
        <div style={{ width:28, height:28, border:`3px solid ${T.sageP}`, borderTopColor:T.sage, borderRadius:'50%', animation:'spin 0.8s linear infinite', margin:'0 auto' }}/>
      </div>
    </div>
  )

  if (gated) return (
    <div style={{ minHeight:'100vh', background:T.off, fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <div style={{ background:T.white, borderBottom:`1px solid ${T.nude}`, padding:'0 24px' }}>
        <div style={{ maxWidth:1080, margin:'0 auto', height:60, display:'flex', alignItems:'center', gap:16 }}>
          <Link href="/dashboard" style={{ display:'flex', alignItems:'center', gap:6, fontSize:13, color:T.muted, textDecoration:'none', fontWeight:500 }}>
            <ArrowLeft size={15}/> Dashboard
          </Link>
        </div>
      </div>
      <div style={{ maxWidth:480, margin:'80px auto', padding:'0 24px', textAlign:'center' }}>
        <div style={{ fontSize:40, marginBottom:16 }}>💎</div>
        <h1 style={{ fontFamily:T.fontSerif, fontSize:26, color:T.dark, margin:'0 0 10px' }}>Financeiro é um recurso Premium</h1>
        <p style={{ fontSize:14, color:T.muted, marginBottom:24, lineHeight:1.6 }}>
          Assine o plano Premium para controlar receitas, despesas e acompanhar pagamentos dos seus agendamentos.
        </p>
        <Link href="/planos" style={{ display:'inline-block', padding:'13px 28px', background:T.dark, color:T.cream, borderRadius:T.r12, fontSize:14, fontWeight:700, textDecoration:'none' }}>
          Ver planos →
        </Link>
      </div>
    </div>
  )

  const now = new Date()
  const cutoff = period === '30' ? subDays(now, 30) : period === '90' ? subDays(now, 90)
    : period === 'month' ? new Date(now.getFullYear(), now.getMonth(), 1) : null
  const filtered = cutoff ? txs.filter(t => new Date(t.occurred_at + 'T12:00') >= cutoff) : txs

  const receitas = filtered.filter(t => t.type === 'receita').reduce((s,t) => s + t.amount, 0)
  const despesas = filtered.filter(t => t.type === 'despesa').reduce((s,t) => s + t.amount, 0)
  const saldo = receitas - despesas
  const maxVal = Math.max(receitas, despesas, 1)
  const fmt = (v: number) => `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`

  return (
    <div style={{ minHeight:'100vh', background:T.off, fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>

      <div style={{ background:T.white, borderBottom:`1px solid ${T.nude}`, padding:'0 24px', position:'sticky', top:0, zIndex:10 }}>
        <div style={{ maxWidth:1080, margin:'0 auto', height:60, display:'flex', alignItems:'center', gap:16 }}>
          <Link href="/dashboard" style={{ display:'flex', alignItems:'center', gap:6, fontSize:13, color:T.muted, textDecoration:'none', fontWeight:500 }}
            onMouseEnter={e=>e.currentTarget.style.color=T.dark} onMouseLeave={e=>e.currentTarget.style.color=T.muted}>
            <ArrowLeft size={15}/> Dashboard
          </Link>
          <span style={{ color:T.nude, userSelect:'none' }}>|</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-wide-dark.png" alt="Organiza+" style={{ height:32, width:'auto' }}/>
          <span style={{ marginLeft:'auto', fontSize:13, color:T.muted }}>Financeiro · {profileName}</span>
        </div>
      </div>

      <div style={{ maxWidth:1080, margin:'0 auto', padding:'32px 24px 64px' }}>
        <div style={{ display:'flex', alignItems:'flex-end', justifyContent:'space-between', flexWrap:'wrap', gap:12, marginBottom:28 }}>
          <div>
            <h1 style={{ fontFamily:T.fontSerif, fontSize:32, color:T.dark, margin:'0 0 4px' }}>Financeiro</h1>
            <p style={{ fontSize:14, color:T.muted }}>Receitas, despesas e pagamentos</p>
          </div>
          <div style={{ display:'flex', gap:6 }}>
            {([['month','Este mês'],['30','30 dias'],['90','90 dias'],['all','Tudo']] as const).map(([id,label]) => (
              <button key={id} onClick={()=>setPeriod(id)} style={{ padding:'8px 14px', borderRadius:T.r100, border:`1.5px solid ${period===id?T.sage:T.nude}`, background:period===id?T.sageG:T.white, color:period===id?T.sage:T.muted, fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:T.fontSans }}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))', gap:16, marginBottom:24 }}>
          {[
            { icon:<TrendingUp size={18}/>,  label:'Receitas',  value:fmt(receitas), color:T.sage },
            { icon:<TrendingDown size={18}/>,label:'Despesas',  value:fmt(despesas), color:T.red },
            { icon:<Wallet size={18}/>,      label:'Saldo',     value:fmt(saldo),    color:saldo>=0?T.sage:T.red },
            { icon:<Clock size={18}/>,       label:'Pendente',  value:fmt(pendingValue), color:T.amber },
          ].map(c => (
            <div key={c.label} style={{ background:T.white, borderRadius:T.r20, padding:'20px', boxShadow:T.shadowCard }}>
              <div style={{ color:c.color, marginBottom:10 }}>{c.icon}</div>
              <p style={{ fontSize:9, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.08em', margin:0 }}>{c.label}</p>
              <p style={{ fontSize:22, fontWeight:800, color:T.dark, margin:'5px 0 0', lineHeight:1.2 }}>{c.value}</p>
            </div>
          ))}
        </div>

        <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:'22px', marginBottom:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 16px' }}>Receitas x Despesas</h2>
          <div style={{ display:'flex', alignItems:'flex-end', gap:24, height:120 }}>
            {[['Receitas', receitas, T.sage], ['Despesas', despesas, T.red]].map(([label, val, color]: any) => (
              <div key={label} style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', gap:6 }}>
                <div style={{ width:'60%', borderRadius:'6px 6px 0 0', background:color, height:`${Math.max((val/maxVal)*100, val>0?4:0)}%`, minHeight:val>0?4:0, transition:'height 0.3s' }}/>
                <span style={{ fontSize:11, color:T.muted, fontWeight:600 }}>{label}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, padding:'20px 22px 0' }}>Histórico de movimentações</h2>
          {filtered.length === 0 ? (
            <div style={{ padding:'48px 24px', textAlign:'center', color:T.muted }}>
              <p style={{ fontSize:32, marginBottom:8 }}>🧾</p>
              <p style={{ fontSize:13 }}>Nenhuma movimentação no período.</p>
            </div>
          ) : filtered.map(t => (
            <div key={t.id} style={{ display:'flex', alignItems:'center', gap:14, padding:'14px 22px', borderTop:`1px solid ${T.nude}` }}>
              <span style={{ fontSize:20 }}>{t.type === 'receita' ? '💰' : '📤'}</span>
              <div style={{ flex:1, minWidth:0 }}>
                <p style={{ fontSize:13, fontWeight:600, color:T.dark, margin:0 }}>{t.description || (t.type === 'receita' ? 'Receita' : 'Despesa')}</p>
                <p style={{ fontSize:11, color:T.muted, margin:0 }}>
                  {format(new Date(t.occurred_at+'T12:00'), "dd/MM/yyyy", {locale:ptBR})}
                  {t.payment_method && ` · ${PAYMENT_METHOD_LABELS[t.payment_method] || t.payment_method}`}
                </p>
              </div>
              <span style={{ fontSize:14, fontWeight:700, color: t.type === 'receita' ? T.sage : T.red }}>
                {t.type === 'receita' ? '+' : '-'} {fmt(t.amount)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
