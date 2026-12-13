'use client'
import { useState, useEffect, useCallback, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { supabase, getUserSafe, withTimeout, Profile, Appointment, Testimonial, PAYMENT_METHOD_LABELS } from '@/lib/supabase'
import { PALETTE_GROUPS } from '@/lib/palettes'
import { FONT_OPTIONS } from '@/lib/fonts'
import { T, GlobalStyles, Btn, Badge, Input, Alert, ProgressBar } from '@/lib/ds'
import DynamicSpecialties from '@/lib/DynamicSpecialties'
import PhotoCropper from '@/lib/PhotoCropper'
import { AgendaBlocksSection, AgendaBlock } from '@/lib/ScheduleConfig'
import { buildWaLink } from '@/lib/whatsapp'
import { buildPixPayload } from '@/lib/pix'
import type { WaMessageType, WaData } from '@/lib/whatsapp'
import { LayoutDashboard, Calendar, Users, Clock, Settings, Globe, LogOut, TrendingUp, CreditCard, ExternalLink, CheckCircle, XCircle, X, Menu, ChevronRight, ChevronDown, Bell, MessageCircle, Wallet } from 'lucide-react'

const DAYS = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb']

type Tab = 'dashboard'|'agenda'|'clientes'|'horarios'|'perfil'

const NAV_ITEMS: [Tab, string, any][] = [
  ['dashboard', 'Dashboard', LayoutDashboard],
  ['agenda',    'Agenda',    Calendar],
  ['clientes',  'Clientes',  Users],
  ['horarios',  'Horários',  Clock],
  ['perfil',    'Meu perfil',Settings],
]

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg:string, color:string, label:string }> = {
    pending:   { bg:'rgba(217,119,6,0.1)',  color:T.amber, label:'Pendente' },
    confirmed: { bg:T.sageG,                color:T.sage,  label:'Confirmado' },
    cancelled: { bg:T.redL,                 color:T.red,   label:'Cancelado' },
    completed: { bg:T.blueL,                color:T.blue,  label:'Concluído' },
  }
  const s = map[status] || map.pending
  return (
    <span style={{ fontSize:10, fontWeight:700, padding:'3px 9px', borderRadius:T.r100, background:s.bg, color:s.color, whiteSpace:'nowrap' }}>
      {s.label}
    </span>
  )
}

function greeting(name: string | null | undefined): string {
  const h = new Date().getHours()
  const base = h >= 5 && h < 12 ? '🌞 Bom dia' : h < 18 ? '☀️ Boa tarde' : '🌙 Boa noite'
  return name ? `${base}, ${name}!` : 'Olá! 👋'
}

