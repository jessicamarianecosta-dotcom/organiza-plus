'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, FinancialTransaction, PAYMENT_METHOD_LABELS, FINANCIAL_CATEGORIES, Appointment } from '@/lib/supabase'
import { T, GlobalStyles } from '@/lib/ds'
import { ArrowLeft, TrendingUp, TrendingDown, Wallet, Clock, Plus, X, Trash2 } from 'lucide-react'
import { format, subDays } from 'date-fns'
import { ptBR } from 'date-fns/locale'

type Period = '30' | '90' | 'month' | 'all'

export default function Financeiro() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [gated, setGated] = useState(false)
  const [profileName, setProfileName] = useState('')
  const [userId, setUserId] = useState('')
  const [txs, setTxs] = useState<FinancialTransaction[]>([])
  const [recentAppts, setRecentAppts] = useState<Pick<Appointment,'id'|'client_name'|'appt_date'|'appointment_price'>[]>([])
  const [pendingValue, setPendingValue] = useState(0)
  const [period, setPeriod] = useState<Period>('month')
  const [newTx, setNewTx] = useState<{open:boolean, type:'receita'|'despesa', amount:string, description:string, category:string, payment_method:string, occurred_at:string, appointment_id:string}>(
    { open:false, type:'receita', amount:'', description:'', category:'', payment_method:'pix', occurred_at:new Date().toISOString().slice(0,10), appointment_id:'' }
  )
  const [savingTx, setSavingTx] = useState(false)
  const [txError, setTxError] = useState('')

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }
    setUserId(user.id)

    const { data: profile } = await supabase.from('profiles').select('name,plan,plan_active').eq('id', user.id).single()
    setProfileName(profile?.name || '')
    if (!(profile?.plan === 'premium' && profile?.plan_active)) {
      setGated(true); setLoading(false); return
    }

    const [{ data: t }, { data: appts }] = await Promise.all([
      supabase.from('financial_transactions').select('*').eq('professional_id', user.id).order('occurred_at', { ascending: false }),
      supabase.from('appointments').select('id,client_name,appt_date,appointment_price,advance_paid,payment_status').eq('professional_id', user.id).neq('status', 'cancelled').order('appt_date',{ascending:false}).limit(200),
    ])
    setTxs(t || [])
    setRecentAppts((appts || []).map(a => ({ id:a.id, client_name:a.client_name, appt_date:a.appt_date, appointment_price:a.appointment_price })))
    setPendingValue((appts || []).reduce((sum, a) => {
      if (a.payment_status === 'pending_advance' || a.payment_status === 'advance_paid') {
        return sum + Math.max((a.appointment_price || 0) - (a.advance_paid || 0), 0)
      }
      return sum
    }, 0))
    setLoading(false)
  }, [router])

  useEffect(() => { load() }, [load])

  async function saveNewTx() {
    const amount = parseFloat(newTx.amount.replace(',','.'))
    if (!amount || amount <= 0) { setTxError('Informe um valor válido.'); return }
    setSavingTx(true); setTxError('')
    const { error } = await supabase.from('financial_transactions').insert({
      professional_id: userId,
      type: newTx.type,
      amount,
      description: newTx.description.trim() || null,
      category: newTx.category || null,
      payment_method: newTx.payment_method || null,
      occurred_at: newTx.occurred_at,
      appointment_id: newTx.appointment_id || null,
    })
    setSavingTx(false)
    if (error) { setTxError('Não foi possível salvar. Tente novamente.'); return }
    setNewTx({ open:false, type:'receita', amount:'', description:'', category:'', payment_method:'pix', occurred_at:new Date().toISOString().slice(0,10), appointment_id:'' })
    load()
  }

  async function deleteTx(id: string) {
    await supabase.from('financial_transactions').delete().eq('id', id)
    setTxs(prev => prev.filter(t => t.id !== id))
  }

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
          <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
            {([['month','Este mês'],['30','30 dias'],['90','90 dias'],['all','Tudo']] as const).map(([id,label]) => (
              <button key={id} onClick={()=>setPeriod(id)} style={{ padding:'8px 14px', borderRadius:T.r100, border:`1.5px solid ${period===id?T.sage:T.nude}`, background:period===id?T.sageG:T.white, color:period===id?T.sage:T.muted, fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:T.fontSans }}>
                {label}
              </button>
            ))}
            <button onClick={()=>setNewTx(p=>({...p, open:true}))} style={{ display:'flex', alignItems:'center', gap:6, padding:'8px 16px', borderRadius:T.r100, border:'none', background:T.dark, color:T.cream, fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:T.fontSans }}>
              <Plus size={14}/> Nova movimentação
            </button>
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
                  {t.category && ` · ${t.category}`}
                  {t.payment_method && ` · ${PAYMENT_METHOD_LABELS[t.payment_method] || t.payment_method}`}
                </p>
              </div>
              <span style={{ fontSize:14, fontWeight:700, color: t.type === 'receita' ? T.sage : T.red }}>
                {t.type === 'receita' ? '+' : '-'} {fmt(t.amount)}
              </span>
              <button onClick={()=>deleteTx(t.id)} title="Excluir" style={{ background:'none', border:'none', color:T.muted, cursor:'pointer', padding:4 }}>
                <Trash2 size={14}/>
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* ── Nova movimentação ── */}
      {newTx.open && (
        <div style={{ position:'fixed', inset:0, zIndex:300, background:'rgba(0,0,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', padding:16, backdropFilter:'blur(4px)' }}>
          <div style={{ background:T.white, borderRadius:T.r20, padding:28, width:'100%', maxWidth:440, boxShadow:T.shadowXl }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:18 }}>
              <h2 style={{ fontFamily:T.fontSerif, fontSize:20, color:T.dark, margin:0 }}>Nova movimentação</h2>
              <button onClick={()=>setNewTx(p=>({...p, open:false}))} style={{ background:'none', border:'none', cursor:'pointer', color:T.muted, padding:4 }}><X size={18}/></button>
            </div>

            <div style={{ display:'flex', gap:8, marginBottom:14 }}>
              {(['receita','despesa'] as const).map(ty => (
                <button key={ty} onClick={()=>setNewTx(p=>({...p, type:ty, category:''}))}
                  style={{ flex:1, padding:'10px', borderRadius:T.r12, border:`2px solid ${newTx.type===ty?(ty==='receita'?T.sage:T.red):T.nude}`, background:newTx.type===ty?(ty==='receita'?T.sageG:T.redL):T.white, color:newTx.type===ty?(ty==='receita'?T.sage:T.red):T.muted, fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:T.fontSans }}>
                  {ty==='receita' ? '💰 Receita' : '📤 Despesa'}
                </button>
              ))}
            </div>

            <label style={{ display:'block', fontSize:12, fontWeight:700, color:T.muted, marginBottom:6 }}>Valor (R$)</label>
            <input value={newTx.amount} onChange={e=>setNewTx(p=>({...p, amount:e.target.value}))} placeholder="100,00"
              style={{ width:'100%', padding:'11px 14px', fontSize:14, color:T.dark, background:T.off, border:`1.5px solid ${T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box', marginBottom:12 }}/>

            <label style={{ display:'block', fontSize:12, fontWeight:700, color:T.muted, marginBottom:6 }}>Descrição</label>
            <input value={newTx.description} onChange={e=>setNewTx(p=>({...p, description:e.target.value}))} placeholder="Ex: Consulta avulsa"
              style={{ width:'100%', padding:'11px 14px', fontSize:14, color:T.dark, background:T.off, border:`1.5px solid ${T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box', marginBottom:12 }}/>

            <label style={{ display:'block', fontSize:12, fontWeight:700, color:T.muted, marginBottom:6 }}>Categoria</label>
            <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:12 }}>
              {FINANCIAL_CATEGORIES[newTx.type].map(cat => (
                <button key={cat} type="button" onClick={()=>setNewTx(p=>({...p, category:cat}))}
                  style={{ padding:'6px 11px', borderRadius:T.r100, border:`1.5px solid ${newTx.category===cat?T.sage:T.nude}`, background:newTx.category===cat?T.sageG:T.white, color:newTx.category===cat?T.sage:T.muted, fontSize:11, fontWeight:600, cursor:'pointer', fontFamily:T.fontSans }}>
                  {cat}
                </button>
              ))}
            </div>

            <label style={{ display:'block', fontSize:12, fontWeight:700, color:T.muted, marginBottom:6 }}>Forma de pagamento</label>
            <select value={newTx.payment_method} onChange={e=>setNewTx(p=>({...p, payment_method:e.target.value}))}
              style={{ width:'100%', padding:'11px 14px', fontSize:14, color:T.dark, background:T.off, border:`1.5px solid ${T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box', marginBottom:12 }}>
              {Object.entries(PAYMENT_METHOD_LABELS).map(([k,l]) => <option key={k} value={k}>{l}</option>)}
            </select>

            <label style={{ display:'block', fontSize:12, fontWeight:700, color:T.muted, marginBottom:6 }}>Data</label>
            <input type="date" value={newTx.occurred_at} onChange={e=>setNewTx(p=>({...p, occurred_at:e.target.value}))}
              style={{ width:'100%', padding:'11px 14px', fontSize:14, color:T.dark, background:T.off, border:`1.5px solid ${T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box', marginBottom:12 }}/>

            {newTx.type === 'receita' && (
              <>
                <label style={{ display:'block', fontSize:12, fontWeight:700, color:T.muted, marginBottom:6 }}>Vincular a um agendamento <span style={{ fontWeight:400 }}>(opcional)</span></label>
                <select value={newTx.appointment_id} onChange={e=>setNewTx(p=>({...p, appointment_id:e.target.value}))}
                  style={{ width:'100%', padding:'11px 14px', fontSize:13, color:T.dark, background:T.off, border:`1.5px solid ${T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box', marginBottom:12 }}>
                  <option value="">Nenhum</option>
                  {recentAppts.map(a => (
                    <option key={a.id} value={a.id}>{a.client_name} · {format(new Date(a.appt_date+'T12:00'),'dd/MM/yyyy')}{a.appointment_price ? ` · R$ ${a.appointment_price}` : ''}</option>
                  ))}
                </select>
              </>
            )}

            {txError && <p style={{ fontSize:12, color:T.red, margin:'0 0 12px', fontWeight:500 }}>{txError}</p>}

            <button onClick={saveNewTx} disabled={savingTx} style={{ width:'100%', padding:'13px', fontSize:14, fontWeight:700, color:T.cream, background:T.dark, border:'none', borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans }}>
              {savingTx ? 'Salvando...' : 'Salvar movimentação'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