function DashboardContent() {
  const router = useRouter()
  const params = useSearchParams()
  const [profile, setProfile] = useState<Profile|null>(null)
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [hasSchedule, setHasSchedule] = useState(false)
  const [notifErrors, setNotifErrors] = useState<Record<string, string>>({})
  const [confirmModal, setConfirmModal] = useState<Appointment|null>(null)
  const [confirmType, setConfirmType] = useState<'presencial'|'online'>('presencial')
  const [meetingLink, setMeetingLink] = useState('')
  const [mlError, setMlError] = useState('')
  const [cancelModal, setCancelModal] = useState<Appointment|null>(null)
  const [editingLink, setEditingLink] = useState<{id:string,value:string}|null>(null)
  const [paymentModal, setPaymentModal] = useState<{appt:Appointment, kind:'advance'|'balance'}|null>(null)
  const [paymentSaving, setPaymentSaving] = useState(false)
  const [chargeOn, setChargeOn] = useState(false)
  const [chargeMode, setChargeMode] = useState<'percent'|'fixed'|'full'>('percent')
  const [chargeValue, setChargeValue] = useState('')
  const [chargeMethods, setChargeMethods] = useState<string[]>(['pix'])

  const load = useCallback(async () => {
    try {
      const { user } = await getUserSafe()
      if (!user) { router.push('/login'); return }
      const { data: p } = await withTimeout(
        supabase.from('profiles').select('*').eq('id', user.id).single()
      )
      if (!p) { router.push('/onboarding'); return }
      if (!p.onboarding_done) { router.push('/onboarding'); return }
      setProfile(p)
      const [{ data: a }, { count: schedCount }] = await Promise.all([
        supabase.from('appointments').select('*').eq('professional_id', user.id).order('appt_date',{ascending:true}).order('appt_time',{ascending:true}).limit(100),
        supabase.from('availability').select('*', { count:'exact', head:true }).eq('professional_id', user.id).eq('active', true),
      ])
      setAppointments(a || [])
      setHasSchedule((schedCount || 0) > 0)
      setLoading(false)
      if (params.get('payment') === 'success') setToast('🎉 Pagamento confirmado! Plano ativado.')
    } catch {
      router.push('/login')
    }
  }, [router, params])

  useEffect(() => { load() }, [load])

  function openWa(phone: string, type: WaMessageType, data: WaData) {
    window.open(buildWaLink(phone, type, data), '_blank')
  }

  async function updateStatus(id: string, status: string, mLink?: string, modalityOverride?: string, sendWa?: boolean, billing?: { amount: number, methodsLabel?: string, pixCopiaCola?: string }) {
    const updates: Record<string, unknown> = { status }
    if (status === 'confirmed') {
      updates.confirmed_at = new Date().toISOString()
      if (mLink) updates.meeting_link = mLink
    }
    await supabase.from('appointments').update(updates).eq('id', id)
    setAppointments(prev => prev.map(a => a.id===id ? {...a, status: status as any, ...(mLink ? {meeting_link: mLink} : {})} : a))

    if (status === 'confirmed') {
      const appt = appointments.find(a => a.id === id)
      if (!appt || !profile) return

      const modality = modalityOverride
        || (appt.appointment_type === 'online' ? 'Online'
        : appt.appointment_type === 'presencial' ? 'Presencial'
        : profile.online && !profile.in_person ? 'Online'
        : !profile.online && profile.in_person ? 'Presencial' : undefined)
      const fmtApptPrice = appt.appointment_price ? `R$ ${appt.appointment_price.toLocaleString('pt-BR',{minimumFractionDigits:2})}` : undefined

      const errors: string[] = []

      if (appt.client_email) {
        const emailPayload: Record<string, unknown> = {
          type: 'appointment_confirmed',
          to: appt.client_email,
          appointment_id: id,
          professional_id: profile.id,
          client: appt.client_name,
          professional: profile.name,
          date: appt.appt_date,
          time: appt.appt_time.slice(0,5),
          modality,
          price: fmtApptPrice,
        }
        if (modality === 'Online' && mLink) emailPayload.meeting_link = mLink
        if (modality === 'Presencial') {
          if (profile.clinic_name) emailPayload.clinic_name = profile.clinic_name
          if (profile.clinic_address) emailPayload.clinic_address = profile.clinic_address
          if (profile.clinic_maps_link) emailPayload.clinic_maps_link = profile.clinic_maps_link
        }
        const emailRes = await fetch('/api/email', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(emailPayload) })
        const emailData = await emailRes.json()
        if (!emailData.ok) errors.push(`E-mail: ${emailData.error || 'falha'}`)
      }

      if (errors.length > 0) {
        setNotifErrors(prev => ({ ...prev, [id]: errors.join(' · ') }))
      } else {
        setNotifErrors(prev => { const n = {...prev}; delete n[id]; return n })
        setToast('✅ Consulta confirmada! Paciente notificado por e-mail.')
      }

      // Cobrança é uma escolha explícita no momento da confirmação (modal), não automática.
      if (billing && billing.amount > 0) {
        await supabase.from('appointments').update({ advance_requested: billing.amount, payment_status: 'pending_advance' }).eq('id', id)
        setAppointments(prev => prev.map(a => a.id===id ? {...a, advance_requested: billing.amount, payment_status:'pending_advance'} : a))
        if (sendWa && profile.whatsapp && appt.client_phone) {
          openWa(appt.client_phone, 'confirmed_with_charge', {
            client_name: appt.client_name,
            professional_name: profile.name,
            appt_date: format(new Date(appt.appt_date+'T12:00'), "dd/MM/yyyy", {locale:ptBR}),
            appt_time: appt.appt_time.slice(0,5),
            modality,
            price: fmtApptPrice,
            meeting_link: modality === 'Online' ? (mLink || undefined) : undefined,
            clinic_name: modality === 'Presencial' ? (profile.clinic_name || undefined) : undefined,
            address: modality === 'Presencial' ? (profile.clinic_address || undefined) : undefined,
            advance_value: `R$ ${billing.amount.toLocaleString('pt-BR',{minimumFractionDigits:2})}`,
            payment_methods_label: billing.methodsLabel,
            pix_copia_cola: billing.pixCopiaCola,
          })
        }
      } else if (sendWa && profile.whatsapp && appt.client_phone) {
        openWa(appt.client_phone, 'confirmed', {
          client_name: appt.client_name,
          professional_name: profile.name,
          appt_date: format(new Date(appt.appt_date+'T12:00'), "dd/MM/yyyy", {locale:ptBR}),
          appt_time: appt.appt_time.slice(0,5),
          modality,
          price: fmtApptPrice,
          meeting_link: modality === 'Online' ? (mLink || undefined) : undefined,
          clinic_name: modality === 'Presencial' ? (profile.clinic_name || undefined) : undefined,
          address: modality === 'Presencial' ? (profile.clinic_address || undefined) : undefined,
          maps_link: modality === 'Presencial' ? (profile.clinic_maps_link || undefined) : undefined,
        })
      }
    }

    if (status === 'cancelled') {
      const appt = appointments.find(a => a.id === id)
      if (!appt || !profile) return
      const modality = appt.appointment_type === 'online' ? 'Online' : appt.appointment_type === 'presencial' ? 'Presencial' : undefined
      if (appt.client_email) {
        await fetch('/api/email', { method:'POST', headers:{'Content-Type':'application/json'},
          body: JSON.stringify({ type:'appointment_cancelled', to:appt.client_email, appointment_id:id, professional_id:profile.id, client:appt.client_name, professional:profile.name, date:appt.appt_date, time:appt.appt_time.slice(0,5), modality })
        })
      }
      setToast('🚫 Agendamento cancelado.')
      if (sendWa && profile.whatsapp && appt.client_phone) {
        openWa(appt.client_phone, 'cancelled', {
          client_name: appt.client_name,
          professional_name: profile.name,
          appt_date: format(new Date(appt.appt_date+'T12:00'), "dd/MM/yyyy", {locale:ptBR}),
          appt_time: appt.appt_time.slice(0,5),
        })
      }
    }
  }

  async function updateMeetingLink(id: string, link: string) {
    await supabase.from('appointments').update({ meeting_link: link }).eq('id', id)
    setAppointments(prev => prev.map(a => a.id === id ? {...a, meeting_link: link} : a))
    setEditingLink(null)
    const appt = appointments.find(a => a.id === id)
    if (!appt || !profile) return
    if (appt.client_email) {
      await fetch('/api/email', { method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ type:'meeting_link_updated', to:appt.client_email, appointment_id:id, professional_id:profile.id, client:appt.client_name, professional:profile.name, date:appt.appt_date, time:appt.appt_time.slice(0,5), meeting_link:link })
      })
    }
    if (profile.whatsapp && appt.client_phone) {
      openWa(appt.client_phone, 'link_updated', {
        client_name: appt.client_name,
        professional_name: profile.name,
        appt_date: format(new Date(appt.appt_date+'T12:00'), "dd/MM/yyyy", {locale:ptBR}),
        appt_time: appt.appt_time.slice(0,5),
        meeting_link: link,
      })
    }
    setToast('🔗 Link atualizado! WhatsApp aberto para notificar o paciente.')
  }

  async function confirmPayment(method: string) {
    if (!paymentModal || !profile) return
    setPaymentSaving(true)
    const { appt, kind } = paymentModal
    const { data, error } = await supabase.rpc('confirm_appointment_payment', {
      p_appointment_id: appt.id, p_kind: kind, p_method: method, p_amount: null,
    })
    setPaymentSaving(false)
    if (error) { setToast(`❌ ${error.message || 'Não foi possível registrar o pagamento.'}`); return }
    setPaymentModal(null)
    setAppointments(prev => prev.map(a => a.id===appt.id ? { ...a, ...data } : a))
    setToast('💰 Pagamento registrado no financeiro!')
    if (profile.whatsapp && appt.client_phone) {
      const paidNow = (data?.advance_paid ?? 0) - (appt.advance_paid ?? 0)
      const balance = data?.payment_status === 'paid_full' ? undefined : `R$ ${((appt.appointment_price||0) - (data?.advance_paid ?? 0)).toLocaleString('pt-BR',{minimumFractionDigits:2})}`
      openWa(appt.client_phone, 'payment_received', {
        client_name: appt.client_name, professional_name: profile.name,
        advance_value: `R$ ${paidNow.toLocaleString('pt-BR',{minimumFractionDigits:2})}`,
        balance_value: balance,
      })
      if (data?.payment_status === 'paid_full') {
        openWa(appt.client_phone, 'confirmed', {
          client_name: appt.client_name, professional_name: profile.name,
          appt_date: format(new Date(appt.appt_date+'T12:00'), "dd/MM/yyyy", {locale:ptBR}),
          appt_time: appt.appt_time.slice(0,5),
          meeting_link: appt.meeting_link || undefined,
          clinic_name: profile.clinic_name || undefined,
          address: profile.clinic_address || undefined,
          maps_link: profile.clinic_maps_link || undefined,
        })
      }
    }
  }

  function onClickConfirm(a: Appointment) {
    const type = a.appointment_type === 'online' ? 'online'
      : a.appointment_type === 'presencial' ? 'presencial'
      : profile?.online && !profile?.in_person ? 'online'
      : 'presencial'
    setConfirmModal(a)
    setConfirmType(type as 'presencial'|'online')
    setMeetingLink(a.meeting_link || '')
    setMlError('')
    const hasBillable = profile?.plan === 'premium' && !!a.appointment_price && a.payment_status === 'none'
    const defaultPolicy = profile?.advance_policy && profile.advance_policy !== 'none' ? profile.advance_policy : 'percent'
    setChargeOn(!!hasBillable && profile?.advance_policy !== 'none')
    setChargeMode(defaultPolicy as 'percent'|'fixed'|'full')
    setChargeValue(
      defaultPolicy === 'fixed' ? String(profile?.advance_fixed_value ?? '').replace('.',',')
      : defaultPolicy === 'percent' ? String(profile?.advance_percent ?? '50') : ''
    )
    setChargeMethods(['pix'])
  }

  function computeChargeAmount(appt: Appointment): number {
    const price = appt.appointment_price || 0
    if (chargeMode === 'full') return price
    if (chargeMode === 'fixed') return Math.min(parseFloat(chargeValue.replace(',','.')) || 0, price)
    if (chargeMode === 'percent') return Math.round(price * ((parseFloat(chargeValue) || 0) / 100) * 100) / 100
    return 0
  }

  function onClickCancel(a: Appointment) {
    setCancelModal(a)
  }

  async function retryNotification(id: string) {
    setNotifErrors(prev => { const n = {...prev}; delete n[id]; return n })
    const appt = appointments.find(a => a.id === id)
    await updateStatus(id, 'confirmed', appt?.meeting_link || undefined)
  }

  async function logout() { await supabase.auth.signOut(); router.push('/') }

  if (loading) return (
    <div style={{ minHeight:'100vh', background:T.off, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <div style={{ textAlign:'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-square-dark.png" alt="Organiza+" style={{ height:60, width:'auto', marginBottom:12 }}/>
        <div style={{ width:32, height:32, border:`3px solid ${T.sageP}`, borderTopColor:T.sage, borderRadius:'50%', animation:'spin 0.8s linear infinite', margin:'0 auto' }}/>
      </div>
    </div>
  )

  const now = new Date()
  const today = now.toISOString().split('T')[0]
  const todayAppts = appointments.filter(a => a.appt_date === today)
  const pending = appointments.filter(a => a.status === 'pending')
  const totalClients = new Set(appointments.map(a => a.client_phone)).size

  const nowTimeStr = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`
  const nextAppt = appointments.find(a => a.status !== 'cancelled' && (a.appt_date > today || (a.appt_date === today && a.appt_time > nowTimeStr)))

  const nonCancelled = appointments.filter(a => a.status !== 'cancelled')
  const confirmed = appointments.filter(a => a.status === 'confirmed' || a.status === 'completed')
  const confirmRate = nonCancelled.length > 0 ? Math.round(confirmed.length / nonCancelled.length * 100) : 0

  const thisMonthStr = `${today.slice(0,7)}`
  const prevPhones = new Set(appointments.filter(a => !a.appt_date.startsWith(thisMonthStr)).map(a => a.client_phone))
  const newPatientsMonth = new Set(appointments.filter(a => a.appt_date.startsWith(thisMonthStr) && !prevPhones.has(a.client_phone)).map(a => a.client_phone)).size

  const in7Str = new Date(now.getTime() + 7*24*60*60*1000).toISOString().split('T')[0]
  const upcomingAppts = appointments.filter(a => a.appt_date > today && a.appt_date <= in7Str && a.status !== 'cancelled')

  const profileChecks = [
    { label:'Foto de perfil',          done:!!profile?.photo_url },
    { label:'WhatsApp',                done:!!profile?.whatsapp },
    { label:'Horários configurados',   done:hasSchedule },
    { label:'Especialidades',          done:(profile?.specialties||[]).length > 0 },
    { label:'Biografia',               done:!!profile?.bio },
    { label:'Instagram',               done:!!profile?.instagram },
  ]
  const completionPct = Math.round(profileChecks.filter(c=>c.done).length / profileChecks.length * 100)

  const alerts: string[] = []
  if (pending.length > 0) alerts.push(`${pending.length} agendamento${pending.length>1?'s':''} aguardando confirmação`)
  if (!profile?.bio) alerts.push('Complete sua biografia para atrair mais pacientes')
  if (!profile?.photo_url) alerts.push('Adicione uma foto de perfil ao seu cadastro')
  if (!hasSchedule) alerts.push('Configure seus horários de atendimento')

  const sidebarW = 224

  return (
    <div style={{ minHeight:'100vh', background:T.off, fontFamily:T.fontSans, color:T.dark }}>
      <GlobalStyles/>
      {/* ── Confirmation modal ── */}
      {confirmModal && (
        <div style={{ position:'fixed', inset:0, zIndex:300, background:'rgba(0,0,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', padding:16, backdropFilter:'blur(4px)' }}>
          <div style={{ background:T.white, borderRadius:T.r20, padding:28, width:'100%', maxWidth:480, boxShadow:T.shadowXl }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:20 }}>
              <div>
                <h2 style={{ fontFamily:T.fontSerif, fontSize:20, color:T.dark, margin:0 }}>Confirmar agendamento</h2>
                <p style={{ fontSize:13, color:T.muted, margin:'4px 0 0' }}>{confirmModal.client_name}</p>
              </div>
              <button onClick={()=>setConfirmModal(null)} style={{ background:'none', border:'none', cursor:'pointer', color:T.muted, padding:4 }}><X size={18}/></button>
            </div>

            {/* Appointment summary */}
            <div style={{ background:T.off, borderRadius:T.r14, padding:'14px 16px', marginBottom:20, display:'flex', flexDirection:'column', gap:6 }}>
              <div style={{ display:'flex', gap:10 }}>
                <span style={{ fontSize:13, color:T.muted, minWidth:70 }}>Paciente</span>
                <span style={{ fontSize:13, fontWeight:600, color:T.dark }}>{confirmModal.client_name}</span>
              </div>
              <div style={{ display:'flex', gap:10 }}>
                <span style={{ fontSize:13, color:T.muted, minWidth:70 }}>Data</span>
                <span style={{ fontSize:13, fontWeight:600, color:T.dark }}>{format(new Date(confirmModal.appt_date+'T12:00'), "dd/MM/yyyy", {locale:ptBR})}</span>
              </div>
              <div style={{ display:'flex', gap:10 }}>
                <span style={{ fontSize:13, color:T.muted, minWidth:70 }}>Horário</span>
                <span style={{ fontSize:13, fontWeight:600, color:T.dark }}>{confirmModal.appt_time.slice(0,5)}</span>
              </div>
            </div>

            {/* Type selector */}
            <div style={{ marginBottom:18 }}>
              <p style={{ fontSize:12, fontWeight:700, color:T.muted, margin:'0 0 8px', textTransform:'uppercase', letterSpacing:'0.06em' }}>Tipo de atendimento</p>
              <div style={{ display:'flex', gap:10 }}>
                {(['presencial','online'] as const).map(t => (
                  <button key={t} onClick={()=>{setConfirmType(t);setMlError('')}}
                    style={{ flex:1, padding:'10px 14px', borderRadius:T.r12, border:`2px solid ${confirmType===t?T.sage:T.nude}`, background:confirmType===t?T.sageG:T.white, color:confirmType===t?T.sage:T.muted, fontSize:13, fontWeight:600, cursor:'pointer', fontFamily:T.fontSans, transition:'all 0.15s' }}>
                    {t === 'presencial' ? '📍 Presencial' : '💻 Online'}
                  </button>
                ))}
              </div>
            </div>

            {/* Presencial: show address */}
            {confirmType === 'presencial' && (
              <div style={{ background:T.sageG, borderRadius:T.r12, padding:'12px 14px', marginBottom:18, border:`1px solid ${T.sageP}` }}>
                <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 4px' }}>📍 Local</p>
                {profile?.clinic_name && <p style={{ fontSize:13, color:T.dark, margin:0, fontWeight:600 }}>{profile.clinic_name}</p>}
                {profile?.clinic_address
                  ? <p style={{ fontSize:13, color:T.dark, margin:0 }}>{profile.clinic_address}</p>
                  : <p style={{ fontSize:12, color:T.muted, margin:0, fontStyle:'italic' }}>Endereço não cadastrado — adicione em Meu perfil → Modalidades</p>}
              </div>
            )}

            {/* Online: meeting link */}
            {confirmType === 'online' && (
              <div style={{ marginBottom:18 }}>
                <label style={{ display:'block', fontSize:13, fontWeight:700, color:T.dark, marginBottom:8 }}>Link da reunião <span style={{ fontSize:11, color:T.muted, fontWeight:400 }}>(opcional)</span></label>
                <input
                  value={meetingLink}
                  onChange={e=>{setMeetingLink(e.target.value);setMlError('')}}
                  placeholder="https://meet.google.com/abc-defg-hij"
                  style={{ width:'100%', padding:'12px 16px', fontSize:14, color:T.dark, background:T.off, border:`2px solid ${mlError?T.red:T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box' }}
                  onFocus={e=>e.target.style.borderColor=mlError?T.red:T.sage}
                  onBlur={e=>e.target.style.borderColor=mlError?T.red:T.nude}
                />
                {mlError && <p style={{ fontSize:12, color:T.red, margin:'6px 0 0', fontWeight:500 }}>{mlError}</p>}
              </div>
            )}

            {/* Cobrança junto com a confirmação (Premium) */}
            {profile?.plan === 'premium' && !!confirmModal.appointment_price && confirmModal.payment_status === 'none' && (
              <div style={{ background:T.off, border:`1px solid ${T.nude}`, borderRadius:T.r14, padding:'14px 16px', marginBottom:18 }}>
                <label style={{ display:'flex', alignItems:'center', gap:8, fontSize:13, fontWeight:700, color:T.dark, cursor:'pointer', marginBottom: chargeOn?12:0 }}>
                  <input type="checkbox" checked={chargeOn} onChange={e=>setChargeOn(e.target.checked)} style={{ width:16, height:16 }}/>
                  💸 Incluir cobrança junto com a confirmação
                </label>
                {chargeOn && (
                  <>
                    <div style={{ display:'flex', gap:8, marginBottom:10 }}>
                      {([['percent','%'],['fixed','R$'],['full','Integral']] as const).map(([m,l]) => (
                        <button key={m} type="button" onClick={()=>setChargeMode(m)}
                          style={{ flex:1, padding:'8px 6px', borderRadius:T.r10, border:`1.5px solid ${chargeMode===m?T.sage:T.nude}`, background:chargeMode===m?T.sageG:T.white, color:chargeMode===m?T.sage:T.muted, fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:T.fontSans }}>
                          {l}
                        </button>
                      ))}
                    </div>
                    {chargeMode !== 'full' && (
                      <input value={chargeValue} onChange={e=>setChargeValue(e.target.value)}
                        placeholder={chargeMode==='percent' ? '50' : '100,00'}
                        style={{ width:'100%', padding:'10px 14px', fontSize:13, color:T.dark, background:T.white, border:`1.5px solid ${T.nude}`, borderRadius:T.r10, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box', marginBottom:10 }}/>
                    )}
                    <p style={{ fontSize:12, color:T.sage, fontWeight:700, margin:'0 0 10px' }}>
                      Valor a cobrar: R$ {computeChargeAmount(confirmModal).toLocaleString('pt-BR',{minimumFractionDigits:2})}
                    </p>
                    <p style={{ fontSize:11, fontWeight:700, color:T.muted, margin:'0 0 6px', textTransform:'uppercase', letterSpacing:'0.05em' }}>Formas de pagamento aceitas</p>
                    <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom: chargeMethods.includes('pix') ? 12 : 0 }}>
                      {Object.entries(PAYMENT_METHOD_LABELS).map(([k,label]) => (
                        <button key={k} type="button" onClick={()=>setChargeMethods(p => p.includes(k) ? p.filter(x=>x!==k) : [...p,k])}
                          style={{ padding:'6px 11px', borderRadius:T.r100, border:`1.5px solid ${chargeMethods.includes(k)?T.sage:T.nude}`, background:chargeMethods.includes(k)?T.sageG:T.white, color:chargeMethods.includes(k)?T.sage:T.muted, fontSize:11, fontWeight:600, cursor:'pointer', fontFamily:T.fontSans }}>
                          {label}
                        </button>
                      ))}
                    </div>
                    {chargeMethods.includes('pix') && (
                      profile?.pix_key ? (
                        <PixCharge pixKey={profile.pix_key} merchantName={profile.name} amount={computeChargeAmount(confirmModal)}/>
                      ) : (
                        <p style={{ fontSize:12, color:T.amber, margin:0 }}>Cadastre sua chave Pix em Meu perfil → Política de Cobrança para gerar o Copia e Cola e QR Code.</p>
                      )
                    )}
                  </>
                )}
              </div>
            )}

            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {profile?.whatsapp && (
                <button onClick={async()=>{
                  const id = confirmModal.id; const mLink = confirmType==='online' ? meetingLink.trim()||undefined : undefined
                  const amt = chargeOn ? computeChargeAmount(confirmModal) : 0
                  const methodsLabel = chargeMethods.map(m=>PAYMENT_METHOD_LABELS[m]).join(', ')
                  const pixCopiaCola = chargeOn && chargeMethods.includes('pix') && profile?.pix_key
                    ? buildPixPayload({ pixKey: profile.pix_key, merchantName: profile.name, amount: amt }) : undefined
                  setConfirmModal(null)
                  await updateStatus(id, 'confirmed', mLink, confirmType==='online'?'Online':'Presencial', true,
                    chargeOn && amt > 0 ? { amount: amt, methodsLabel, pixCopiaCola } : undefined)
                }} style={{ padding:14, fontSize:14, fontWeight:700, color:T.cream, background:T.sage, border:'none', borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans, display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
                  <MessageCircle size={16}/> {chargeOn ? 'Confirmar + cobrança no WhatsApp' : 'Confirmar e enviar WhatsApp'}
                </button>
              )}
              <button onClick={async()=>{
                const id = confirmModal.id; const mLink = confirmType==='online' ? meetingLink.trim()||undefined : undefined
                setConfirmModal(null)
                await updateStatus(id, 'confirmed', mLink, confirmType==='online'?'Online':'Presencial', false)
              }} style={{ padding:13, fontSize:14, fontWeight:600, color:T.dark, background:T.off, border:`1.5px solid ${T.nude}`, borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans }}>
                ✅ Confirmar sem WhatsApp
              </button>
              <button onClick={()=>setConfirmModal(null)} style={{ padding:11, fontSize:13, fontWeight:500, color:T.muted, background:'none', border:'none', borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans }}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Cancel modal ── */}
      {cancelModal && (
        <div style={{ position:'fixed', inset:0, zIndex:300, background:'rgba(0,0,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', padding:16, backdropFilter:'blur(4px)' }}>
          <div style={{ background:T.white, borderRadius:T.r20, padding:28, width:'100%', maxWidth:420, boxShadow:T.shadowXl }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:16 }}>
              <h2 style={{ fontFamily:T.fontSerif, fontSize:20, color:T.dark, margin:0 }}>Cancelar agendamento</h2>
              <button onClick={()=>setCancelModal(null)} style={{ background:'none', border:'none', cursor:'pointer', color:T.muted, padding:4 }}><X size={18}/></button>
            </div>
            <div style={{ background:T.redL, borderRadius:T.r12, padding:'12px 14px', marginBottom:20 }}>
              <p style={{ fontSize:13, color:T.red, margin:0, fontWeight:500 }}>
                Cancelar a consulta de <strong>{cancelModal.client_name}</strong> em {format(new Date(cancelModal.appt_date+'T12:00'), "dd/MM/yyyy", {locale:ptBR})} às {cancelModal.appt_time.slice(0,5)}?
              </p>
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {profile?.whatsapp && (
                <button onClick={async()=>{
                  const id = cancelModal.id; setCancelModal(null)
                  await updateStatus(id, 'cancelled', undefined, undefined, true)
                }} style={{ padding:13, fontSize:14, fontWeight:700, color:T.cream, background:T.red, border:'none', borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans, display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}>
                  <MessageCircle size={16}/> Cancelar e avisar no WhatsApp
                </button>
              )}
              <button onClick={async()=>{
                const id = cancelModal.id; setCancelModal(null)
                await updateStatus(id, 'cancelled', undefined, undefined, false)
              }} style={{ padding:12, fontSize:13, fontWeight:600, color:T.red, background:T.redL, border:`1.5px solid rgba(239,68,68,0.2)`, borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans }}>
                Cancelar sem WhatsApp
              </button>
              <button onClick={()=>setCancelModal(null)} style={{ padding:10, fontSize:13, fontWeight:500, color:T.muted, background:'none', border:'none', borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans }}>
                Não cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Payment confirmation modal ── */}
      {paymentModal && (
        <div style={{ position:'fixed', inset:0, zIndex:300, background:'rgba(0,0,0,0.55)', display:'flex', alignItems:'center', justifyContent:'center', padding:16, backdropFilter:'blur(4px)' }}>
          <div style={{ background:T.white, borderRadius:T.r20, padding:28, width:'100%', maxWidth:420, boxShadow:T.shadowXl }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:16 }}>
              <div>
                <h2 style={{ fontFamily:T.fontSerif, fontSize:20, color:T.dark, margin:0 }}>Marcar pagamento recebido</h2>
                <p style={{ fontSize:13, color:T.muted, margin:'4px 0 0' }}>{paymentModal.appt.client_name}</p>
              </div>
              <button onClick={()=>setPaymentModal(null)} style={{ background:'none', border:'none', cursor:'pointer', color:T.muted, padding:4 }}><X size={18}/></button>
            </div>
            <div style={{ background:T.sageG, borderRadius:T.r12, padding:'12px 14px', marginBottom:18, border:`1px solid ${T.sageP}` }}>
              <p style={{ fontSize:13, color:T.dark, margin:0, fontWeight:600 }}>
                Confirmar recebimento de {paymentModal.kind==='advance'
                  ? `R$ ${(paymentModal.appt.advance_requested||0).toLocaleString('pt-BR',{minimumFractionDigits:2})} (adiantamento)`
                  : `R$ ${((paymentModal.appt.appointment_price||0)-(paymentModal.appt.advance_paid||0)).toLocaleString('pt-BR',{minimumFractionDigits:2})} (saldo restante)`}?
              </p>
              <p style={{ fontSize:12, color:T.sage, margin:'4px 0 0' }}>Isso lança o valor no Financeiro automaticamente.</p>
            </div>
            <p style={{ fontSize:12, fontWeight:700, color:T.muted, margin:'0 0 8px', textTransform:'uppercase', letterSpacing:'0.06em' }}>Forma de pagamento</p>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:8 }}>
              {Object.entries(PAYMENT_METHOD_LABELS).map(([k,label]) => (
                <button key={k} disabled={paymentSaving} onClick={()=>confirmPayment(k)}
                  style={{ padding:'11px 10px', fontSize:13, fontWeight:600, color:T.dark, background:T.off, border:`1.5px solid ${T.nude}`, borderRadius:T.r12, cursor:paymentSaving?'wait':'pointer', fontFamily:T.fontSans }}>
                  {label}
                </button>
              ))}
            </div>
            <button onClick={()=>setPaymentModal(null)} style={{ width:'100%', padding:10, fontSize:13, fontWeight:500, color:T.muted, background:'none', border:'none', borderRadius:T.r12, cursor:'pointer', fontFamily:T.fontSans }}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div style={{ position:'fixed', top:20, right:20, zIndex:200, background:T.sage, color:T.cream, padding:'12px 18px', borderRadius:T.r14, boxShadow:T.shadowLg, display:'flex', alignItems:'center', gap:10, fontSize:13, fontWeight:600 }}>
          {toast}
          <button onClick={()=>setToast('')} style={{ background:'none', border:'none', color:'inherit', cursor:'pointer', padding:2 }}><X size={14}/></button>
        </div>
      )}

      {/* Mobile overlay */}
      {sidebarOpen && <div onClick={()=>setSidebarOpen(false)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.4)', zIndex:40, backdropFilter:'blur(2px)' }}/>}

      {/* ── SIDEBAR ── */}
      <aside style={{
        position:'fixed', top:0, left:0, height:'100vh', width:sidebarW,
        background:T.dark, display:'flex', flexDirection:'column', zIndex:50,
        transition:'transform 0.3s ease',
        transform: typeof window !== 'undefined' && window.innerWidth < 768 && !sidebarOpen ? `translateX(-${sidebarW}px)` : 'none',
      }} className="sidebar">
        <style>{`.sidebar { @media(max-width:767px){ transform: ${sidebarOpen?'translateX(0)':'translateX(-224px)'}; } }`}</style>
        {/* Logo */}
        <div style={{ padding:'26px 20px 22px', borderBottom:'1px solid rgba(255,255,255,0.08)', marginBottom:8, display:'flex', justifyContent:'center' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-square-light.png" alt="Organiza+" style={{ height:112, width:'auto', maxWidth:'100%' }}/>
        </div>

        {/* Nav items */}
        <div style={{ flex:1, padding:'4px 10px', display:'flex', flexDirection:'column', gap:2 }}>
          {NAV_ITEMS.map(([id, label, Icon]) => (
            <button key={id} onClick={()=>{setTab(id);setSidebarOpen(false)}}
              style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', borderRadius:T.r12, fontSize:13, fontWeight:500, border:'none', cursor:'pointer', textAlign:'left', transition:'all 0.15s', background:tab===id?'rgba(122,158,135,0.2)':'transparent', color:tab===id?T.sageL:'rgba(255,255,255,0.38)' }}
              onMouseEnter={e=>{ if(tab!==id) e.currentTarget.style.background='rgba(255,255,255,0.06)'; if(tab!==id) e.currentTarget.style.color='rgba(255,255,255,0.7)' }}
              onMouseLeave={e=>{ if(tab!==id) e.currentTarget.style.background='transparent'; if(tab!==id) e.currentTarget.style.color='rgba(255,255,255,0.38)' }}>
              <Icon size={16}/> {label}
            </button>
          ))}
        </div>

        {/* Footer */}
        <div style={{ padding:'10px 10px 20px', borderTop:'1px solid rgba(255,255,255,0.06)', display:'flex', flexDirection:'column', gap:1 }}>
          <Link href="/dashboard/agenda" style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 12px', borderRadius:T.r12, fontSize:12, fontWeight:500, color:'rgba(255,255,255,0.32)', textDecoration:'none', transition:'all 0.15s' }}
            onMouseEnter={e=>{e.currentTarget.style.background='rgba(255,255,255,0.05)';e.currentTarget.style.color=T.sageL}}
            onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='rgba(255,255,255,0.32)'}}>
            <Calendar size={14}/> Agenda & Workspace
          </Link>
          <Link href="/dashboard/analytics" style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 12px', borderRadius:T.r12, fontSize:12, fontWeight:500, color:'rgba(255,255,255,0.32)', textDecoration:'none', transition:'all 0.15s' }}
            onMouseEnter={e=>{e.currentTarget.style.background='rgba(255,255,255,0.05)';e.currentTarget.style.color=T.sageL}}
            onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='rgba(255,255,255,0.32)'}}>
            <TrendingUp size={14}/> Analytics
          </Link>
          <Link href="/dashboard/financeiro" style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 12px', borderRadius:T.r12, fontSize:12, fontWeight:500, color:'rgba(255,255,255,0.32)', textDecoration:'none', transition:'all 0.15s' }}
            onMouseEnter={e=>{e.currentTarget.style.background='rgba(255,255,255,0.05)';e.currentTarget.style.color=T.sageL}}
            onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='rgba(255,255,255,0.32)'}}>
            <Wallet size={14}/> Financeiro
          </Link>
          <Link href="/planos" style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 12px', borderRadius:T.r12, fontSize:12, fontWeight:500, color:'rgba(255,255,255,0.32)', textDecoration:'none', transition:'all 0.15s' }}
            onMouseEnter={e=>{e.currentTarget.style.background='rgba(255,255,255,0.05)';e.currentTarget.style.color=T.sageL}}
            onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='rgba(255,255,255,0.32)'}}>
            <CreditCard size={14}/> Planos
          </Link>
          {profile && (
            <Link href={`/p/${profile.slug}`} target="_blank" style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 12px', borderRadius:T.r12, fontSize:12, fontWeight:500, color:'rgba(255,255,255,0.32)', textDecoration:'none', transition:'all 0.15s' }}
              onMouseEnter={e=>{e.currentTarget.style.background='rgba(255,255,255,0.05)';e.currentTarget.style.color=T.sageL}}
              onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='rgba(255,255,255,0.32)'}}>
              <Globe size={14}/> Minha página <ExternalLink size={11}/>
            </Link>
          )}
          {profile?.whatsapp && (
            <div onClick={()=>window.open(`https://wa.me/55${profile.whatsapp!.replace(/\D/g,'')}`, '_blank')} style={{ display:'flex', alignItems:'center', gap:7, padding:'7px 12px', borderRadius:T.r10, fontSize:11, color:'rgba(255,255,255,0.35)', cursor:'pointer', transition:'all 0.15s', margin:'2px 0' }}
              onMouseEnter={e=>{e.currentTarget.style.background='rgba(255,255,255,0.05)';e.currentTarget.style.color='#86efac'}}
              onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='rgba(255,255,255,0.35)'}}>
              <MessageCircle size={12}/> WhatsApp
            </div>
          )}
          <button onClick={logout} style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 12px', borderRadius:T.r12, fontSize:12, fontWeight:500, color:'rgba(255,255,255,0.32)', background:'none', border:'none', cursor:'pointer', textAlign:'left', width:'100%', transition:'all 0.15s' }}
            onMouseEnter={e=>{e.currentTarget.style.background='rgba(239,68,68,0.12)';e.currentTarget.style.color='#f87171'}}
            onMouseLeave={e=>{e.currentTarget.style.background='transparent';e.currentTarget.style.color='rgba(255,255,255,0.32)'}}>
            <LogOut size={14}/> Sair
          </button>
        </div>
      </aside>

      {/* ── MOBILE HEADER ── */}
      <header style={{ position:'fixed', top:0, left:0, right:0, height:56, background:T.dark, display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0 16px', zIndex:30, borderBottom:'1px solid rgba(255,255,255,0.06)' }} className="md-hide">
        <style>{`@media(min-width:768px){ .md-hide{ display:none!important; } .main-content{ margin-left:${sidebarW}px!important; } } @media(max-width:767px){ .main-content{ margin-left:0!important; padding-top:72px!important; padding-bottom:80px!important; } }`}</style>
        <button onClick={()=>setSidebarOpen(!sidebarOpen)} style={{ background:'none', border:'none', color:T.cream, cursor:'pointer', padding:4 }}>
          <Menu size={22}/>
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-square-light.png" alt="Organiza+" style={{ height:32, width:'auto' }}/>
        {profile && <Link href={`/p/${profile.slug}`} target="_blank" style={{ color:'rgba(255,255,255,0.4)', display:'flex' }}><Globe size={18}/></Link>}
      </header>

      {/* ── BOTTOM NAV (mobile) ── */}
      <nav style={{ position:'fixed', bottom:0, left:0, right:0, background:T.dark, borderTop:'1px solid rgba(255,255,255,0.08)', display:'flex', justifyContent:'space-around', padding:'6px 0 8px', zIndex:30 }} className="md-hide">
        {NAV_ITEMS.map(([id, label, Icon]) => (
          <button key={id} onClick={()=>setTab(id)}
            style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:2, padding:'6px 12px', background:'none', border:'none', cursor:'pointer', color:tab===id?T.sageL:'rgba(255,255,255,0.3)', transition:'color 0.15s' }}>
            <Icon size={20}/>
            <span style={{ fontSize:9, fontWeight:600 }}>{label}</span>
          </button>
        ))}
      </nav>

      {/* ── MAIN CONTENT ── */}
      <main style={{ marginLeft:sidebarW, padding:'32px', minHeight:'100vh' }} className="main-content">

        {/* ── TAB: DASHBOARD ── */}
        {tab==='dashboard' && (
          <div className="anim-fade">
            <style>{`@media(max-width:1024px){.dash-cols{grid-template-columns:1fr!important}}`}</style>

            {/* Greeting */}
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:24, flexWrap:'wrap', gap:12 }}>
              <div>
                <h1 style={{ fontFamily:T.fontSerif, fontSize:'clamp(19px,5.5vw,28px)', color:T.dark, margin:'0 0 4px', lineHeight:1.25 }}>
                  {greeting(profile?.name)}
                </h1>
                <p style={{ fontSize:14, color:T.muted, margin:0 }}>
                  {format(new Date(), "EEEE, dd 'de' MMMM 'de' yyyy", {locale:ptBR})}
                </p>
              </div>
              <div style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
                {pending.length > 0 && <span style={{ background:T.amberL, color:T.amber, border:`1px solid ${T.amberB}`, fontSize:11, fontWeight:700, padding:'5px 12px', borderRadius:T.r100, display:'flex', alignItems:'center', gap:5 }}><Bell size={11}/>{pending.length} pendente{pending.length>1?'s':''}</span>}
                <span style={{ background:T.sageG, color:T.sage, border:`1px solid ${T.sageP}`, fontSize:11, fontWeight:700, padding:'5px 12px', borderRadius:T.r100 }}>{profile?.plan==='premium'?'💎 Premium':'🌿 Basic'}</span>
              </div>
            </div>

            {/* KPI row */}
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))', gap:14, marginBottom:24 }}>
              {[
                { icon:'📅', label:'Hoje',           value:String(todayAppts.length),   sub:'agendamentos',        color:T.sage  },
                { icon:'👥', label:'Pacientes',       value:String(totalClients),         sub:'cadastrados',         color:T.blue  },
                { icon:'⏳', label:'Próxima',         value:nextAppt?nextAppt.appt_time.slice(0,5):'—', sub:nextAppt?nextAppt.client_name.split(' ')[0]:'sem consulta', color:T.amber },
                { icon:'⭐', label:'Confirmações',    value:`${confirmRate}%`,            sub:'taxa de confirmação', color:'#7c3aed' },
                { icon:'🔥', label:'Novos',           value:String(newPatientsMonth),     sub:'pacientes este mês',  color:T.red   },
                { icon:'👁️', label:'Visualizações',  value:'—',                          sub:'analytics em breve',  color:T.muted },
              ].map(c=>(
                <div key={c.label} style={{ background:T.white, borderRadius:T.r20, padding:'18px 20px', boxShadow:T.shadowCard }}>
                  <div style={{ fontSize:20, marginBottom:8 }}>{c.icon}</div>
                  <p style={{ fontSize:10, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.08em', margin:0 }}>{c.label}</p>
                  <p style={{ fontSize:28, fontWeight:800, color:T.dark, margin:'5px 0 2px', lineHeight:1 }}>{c.value}</p>
                  <p style={{ fontSize:11, color:c.color, fontWeight:500, margin:0 }}>{c.sub}</p>
                </div>
              ))}
            </div>

            {/* Two-column layout */}
            <div style={{ display:'grid', gridTemplateColumns:'1fr 300px', gap:20, alignItems:'start' }} className="dash-cols">

              {/* LEFT: Timeline + Próximos 7 dias */}
              <div style={{ display:'flex', flexDirection:'column', gap:20 }}>

                {/* Timeline de hoje */}
                <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }}>
                  <div style={{ padding:'16px 20px', borderBottom:`1px solid ${T.nude}`, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                    <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Agenda de hoje</h2>
                    <span style={{ background:T.sageG, color:T.sage, fontSize:11, fontWeight:700, padding:'4px 11px', borderRadius:T.r100, border:`1px solid ${T.sageP}` }}>{todayAppts.length} consulta{todayAppts.length!==1?'s':''}</span>
                  </div>
                  <div style={{ padding:'20px' }}>
                    {todayAppts.length === 0 ? (
                      <div style={{ padding:'24px', textAlign:'center', color:T.muted }}>
                        <div style={{ fontSize:36, marginBottom:8 }}>📅</div>
                        <p style={{ fontWeight:600, color:T.dark, margin:'0 0 4px' }}>Dia livre!</p>
                        <p style={{ fontSize:13, margin:'0 0 12px' }}>Nenhuma consulta hoje.</p>
                        {profile && <Link href={`/p/${profile.slug}`} target="_blank" style={{ color:T.sage, fontSize:13, fontWeight:600 }}>Ver minha página →</Link>}
                      </div>
                    ) : (
                      <div style={{ position:'relative' }}>
                        <div style={{ position:'absolute', left:19, top:20, bottom:20, width:2, background:T.nude, borderRadius:1 }}/>
                        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                          {todayAppts.map(a=>{
                            const sc = ({
                              confirmed:{ color:T.sage,  bg:T.sageG,  label:'Confirmado' },
                              pending:  { color:T.amber, bg:T.amberL, label:'Aguardando' },
                              completed:{ color:T.blue,  bg:T.blueL,  label:'Concluído'  },
                              cancelled:{ color:T.red,   bg:T.redL,   label:'Cancelado'  },
                            } as any)[a.status] || { color:T.muted, bg:T.off, label:a.status }
                            return (
                              <div key={a.id} style={{ display:'flex', gap:14, alignItems:'flex-start' }}>
                                <div style={{ width:40, height:40, borderRadius:'50%', background:sc.bg, border:`2.5px solid ${sc.color}`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, zIndex:1, position:'relative' }}>
                                  <span style={{ fontSize:10, fontWeight:800, color:sc.color, textAlign:'center', lineHeight:1 }}>{a.appt_time.slice(0,5)}</span>
                                </div>
                                <div style={{ flex:1, minWidth:0, display:'flex', flexDirection:'column', gap:6 }}>
                                  <div style={{ background:T.off, borderRadius:T.r14, padding:'10px 14px', display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
                                    <div style={{ flex:1, minWidth:0 }}>
                                      <p style={{ fontWeight:700, fontSize:14, color:T.dark, margin:0 }}>{a.client_name}</p>
                                      <div style={{ display:'flex', alignItems:'center', gap:6, flexWrap:'wrap' }}>
                                        <span style={{ fontSize:11, color:T.muted }}>{a.client_phone}</span>
                                        {a.appointment_type && <span style={{ fontSize:10, fontWeight:700, padding:'1px 7px', borderRadius:T.r100, background:a.appointment_type==='online'?T.blueL:T.sageG, color:a.appointment_type==='online'?T.blue:T.sage }}>{a.appointment_type==='online'?'💻 Online':'📍 Presencial'}</span>}
                                        {a.appointment_price && <span style={{ fontSize:10, color:T.muted, fontWeight:600 }}>R$ {a.appointment_price.toLocaleString('pt-BR',{minimumFractionDigits:2})}</span>}
                                      </div>
                                    </div>
                                    <span style={{ fontSize:10, fontWeight:700, padding:'3px 9px', borderRadius:T.r100, background:sc.bg, color:sc.color, flexShrink:0 }}>{sc.label}</span>
                                    {a.status==='pending' && (
                                      <div style={{ display:'flex', gap:5, flexShrink:0 }}>
                                        <button onClick={()=>onClickConfirm(a)} style={{ background:T.sage, color:T.cream, border:'none', borderRadius:T.r8, padding:'5px 10px', cursor:'pointer', fontSize:12, fontWeight:600 }}>✓ Confirmar</button>
                                        <button onClick={()=>onClickCancel(a)} style={{ background:T.redL, color:T.red, border:'none', borderRadius:T.r8, padding:'5px 10px', cursor:'pointer', fontSize:12, fontWeight:600 }}>✗</button>
                                      </div>
                                    )}
                                    {a.status==='confirmed' && (
                                      <button onClick={()=>updateStatus(a.id,'completed')} style={{ background:T.blueL, color:T.blue, border:'none', borderRadius:T.r8, padding:'5px 10px', cursor:'pointer', fontSize:11, fontWeight:600, flexShrink:0 }}>Concluir</button>
                                    )}
                                    {profile?.whatsapp && a.client_phone && (
                                      <button title="WhatsApp" onClick={()=>openWa(a.client_phone, 'reminder_24h', {
                                        client_name:a.client_name, professional_name:profile.name,
                                        appt_date:format(new Date(a.appt_date+'T12:00'),"dd/MM/yyyy",{locale:ptBR}),
                                        appt_time:a.appt_time.slice(0,5),
                                        modality: a.appointment_type==='online'?'Online':a.appointment_type==='presencial'?'Presencial':undefined,
                                        meeting_link: a.meeting_link||undefined,
                                        address: profile.clinic_address||undefined,
                                      })} style={{ background:T.sageG, color:T.sage, border:'none', borderRadius:T.r8, padding:'5px 8px', cursor:'pointer', fontSize:12, display:'flex', alignItems:'center', flexShrink:0 }}>
                                        <MessageCircle size={13}/>
                                      </button>
                                    )}
                                  </div>
                                  {a.status==='confirmed' && a.appointment_type==='online' && (
                                    <div style={{ padding:'8px 12px', background:T.blueL, border:`1px solid ${T.blue}22`, borderRadius:T.r10, display:'flex', alignItems:'center', gap:8, flexWrap:'wrap' }}>
                                      {editingLink?.id===a.id ? (
                                        <>
                                          <input value={editingLink.value} onChange={e=>setEditingLink({id:a.id,value:e.target.value})}
                                            style={{ flex:1, minWidth:180, padding:'5px 10px', fontSize:12, border:`1px solid ${T.blue}44`, borderRadius:T.r8, outline:'none', fontFamily:T.fontSans, background:T.white, color:T.dark }}/>
                                          <button onClick={()=>updateMeetingLink(a.id,editingLink.value.trim())} style={{ background:T.blue, color:'#fff', border:'none', borderRadius:T.r8, padding:'5px 10px', cursor:'pointer', fontSize:11, fontWeight:700, flexShrink:0 }}>Salvar</button>
                                          <button onClick={()=>setEditingLink(null)} style={{ background:'none', border:'none', color:T.muted, cursor:'pointer', fontSize:11, flexShrink:0 }}>Cancelar</button>
                                        </>
                                      ) : (
                                        <>
                                          <span style={{ fontSize:12, color:T.blue, flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>🔗 {a.meeting_link || 'Link da reunião não definido'}</span>
                                          <button onClick={()=>setEditingLink({id:a.id,value:a.meeting_link||''})} style={{ background:T.blue, color:'#fff', border:'none', borderRadius:T.r8, padding:'4px 10px', cursor:'pointer', fontSize:11, fontWeight:600, flexShrink:0 }}>Editar link</button>
                                        </>
                                      )}
                                    </div>
                                  )}
                                  {notifErrors[a.id] && (
                                    <div style={{ padding:'8px 12px', background:'#FEF2F2', border:'1px solid #FECACA', borderRadius:T.r10, fontSize:12, color:'#DC2626', display:'flex', alignItems:'center', justifyContent:'space-between', gap:8 }}>
                                      <span>⚠ Falha ao notificar: {notifErrors[a.id]}</span>
                                      <button onClick={()=>retryNotification(a.id)} style={{ background:T.red, color:'#fff', border:'none', borderRadius:T.r8, padding:'4px 10px', cursor:'pointer', fontSize:11, fontWeight:700, flexShrink:0 }}>Tentar novamente</button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Próximos 7 dias */}
                <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }}>
                  <div style={{ padding:'16px 20px', borderBottom:`1px solid ${T.nude}`, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                    <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Próximos 7 dias</h2>
                    <span style={{ fontSize:11, color:T.muted, fontWeight:500 }}>{upcomingAppts.length} agendamento{upcomingAppts.length!==1?'s':''}</span>
                  </div>
                  {upcomingAppts.length === 0 ? (
                    <div style={{ padding:'32px', textAlign:'center', color:T.muted }}>
                      <div style={{ fontSize:32, marginBottom:6 }}>🗓️</div>
                      <p style={{ fontSize:13, margin:0, fontWeight:500 }}>Nenhum agendamento nos próximos dias.</p>
                    </div>
                  ) : (() => {
                    const byDate = new Map<string, Appointment[]>()
                    upcomingAppts.forEach(a => { if (!byDate.has(a.appt_date)) byDate.set(a.appt_date, []); byDate.get(a.appt_date)!.push(a) })
                    return Array.from(byDate.entries()).map(([date, appts]) => (
                      <div key={date}>
                        <div style={{ padding:'7px 20px 4px', fontSize:10, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.07em', background:`${T.off}80`, borderBottom:`1px solid ${T.nude}` }}>
                          {format(new Date(date+'T12:00'),"dd 'de' MMMM",{locale:ptBR})}
                        </div>
                        {appts.map(a=>(
                          <div key={a.id} style={{ display:'flex', alignItems:'center', gap:12, padding:'12px 20px', borderBottom:`1px solid ${T.nude}` }}>
                            <div style={{ background:T.sageG, color:T.sage, fontSize:12, fontWeight:700, padding:'5px 10px', borderRadius:T.r10, flexShrink:0, minWidth:46, textAlign:'center' }}>{a.appt_time.slice(0,5)}</div>
                            <div style={{ flex:1, minWidth:0 }}>
                              <p style={{ fontWeight:600, fontSize:13, color:T.dark, margin:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{a.client_name}</p>
                              <div style={{ display:'flex', alignItems:'center', gap:5, flexWrap:'wrap' }}>
                                <span style={{ fontSize:11, color:T.muted }}>{a.client_phone}</span>
                                {a.appointment_type && <span style={{ fontSize:10, fontWeight:700, padding:'1px 7px', borderRadius:T.r100, background:a.appointment_type==='online'?T.blueL:T.sageG, color:a.appointment_type==='online'?T.blue:T.sage }}>{a.appointment_type==='online'?'💻':'📍'}</span>}
                                {a.appointment_price && <span style={{ fontSize:10, color:T.muted, fontWeight:600 }}>R$ {a.appointment_price.toLocaleString('pt-BR',{minimumFractionDigits:2})}</span>}
                              </div>
                            </div>
                            <StatusBadge status={a.status}/>
                          </div>
                        ))}
                      </div>
                    ))
                  })()}
                </div>

              </div>

              {/* RIGHT: Atalhos + Página + Avisos */}
              <div style={{ display:'flex', flexDirection:'column', gap:16 }}>

                {/* Atalhos rápidos */}
                <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:'16px 20px' }}>
                  <h3 style={{ fontFamily:T.fontSerif, fontSize:15, color:T.dark, margin:'0 0 14px' }}>Atalhos rápidos</h3>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                    {[
                      { icon:'📅', label:'Nova consulta',   fn:()=>setTab('agenda')    },
                      { icon:'👥', label:'Ver clientes',    fn:()=>setTab('clientes')  },
                      { icon:'🚫', label:'Bloquear agenda', fn:()=>setTab('horarios')  },
                      { icon:'👤', label:'Editar perfil',   fn:()=>setTab('perfil')    },
                      { icon:'🔗', label:'Copiar link',     fn:()=>{ if(profile) navigator.clipboard.writeText(`${window.location.origin}/p/${profile.slug}`).then(()=>setToast('🔗 Link copiado!')).catch(()=>{}) } },
                      { icon:'🌐', label:'Abrir página',    fn:()=>{ if(profile) window.open(`/p/${profile.slug}`,'_blank') } },
                    ].map(a=>(
                      <button key={a.label} onClick={a.fn}
                        style={{ display:'flex', flexDirection:'column', alignItems:'flex-start', gap:5, padding:'12px', background:T.off, border:`1px solid ${T.nude}`, borderRadius:T.r14, cursor:'pointer', fontFamily:T.fontSans, transition:'all 0.15s' }}
                        onMouseEnter={e=>{(e.currentTarget as HTMLElement).style.background=T.sageG;(e.currentTarget as HTMLElement).style.borderColor=T.sageP}}
                        onMouseLeave={e=>{(e.currentTarget as HTMLElement).style.background=T.off;(e.currentTarget as HTMLElement).style.borderColor=T.nude}}>
                        <span style={{ fontSize:18 }}>{a.icon}</span>
                        <span style={{ fontSize:11, fontWeight:600, color:T.dark, lineHeight:1.3 }}>{a.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sua página */}
                <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }}>
                  <div style={{ padding:'16px 20px', borderBottom:`1px solid ${T.nude}` }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:10 }}>
                      <h3 style={{ fontFamily:T.fontSerif, fontSize:15, color:T.dark, margin:0 }}>Sua página</h3>
                      {profile && (
                        <Link href={`/p/${profile.slug}`} target="_blank" style={{ fontSize:11, color:T.sage, fontWeight:600, textDecoration:'none', display:'flex', alignItems:'center', gap:3 }}>
                          Ver <ExternalLink size={11}/>
                        </Link>
                      )}
                    </div>
                    <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:14 }}>
                      <div style={{ flex:1, height:6, background:T.nude, borderRadius:3, overflow:'hidden' }}>
                        <div style={{ height:'100%', width:`${completionPct}%`, background:completionPct===100?T.sage:T.amber, borderRadius:3, transition:'width 0.4s' }}/>
                      </div>
                      <span style={{ fontSize:11, fontWeight:700, color:completionPct===100?T.sage:T.amber, flexShrink:0 }}>{completionPct}%</span>
                    </div>
                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                      {[
                        { label:'Agendamentos', value:String(appointments.length), icon:'📅' },
                        { label:'Clientes',     value:String(totalClients),        icon:'👥' },
                        { label:'Visualizações',value:'—',                         icon:'👁️' },
                        { label:'WhatsApp',     value:'—',                         icon:'📱' },
                      ].map(s=>(
                        <div key={s.label} style={{ background:T.off, borderRadius:T.r12, padding:'9px 11px' }}>
                          <p style={{ fontSize:10, color:T.muted, fontWeight:600, margin:0 }}>{s.icon} {s.label}</p>
                          <p style={{ fontSize:18, fontWeight:800, color:T.dark, margin:'3px 0 0', lineHeight:1 }}>{s.value}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                  {/* Checklist */}
                  <div style={{ padding:'12px 20px' }}>
                    <p style={{ fontSize:10, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.07em', margin:'0 0 10px' }}>Checklist do perfil</p>
                    <div style={{ display:'flex', flexDirection:'column', gap:7 }}>
                      {profileChecks.map(c=>(
                        <div key={c.label} style={{ display:'flex', alignItems:'center', gap:8 }}>
                          {c.done
                            ? <CheckCircle size={14} color={T.sage}/>
                            : <XCircle size={14} color={T.nude}/>}
                          <span style={{ fontSize:12, color:c.done?T.dark:T.muted }}>{c.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Avisos inteligentes */}
                {alerts.length > 0 && (
                  <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:'16px 20px' }}>
                    <h3 style={{ fontFamily:T.fontSerif, fontSize:15, color:T.dark, margin:'0 0 12px', display:'flex', alignItems:'center', gap:7 }}>
                      <Bell size={14} style={{color:T.amber}}/> Avisos
                    </h3>
                    <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                      {alerts.map((al,i)=>(
                        <div key={i} style={{ display:'flex', gap:8, padding:'9px 12px', background:T.amberL, border:`1px solid ${T.amberB}`, borderRadius:T.r12 }}>
                          <span style={{ fontSize:12, flexShrink:0 }}>⚠️</span>
                          <span style={{ fontSize:12, color:T.amber, fontWeight:500, lineHeight:1.4 }}>{al}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            </div>
          </div>
        )}

        {/* ── TAB: AGENDA ── */}
        {tab==='agenda' && (
          <div className="anim-fade">
            <h1 style={{ fontFamily:T.fontSerif, fontSize:28, color:T.dark, marginBottom:20 }}>Agenda completa</h1>
            <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }}>
              {appointments.length === 0 ? (
                <div style={{ padding:'64px 24px', textAlign:'center' }}>
                  <p style={{ fontSize:40, marginBottom:12 }}>📅</p>
                  <p style={{ fontWeight:600, color:T.dark }}>Nenhum agendamento ainda</p>
                  {profile && <Link href={`/p/${profile.slug}`} target="_blank" style={{ color:T.sage, fontSize:13, fontWeight:600 }}>Ver minha página →</Link>}
                </div>
              ) : appointments.map(a=>(
                <div key={a.id} style={{ display:'flex', alignItems:'center', gap:14, padding:'14px 20px', borderBottom:`1px solid ${T.nude}` }}>
                  <div style={{ textAlign:'center', minWidth:52 }}>
                    <p style={{ fontSize:10, color:T.muted, margin:0, fontWeight:600 }}>{DAYS[new Date(a.appt_date+'T12:00').getDay()]}</p>
                    <p style={{ fontWeight:800, fontSize:20, color:T.dark, margin:'2px 0' }}>{a.appt_date.split('-')[2]}</p>
                    <p style={{ fontSize:11, color:T.sage, fontWeight:700, margin:0 }}>{a.appt_time.slice(0,5)}</p>
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <p style={{ fontWeight:600, fontSize:14, color:T.dark, margin:0 }}>{a.client_name}</p>
                    <div style={{ display:'flex', alignItems:'center', gap:6, flexWrap:'wrap' }}>
                      <span style={{ fontSize:12, color:T.muted }}>{a.client_phone}{a.client_email?` · ${a.client_email}`:''}</span>
                      {a.appointment_type && <span style={{ fontSize:10, fontWeight:700, padding:'2px 8px', borderRadius:T.r100, background:a.appointment_type==='online'?T.blueL:T.sageG, color:a.appointment_type==='online'?T.blue:T.sage }}>{a.appointment_type==='online'?'💻 Online':'📍 Presencial'}</span>}
                      {a.appointment_price && <span style={{ fontSize:11, color:T.mid, fontWeight:600 }}>R$ {a.appointment_price.toLocaleString('pt-BR',{minimumFractionDigits:2})}</span>}
                    </div>
                    {a.notes && <p style={{ fontSize:12, color:T.mid, fontStyle:'italic', margin:'2px 0 0' }}>"{a.notes}"</p>}
                  </div>
                  <div style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap', justifyContent:'flex-end' }}>
                    <StatusBadge status={a.status}/>
                    {profile?.plan==='premium' && a.payment_status && a.payment_status !== 'none' && (
                      <span style={{ fontSize:10, fontWeight:700, padding:'3px 9px', borderRadius:T.r100, whiteSpace:'nowrap',
                        background: a.payment_status==='paid_full' ? T.sageG : T.amberL,
                        color: a.payment_status==='paid_full' ? T.sage : T.amber }}>
                        {a.payment_status==='pending_advance' ? '💸 Adiantam. pendente' : a.payment_status==='advance_paid' ? '💸 Saldo pendente' : '✅ Pago'}
                      </span>
                    )}
                    {a.status==='pending' && <>
                      <button onClick={()=>onClickConfirm(a)} style={{ background:T.sage, color:T.cream, border:'none', borderRadius:T.r10, padding:'6px 11px', cursor:'pointer', fontSize:12, fontWeight:600 }}>✓</button>
                      <button onClick={()=>onClickCancel(a)} style={{ background:T.redL, color:T.red, border:'none', borderRadius:T.r10, padding:'6px 11px', cursor:'pointer', fontSize:12, fontWeight:600 }}>✗</button>
                    </>}
                    {a.status==='confirmed' && <>
                      {a.appointment_type==='online' && (
                        <button onClick={()=>setEditingLink({id:a.id,value:a.meeting_link||''})} style={{ background:T.blueL, color:T.blue, border:'none', borderRadius:T.r10, padding:'6px 11px', cursor:'pointer', fontSize:11, fontWeight:600 }}>🔗 Link</button>
                      )}
                      <button onClick={()=>updateStatus(a.id,'completed')} style={{ background:T.blueL, color:T.blue, border:'none', borderRadius:T.r10, padding:'6px 11px', cursor:'pointer', fontSize:12, fontWeight:600 }}>Concluir</button>
                    </>}
                    {profile?.plan==='premium' && a.payment_status==='pending_advance' && (
                      <button onClick={()=>setPaymentModal({appt:a, kind:'advance'})} style={{ background:T.sage, color:T.cream, border:'none', borderRadius:T.r10, padding:'6px 11px', cursor:'pointer', fontSize:11, fontWeight:600 }}>💰 Marcar pago</button>
                    )}
                    {profile?.plan==='premium' && a.payment_status==='advance_paid' && (
                      <button onClick={()=>setPaymentModal({appt:a, kind:'balance'})} style={{ background:T.sage, color:T.cream, border:'none', borderRadius:T.r10, padding:'6px 11px', cursor:'pointer', fontSize:11, fontWeight:600 }}>💰 Marcar saldo pago</button>
                    )}
                    {profile?.whatsapp && a.client_phone && a.status !== 'cancelled' && (profile?.plan==='premium' && (a.payment_status==='pending_advance' || a.payment_status==='advance_paid') ? (
                      <button title="Lembrete de pagamento" onClick={()=>openWa(a.client_phone, 'payment_reminder', {
                        client_name:a.client_name, professional_name:profile.name,
                        appt_date:format(new Date(a.appt_date+'T12:00'),"dd/MM/yyyy",{locale:ptBR}),
                        appt_time:a.appt_time.slice(0,5),
                        price: a.appointment_price ? `R$ ${a.appointment_price.toLocaleString('pt-BR',{minimumFractionDigits:2})}` : undefined,
                        balance_value: `R$ ${((a.payment_status==='pending_advance' ? (a.advance_requested||0) : (a.appointment_price||0)-(a.advance_paid||0))).toLocaleString('pt-BR',{minimumFractionDigits:2})}`,
                      })} style={{ background:T.amberL, color:T.amber, border:`1px solid ${T.amber}`, borderRadius:T.r10, padding:'6px 8px', cursor:'pointer', fontSize:12, display:'flex', alignItems:'center', gap:4, fontFamily:T.fontSans, fontWeight:600 }}>
                        <MessageCircle size={13}/> Cobrar
                      </button>
                    ) : (
                      <button title="Lembrete WhatsApp" onClick={()=>openWa(a.client_phone, 'reminder_24h', {
                        client_name:a.client_name, professional_name:profile.name,
                        appt_date:format(new Date(a.appt_date+'T12:00'),"dd/MM/yyyy",{locale:ptBR}),
                        appt_time:a.appt_time.slice(0,5),
                        modality: a.appointment_type==='online'?'Online':a.appointment_type==='presencial'?'Presencial':undefined,
                        meeting_link: a.meeting_link||undefined,
                        address: profile.clinic_address||undefined,
                      })} style={{ background:T.sageG, color:T.sage, border:`1px solid ${T.sageP}`, borderRadius:T.r10, padding:'6px 8px', cursor:'pointer', fontSize:12, display:'flex', alignItems:'center', gap:4, fontFamily:T.fontSans, fontWeight:600 }}>
                        <MessageCircle size={13}/> Lembrete
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── TAB: CLIENTES ── */}
        {tab==='clientes' && (
          <div className="anim-fade">
            <h1 style={{ fontFamily:T.fontSerif, fontSize:28, color:T.dark, marginBottom:20 }}>
              Clientes <span style={{ fontSize:18, color:T.muted, fontWeight:400 }}>({new Set(appointments.map(a=>a.client_phone)).size})</span>
            </h1>
            <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }}>
              {(() => {
                const map = new Map<string, Appointment[]>()
                appointments.forEach(a => { if (!map.has(a.client_phone)) map.set(a.client_phone, []); map.get(a.client_phone)!.push(a) })
                const clients = Array.from(map.entries())
                if (!clients.length) return <div style={{ padding:'64px', textAlign:'center', color:T.muted }}>Nenhum cliente ainda.</div>
                return clients.map(([phone, appts]) => (
                  <div key={phone} style={{ display:'flex', alignItems:'center', gap:14, padding:'14px 20px', borderBottom:`1px solid ${T.nude}` }}>
                    <div style={{ width:42, height:42, borderRadius:'50%', background:T.sageG, display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, color:T.sage, fontSize:16, flexShrink:0 }}>
                      {appts[0].client_name.charAt(0).toUpperCase()}
                    </div>
                    <div style={{ flex:1 }}>
                      <p style={{ fontWeight:600, fontSize:14, color:T.dark, margin:0 }}>{appts[0].client_name}</p>
                      <p style={{ fontSize:12, color:T.muted, margin:0 }}>{phone}{appts[0].client_email?` · ${appts[0].client_email}`:''}</p>
                    </div>
                    <div style={{ textAlign:'right', display:'flex', alignItems:'center', gap:12 }}>
                      <div>
                        <p style={{ fontWeight:700, fontSize:18, color:T.dark, margin:0 }}>{appts.length}</p>
                        <p style={{ fontSize:11, color:T.muted, margin:0 }}>consulta{appts.length!==1?'s':''}</p>
                      </div>
                      {profile?.whatsapp && (
                        <button onClick={()=>window.open(`https://wa.me/55${phone.replace(/\D/g,'')}`, '_blank')}
                          style={{ background:T.sageG, color:T.sage, border:`1px solid ${T.sageP}`, borderRadius:T.r10, padding:'8px 12px', cursor:'pointer', display:'flex', alignItems:'center', gap:5, fontSize:12, fontWeight:600, fontFamily:T.fontSans }}>
                          <MessageCircle size={14}/> WhatsApp
                        </button>
                      )}
                    </div>
                  </div>
                ))
              })()}
            </div>
          </div>
        )}

        {/* ── TAB: HORÁRIOS ── */}
        {tab==='horarios' && <AvailabilityTab profile={profile}/>}

        {/* ── TAB: PERFIL ── */}
        {tab==='perfil' && <ProfileTab profile={profile} onSave={load}/>}
      </main>
    </div>
  )
}

function AvailabilityTab({ profile }: { profile: Profile|null }) {
  const DAYS_FULL = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado']
  const [avail,     setAvail]     = useState<{day:number,start:string,end:string}[]>([])
  const [saving,    setSaving]    = useState(false)
  const [saved,     setSaved]     = useState(false)
  const [blocks,    setBlocks]    = useState<AgendaBlock[]>([])
  const [blockMsg,  setBlockMsg]  = useState('')
  const [blockErr,  setBlockErr]  = useState('')
  // intervals: one per weekday — present key = enabled
  const [intervals, setIntervals] = useState<Record<number,{start:string,end:string}>>({})
  const [expDays,   setExpDays]   = useState<Set<number>>(new Set())
  const [brkErrors, setBrkErrors] = useState<Record<number,string>>({})

  useEffect(() => {
    if (!profile) return
    supabase.from('availability').select('*').eq('professional_id',profile.id).eq('active',true)
      .then(({data}) => { if(data) setAvail(data.map(d=>({day:d.day_of_week,start:d.start_time,end:d.end_time}))) })
    supabase.from('agenda_blocks').select('*').eq('professional_id',profile.id).order('data_inicial',{ascending:true})
      .then(({data}) => { if(data) setBlocks(data as AgendaBlock[]) })
    supabase.from('schedule_breaks').select('*').eq('professional_id',profile.id).order('weekday').order('start_time')
      .then(({data}) => {
        if (data) {
          const m: Record<number,{start:string,end:string}> = {}
          // one interval per day — take first row per weekday
          data.forEach(b => { if (!(b.weekday in m)) m[b.weekday] = { start: b.start_time.slice(0,5), end: b.end_time.slice(0,5) } })
          setIntervals(m)
        }
      })
  }, [profile])

  function toggle(d: number) {
    const active = avail.some(a => a.day === d)
    if (active) {
      setAvail(p => p.filter(a => a.day !== d))
      setIntervals(p => { const n = {...p}; delete n[d]; return n })
      setExpDays(p => { const n = new Set(p); n.delete(d); return n })
      setBrkErrors(p => { const n = {...p}; delete n[d]; return n })
    } else {
      setAvail(p => [...p, {day:d, start:'08:00', end:'18:00'}].sort((a,b) => a.day - b.day))
    }
  }

  function upd(d: number, k: string, v: string) { setAvail(p => p.map(a => a.day===d ? {...a,[k]:v} : a)) }

  function toggleExp(d: number) {
    const willExpand = !expDays.has(d)
    // Auto-initialize with defaults when opening for the first time on this day
    if (willExpand && !(d in intervals)) {
      setIntervals(p => ({...p, [d]: {start:'12:00', end:'13:00'}}))
    }
    setExpDays(p => { const n = new Set(p); n.has(d) ? n.delete(d) : n.add(d); return n })
  }

  function updInterval(d: number, k: 'start'|'end', v: string) {
    setIntervals(p => ({...p, [d]: {...(p[d]||{start:'12:00',end:'13:00'}), [k]:v}}))
    if (brkErrors[d]) setBrkErrors(p => { const n={...p}; delete n[d]; return n })
  }

  function removeInterval(d: number) {
    setIntervals(p => { const n = {...p}; delete n[d]; return n })
    setExpDays(p => { const n = new Set(p); n.delete(d); return n })
    setBrkErrors(p => { const n = {...p}; delete n[d]; return n })
  }

  async function save() {
    if (!profile) return

    // Validate intervals
    const toMins = (t: string) => { const [h,m] = t.split(':').map(Number); return h*60+m }
    const errors: Record<number,string> = {}
    for (const a of avail) {
      const iv = intervals[a.day]
      if (!iv) continue
      const ws = toMins(a.start), we = toMins(a.end)
      const bs = toMins(iv.start), be = toMins(iv.end)
      if (bs >= be) { errors[a.day] = 'O início do intervalo deve ser anterior ao fim'; continue }
      if (bs < ws || be > we) { errors[a.day] = 'O intervalo deve estar dentro do horário de trabalho'; continue }
      if (be - bs >= we - ws) errors[a.day] = 'O intervalo não pode ser maior que o horário de trabalho'
    }
    if (Object.keys(errors).length > 0) { setBrkErrors(errors); return }
    setBrkErrors({})

    setSaving(true)
    await supabase.from('availability').delete().eq('professional_id', profile.id)
    if (avail.length) await supabase.from('availability').insert(
      avail.map(a => ({professional_id:profile.id, day_of_week:a.day, start_time:a.start, end_time:a.end, slot_minutes:60}))
    )

    await supabase.from('schedule_breaks').delete().eq('professional_id', profile.id)
    const brkRows = avail
      .filter(a => intervals[a.day])
      .map(a => ({professional_id:profile.id, weekday:a.day, start_time:intervals[a.day].start, end_time:intervals[a.day].end, description:'Intervalo'}))
    if (brkRows.length) await supabase.from('schedule_breaks').insert(brkRows)

    setSaving(false); setSaved(true); setTimeout(() => setSaved(false), 2500)
  }

  async function addBlock(b: AgendaBlock) {
    if (!profile) return
    setBlockErr('')
    const { data, error } = await supabase.from('agenda_blocks').insert({ ...b, professional_id: profile.id }).select().single()
    if (!error && data) {
      setBlocks(prev => [...prev, data as AgendaBlock].sort((a,b) => a.data_inicial.localeCompare(b.data_inicial)))
      setBlockMsg('Bloqueio adicionado!'); setTimeout(() => setBlockMsg(''), 2500)
    } else {
      setBlockErr('Não foi possível salvar o bloqueio. Verifique sua conexão e tente novamente.')
    }
  }

  async function removeBlock(id: string, index: number) {
    if (!profile) return
    setBlockErr('')
    if (id) {
      const { error } = await supabase.from('agenda_blocks').delete().eq('id', id)
      if (error) { setBlockErr('Não foi possível remover o bloqueio. Tente novamente.'); return }
    }
    setBlocks(prev => prev.filter((_,i) => i !== index))
  }

  const th = { primary:T.sage, glow:T.sageG, pale:T.sageP }

  return (
    <div className="anim-fade">
      <h1 style={{ fontFamily:T.fontSerif, fontSize:28, color:T.dark, marginBottom:6 }}>Horários de atendimento</h1>
      <p style={{ fontSize:14, color:T.muted, marginBottom:24 }}>Configure os dias, horários e intervalos disponíveis para agendamento.</p>

      {/* Availability days */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:20 }}>
          {DAYS_FULL.map((day, i) => {
            const a = avail.find(x => x.day === i)
            const iv = intervals[i]
            const isExp = expDays.has(i)
            return (
              <div key={day} style={{ borderRadius:T.r14, border:`2px solid ${a?T.sageP:T.nude}`, background:a?T.sageG:T.off, transition:'all 0.15s', overflow:'hidden' }}>

                {/* Main row */}
                <div style={{ display:'flex', alignItems:'center', gap:12, padding:'13px 16px', flexWrap:'wrap' }}>
                  <button type="button" onClick={() => toggle(i)}
                    style={{ width:22, height:22, borderRadius:T.r4, border:`2px solid ${a?T.sage:T.nude}`, background:a?T.sage:T.white, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', flexShrink:0, transition:'all 0.15s' }}>
                    {a && <span style={{ color:T.cream, fontSize:12, fontWeight:700 }}>✓</span>}
                  </button>
                  <span style={{ fontSize:14, fontWeight:600, color:a?T.dark:T.muted, width:80, flexShrink:0 }}>{day}</span>

                  {a ? (
                    <>
                      <div style={{ display:'flex', alignItems:'center', gap:8, flex:1, flexWrap:'wrap', minWidth:160 }}>
                        <input type="time" value={a.start} onChange={e => upd(i,'start',e.target.value)}
                          style={{ border:`1px solid ${T.sageP}`, background:T.white, borderRadius:T.r10, padding:'7px 12px', fontSize:13, outline:'none', color:T.dark, fontFamily:T.fontSans }}/>
                        <span style={{ fontSize:12, color:T.muted }}>até</span>
                        <input type="time" value={a.end} onChange={e => upd(i,'end',e.target.value)}
                          style={{ border:`1px solid ${T.sageP}`, background:T.white, borderRadius:T.r10, padding:'7px 12px', fontSize:13, outline:'none', color:T.dark, fontFamily:T.fontSans }}/>
                      </div>
                      {/* ⏸ Intervalo toggle */}
                      <button type="button" onClick={() => toggleExp(i)}
                        style={{ display:'flex', alignItems:'center', gap:4, padding:'5px 10px', borderRadius:T.r10, border:`1.5px solid ${iv?T.sage:T.sageP}`, background:iv?T.sageG:T.white, color:iv?T.sage:T.muted, fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:T.fontSans, flexShrink:0, whiteSpace:'nowrap', transition:'all 0.15s' }}>
                        ⏸ {iv ? `${iv.start}–${iv.end}` : 'Intervalo'} {isExp ? '▲' : '▼'}
                      </button>
                    </>
                  ) : <span style={{ fontSize:13, color:T.muted, fontStyle:'italic' }}>Clique para ativar</span>}
                </div>

                {/* Interval panel — shown when expanded */}
                {a && isExp && (
                  <div style={{ padding:'12px 16px 14px', borderTop:`1px solid ${T.sageP}` }}>
                    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:10 }}>
                      <p style={{ fontSize:11, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.06em', margin:0 }}>
                        Intervalo — {day}
                      </p>
                      {iv && (
                        <button type="button" onClick={() => removeInterval(i)}
                          style={{ display:'flex', alignItems:'center', gap:4, background:'none', border:'none', cursor:'pointer', color:T.muted, fontSize:11, padding:'2px 4px', fontFamily:T.fontSans, transition:'color 0.15s' }}
                          onMouseEnter={e => e.currentTarget.style.color = T.red}
                          onMouseLeave={e => e.currentTarget.style.color = T.muted}>
                          <X size={11}/> Remover intervalo
                        </button>
                      )}
                    </div>
                    <div style={{ display:'flex', alignItems:'flex-end', gap:10, flexWrap:'wrap' }}>
                      <div>
                        <label style={{ display:'block', fontSize:11, fontWeight:600, color:T.muted, marginBottom:4, textTransform:'uppercase', letterSpacing:'0.04em' }}>Início</label>
                        <input type="time" value={iv?.start ?? '12:00'} onChange={e => updInterval(i,'start',e.target.value)}
                          style={{ border:`1.5px solid ${brkErrors[i]?T.red:T.sageP}`, background:T.white, borderRadius:T.r10, padding:'7px 12px', fontSize:13, outline:'none', color:T.dark, fontFamily:T.fontSans }}/>
                      </div>
                      <span style={{ fontSize:12, color:T.muted, paddingBottom:10 }}>até</span>
                      <div>
                        <label style={{ display:'block', fontSize:11, fontWeight:600, color:T.muted, marginBottom:4, textTransform:'uppercase', letterSpacing:'0.04em' }}>Fim</label>
                        <input type="time" value={iv?.end ?? '13:00'} onChange={e => updInterval(i,'end',e.target.value)}
                          style={{ border:`1.5px solid ${brkErrors[i]?T.red:T.sageP}`, background:T.white, borderRadius:T.r10, padding:'7px 12px', fontSize:13, outline:'none', color:T.dark, fontFamily:T.fontSans }}/>
                      </div>
                    </div>
                    {brkErrors[i] && (
                      <p style={{ fontSize:12, color:T.red, margin:'8px 0 0', fontWeight:500 }}>⚠ {brkErrors[i]}</p>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <button onClick={save} disabled={saving}
          style={{ width:'100%', padding:'14px', fontSize:15, fontWeight:700, color:T.cream, background:saved?T.sage:T.dark, border:'none', borderRadius:T.r14, cursor:'pointer', fontFamily:T.fontSans, transition:'background 0.2s' }}>
          {saved ? '✓ Horários salvos!' : saving ? 'Salvando...' : 'Salvar horários'}
        </button>
      </div>

      {/* Agenda blocks */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
        <AgendaBlocksSection blocks={blocks} onAdd={addBlock} onRemove={removeBlock} theme={th}/>
        {blockMsg && (
          <div style={{ marginTop:12, padding:'10px 14px', background:T.sageG, border:`1px solid ${T.sageP}`, borderRadius:T.r10, fontSize:13, color:T.sage, fontWeight:600 }}>
            ✓ {blockMsg}
          </div>
        )}
        {blockErr && (
          <div style={{ marginTop:12, padding:'10px 14px', background:T.redL, border:`1px solid rgba(220,38,38,0.2)`, borderRadius:T.r10, fontSize:13, color:T.red, fontWeight:600 }}>
            {blockErr}
          </div>
        )}
      </div>
    </div>
  )
}

const PLATFORMS = ['Google Meet','Zoom','Microsoft Teams','WhatsApp','Outra']

function fmtPrice(v: number | null | undefined) {
  if (!v || v <= 0) return null
  return `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function parsePrice(s: string): number | null {
  const n = parseFloat(s.replace(/[^\d,\.]/g, '').replace(',', '.'))
  return isNaN(n) || n <= 0 ? null : n
}

const MAX_GALLERY_PHOTOS = 6

const OPTIONAL_SECTIONS = [
  { id:'about',         label:'Sobre mim' },
  { id:'specialties',   label:'Especialidades' },
  { id:'differentials', label:'Diferenciais' },
  { id:'gallery',       label:'Galeria de fotos/vídeo' },
  { id:'testimonials',  label:'Depoimentos' },
]

function ProfileTab({ profile, onSave }: { profile: Profile|null, onSave:()=>void }) {
  const [form, setForm] = useState({ name:'', bio:'', whatsapp:'', city:'', state:'', specialties:'', crm:'', instagram:'' })
  const [saving,  setSaving]  = useState(false)
  const [saved,   setSaved]   = useState(false)
  const [savingM, setSavingM] = useState(false)
  const [savedM,  setSavedM]  = useState(false)
  const [photo,   setPhoto]   = useState('')
  const [waAutoPrefs, setWaAutoPrefs] = useState({ confirm: true, cancel: true, reschedule: true })
  const [galleryUrls, setGalleryUrls] = useState<string[]>([])
  const [introVideoUrl, setIntroVideoUrl] = useState<string|null>(null)
  const [uploadingGallery, setUploadingGallery] = useState(false)
  const [uploadingVideo, setUploadingVideo] = useState(false)
  const [mediaError, setMediaError] = useState('')
  const [testimonials, setTestimonials] = useState<Testimonial[]>([])
  const [newTesti, setNewTesti] = useState({ name:'', text:'' })
  const [savingTesti, setSavingTesti] = useState(false)
  const [themeColor, setThemeColor] = useState('sage')
  const [savingTheme, setSavingTheme] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [fontStyle, setFontStyle] = useState('default')
  const [savingFont, setSavingFont] = useState(false)
  const [hiddenSections, setHiddenSections] = useState<string[]>([])
  const [savingSections, setSavingSections] = useState(false)
  const [billing, setBilling] = useState({ advance_policy: 'none', advance_fixed_value: '', advance_percent: '', pix_key: '' })
  const [savingBilling, setSavingBilling] = useState(false)
  const [savedBilling, setSavedBilling] = useState(false)
  const [mod, setMod] = useState({
    online: false, in_person: false,
    online_platform: 'Google Meet',
    online_price: '', presential_price: '',
    clinic_name: '', clinic_address: '', clinic_maps_link: '',
  })

  useEffect(() => {
    if (!profile) return
    setForm({ name:profile.name||'', bio:profile.bio||'', whatsapp:profile.whatsapp||'', city:profile.city||'', state:profile.state||'', specialties:(profile.specialties||[]).join(', '), crm:profile.crm_cro_crp||'', instagram:profile.instagram||'' })
    setPhoto(profile.photo_url||'')
    setGalleryUrls(profile.gallery_urls||[])
    setIntroVideoUrl(profile.intro_video_url||null)
    setTestimonials(profile.testimonials||[])
    setThemeColor(profile.theme_color||'sage')
    setFontStyle(profile.font_style||'default')
    setHiddenSections(profile.hidden_sections||[])
    setBilling({
      advance_policy: profile.advance_policy || 'none',
      advance_fixed_value: profile.advance_fixed_value ? String(profile.advance_fixed_value).replace('.',',') : '',
      advance_percent: profile.advance_percent ? String(profile.advance_percent) : '',
      pix_key: profile.pix_key || '',
    })
    setMod({
      online:           profile.online            ?? false,
      in_person:        profile.in_person         ?? false,
      online_platform:  profile.online_platform   || 'Google Meet',
      online_price:     profile.online_price      ? String(profile.online_price).replace('.',',') : '',
      presential_price: profile.presential_price  ? String(profile.presential_price).replace('.',',') : '',
      clinic_name:      profile.clinic_name       || '',
      clinic_address:   profile.clinic_address    || '',
      clinic_maps_link: profile.clinic_maps_link  || '',
    })
  }, [profile])

  useEffect(() => {
    try {
      const saved = localStorage.getItem('wa_auto_prefs')
      if (saved) setWaAutoPrefs(JSON.parse(saved))
    } catch {}
  }, [])

  function saveWaPrefs(prefs: typeof waAutoPrefs) {
    setWaAutoPrefs(prefs)
    try { localStorage.setItem('wa_auto_prefs', JSON.stringify(prefs)) } catch {}
  }

  async function uploadPhoto(file: File): Promise<string> {
    const fd = new FormData(); fd.append('file', file)
    const res = await fetch('/api/upload', { method:'POST', body:fd })
    const { url } = await res.json()
    if (!url) throw new Error('Não foi possível enviar a foto. Tente novamente.')
    return url
  }

  async function onGalleryFile(file: File) {
    setMediaError(''); setUploadingGallery(true)
    try {
      const fd = new FormData(); fd.append('file', file); fd.append('kind', 'gallery')
      const res = await fetch('/api/upload-media', { method:'POST', body:fd })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Não foi possível enviar a foto.')
      setGalleryUrls(data.gallery_urls)
      onSave()
    } catch (err: any) {
      setMediaError(err.message || 'Erro ao enviar foto.')
    } finally {
      setUploadingGallery(false)
    }
  }

  async function removeGalleryPhoto(url: string) {
    setMediaError('')
    try {
      const res = await fetch('/api/upload-media', { method:'DELETE', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ kind:'gallery', url }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Não foi possível remover a foto.')
      setGalleryUrls(data.gallery_urls)
      onSave()
    } catch (err: any) {
      setMediaError(err.message || 'Erro ao remover foto.')
    }
  }

  async function onVideoFile(file: File) {
    setMediaError(''); setUploadingVideo(true)
    try {
      const fd = new FormData(); fd.append('file', file); fd.append('kind', 'video')
      const res = await fetch('/api/upload-media', { method:'POST', body:fd })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Não foi possível enviar o vídeo.')
      setIntroVideoUrl(data.url)
      onSave()
    } catch (err: any) {
      setMediaError(err.message || 'Erro ao enviar vídeo.')
    } finally {
      setUploadingVideo(false)
    }
  }

  async function removeVideo() {
    setMediaError('')
    try {
      const res = await fetch('/api/upload-media', { method:'DELETE', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ kind:'video' }) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Não foi possível remover o vídeo.')
      setIntroVideoUrl(null)
      onSave()
    } catch (err: any) {
      setMediaError(err.message || 'Erro ao remover vídeo.')
    }
  }

  async function chooseTheme(id: string) {
    if (!profile || id === themeColor) return
    setThemeColor(id); setSavingTheme(true)
    const { error } = await supabase.from('profiles').update({ theme_color: id }).eq('id', profile.id)
    setSavingTheme(false)
    if (error) { setMediaError('Não foi possível salvar a cor.'); return }
    onSave()
  }

  async function chooseFont(id: string) {
    if (!profile || id === fontStyle) return
    setFontStyle(id); setSavingFont(true)
    const { error } = await supabase.from('profiles').update({ font_style: id }).eq('id', profile.id)
    setSavingFont(false)
    if (error) { setMediaError('Não foi possível salvar a fonte.'); return }
    onSave()
  }

  async function toggleSection(id: string) {
    if (!profile) return
    const updated = hiddenSections.includes(id) ? hiddenSections.filter(s=>s!==id) : [...hiddenSections, id]
    setHiddenSections(updated); setSavingSections(true)
    const { error } = await supabase.from('profiles').update({ hidden_sections: updated }).eq('id', profile.id)
    setSavingSections(false)
    if (error) { setMediaError('Não foi possível salvar as seções.'); return }
    onSave()
  }

  async function saveBilling() {
    if (!profile) return
    setSavingBilling(true)
    const { error } = await supabase.from('profiles').update({
      advance_policy: billing.advance_policy,
      advance_fixed_value: billing.advance_fixed_value ? parseFloat(billing.advance_fixed_value.replace(',','.')) : null,
      advance_percent: billing.advance_percent ? parseFloat(billing.advance_percent) : null,
      pix_key: billing.pix_key.trim() || null,
    }).eq('id', profile.id)
    setSavingBilling(false)
    if (error) { setMediaError('Não foi possível salvar a política de cobrança.'); return }
    setSavedBilling(true); setTimeout(()=>setSavedBilling(false), 2000)
    onSave()
  }

  const MAX_TESTIMONIALS = 6

  async function addTestimonial() {
    if (!profile) return
    const name = newTesti.name.trim(), text = newTesti.text.trim()
    if (!name || !text || testimonials.length >= MAX_TESTIMONIALS) return
    setSavingTesti(true)
    const updated = [...testimonials, { name, text }]
    const { error } = await supabase.from('profiles').update({ testimonials: updated }).eq('id', profile.id)
    setSavingTesti(false)
    if (error) { setMediaError('Não foi possível salvar o depoimento.'); return }
    setTestimonials(updated); setNewTesti({ name:'', text:'' }); onSave()
  }

  async function removeTestimonial(i: number) {
    if (!profile) return
    const updated = testimonials.filter((_,idx)=>idx!==i)
    const { error } = await supabase.from('profiles').update({ testimonials: updated }).eq('id', profile.id)
    if (error) { setMediaError('Não foi possível remover o depoimento.'); return }
    setTestimonials(updated); onSave()
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!profile) return; setSaving(true)
    await supabase.from('profiles').update({
      name: form.name, bio: form.bio, whatsapp: form.whatsapp,
      city: form.city, state: form.state, crm_cro_crp: form.crm,
      instagram: form.instagram,
      specialties: form.specialties ? form.specialties.split(',').map((s:string)=>s.trim()).filter(Boolean) : [],
    }).eq('id', profile.id)
    setSaving(false); setSaved(true); onSave(); setTimeout(()=>setSaved(false),2500)
  }

  async function saveModality(e: React.FormEvent) {
    e.preventDefault(); if (!profile) return; setSavingM(true)
    await supabase.from('profiles').update({
      online:           mod.online,
      in_person:        mod.in_person,
      online_platform:  mod.online && mod.online_platform ? mod.online_platform : null,
      online_price:     mod.online ? parsePrice(mod.online_price) : null,
      presential_price: mod.in_person ? parsePrice(mod.presential_price) : null,
      clinic_name:      mod.in_person && mod.clinic_name ? mod.clinic_name : null,
      clinic_address:   mod.in_person && mod.clinic_address ? mod.clinic_address : null,
      clinic_maps_link: mod.in_person && mod.clinic_maps_link ? mod.clinic_maps_link : null,
    }).eq('id', profile.id)
    setSavingM(false); setSavedM(true); onSave(); setTimeout(()=>setSavedM(false),2500)
  }

  function upd(k:string,v:string) { setForm(f=>({...f,[k]:v})) }
  function updM(k:string,v:any)  { setMod(m=>({...m,[k]:v}))  }

  const inputStyle = { width:'100%', padding:'12px 16px', fontSize:14, color:T.dark, background:T.off, border:`2px solid ${T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, transition:'border-color 0.2s', boxSizing:'border-box' as const }

  return (
    <div className="anim-fade">
      <h1 style={{ fontFamily:T.fontSerif, fontSize:28, color:T.dark, marginBottom:6 }}>Meu perfil</h1>
      <p style={{ fontSize:14, color:T.muted, marginBottom:24 }}>Essas informações aparecem na sua página pública.</p>

      {/* ── IDENTIDADE VISUAL ── */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:4 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <span style={{ fontSize:20 }}>🎨</span>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:19, color:T.dark, margin:0 }}>Identidade visual</h2>
          </div>
          {savingTheme && <span style={{ fontSize:12, color:T.muted }}>Salvando...</span>}
        </div>
        <p style={{ fontSize:13, color:T.muted, margin:'0 0 16px' }}>
          Escolha a combinação de cores da sua página pública. A mudança é aplicada na hora.
        </p>

        {(() => {
          const current = PALETTE_GROUPS.flatMap(g=>g.swatches).find(p=>p.id===themeColor)
          return (
            <button type="button" onClick={()=>setPaletteOpen(o=>!o)}
              style={{ display:'flex', alignItems:'center', justifyContent:'space-between', width:'100%', background:T.off, border:`1px solid ${T.nude}`, borderRadius:T.r14, padding:'12px 16px', cursor:'pointer', fontFamily:T.fontSans, marginBottom: paletteOpen?18:0 }}>
              <span style={{ display:'flex', alignItems:'center', gap:12 }}>
                {current && (
                  <span style={{ display:'flex', width:44, height:26, borderRadius:T.r8, overflow:'hidden', border:'1px solid rgba(0,0,0,0.08)', flexShrink:0 }}>
                    <span style={{ flex:1, background:current.light }}/>
                    <span style={{ flex:1, background:current.primary }}/>
                    <span style={{ flex:1, background:current.dark }}/>
                  </span>
                )}
                <span style={{ fontSize:14, fontWeight:600, color:T.dark }}>{current?.name || 'Escolher cor'}</span>
              </span>
              <ChevronDown size={18} color={T.muted} style={{ transform: paletteOpen?'rotate(180deg)':'none', transition:'transform 0.2s' }}/>
            </button>
          )
        })()}

        {paletteOpen && (
          <div style={{ display:'flex', flexDirection:'column', gap:18 }}>
            {PALETTE_GROUPS.map(group => (
              <div key={group.id}>
                <p style={{ fontSize:12, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.05em', margin:'0 0 10px' }}>{group.label}</p>
                <div style={{ display:'flex', flexWrap:'wrap', gap:12 }}>
                  {group.swatches.map(p => (
                    <button key={p.id} type="button" onClick={()=>chooseTheme(p.id)} title={p.name}
                      style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:6, background:'none', border:'none', cursor:'pointer', padding:4, fontFamily:T.fontSans }}>
                      <span style={{
                        display:'flex', width:64, height:36, borderRadius:T.r10, overflow:'hidden',
                        border: themeColor===p.id ? `2.5px solid ${T.dark}` : '1px solid rgba(0,0,0,0.08)',
                        boxShadow: themeColor===p.id ? `0 0 0 3px ${p.primary}33` : '0 1px 3px rgba(0,0,0,0.1)',
                        transition:'all 0.15s',
                      }}>
                        <span style={{ flex:1, background:p.light }}/>
                        <span style={{ flex:1, background:p.primary }}/>
                        <span style={{ flex:1, background:p.dark }}/>
                      </span>
                      <span style={{ fontSize:10.5, color: themeColor===p.id ? T.dark : T.muted, fontWeight: themeColor===p.id ? 700 : 500 }}>{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        <div style={{ height:1, background:T.nude, margin:'22px 0 18px' }}/>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:14 }}>
          <p style={{ fontSize:12, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.05em', margin:0 }}>Fonte</p>
          {savingFont && <span style={{ fontSize:12, color:T.muted }}>Salvando...</span>}
        </div>
        <div style={{ display:'flex', flexWrap:'wrap', gap:12 }}>
          {FONT_OPTIONS.map(f => (
            <button key={f.id} type="button" onClick={()=>chooseFont(f.id)}
              style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:6, padding:'14px 20px', borderRadius:T.r14, cursor:'pointer', background: fontStyle===f.id ? T.off : 'transparent', border: fontStyle===f.id ? `2px solid ${T.sage}` : `2px solid ${T.nude}` }}>
              <span style={{ fontFamily:f.serif, fontSize:22, color:T.dark }}>Aa</span>
              <span style={{ fontSize:11, color: fontStyle===f.id ? T.dark : T.muted, fontWeight: fontStyle===f.id ? 700 : 500 }}>{f.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── SEÇÕES VISÍVEIS ── */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:4 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <span style={{ fontSize:20 }}>👁️</span>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:19, color:T.dark, margin:0 }}>Seções da página</h2>
          </div>
          {savingSections && <span style={{ fontSize:12, color:T.muted }}>Salvando...</span>}
        </div>
        <p style={{ fontSize:13, color:T.muted, margin:'0 0 18px' }}>
          Desative seções que não quer mostrar na sua página pública (uma seção só aparece se, além de ativa, tiver conteúdo preenchido).
        </p>
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          {OPTIONAL_SECTIONS.map(s => {
            const on = !hiddenSections.includes(s.id)
            return (
              <label key={s.id} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 14px', background:T.off, borderRadius:T.r12, border:`1px solid ${T.nude}`, cursor:'pointer' }}>
                <span style={{ fontSize:14, fontWeight:600, color:T.dark }}>{s.label}</span>
                <span onClick={()=>toggleSection(s.id)} style={{ width:42, height:24, borderRadius:T.r100, background: on ? T.sage : T.nude, position:'relative', transition:'background 0.2s', flexShrink:0 }}>
                  <span style={{ position:'absolute', top:2, left: on?20:2, width:20, height:20, borderRadius:'50%', background:'#fff', boxShadow:'0 1px 3px rgba(0,0,0,0.25)', transition:'left 0.2s' }}/>
                </span>
              </label>
            )
          })}
        </div>
      </div>

      {/* Photo */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <PhotoCropper value={photo} onChange={setPhoto} onUpload={uploadPhoto}/>
      </div>

      {/* Info form */}
      <form onSubmit={save} style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
          {[['name','Nome completo','Dra. Ana Beatriz Silva'],['crm','CRM / CRO / CRP','CRP 06/12345'],['whatsapp','WhatsApp','(11) 99999-9999'],['instagram','Instagram','@usuario'],['city','Cidade','São Paulo'],['state','Estado','SP']].map(([k,l,p])=>(
            <div key={k}>
              <label style={{ display:'block', fontSize:13, fontWeight:600, color:T.dark, marginBottom:6 }}>{l}</label>
              <InputF value={(form as any)[k]} onChange={(v:string)=>upd(k,v)} placeholder={p} maxLen={k==='state'?2:undefined}/>
            </div>
          ))}
        </div>
        <div style={{ marginTop:4 }}>
          <label style={{ display:'block', fontSize:13, fontWeight:600, color:T.dark, marginBottom:10 }}>Especialidades</label>
          <div style={{ background:T.off, borderRadius:T.r12, padding:'16px', border:`1px solid ${T.nude}` }}>
            <DynamicSpecialties
              profession={profile?.profession || ''}
              value={form.specialties ? form.specialties.split(',').map((s:string)=>s.trim()).filter(Boolean) : []}
              onChange={specs => upd('specialties', specs.join(', '))}
            />
          </div>
        </div>
        <div style={{ marginTop:4 }}>
          <label style={{ display:'block', fontSize:13, fontWeight:600, color:T.dark, marginBottom:6 }}>Bio</label>
          <textarea rows={4} value={form.bio} onChange={e=>upd('bio',e.target.value)}
            style={{ ...inputStyle, resize:'vertical' }}
            onFocus={e=>e.target.style.borderColor=T.sage} onBlur={e=>e.target.style.borderColor=T.nude}/>
        </div>
        <button type="submit" disabled={saving} style={{ marginTop:20, width:'100%', padding:'14px', fontSize:15, fontWeight:700, color:T.cream, background:saved?T.sage:T.dark, border:'none', borderRadius:T.r14, cursor:'pointer', fontFamily:T.fontSans, transition:'background 0.2s' }}>
          {saved ? '✓ Perfil salvo!' : saving ? 'Salvando...' : 'Salvar perfil'}
        </button>
      </form>

      {/* ── MODALIDADES ── */}
      <form onSubmit={saveModality} style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <h2 style={{ fontFamily:T.fontSerif, fontSize:19, color:T.dark, margin:'0 0 4px' }}>Modalidades de Atendimento</h2>
        <p style={{ fontSize:13, color:T.muted, margin:'0 0 20px' }}>Configure como você atende e os valores cobrados. Tudo é opcional.</p>

        {/* Presencial */}
        <div style={{ border:`2px solid ${mod.in_person ? T.sage : T.nude}`, borderRadius:T.r16, padding:20, marginBottom:14, transition:'border-color 0.2s' }}>
          <label style={{ display:'flex', alignItems:'center', gap:12, cursor:'pointer', marginBottom: mod.in_person ? 20 : 0 }}>
            <div onClick={()=>updM('in_person',!mod.in_person)}
              style={{ width:22, height:22, borderRadius:6, border:`2px solid ${mod.in_person?T.sage:T.nude}`, background:mod.in_person?T.sage:'transparent', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, cursor:'pointer', transition:'all 0.15s' }}>
              {mod.in_person && <span style={{ color:'#fff', fontSize:13, lineHeight:1 }}>✓</span>}
            </div>
            <div>
              <span style={{ fontSize:15, fontWeight:700, color:T.dark }}>📍 Atendimento Presencial</span>
              {!mod.in_person && <span style={{ fontSize:12, color:T.muted, marginLeft:8 }}>Clique para ativar</span>}
            </div>
          </label>
          {mod.in_person && (
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              <div>
                <label style={{ display:'block', fontSize:12, fontWeight:600, color:T.muted, marginBottom:6 }}>Nome do consultório / clínica (opcional)</label>
                <input value={mod.clinic_name} onChange={e=>updM('clinic_name',e.target.value)}
                  placeholder="Clínica Bem-Estar"
                  style={inputStyle}
                  onFocus={e=>e.currentTarget.style.borderColor=T.sage} onBlur={e=>e.currentTarget.style.borderColor=T.nude}/>
              </div>
              <div>
                <label style={{ display:'block', fontSize:12, fontWeight:600, color:T.muted, marginBottom:6 }}>Endereço completo (opcional)</label>
                <input value={mod.clinic_address} onChange={e=>updM('clinic_address',e.target.value)}
                  placeholder="Rua das Flores, 123, Sala 4 — Jardim Paulista, São Paulo/SP, CEP 01401-001"
                  style={inputStyle}
                  onFocus={e=>e.currentTarget.style.borderColor=T.sage} onBlur={e=>e.currentTarget.style.borderColor=T.nude}/>
              </div>
              <div>
                <label style={{ display:'block', fontSize:12, fontWeight:600, color:T.muted, marginBottom:6 }}>Link do Google Maps (opcional)</label>
                <input value={mod.clinic_maps_link} onChange={e=>updM('clinic_maps_link',e.target.value)}
                  placeholder="https://maps.google.com/..."
                  style={inputStyle}
                  onFocus={e=>e.currentTarget.style.borderColor=T.sage} onBlur={e=>e.currentTarget.style.borderColor=T.nude}/>
              </div>
              <div>
                <label style={{ display:'block', fontSize:12, fontWeight:600, color:T.muted, marginBottom:6 }}>Valor da consulta presencial (opcional)</label>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <span style={{ fontSize:14, fontWeight:600, color:T.muted, whiteSpace:'nowrap' }}>R$</span>
                  <input value={mod.presential_price} onChange={e=>updM('presential_price',e.target.value)}
                    placeholder="180,00"
                    style={{ ...inputStyle, width:'auto', flex:1 }}
                    onFocus={e=>e.currentTarget.style.borderColor=T.sage} onBlur={e=>e.currentTarget.style.borderColor=T.nude}/>
                </div>
                <p style={{ fontSize:11, color:T.muted, margin:'5px 0 0' }}>Se não preenchido, o valor não aparece na sua página.</p>
              </div>
            </div>
          )}
        </div>

        {/* Online */}
        <div style={{ border:`2px solid ${mod.online ? T.sage : T.nude}`, borderRadius:T.r16, padding:20, marginBottom:20, transition:'border-color 0.2s' }}>
          <label style={{ display:'flex', alignItems:'center', gap:12, cursor:'pointer', marginBottom: mod.online ? 20 : 0 }}>
            <div onClick={()=>updM('online',!mod.online)}
              style={{ width:22, height:22, borderRadius:6, border:`2px solid ${mod.online?T.sage:T.nude}`, background:mod.online?T.sage:'transparent', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, cursor:'pointer', transition:'all 0.15s' }}>
              {mod.online && <span style={{ color:'#fff', fontSize:13, lineHeight:1 }}>✓</span>}
            </div>
            <div>
              <span style={{ fontSize:15, fontWeight:700, color:T.dark }}>💻 Atendimento Online</span>
              {!mod.online && <span style={{ fontSize:12, color:T.muted, marginLeft:8 }}>Clique para ativar</span>}
            </div>
          </label>
          {mod.online && (
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              <div>
                <label style={{ display:'block', fontSize:12, fontWeight:600, color:T.muted, marginBottom:6 }}>Plataforma utilizada</label>
                <select value={mod.online_platform} onChange={e=>updM('online_platform',e.target.value)}
                  style={{ ...inputStyle, cursor:'pointer' }}>
                  {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label style={{ display:'block', fontSize:12, fontWeight:600, color:T.muted, marginBottom:6 }}>Valor da consulta online (opcional)</label>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <span style={{ fontSize:14, fontWeight:600, color:T.muted, whiteSpace:'nowrap' }}>R$</span>
                  <input value={mod.online_price} onChange={e=>updM('online_price',e.target.value)}
                    placeholder="150,00"
                    style={{ ...inputStyle, width:'auto', flex:1 }}
                    onFocus={e=>e.currentTarget.style.borderColor=T.sage} onBlur={e=>e.currentTarget.style.borderColor=T.nude}/>
                </div>
                <p style={{ fontSize:11, color:T.muted, margin:'5px 0 0' }}>Se não preenchido, o valor não aparece na sua página.</p>
              </div>
            </div>
          )}
        </div>

        <button type="submit" disabled={savingM} style={{ width:'100%', padding:'14px', fontSize:15, fontWeight:700, color:T.cream, background:savedM?T.sage:T.dark, border:'none', borderRadius:T.r14, cursor:'pointer', fontFamily:T.fontSans, transition:'background 0.2s' }}>
          {savedM ? '✓ Modalidades salvas!' : savingM ? 'Salvando...' : 'Salvar modalidades'}
        </button>
      </form>

      {/* ── POLÍTICA DE COBRANÇA (Financeiro) ── */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:4, flexWrap:'wrap', gap:10 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <span style={{ fontSize:20 }}>💸</span>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:19, color:T.dark, margin:0 }}>Política de Cobrança</h2>
          </div>
          <span style={{ background:T.sageG, color:T.sage, border:`1px solid ${T.sageP}`, fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:T.r100 }}>💎 Premium</span>
        </div>
        <p style={{ fontSize:13, color:T.muted, margin:'0 0 20px' }}>
          Defina se você cobra adiantamento antes de confirmar um agendamento. Você revisa e envia a cobrança pelo WhatsApp — nada é marcado como pago automaticamente.
        </p>

        {profile?.plan !== 'premium' ? (
          <div style={{ background:T.off, border:`1px dashed ${T.nude}`, borderRadius:T.r16, padding:'24px 20px', textAlign:'center' }}>
            <p style={{ fontSize:14, color:T.dark, fontWeight:600, margin:'0 0 6px' }}>Recurso exclusivo do plano Premium</p>
            <p style={{ fontSize:13, color:T.muted, margin:'0 0 16px' }}>Faça upgrade para controlar cobrança de adiantamento e ter acesso ao módulo financeiro.</p>
            <Link href="/planos" style={{ display:'inline-block', padding:'10px 20px', fontSize:13, fontWeight:700, color:T.cream, background:T.dark, borderRadius:T.r12, textDecoration:'none' }}>
              Ver planos
            </Link>
          </div>
        ) : (
          <>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))', gap:10, marginBottom:16 }}>
              {([
                ['none','Sem adiantamento'],['fixed','Valor fixo'],['percent','Percentual'],['full','Integral antecipado'],
              ] as const).map(([id,label]) => (
                <button key={id} type="button" onClick={()=>setBilling(b=>({...b, advance_policy:id}))}
                  style={{ padding:'11px 10px', borderRadius:T.r12, border:`2px solid ${billing.advance_policy===id?T.sage:T.nude}`, background:billing.advance_policy===id?T.sageG:T.white, color:billing.advance_policy===id?T.sage:T.muted, fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:T.fontSans }}>
                  {label}
                </button>
              ))}
            </div>
            {billing.advance_policy === 'fixed' && (
              <div style={{ marginBottom:16 }}>
                <label style={{ display:'block', fontSize:13, fontWeight:700, color:T.dark, marginBottom:8 }}>Valor fixo do adiantamento (R$)</label>
                <input value={billing.advance_fixed_value} onChange={e=>setBilling(b=>({...b, advance_fixed_value:e.target.value}))} placeholder="100,00"
                  style={{ width:'100%', maxWidth:220, padding:'12px 16px', fontSize:14, color:T.dark, background:T.off, border:`2px solid ${T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box' }}/>
              </div>
            )}
            {billing.advance_policy === 'percent' && (
              <div style={{ marginBottom:16 }}>
                <label style={{ display:'block', fontSize:13, fontWeight:700, color:T.dark, marginBottom:8 }}>Percentual de adiantamento (%)</label>
                <input value={billing.advance_percent} onChange={e=>setBilling(b=>({...b, advance_percent:e.target.value}))} placeholder="50"
                  style={{ width:'100%', maxWidth:220, padding:'12px 16px', fontSize:14, color:T.dark, background:T.off, border:`2px solid ${T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box' }}/>
              </div>
            )}
            <div style={{ marginBottom:16 }}>
              <label style={{ display:'block', fontSize:13, fontWeight:700, color:T.dark, marginBottom:8 }}>Chave Pix <span style={{ fontSize:11, color:T.muted, fontWeight:400 }}>(para gerar Copia e Cola e QR Code nas cobranças)</span></label>
              <input value={billing.pix_key} onChange={e=>setBilling(b=>({...b, pix_key:e.target.value}))} placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória"
                style={{ width:'100%', padding:'12px 16px', fontSize:14, color:T.dark, background:T.off, border:`2px solid ${T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, boxSizing:'border-box' }}/>
            </div>
            <button type="button" onClick={saveBilling} disabled={savingBilling} style={{ width:'100%', padding:'14px', fontSize:15, fontWeight:700, color:T.cream, background:savedBilling?T.sage:T.dark, border:'none', borderRadius:T.r14, cursor:'pointer', fontFamily:T.fontSans, transition:'background 0.2s' }}>
              {savedBilling ? '✓ Política salva!' : savingBilling ? 'Salvando...' : 'Salvar política de cobrança'}
            </button>
          </>
        )}
      </div>

      {/* ── GALERIA E VÍDEO ── */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:4, flexWrap:'wrap', gap:10 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <span style={{ fontSize:20 }}>🖼️</span>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:19, color:T.dark, margin:0 }}>Galeria de Fotos e Vídeo</h2>
          </div>
          <span style={{ background:T.sageG, color:T.sage, border:`1px solid ${T.sageP}`, fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:T.r100 }}>💎 Premium</span>
        </div>
        <p style={{ fontSize:13, color:T.muted, margin:'0 0 20px' }}>
          Mostre fotos do seu espaço e um vídeo de apresentação na sua página pública.
        </p>

        {profile?.plan !== 'premium' ? (
          <div style={{ background:T.off, border:`1px dashed ${T.nude}`, borderRadius:T.r16, padding:'24px 20px', textAlign:'center' }}>
            <p style={{ fontSize:14, color:T.dark, fontWeight:600, margin:'0 0 6px' }}>Recurso exclusivo do plano Premium</p>
            <p style={{ fontSize:13, color:T.muted, margin:'0 0 16px' }}>Faça upgrade para adicionar fotos da galeria e um vídeo de apresentação na sua página.</p>
            <Link href="/planos" style={{ display:'inline-block', padding:'10px 20px', fontSize:13, fontWeight:700, color:T.cream, background:T.dark, borderRadius:T.r12, textDecoration:'none' }}>
              Ver planos
            </Link>
          </div>
        ) : (
          <>
            {mediaError && (
              <div style={{ marginBottom:16, padding:'10px 14px', background:T.redL, border:`1px solid rgba(220,38,38,0.2)`, borderRadius:T.r10, fontSize:13, color:T.red, fontWeight:600 }}>
                {mediaError}
              </div>
            )}

            {/* Gallery */}
            <p style={{ fontSize:13, fontWeight:600, color:T.dark, margin:'0 0 10px' }}>Fotos ({galleryUrls.length}/{MAX_GALLERY_PHOTOS})</p>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(100px,1fr))', gap:10, marginBottom:14 }}>
              {galleryUrls.map(url => (
                <div key={url} style={{ position:'relative', aspectRatio:'1', borderRadius:T.r12, overflow:'hidden', border:`1px solid ${T.nude}` }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" style={{ width:'100%', height:'100%', objectFit:'cover', display:'block' }}/>
                  <button onClick={()=>removeGalleryPhoto(url)} aria-label="Remover foto"
                    style={{ position:'absolute', top:6, right:6, width:24, height:24, borderRadius:'50%', border:'none', background:'rgba(0,0,0,0.6)', color:'#fff', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                    <X size={14}/>
                  </button>
                </div>
              ))}
              {galleryUrls.length < MAX_GALLERY_PHOTOS && (
                <label style={{ aspectRatio:'1', borderRadius:T.r12, border:`2px dashed ${T.nude}`, display:'flex', alignItems:'center', justifyContent:'center', cursor:uploadingGallery?'wait':'pointer', color:T.muted, fontSize:12, textAlign:'center', padding:8 }}>
                  {uploadingGallery ? 'Enviando...' : '+ Adicionar foto'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display:'none' }} disabled={uploadingGallery}
                    onChange={e => { const f = e.target.files?.[0]; if (f) onGalleryFile(f); e.target.value='' }}/>
                </label>
              )}
            </div>
            <p style={{ fontSize:11, color:T.muted, margin:'0 0 20px' }}>JPEG, PNG ou WebP, até 5MB por foto. Use fotos quadradas (1:1) para não cortar partes importantes da imagem.</p>

            {/* Video */}
            <p style={{ fontSize:13, fontWeight:600, color:T.dark, margin:'0 0 10px' }}>Vídeo de apresentação</p>
            <p style={{ fontSize:12, color:T.muted, margin:'0 0 12px', background:T.off, border:`1px solid ${T.nude}`, borderRadius:T.r10, padding:'10px 12px' }}>
              📹 Grave na <strong>vertical</strong>, proporção <strong>9:16</strong> (igual Stories/Reels). Ele toca em loop, sem som, como um GIF na sua página pública — então não precisa de áudio nem de narração.
            </p>
            {introVideoUrl ? (
              <div style={{ position:'relative', maxWidth:180 }}>
                <video src={introVideoUrl} autoPlay muted loop playsInline style={{ width:'100%', aspectRatio:'9/16', objectFit:'cover', borderRadius:T.r12, border:`1px solid ${T.nude}`, display:'block' }}/>
                <button onClick={removeVideo} style={{ marginTop:10, padding:'8px 16px', fontSize:12, fontWeight:600, color:T.red, background:T.redL, border:'none', borderRadius:T.r10, cursor:'pointer' }}>
                  Remover vídeo
                </button>
              </div>
            ) : (
              <label style={{ display:'inline-block', padding:'10px 18px', fontSize:13, fontWeight:600, color:T.dark, background:T.off, border:`2px dashed ${T.nude}`, borderRadius:T.r12, cursor:uploadingVideo?'wait':'pointer' }}>
                {uploadingVideo ? 'Enviando...' : '+ Adicionar vídeo'}
                <input type="file" accept="video/mp4,video/webm" style={{ display:'none' }} disabled={uploadingVideo}
                  onChange={e => { const f = e.target.files?.[0]; if (f) onVideoFile(f); e.target.value='' }}/>
              </label>
            )}
            <p style={{ fontSize:11, color:T.muted, margin:'10px 0 0' }}>MP4 ou WebM, até 20MB.</p>
          </>
        )}
      </div>

      {/* ── DEPOIMENTOS ── */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:4 }}>
          <span style={{ fontSize:20 }}>💬</span>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:19, color:T.dark, margin:0 }}>Depoimentos</h2>
        </div>
        <p style={{ fontSize:13, color:T.muted, margin:'0 0 20px' }}>
          Avaliações de pacientes/clientes aparecem na sua página pública. Se não houver nenhum, a seção fica oculta.
        </p>

        {testimonials.length > 0 && (
          <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:18 }}>
            {testimonials.map((t,i) => (
              <div key={i} style={{ position:'relative', background:T.off, border:`1px solid ${T.nude}`, borderRadius:T.r12, padding:'14px 16px' }}>
                <button onClick={()=>removeTestimonial(i)} aria-label="Remover depoimento"
                  style={{ position:'absolute', top:10, right:10, width:22, height:22, borderRadius:'50%', border:'none', background:'rgba(0,0,0,0.08)', color:T.muted, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
                  <X size={12}/>
                </button>
                <p style={{ fontSize:13, color:T.dark, margin:'0 0 6px', paddingRight:24, fontStyle:'italic' }}>&ldquo;{t.text}&rdquo;</p>
                <p style={{ fontSize:12, color:T.muted, margin:0, fontWeight:700 }}>— {t.name}</p>
              </div>
            ))}
          </div>
        )}

        {testimonials.length < MAX_TESTIMONIALS ? (
          <div style={{ background:T.off, border:`1px dashed ${T.nude}`, borderRadius:T.r14, padding:16 }}>
            <input value={newTesti.name} onChange={e=>setNewTesti(v=>({...v,name:e.target.value}))}
              placeholder="Nome de quem avaliou" style={{ ...inputStyle, marginBottom:10 }}
              onFocus={e=>e.currentTarget.style.borderColor=T.sage} onBlur={e=>e.currentTarget.style.borderColor=T.nude}/>
            <textarea rows={2} value={newTesti.text} onChange={e=>setNewTesti(v=>({...v,text:e.target.value}))}
              placeholder="O que essa pessoa disse sobre o atendimento" style={{ ...inputStyle, resize:'vertical', marginBottom:10 }}
              onFocus={e=>e.currentTarget.style.borderColor=T.sage} onBlur={e=>e.currentTarget.style.borderColor=T.nude}/>
            <button onClick={addTestimonial} disabled={savingTesti || !newTesti.name.trim() || !newTesti.text.trim()}
              style={{ padding:'10px 18px', fontSize:13, fontWeight:700, color:T.cream, background:T.dark, border:'none', borderRadius:T.r12, cursor:'pointer', opacity:(savingTesti||!newTesti.name.trim()||!newTesti.text.trim())?0.5:1 }}>
              {savingTesti ? 'Salvando...' : '+ Adicionar depoimento'}
            </button>
          </div>
        ) : (
          <p style={{ fontSize:12, color:T.muted, margin:0 }}>Limite de {MAX_TESTIMONIALS} depoimentos atingido.</p>
        )}
      </div>

      {/* ── WHATSAPP ── */}
      <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, marginBottom:20 }}>
        <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:4 }}>
          <span style={{ fontSize:20 }}>💬</span>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:19, color:T.dark, margin:0 }}>WhatsApp</h2>
        </div>
        <p style={{ fontSize:13, color:T.muted, margin:'0 0 20px' }}>
          O número de WhatsApp cadastrado no seu perfil é usado para abrir conversas com seus pacientes. Nenhuma configuração adicional é necessária.
        </p>

        {profile?.whatsapp ? (
          <div style={{ background:T.sageG, border:`1px solid ${T.sageP}`, borderRadius:T.r12, padding:'12px 16px', marginBottom:20, display:'flex', alignItems:'center', gap:10 }}>
            <span style={{ fontSize:16 }}>✅</span>
            <div>
              <p style={{ fontSize:13, fontWeight:600, color:T.sage, margin:0 }}>Número cadastrado</p>
              <p style={{ fontSize:13, color:T.mid, margin:0 }}>{profile.whatsapp}</p>
            </div>
          </div>
        ) : (
          <div style={{ background:T.amberL, border:`1px solid rgba(217,119,6,0.2)`, borderRadius:T.r12, padding:'12px 16px', marginBottom:20 }}>
            <p style={{ fontSize:13, color:T.amber, margin:0 }}>⚠️ Cadastre seu número de WhatsApp no formulário acima para habilitar os botões de WhatsApp.</p>
          </div>
        )}

        <p style={{ fontSize:13, fontWeight:600, color:T.dark, margin:'0 0 12px' }}>Envio de WhatsApp</p>
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          {([
            { key:'confirm',    label:'Abrir automaticamente o WhatsApp ao confirmar um agendamento' },
            { key:'cancel',     label:'Abrir automaticamente o WhatsApp ao cancelar um agendamento' },
            { key:'reschedule', label:'Abrir automaticamente o WhatsApp ao reagendar um agendamento' },
          ] as { key: keyof typeof waAutoPrefs, label: string }[]).map(({ key, label }) => (
            <label key={key} style={{ display:'flex', alignItems:'center', gap:10, cursor:'pointer' }}>
              <input type="checkbox" checked={waAutoPrefs[key]}
                onChange={e => saveWaPrefs({ ...waAutoPrefs, [key]: e.target.checked })}
                style={{ width:16, height:16, accentColor:T.sage, cursor:'pointer' }}/>
              <span style={{ fontSize:13, color:T.dark }}>{label}</span>
            </label>
          ))}
        </div>
        <p style={{ fontSize:12, color:T.muted, margin:'14px 0 0' }}>
          Quando marcado, ao realizar a ação o WhatsApp abre com a mensagem já preenchida para envio manual.
        </p>
      </div>

      {profile && (
        <div style={{ marginTop:4, background:T.sageG, border:`1px solid ${T.sageP}`, borderRadius:T.r16, padding:'16px 20px', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <div>
            <p style={{ fontWeight:600, color:T.sage, fontSize:14, margin:0 }}>Sua página pública</p>
            <p style={{ fontSize:12, color:T.mid, margin:0 }}>organizaplusapp.com.br/p/{profile.slug}</p>
          </div>
          <Link href={`/p/${profile.slug}`} target="_blank" style={{ display:'flex', alignItems:'center', gap:5, color:T.sage, fontSize:13, fontWeight:600, textDecoration:'none' }}>
            Ver <ExternalLink size={13}/>
          </Link>
        </div>
      )}
    </div>
  )
}

function InputF({ value, onChange, placeholder, maxLen }: { value:string, onChange:(v:string)=>void, placeholder?:string, maxLen?:number }) {
  const [f,setF] = useState(false)
  return <input value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} maxLength={maxLen}
    style={{ width:'100%', padding:'12px 16px', fontSize:14, color:T.dark, background:T.off, border:`2px solid ${f?T.sage:T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, transition:'border-color 0.2s' }}
    onFocus={()=>setF(true)} onBlur={()=>setF(false)}/>
}

function PixCharge({ pixKey, merchantName, amount }: { pixKey:string, merchantName:string, amount:number }) {
  const [qr, setQr] = useState('')
  const [copied, setCopied] = useState(false)
  const payload = buildPixPayload({ pixKey, merchantName, amount })

  useEffect(() => {
    let active = true
    import('qrcode').then((mod: any) => (mod.default ?? mod).toDataURL(payload, { width: 160, margin: 1 }))
      .then(url => { if (active) setQr(url) }).catch(()=>{})
    return () => { active = false }
  }, [payload])

  return (
    <div style={{ display:'flex', gap:12, alignItems:'center', flexWrap:'wrap' }}>
      {qr && <img src={qr} alt="QR Code Pix" style={{ width:84, height:84, borderRadius:T.r10, border:`1px solid ${T.nude}` }}/>}
      <div style={{ flex:1, minWidth:160 }}>
        <p style={{ fontSize:10, fontWeight:700, color:T.muted, margin:'0 0 4px', textTransform:'uppercase' }}>Pix Copia e Cola</p>
        <div style={{ display:'flex', gap:6 }}>
          <input readOnly value={payload} style={{ flex:1, fontSize:10, padding:'6px 8px', borderRadius:T.r8, border:`1px solid ${T.nude}`, color:T.muted, fontFamily:'monospace', background:T.white }}/>
          <button type="button" onClick={()=>{navigator.clipboard.writeText(payload).then(()=>{setCopied(true);setTimeout(()=>setCopied(false),1500)})}}
            style={{ padding:'6px 10px', borderRadius:T.r8, border:'none', background:T.sage, color:T.cream, fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:T.fontSans, whiteSpace:'nowrap' }}>
            {copied ? '✓' : 'Copiar'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Dashboard() {
  return <Suspense fallback={<div style={{ minHeight:'100vh', background:T.off }}/>}><DashboardContent/></Suspense>
}
