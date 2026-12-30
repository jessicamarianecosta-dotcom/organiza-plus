'use client'
import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, withTimeout } from '@/lib/supabase'
import { T, GlobalStyles } from '@/lib/ds'
import { ChevronLeft, ChevronRight, Plus, Check, Trash2, Bell, Clock, ArrowLeft, Flag, X, Edit2, Save, Search } from 'lucide-react'
import { format, startOfMonth, endOfMonth, startOfWeek, endOfWeek, startOfYear, endOfYear, addDays, addMonths, subMonths, addYears, subYears, isSameMonth, isSameDay, isToday, parseISO, isBefore } from 'date-fns'
import { ptBR } from 'date-fns/locale'

type Task     = { id:string; title:string; done:boolean; priority:'low'|'normal'|'high'; due_date:string|null }
type Note     = { id:string; content:string; color:string; updated_at:string }
type Reminder = { id:string; title:string; remind_at:string; done:boolean }
type Appt     = { id:string; appt_date:string; appt_time:string; client_name:string; status:string; service_name?:string|null }
type Svc      = { id:string; name:string; price:number|null; duration_minutes:number|null; modality:'presencial'|'online'|'ambos'|null }

const STATUS_OPTIONS: [string,string][] = [
  ['pending','Pendente'], ['confirmed','Confirmado'], ['completed','Concluído'],
  ['no_show','Falta'], ['cancelled','Cancelado'],
]

const PRIORITY_MAP = {
  low:    { label:'Baixa',  color:'#8A9690', bg:'#F7F5F0' },
  normal: { label:'Normal', color:T.sage,    bg:T.sageG   },
  high:   { label:'Alta',   color:'#e05252', bg:'#fef2f2' },
}
const NOTE_COLORS: Record<string,{bg:string,border:string,text:string}> = {
  sage:   { bg:'#EAF3EC', border:'#D6E8DA', text:'#2C3530' },
  bege:   { bg:'#F4EFE8', border:'#E8DDD0', text:'#2C3530' },
  blue:   { bg:'#EFF6FF', border:'#BFDBFE', text:'#1e40af' },
  amber:  { bg:'#FFFBEB', border:'#FCD34D', text:'#92400e' },
  purple: { bg:'#F5F3FF', border:'#DDD6FE', text:'#4c1d95' },
}

function FI({ value, set, placeholder, type='text', style={}, onKeyDown }: any) {
  const [f,setF]=useState(false)
  return <input type={type} value={value} onChange={e=>set(e.target.value)} placeholder={placeholder}
    style={{ padding:'9px 12px', fontSize:13, color:T.dark, background:T.off, border:`1.5px solid ${f?T.sage:T.nude}`, borderRadius:T.r10, outline:'none', fontFamily:T.fontSans, transition:'border-color 0.15s', ...style }}
    onFocus={()=>setF(true)} onBlur={()=>setF(false)} onKeyDown={onKeyDown}/>
}

export default function AgendaPage() {
  const router = useRouter()
  const [uid, setUid]         = useState('')
  const [profId, setProfId]   = useState('')
  const [loading, setLoading] = useState(true)
  const [currentMonth, setMon] = useState(new Date())
  const [viewMode, setViewMode] = useState<'day'|'week'|'month'|'year'>('month')
  const [appts, setAppts]     = useState<Appt[]>([])
  const [tasks, setTasks]     = useState<Task[]>([])
  const [notes, setNotes]     = useState<Note[]>([])
  const [reminders, setRem]   = useState<Reminder[]>([])
  const [selDay, setSelDay]   = useState<Date|null>(new Date())
  const [search, setSearch]   = useState('')
  const [newTask, setNewTask] = useState('')
  const [taskPrio, setTaskPrio] = useState<'low'|'normal'|'high'>('normal')
  const [taskDue, setTaskDue]   = useState('')
  const [editId, setEditId]     = useState<string|null>(null)
  const [editText, setEditText] = useState('')
  const [noteColor, setNoteColor] = useState('sage')
  const [noteText, setNoteText]   = useState('')
  const [editNoteId, setEditNoteId] = useState<string|null>(null)
  const [remTitle, setRemTitle] = useState('')
  const [remDate, setRemDate]   = useState('')
  const [remTime, setRemTime]   = useState('')
  const [drawerType, setDrawerType] = useState<'tasks'|'notes'|'reminders'|'waitlist'|null>(null)
  const [waitlist, setWaitlist] = useState<{id:string,client_name:string,client_phone:string,preferred_date:string|null,preferred_period:string|null,notes:string|null}[]>([])
  const [wlName, setWlName] = useState(''); const [wlPhone, setWlPhone] = useState('')
  const [wlDate, setWlDate] = useState(''); const [wlPeriod, setWlPeriod] = useState('qualquer')
  const [wlSaving, setWlSaving] = useState(false)
  const [drawerSearch, setDrawerSearch] = useState('')
  const [taskFilter, setTaskFilter] = useState<'all'|'today'|'pending'|'done'>('all')

  const [showApptModal, setShowApptModal] = useState(false)
  const [apptName, setApptName]   = useState('')
  const [apptPhone, setApptPhone] = useState('')
  const [apptDate, setApptDate]   = useState('')
  const [apptTime, setApptTime]   = useState('')
  const [apptType, setApptType]   = useState<''|'online'|'presencial'>('')
  const [apptNotes, setApptNotes] = useState('')
  const [apptServiceId, setApptServiceId] = useState('')
  const [services, setServices] = useState<Svc[]>([])
  const [apptRecur, setApptRecur] = useState(false)
  const [apptRecurWeeks, setApptRecurWeeks] = useState('4')
  const [apptRecurResult, setApptRecurResult] = useState('')
  const [apptSaving, setApptSaving] = useState(false)
  const [apptError, setApptError]   = useState('')

  // "Horários livres" — disponibilidade semanal, bloqueios e intervalos,
  // pra montar a mensagem de horários livres sem recriar o módulo de
  // Horários (reaproveita as mesmas tabelas que a página pública usa).
  const [avail, setAvail] = useState<{day_of_week:number,start_time:string,end_time:string,slot_minutes:number}[]>([])
  const [schedBreaks, setSchedBreaks] = useState<{weekday:number,start_time:string,end_time:string}[]>([])
  const [agendaBlocks, setAgendaBlocks] = useState<{tipo:string,data_inicial:string,data_final:string|null,hora_inicio:string|null,hora_fim:string|null}[]>([])
  const [copyMsg, setCopyMsg] = useState('')

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }
    setUid(user.id)
    const { data: profile } = await withTimeout(
      supabase.from('profiles').select('id').eq('id', user.id).single()
    ).catch(() => ({ data: null }))
    if (!profile) { router.push('/onboarding'); return }
    setProfId(profile.id)
    const [{ data:tk },{ data:no },{ data:rm },{ data:wl },{ data:sv }] = await Promise.all([
      supabase.from('tasks').select('*').eq('user_id',user.id).order('created_at',{ascending:false}),
      supabase.from('notes').select('*').eq('user_id',user.id).order('updated_at',{ascending:false}),
      supabase.from('reminders').select('*').eq('user_id',user.id).order('remind_at'),
      supabase.from('waitlist').select('*').eq('professional_id',user.id).eq('status','waiting').order('created_at'),
      supabase.from('services').select('id,name,price,duration_minutes,modality').eq('professional_id',user.id).eq('active',true).order('sort_order'),
    ])
    setTasks(tk||[]); setNotes(no||[]); setRem(rm||[]); setWaitlist(wl||[]); setServices((sv||[]) as Svc[])
    setLoading(false)
  }, [router])

  useEffect(()=>{ load() },[load])

  useEffect(() => {
    if (!profId) return
    supabase.from('availability').select('day_of_week,start_time,end_time,slot_minutes').eq('professional_id',profId).eq('active',true)
      .then(({data}) => setAvail(data||[]))
    supabase.from('schedule_breaks').select('weekday,start_time,end_time').eq('professional_id',profId)
      .then(({data}) => setSchedBreaks(data||[]))
    supabase.from('agenda_blocks').select('tipo,data_inicial,data_final,hora_inicio,hora_fim').eq('professional_id',profId)
      .then(({data}) => setAgendaBlocks(data||[]))
  }, [profId])

  // Horários livres de um dia: disponibilidade menos intervalos, bloqueios
  // e agendamentos já marcados — mesma lógica da página pública de
  // agendamento, só que pro uso interno da profissional.
  function freeSlotsForDay(d: Date): string[] {
    const dateStr = format(d, 'yyyy-MM-dd')
    const dow = d.getDay()
    const dayAvail = avail.find(a => a.day_of_week === dow)
    if (!dayAvail) return []
    if (agendaBlocks.some(b => (b.tipo==='dia_inteiro'||b.tipo==='ferias') && dateStr >= b.data_inicial && dateStr <= (b.data_final||b.data_inicial))) return []
    const raw: string[] = []
    let [h,m] = dayAvail.start_time.split(':').map(Number)
    const [eh,em] = dayAvail.end_time.split(':').map(Number)
    while (h < eh || (h===eh && m < em)) {
      raw.push(`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`)
      m += dayAvail.slot_minutes; if (m>=60) { h+=Math.floor(m/60); m=m%60 }
    }
    const taken = new Set(appts.filter(a => a.appt_date===dateStr && a.status!=='cancelled').map(a => a.appt_time.slice(0,5)))
    const dayBreaks = schedBreaks.filter(b => b.weekday===dow)
    return raw.filter(s => {
      if (taken.has(s)) return false
      const [sh,sm] = s.split(':').map(Number); const mins = sh*60+sm
      if (dayBreaks.some(b => { const [bh,bm]=b.start_time.split(':').map(Number); const [bh2,bm2]=b.end_time.split(':').map(Number); return mins>=bh*60+bm && mins<bh2*60+bm2 })) return false
      if (agendaBlocks.some(b => {
        if (b.tipo!=='horario' || b.data_inicial!==dateStr || !b.hora_inicio || !b.hora_fim) return false
        const [bh,bm]=b.hora_inicio.split(':').map(Number); const [bh2,bm2]=b.hora_fim.split(':').map(Number)
        return mins>=bh*60+bm && mins<bh2*60+bm2
      })) return false
      return true
    })
  }

  function copyFreeSlotsOfWeek() {
    const start = startOfWeek(currentMonth, {weekStartsOn:0})
    const lines: string[] = []
    for (let i=0; i<7; i++) {
      const d = addDays(start, i)
      const slots = freeSlotsForDay(d)
      if (!slots.length) continue
      const label = format(d, "EEEE, 'dia' d", {locale:ptBR})
      const times = slots.map(s => s.endsWith(':00') ? `${parseInt(s)}h` : s.replace(':','h'))
      const joined = times.length===1 ? times[0] : `${times.slice(0,-1).join(', ')} e ${times[times.length-1]}`
      lines.push(`${label[0].toUpperCase()}${label.slice(1)}: ${joined}`)
    }
    if (!lines.length) { setCopyMsg('Nenhum horário livre nesta semana.'); setTimeout(()=>setCopyMsg(''),3000); return }
    const msg = `Oi! Estes são os meus horários livres:\n${lines.join('\n')}\nAlgum fica bom para você?`
    navigator.clipboard.writeText(msg).then(() => { setCopyMsg('Copiado! Já pode colar no WhatsApp.'); setTimeout(()=>setCopyMsg(''),3000) })
  }

  // Intervalo de datas visível em cada modo de visualização.
  function getRangeForView(view: 'day'|'week'|'month'|'year', anchor: Date) {
    if (view === 'day')   return { start: anchor, end: anchor }
    if (view === 'week')  return { start: startOfWeek(anchor,{weekStartsOn:0}), end: endOfWeek(anchor,{weekStartsOn:0}) }
    if (view === 'year')  return { start: startOfYear(anchor), end: endOfYear(anchor) }
    return { start: startOfWeek(startOfMonth(anchor),{weekStartsOn:0}), end: endOfWeek(endOfMonth(anchor),{weekStartsOn:0}) }
  }

  // Recarrega os agendamentos sempre que a visão ou a data de referência muda
  // (em vez de um range fixo de 3 meses, que não cobria visão por ano/navegação livre).
  useEffect(() => {
    if (!profId) return
    const { start, end } = getRangeForView(viewMode, currentMonth)
    let cancelled = false
    ;(async () => {
      const { data } = await supabase.from('appointments')
        .select('id,appt_date,appt_time,client_name,status,service_name')
        .eq('professional_id', profId)
        .gte('appt_date', format(start,'yyyy-MM-dd'))
        .lte('appt_date', format(end,'yyyy-MM-dd'))
        .order('appt_date').order('appt_time')
      if (!cancelled) setAppts(data||[])
    })()
    return () => { cancelled = true }
  }, [profId, viewMode, currentMonth])

  // No modo "dia", o painel do dia selecionado (já existente) passa a ser a
  // própria visão principal — mantém selDay sincronizado com a navegação.
  useEffect(() => { if (viewMode === 'day') setSelDay(currentMonth) }, [viewMode, currentMonth])

  function goPrev() {
    if (viewMode==='day') setMon(d=>addDays(d,-1))
    else if (viewMode==='week') setMon(d=>addDays(d,-7))
    else if (viewMode==='year') setMon(d=>subYears(d,1))
    else setMon(d=>subMonths(d,1))
  }
  function goNext() {
    if (viewMode==='day') setMon(d=>addDays(d,1))
    else if (viewMode==='week') setMon(d=>addDays(d,7))
    else if (viewMode==='year') setMon(d=>addYears(d,1))
    else setMon(d=>addMonths(d,1))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeDrawer() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    document.body.style.overflow = drawerType ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [drawerType])

  function closeDrawer() {
    setDrawerType(null)
    setEditId(null)
    setEditNoteId(null); setNoteText(''); setNoteColor('sage')
  }

  function openDrawer(type: 'tasks'|'notes'|'reminders'|'waitlist') {
    setDrawerSearch(search)
    setDrawerType(type)
    if (type === 'tasks') setTaskFilter('all')
  }

  async function addToWaitlist() {
    if (!wlName.trim() || !wlPhone.trim() || !uid) return
    setWlSaving(true)
    const { data } = await supabase.from('waitlist').insert({
      professional_id: uid, client_name: wlName.trim(), client_phone: wlPhone.trim(),
      preferred_date: wlDate || null, preferred_period: wlPeriod,
    }).select().single()
    setWlSaving(false)
    if (data) { setWaitlist(p=>[...p, data as any]); setWlName(''); setWlPhone(''); setWlDate('') }
  }
  async function removeFromWaitlist(id: string, status: 'booked'|'cancelled') {
    await supabase.from('waitlist').update({ status }).eq('id', id)
    setWaitlist(p => p.filter(w => w.id !== id))
  }

  async function addTask() {
    if (!newTask.trim()) return
    const { data } = await supabase.from('tasks').insert({ user_id:uid, title:newTask.trim(), priority:taskPrio, due_date:taskDue||null }).select().single()
    if (data) setTasks(p=>[data as Task,...p])
    setNewTask(''); setTaskDue('')
  }
  async function toggleTask(id:string,done:boolean) {
    await supabase.from('tasks').update({done}).eq('id',id)
    setTasks(p=>p.map(t=>t.id===id?{...t,done}:t))
  }
  async function deleteTask(id:string) { await supabase.from('tasks').delete().eq('id',id); setTasks(p=>p.filter(t=>t.id!==id)) }
  async function saveEditTask(id:string) {
    if (!editText.trim()) return
    await supabase.from('tasks').update({title:editText}).eq('id',id)
    setTasks(p=>p.map(t=>t.id===id?{...t,title:editText}:t)); setEditId(null)
  }

  async function saveNote() {
    if (!noteText.trim()) return
    if (editNoteId) {
      const { data } = await supabase.from('notes').update({ content:noteText, color:noteColor, updated_at:new Date().toISOString() }).eq('id',editNoteId).select().single()
      if (data) setNotes(p=>p.map(n=>n.id===editNoteId?data as Note:n)); setEditNoteId(null)
    } else {
      const { data } = await supabase.from('notes').insert({ user_id:uid, content:noteText, color:noteColor }).select().single()
      if (data) setNotes(p=>[data as Note,...p])
    }
    setNoteText(''); setNoteColor('sage')
  }
  async function deleteNote(id:string) { await supabase.from('notes').delete().eq('id',id); setNotes(p=>p.filter(n=>n.id!==id)) }
  function startEditNote(n:Note) { setEditNoteId(n.id); setNoteText(n.content); setNoteColor(n.color) }

  async function addReminder() {
    if (!remTitle.trim()||!remDate||!remTime) return
    const remind_at = new Date(`${remDate}T${remTime}`).toISOString()
    const { data } = await supabase.from('reminders').insert({ user_id:uid, title:remTitle.trim(), remind_at }).select().single()
    if (data) setRem(p=>[...p,data as Reminder].sort((a,b)=>a.remind_at.localeCompare(b.remind_at)))
    setRemTitle(''); setRemDate(''); setRemTime('')
  }
  async function toggleReminder(id:string,done:boolean) { await supabase.from('reminders').update({done}).eq('id',id); setRem(p=>p.map(r=>r.id===id?{...r,done}:r)) }
  async function deleteReminder(id:string) { await supabase.from('reminders').delete().eq('id',id); setRem(p=>p.filter(r=>r.id!==id)) }

  function getDayAppts(d:Date) { const ds=format(d,'yyyy-MM-dd'); return appts.filter(a=>a.appt_date===ds) }

  function openApptModal() {
    setApptName(''); setApptPhone(''); setApptNotes(''); setApptType(''); setApptServiceId(''); setApptError('')
    setApptDate(selDay ? format(selDay,'yyyy-MM-dd') : format(new Date(),'yyyy-MM-dd'))
    setApptTime('')
    setShowApptModal(true)
  }

  async function addAppointment() {
    if (!apptName.trim() || !apptPhone.trim() || !apptDate || !apptTime) return
    setApptSaving(true); setApptError(''); setApptRecurResult('')

    const normTime = apptTime.length===5 ? apptTime+':00' : apptTime
    const weeks = apptRecur ? Math.max(1, Math.min(52, parseInt(apptRecurWeeks,10) || 1)) : 1
    // Mesmo horário/dia da semana repetido por N semanas. Cada data é uma
    // linha independente — conflito em uma não cancela as demais.
    const recurGroupId = weeks > 1 ? crypto.randomUUID() : null
    const base = new Date(apptDate + 'T12:00:00')
    let created = 0, skipped = 0
    let firstRow: Appt | null = null

    for (let i = 0; i < weeks; i++) {
      const d = new Date(base); d.setDate(d.getDate() + i*7)
      const dateStr = format(d, 'yyyy-MM-dd')
      const { data, error } = await supabase.from('appointments').insert({
        professional_id: uid,
        client_name: apptName.trim(),
        client_phone: apptPhone.trim(),
        appt_date: dateStr,
        appt_time: normTime,
        appointment_type: apptType || null,
        service_id: apptServiceId || null,
        service_name: services.find(sv=>sv.id===apptServiceId)?.name || null,
        notes: apptNotes.trim() || null,
        status: 'confirmed',
        recurrence_group_id: recurGroupId,
      }).select('id,appt_date,appt_time,client_name,status,service_name').single()
      if (error) { skipped++; continue }
      created++
      if (data) { if (!firstRow) firstRow = data as Appt; setAppts(p=>[...p, data as Appt]) }
    }

    setApptSaving(false)
    if (!created) { setApptError('Não foi possível salvar — todos os horários já estavam ocupados.'); return }
    setAppts(p=>[...p].sort((a,b)=> a.appt_date===b.appt_date ? a.appt_time.localeCompare(b.appt_time) : a.appt_date.localeCompare(b.appt_date)))
    if (weeks > 1) setApptRecurResult(`${created} agendamento(s) criado(s)${skipped ? `, ${skipped} pulado(s) por conflito de horário` : ''}.`)
    if (weeks === 1 || skipped === 0) setShowApptModal(false)
  }

  async function updateApptStatus(id: string, status: string) {
    setAppts(p => p.map(a => a.id === id ? { ...a, status } : a))
    await supabase.from('appointments').update({ status }).eq('id', id)
  }

  function buildCalDays() {
    const start = startOfWeek(startOfMonth(currentMonth),{weekStartsOn:0})
    const end   = endOfWeek(endOfMonth(currentMonth),{weekStartsOn:0})
    const days:Date[]=[]
    let cur=start; while(cur<=end){days.push(cur);cur=addDays(cur,1)}
    return days
  }
  const calDays = buildCalDays()
  const selDayAppts = selDay ? getDayAppts(selDay) : []

  const q = search.toLowerCase().trim()
  const todayStr = format(new Date(), 'yyyy-MM-dd')

  const filteredTasks = tasks.filter(t => !q || t.title.toLowerCase().includes(q))
  const sortedPendingTasks = filteredTasks.filter(t=>!t.done).sort((a,b)=>{
    const pa = a.priority==='high'?0:a.priority==='normal'?1:2
    const pb = b.priority==='high'?0:b.priority==='normal'?1:2
    if (pa!==pb) return pa-pb
    if (a.due_date===todayStr && b.due_date!==todayStr) return -1
    if (b.due_date===todayStr && a.due_date!==todayStr) return 1
    if (a.due_date&&b.due_date) return a.due_date.localeCompare(b.due_date)
    if (a.due_date) return -1; if (b.due_date) return 1; return 0
  })
  const doneTasks     = filteredTasks.filter(t=>t.done)
  const pendingTasks  = tasks.filter(t=>!t.done)
  const filteredNotes = notes.filter(n => !q || n.content.toLowerCase().includes(q))
  const filteredRem   = reminders.filter(r => !q || r.title.toLowerCase().includes(q))
  const urgentRem     = reminders.filter(r=>!r.done && isBefore(parseISO(r.remind_at), addDays(new Date(),2)))

  // Preview (compact cards)
  const previewTasks = sortedPendingTasks.slice(0, 3)
  const previewNotes = filteredNotes.slice(0, 2)
  const previewRem   = filteredRem.filter(r=>!r.done).sort((a,b)=>a.remind_at.localeCompare(b.remind_at)).slice(0, 3)

  // Drawer computed vars
  const dq = drawerSearch.toLowerCase().trim()
  const drawerAllTasks = tasks.filter(t => !dq || t.title.toLowerCase().includes(dq))
  const drawerPending  = drawerAllTasks.filter(t=>!t.done).sort((a,b)=>{
    const pa=a.priority==='high'?0:a.priority==='normal'?1:2
    const pb=b.priority==='high'?0:b.priority==='normal'?1:2
    if(pa!==pb)return pa-pb
    if(a.due_date===todayStr&&b.due_date!==todayStr)return -1
    if(b.due_date===todayStr&&a.due_date!==todayStr)return 1
    if(a.due_date&&b.due_date)return a.due_date.localeCompare(b.due_date)
    if(a.due_date)return -1;if(b.due_date)return 1;return 0
  })
  const drawerDone     = drawerAllTasks.filter(t=>t.done)
  const drawerFilTasks = taskFilter==='today' ? drawerPending.filter(t=>t.due_date===todayStr)
    : taskFilter==='done' ? drawerDone
    : taskFilter==='pending' ? drawerPending
    : drawerPending
  const drawerNotes = notes.filter(n => !dq || n.content.toLowerCase().includes(dq))
  const drawerRem   = reminders.filter(r => !dq || r.title.toLowerCase().includes(dq)).sort((a,b)=>a.remind_at.localeCompare(b.remind_at))

  if (loading) return (
    <div style={{ minHeight:'100vh', background:T.off, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:T.fontSans }}>
      <GlobalStyles/><div style={{ textAlign:'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-square-dark.png" alt="Organiza+" style={{ height:52, width:'auto', marginBottom:12 }}/>
        <div style={{ width:28,height:28,border:`3px solid ${T.sageP}`,borderTopColor:T.sage,borderRadius:'50%',animation:'spin 0.8s linear infinite',margin:'0 auto' }}/>
      </div>
    </div>
  )

  return (
    <div style={{ minHeight:'100vh', background:T.off, fontFamily:T.fontSans, color:T.dark }}>
      <GlobalStyles/>
      <style>{`
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes slideInRight{from{transform:translateX(100%)}to{transform:translateX(0)}}
        .fade{animation:fadeIn 0.3s ease both}
        .task-row:hover .task-actions{opacity:1!important}
        input[type='date']::-webkit-calendar-picker-indicator,
        input[type='time']::-webkit-calendar-picker-indicator{opacity:0.4;cursor:pointer}
        @media(max-width:900px){.agenda-layout{grid-template-columns:1fr!important}}
        .drawer-task-row:hover .drawer-task-actions{opacity:1!important}
      `}</style>

      {/* Header */}
      <div style={{ background:T.white, borderBottom:`1px solid ${T.nude}`, padding:'0 24px', position:'sticky', top:0, zIndex:10 }}>
        <div style={{ maxWidth:1280, margin:'0 auto', height:60, display:'flex', alignItems:'center', gap:14 }}>
          <Link href="/dashboard" style={{ display:'flex', alignItems:'center', gap:5, fontSize:13, color:T.muted, textDecoration:'none', fontWeight:500 }}
            onMouseEnter={e=>e.currentTarget.style.color=T.dark} onMouseLeave={e=>e.currentTarget.style.color=T.muted}>
            <ArrowLeft size={15}/> Dashboard
          </Link>
          <span style={{ color:T.nude }}>|</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-wide-dark.png" alt="Organiza+" style={{ height:32, width:'auto' }}/>
          <span style={{ fontSize:14, fontWeight:600, color:T.dark }}>· Agenda & Workspace</span>
          <div style={{ marginLeft:'auto', display:'flex', gap:8 }}>
            {urgentRem.length>0 && <span style={{ background:'#fef2f2', color:'#e05252', border:'1px solid #fecaca', fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:T.r100, display:'flex', alignItems:'center', gap:4 }}><Bell size={11}/>{urgentRem.length} urgente{urgentRem.length>1?'s':''}</span>}
            {pendingTasks.length>0 && <span style={{ background:T.sageG, color:T.sage, border:`1px solid ${T.sageP}`, fontSize:11, fontWeight:700, padding:'4px 10px', borderRadius:T.r100 }}>✓ {pendingTasks.length} pendente{pendingTasks.length>1?'s':''}</span>}
          </div>
        </div>
      </div>

      <div style={{ maxWidth:1280, margin:'0 auto', padding:'24px 20px 60px' }}>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 380px', gap:20, alignItems:'start' }} className="agenda-layout">

          {/* ── CALENDAR ── */}
          <div>
            <div style={{ background:T.white, borderRadius:T.r24, boxShadow:T.shadowCard, overflow:'hidden', marginBottom:16 }}>
              {/* Cal header */}
              <div style={{ padding:'18px 22px', display:'flex', alignItems:'center', justifyContent:'space-between', borderBottom:`1px solid ${T.nude}`, gap:12, flexWrap:'wrap' }}>
                <div style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
                  <h2 style={{ fontFamily:T.fontSerif, fontSize:20, color:T.dark, margin:0, textTransform:'capitalize' }}>
                    {viewMode==='day'   ? format(currentMonth,"dd 'de' MMMM yyyy",{locale:ptBR})
                    : viewMode==='week' ? `${format(startOfWeek(currentMonth,{weekStartsOn:0}),'dd/MM')} – ${format(endOfWeek(currentMonth,{weekStartsOn:0}),'dd/MM')}`
                    : viewMode==='year' ? format(currentMonth,'yyyy')
                    : format(currentMonth,'MMMM yyyy',{locale:ptBR})}
                  </h2>
                  <button onClick={()=>setMon(new Date())} style={{ background:T.sageG, color:T.sage, border:`1px solid ${T.sageP}`, borderRadius:T.r100, padding:'3px 10px', fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:T.fontSans }}>
                    Hoje
                  </button>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
                  <div style={{ display:'flex', background:T.off, borderRadius:T.r100, padding:3, gap:2 }}>
                    {([['day','Dia'],['week','Semana'],['month','Mês'],['year','Ano']] as const).map(([id,label])=>(
                      <button key={id} onClick={()=>setViewMode(id)}
                        style={{ padding:'6px 12px', borderRadius:T.r100, border:'none', fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:T.fontSans, background:viewMode===id?T.sage:'transparent', color:viewMode===id?T.cream:T.muted, transition:'all 0.15s' }}>
                        {label}
                      </button>
                    ))}
                  </div>
                  <div style={{ display:'flex', gap:6 }}>
                    {[{icon:<ChevronLeft size={16}/>,fn:goPrev},{icon:<ChevronRight size={16}/>,fn:goNext}].map((b,i)=>(
                      <button key={i} onClick={b.fn} style={{ width:32,height:32,borderRadius:T.r10,border:`1px solid ${T.nude}`,background:T.off,color:T.mid,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',transition:'all 0.15s' }}
                        onMouseEnter={e=>{e.currentTarget.style.background=T.sageG;e.currentTarget.style.color=T.sage;e.currentTarget.style.borderColor=T.sageL}}
                        onMouseLeave={e=>{e.currentTarget.style.background=T.off;e.currentTarget.style.color=T.mid;e.currentTarget.style.borderColor=T.nude}}>
                        {b.icon}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {viewMode==='week' && (
                <div style={{ padding:'10px 22px', borderBottom:`1px solid ${T.nude}`, display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
                  <button onClick={copyFreeSlotsOfWeek} style={{ background:T.sageG, color:T.sage, border:`1px solid ${T.sageP}`, borderRadius:T.r100, padding:'6px 14px', fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:T.fontSans }}>
                    Copiar horários livres
                  </button>
                  {copyMsg && <span style={{ fontSize:12, color:T.muted }}>{copyMsg}</span>}
                </div>
              )}

              {viewMode==='month' && (<>
              {/* Day labels */}
              <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', padding:'12px 14px 0', gap:4 }}>
                {['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(d=>(
                  <div key={d} style={{ textAlign:'center', fontSize:11, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.05em', paddingBottom:8 }}>{d}</div>
                ))}
              </div>

              {/* Days grid */}
              <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', padding:'0 14px 14px', gap:4 }}>
                {calDays.map((d,i)=>{
                  const da = getDayAppts(d)
                  const inMonth = isSameMonth(d,currentMonth)
                  const tod  = isToday(d)
                  const sel  = selDay&&isSameDay(d,selDay)
                  return (
                    <button key={i} onClick={()=>setSelDay(d)}
                      style={{ aspectRatio:'1', borderRadius:T.r12, border:'none', background:sel?T.sage:tod?T.sageG:da.length>0?`${T.sageG}70`:'transparent', color:sel?'#fff':tod?T.sage:inMonth?T.dark:`${T.nude}cc`, cursor:'pointer', fontFamily:T.fontSans, fontWeight:tod||sel?700:400, fontSize:13, transition:'all 0.15s', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', gap:3, outline:sel?`2px solid ${T.sage}`:'none', outlineOffset:1 }}
                      onMouseEnter={e=>{ if(!sel){e.currentTarget.style.background=T.sageG;e.currentTarget.style.color=T.sage} }}
                      onMouseLeave={e=>{ if(!sel){e.currentTarget.style.background=da.length>0?`${T.sageG}70`:tod?T.sageG:'transparent';e.currentTarget.style.color=tod?T.sage:inMonth?T.dark:`${T.nude}cc`} }}>
                      <span>{format(d,'d')}</span>
                      {da.length>0 && (
                        <div style={{ display:'flex', gap:2 }}>
                          {da.slice(0,3).map((_,ii)=><div key={ii} style={{ width:4,height:4,borderRadius:'50%',background:sel?'rgba(255,255,255,0.8)':T.sage }}/>)}
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>

              {/* Legend */}
              <div style={{ padding:'6px 18px 14px', display:'flex', gap:16 }}>
                <span style={{ fontSize:11, color:T.muted, display:'flex', alignItems:'center', gap:5 }}><div style={{ width:8,height:8,borderRadius:'50%',background:T.sage }}/> Com agendamentos</span>
                <span style={{ fontSize:11, color:T.muted, display:'flex', alignItems:'center', gap:5 }}><div style={{ width:8,height:8,borderRadius:'50%',background:T.sageL }}/> Hoje</span>
              </div>
              </>)}

              {viewMode==='week' && (
                <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', padding:14, gap:8 }} className="week-grid">
                  <style>{`@media(max-width:900px){.week-grid{grid-template-columns:1fr!important}}`}</style>
                  {Array.from({length:7},(_,i)=>addDays(startOfWeek(currentMonth,{weekStartsOn:0}),i)).map((d,i)=>{
                    const da = getDayAppts(d)
                    const tod = isToday(d)
                    const sel = selDay && isSameDay(d,selDay)
                    return (
                      <div key={i} onClick={()=>setSelDay(d)} style={{ cursor:'pointer', borderRadius:T.r14, border:`1.5px solid ${sel?T.sage:T.nude}`, background:tod?T.sageG:T.white, padding:'10px 8px', minHeight:120 }}>
                        <div style={{ textAlign:'center', marginBottom:8 }}>
                          <p style={{ margin:0, fontSize:10, fontWeight:700, color:T.muted, textTransform:'uppercase' }}>{format(d,'EEE',{locale:ptBR})}</p>
                          <p style={{ margin:0, fontSize:16, fontWeight:700, color:tod?T.sage:T.dark }}>{format(d,'d')}</p>
                        </div>
                        <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
                          {da.slice(0,4).map(a=>(
                            <div key={a.id} style={{ fontSize:10, fontWeight:600, color:T.sage, background:T.sageG, borderRadius:T.r10, padding:'3px 6px', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                              {a.appt_time.slice(0,5)} {a.client_name}
                            </div>
                          ))}
                          {da.length>4 && <p style={{ fontSize:10, color:T.muted, margin:0, textAlign:'center' }}>+{da.length-4}</p>}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {viewMode==='year' && (
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))', padding:14, gap:14 }}>
                  {Array.from({length:12},(_,m)=>new Date(currentMonth.getFullYear(), m, 1)).map((monthDate,mi)=>{
                    const mStart = startOfWeek(startOfMonth(monthDate),{weekStartsOn:0})
                    const mEnd   = endOfWeek(endOfMonth(monthDate),{weekStartsOn:0})
                    const days:Date[] = []; let c=mStart; while(c<=mEnd){days.push(c);c=addDays(c,1)}
                    return (
                      <div key={mi} style={{ border:`1px solid ${T.nude}`, borderRadius:T.r14, padding:10 }}>
                        <button onClick={()=>{setMon(monthDate);setViewMode('month')}} style={{ background:'none', border:'none', cursor:'pointer', fontFamily:T.fontSerif, fontSize:14, color:T.dark, textTransform:'capitalize', padding:0, marginBottom:6 }}>
                          {format(monthDate,'MMMM',{locale:ptBR})}
                        </button>
                        <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:2 }}>
                          {days.map((d,di)=>{
                            const da = getDayAppts(d)
                            const inMonth = isSameMonth(d,monthDate)
                            const tod = isToday(d)
                            return (
                              <button key={di} onClick={()=>{setMon(d);setViewMode('day')}}
                                style={{ aspectRatio:'1', border:'none', background:tod?T.sage:da.length>0?T.sageG:'transparent', color:tod?'#fff':inMonth?T.dark:`${T.nude}`, fontSize:9, borderRadius:4, cursor:'pointer', fontFamily:T.fontSans }}>
                                {format(d,'d')}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Selected day panel */}
            {selDay && (
              <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }} className="fade">
                <div style={{ padding:'14px 20px', borderBottom:`1px solid ${T.nude}`, display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                  <div>
                    <h3 style={{ fontFamily:T.fontSerif, fontSize:17, color:T.dark, margin:0, textTransform:'capitalize' }}>
                      {format(selDay,"EEEE, dd 'de' MMMM",{locale:ptBR})}
                    </h3>
                    {isToday(selDay) && <span style={{ fontSize:11, color:T.sage, fontWeight:700 }}>Hoje</span>}
                  </div>
                  <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                    <span style={{ background:T.sageG, color:T.sage, border:`1px solid ${T.sageP}`, fontSize:11, fontWeight:700, padding:'4px 11px', borderRadius:T.r100 }}>
                      {selDayAppts.length} agendamento{selDayAppts.length!==1?'s':''}
                    </span>
                    <button onClick={openApptModal} style={{ display:'flex', alignItems:'center', gap:5, background:T.sage, color:T.cream, border:'none', borderRadius:T.r100, padding:'6px 13px', fontSize:12, fontWeight:700, cursor:'pointer', fontFamily:T.fontSans }}>
                      <Plus size={13}/> Paciente
                    </button>
                  </div>
                </div>
                {selDayAppts.length===0 ? (
                  <div style={{ padding:'36px 24px', textAlign:'center', color:T.muted }}>
                    <div style={{ fontSize:36, marginBottom:8 }}>🗓️</div>
                    <p style={{ fontWeight:600, color:T.dark, margin:'0 0 4px' }}>Dia livre</p>
                    <p style={{ fontSize:13, margin:0 }}>Nenhum agendamento neste dia.</p>
                  </div>
                ) : selDayAppts.map(a=>{
                  const sc = {pending:'#d97706',confirmed:T.sage,cancelled:'#ef4444',completed:T.blue,no_show:'#9333ea'} as any
                  return (
                    <div key={a.id} style={{ display:'flex', alignItems:'center', gap:12, padding:'13px 20px', borderBottom:`1px solid ${T.nude}` }}>
                      <div style={{ background:T.sageG, color:T.sage, fontWeight:700, fontSize:13, padding:'6px 11px', borderRadius:T.r12, flexShrink:0, minWidth:54, textAlign:'center' }}>
                        {a.appt_time.slice(0,5)}
                      </div>
                      <div style={{ flex:1 }}>
                        <p style={{ fontWeight:600, fontSize:14, color:T.dark, margin:0 }}>{a.client_name}</p>
                        {a.service_name && <p style={{ fontSize:12, color:T.muted, margin:'2px 0 0' }}>{a.service_name}</p>}
                      </div>
                      <select value={a.status} onChange={e=>updateApptStatus(a.id, e.target.value)}
                        style={{ fontSize:11, fontWeight:700, padding:'4px 8px', borderRadius:T.r100, background:`${(sc[a.status]||T.sage)}18`, color:sc[a.status]||T.sage, border:'none', cursor:'pointer', fontFamily:T.fontSans }}>
                        {STATUS_OPTIONS.map(([v,l])=> <option key={v} value={v}>{l}</option>)}
                      </select>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* ── WORKSPACE SIDEBAR (compact) ── */}
          <div style={{ display:'flex', flexDirection:'column', gap:14 }}>

            {/* Search */}
            <div style={{ background:T.white, borderRadius:T.r16, padding:'9px 14px', boxShadow:T.shadowCard, display:'flex', alignItems:'center', gap:8 }}>
              <Search size={14} style={{color:T.muted, flexShrink:0}}/>
              <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Pesquisar tarefas, notas e lembretes..."
                style={{ flex:1, background:'none', border:'none', outline:'none', fontSize:13, color:T.dark, fontFamily:T.fontSans }}/>
              {search && (
                <button onClick={()=>setSearch('')} style={{ background:'none', border:'none', cursor:'pointer', color:T.muted, display:'flex', padding:2 }}><X size={12}/></button>
              )}
            </div>

            {/* ─── TAREFAS (compact) ─── */}
            <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }}>
              <div style={{ padding:'12px 18px', borderBottom:`1px solid ${T.nude}`, display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                <h3 style={{ fontFamily:T.fontSerif, fontSize:15, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:7 }}>
                  <Check size={14} style={{color:T.sage}}/> Tarefas
                </h3>
                <span style={{ background:T.sageG, color:T.sage, border:`1px solid ${T.sageP}`, fontSize:10, fontWeight:700, padding:'2px 8px', borderRadius:T.r100 }}>{tasks.length}</span>
              </div>
              {/* Quick-add */}
              <div style={{ padding:'10px 14px', borderBottom:`1px solid ${T.nude}` }}>
                <FI value={newTask} set={setNewTask} placeholder="Nova tarefa rápida..." style={{ width:'100%', fontSize:12, padding:'7px 11px' }}
                  onKeyDown={(e:any) => { if (e.key==='Enter') addTask() }}/>
              </div>
              {/* Preview */}
              <div>
                {previewTasks.length===0 && (
                  <div style={{ padding:'18px', textAlign:'center', color:T.muted, fontSize:12 }}>
                    {q ? `Nenhuma tarefa para "${search}"` : 'Nenhuma tarefa pendente.'}
                  </div>
                )}
                {previewTasks.map(t=>(
                  <div key={t.id} style={{ display:'flex', alignItems:'center', gap:9, padding:'9px 18px', borderBottom:`1px solid ${T.nude}` }}>
                    <button onClick={()=>toggleTask(t.id,true)} style={{ width:16,height:16,borderRadius:4,border:`2px solid ${T.nude}`,background:'white',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0,transition:'all 0.15s' }}
                      onMouseEnter={e=>e.currentTarget.style.borderColor=T.sage} onMouseLeave={e=>e.currentTarget.style.borderColor=T.nude}/>
                    <div style={{ width:7,height:7,borderRadius:'50%',background:PRIORITY_MAP[t.priority].color,flexShrink:0 }}/>
                    <span style={{ flex:1, fontSize:12, fontWeight:500, color:T.dark, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{t.title}</span>
                    {t.due_date && <span style={{ fontSize:10, color:t.due_date===todayStr?T.sage:T.muted, fontWeight:500, flexShrink:0 }}>{t.due_date===todayStr?'Hoje':format(parseISO(t.due_date+'T12:00'),'dd/MM')}</span>}
                  </div>
                ))}
              </div>
              {/* Footer */}
              <button onClick={()=>openDrawer('tasks')} style={{ width:'100%', padding:'9px 18px', background:'none', border:'none', cursor:'pointer', fontFamily:T.fontSans, display:'flex', alignItems:'center', justifyContent:'space-between', transition:'background 0.15s' }}
                onMouseEnter={e=>(e.currentTarget as HTMLElement).style.background=T.sageG} onMouseLeave={e=>(e.currentTarget as HTMLElement).style.background='none'}>
                <span style={{ fontSize:11, color:T.muted, fontWeight:500 }}>{sortedPendingTasks.length} pendente{sortedPendingTasks.length!==1?'s':''} · {doneTasks.length} concluída{doneTasks.length!==1?'s':''}</span>
                <span style={{ fontSize:12, fontWeight:700, color:T.sage }}>Ver todas →</span>
              </button>
            </div>

            {/* ─── NOTAS (compact) ─── */}
            <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }}>
              <div style={{ padding:'12px 18px', borderBottom:`1px solid ${T.nude}`, display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                <h3 style={{ fontFamily:T.fontSerif, fontSize:15, color:T.dark, margin:0 }}>📝 Notas</h3>
                <span style={{ background:T.sageG, color:T.sage, border:`1px solid ${T.sageP}`, fontSize:10, fontWeight:700, padding:'2px 8px', borderRadius:T.r100 }}>{notes.length}</span>
              </div>
              {/* Preview */}
              <div style={{ padding:'10px 12px', display:'flex', flexDirection:'column', gap:7 }}>
                {previewNotes.length===0 && (
                  <div style={{ padding:'8px 6px', textAlign:'center', color:T.muted, fontSize:12 }}>Nenhuma nota ainda.</div>
                )}
                {previewNotes.map(n=>{
                  const c = NOTE_COLORS[n.color]||NOTE_COLORS.sage
                  return (
                    <div key={n.id} style={{ display:'flex', gap:0, background:c.bg, border:`1px solid ${c.border}`, borderRadius:T.r12, overflow:'hidden' }}>
                      <div style={{ width:4, background:c.border, flexShrink:0 }}/>
                      <p style={{ flex:1, fontSize:12, color:c.text, margin:0, padding:'8px 11px', lineHeight:1.5, overflow:'hidden', display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical' } as any}>{n.content}</p>
                    </div>
                  )
                })}
              </div>
              {/* Footer */}
              <button onClick={()=>openDrawer('notes')} style={{ width:'100%', padding:'9px 18px', background:'none', border:'none', borderTop:`1px solid ${T.nude}`, cursor:'pointer', fontFamily:T.fontSans, display:'flex', alignItems:'center', justifyContent:'space-between', transition:'background 0.15s' }}
                onMouseEnter={e=>(e.currentTarget as HTMLElement).style.background=T.sageG} onMouseLeave={e=>(e.currentTarget as HTMLElement).style.background='none'}>
                <span style={{ fontSize:11, color:T.muted, fontWeight:500 }}>{notes.length} nota{notes.length!==1?'s':''}</span>
                <span style={{ fontSize:12, fontWeight:700, color:T.sage }}>Ver todas →</span>
              </button>
            </div>

            {/* ─── LEMBRETES (compact) ─── */}
            <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }}>
              <div style={{ padding:'12px 18px', borderBottom:`1px solid ${T.nude}`, display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                <h3 style={{ fontFamily:T.fontSerif, fontSize:15, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:7 }}>
                  <Bell size={14} style={{color:T.sage}}/> Lembretes
                </h3>
                <div style={{ display:'flex', gap:6, alignItems:'center' }}>
                  {urgentRem.length>0 && <span style={{ background:'#fef2f2', color:'#e05252', border:'1px solid #fecaca', fontSize:9, fontWeight:700, padding:'2px 7px', borderRadius:T.r100 }}>{urgentRem.length} urgente{urgentRem.length>1?'s':''}</span>}
                  <span style={{ background:T.sageG, color:T.sage, border:`1px solid ${T.sageP}`, fontSize:10, fontWeight:700, padding:'2px 8px', borderRadius:T.r100 }}>{reminders.length}</span>
                </div>
              </div>
              {/* Preview */}
              <div>
                {previewRem.length===0 && (
                  <div style={{ padding:'18px', textAlign:'center', color:T.muted, fontSize:12 }}>Nenhum lembrete pendente.</div>
                )}
                {previewRem.map(r=>{
                  const dt = parseISO(r.remind_at)
                  const over = isBefore(dt, new Date())
                  const urg  = isBefore(dt, addDays(new Date(), 2))
                  const icon = over ? '🔴' : urg ? '🟡' : '🔔'
                  return (
                    <div key={r.id} style={{ display:'flex', alignItems:'center', gap:8, padding:'9px 18px', borderBottom:`1px solid ${T.nude}` }}>
                      <span style={{ fontSize:12, flexShrink:0 }}>{icon}</span>
                      <span style={{ flex:1, fontSize:12, fontWeight:500, color:T.dark, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{r.title}</span>
                      <span style={{ fontSize:10, color:over?'#e05252':T.muted, flexShrink:0 }}>{format(dt,'dd/MM HH:mm')}</span>
                    </div>
                  )
                })}
              </div>
              {/* Footer */}
              <button onClick={()=>openDrawer('reminders')} style={{ width:'100%', padding:'9px 18px', background:'none', border:'none', cursor:'pointer', fontFamily:T.fontSans, display:'flex', alignItems:'center', justifyContent:'space-between', transition:'background 0.15s' }}
                onMouseEnter={e=>(e.currentTarget as HTMLElement).style.background=T.sageG} onMouseLeave={e=>(e.currentTarget as HTMLElement).style.background='none'}>
                <span style={{ fontSize:11, color:T.muted, fontWeight:500 }}>{reminders.filter(r=>!r.done).length} pendente{reminders.filter(r=>!r.done).length!==1?'s':''}</span>
                <span style={{ fontSize:12, fontWeight:700, color:T.sage }}>Ver todos →</span>
              </button>
            </div>

            {/* Lista de espera */}
            <div style={{ background:T.white, borderRadius:T.r14, boxShadow:T.shadowCard, overflow:'hidden' }}>
              <div style={{ padding:'12px 18px', borderBottom:`1px solid ${T.nude}` }}>
                <h3 style={{ fontFamily:T.fontSerif, fontSize:14, color:T.dark, margin:0 }}>⏳ Lista de espera</h3>
              </div>
              {!waitlist.length ? (
                <p style={{ padding:'14px 18px', fontSize:12, color:T.muted, margin:0 }}>Ninguém na lista de espera.</p>
              ) : waitlist.slice(0,3).map(w => (
                <div key={w.id} style={{ padding:'9px 18px', borderBottom:`1px solid ${T.nude}`, fontSize:12, color:T.dark }}>{w.client_name}</div>
              ))}
              <button onClick={()=>openDrawer('waitlist')} style={{ width:'100%', padding:'9px 18px', background:'none', border:'none', cursor:'pointer', fontFamily:T.fontSans, display:'flex', alignItems:'center', justifyContent:'space-between' }}
                onMouseEnter={e=>(e.currentTarget as HTMLElement).style.background=T.sageG} onMouseLeave={e=>(e.currentTarget as HTMLElement).style.background='none'}>
                <span style={{ fontSize:11, color:T.muted, fontWeight:500 }}>{waitlist.length} aguardando</span>
                <span style={{ fontSize:12, fontWeight:700, color:T.sage }}>Ver todos →</span>
              </button>
            </div>

            {/* Stats */}
            <div style={{ background:T.white, borderRadius:T.r14, padding:'10px 16px', boxShadow:T.shadowCard, display:'flex', justifyContent:'space-around', flexWrap:'wrap', gap:6 }}>
              <span style={{ fontSize:11, fontWeight:700, color:T.sage, display:'flex', alignItems:'center', gap:4 }}><Check size={11}/> {tasks.length} tarefa{tasks.length!==1?'s':''}</span>
              <span style={{ fontSize:11, fontWeight:600, color:T.muted, display:'flex', alignItems:'center', gap:4 }}>📝 {notes.length} nota{notes.length!==1?'s':''}</span>
              <span style={{ fontSize:11, fontWeight:600, color:T.muted, display:'flex', alignItems:'center', gap:4 }}>🔔 {reminders.length} lembrete{reminders.length!==1?'s':''}</span>
            </div>

          </div>
        </div>
      </div>

      {/* ── MODAL: NOVO AGENDAMENTO ── */}
      {showApptModal && (<>
        <div onClick={()=>!apptSaving && setShowApptModal(false)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.35)', zIndex:110, backdropFilter:'blur(2px)', cursor:'pointer' }}/>
        <div style={{ position:'fixed', top:'50%', left:'50%', transform:'translate(-50%,-50%)', width:420, maxWidth:'90vw', maxHeight:'88vh', overflowY:'auto', background:T.white, borderRadius:T.r20, zIndex:111, boxShadow:'0 20px 60px rgba(0,0,0,0.25)', fontFamily:T.fontSans }} className="fade">
          <div style={{ padding:'18px 22px', borderBottom:`1px solid ${T.nude}`, display:'flex', alignItems:'center', justifyContent:'space-between' }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>Novo agendamento</h2>
            <button onClick={()=>setShowApptModal(false)} style={{ background:'none', border:'none', cursor:'pointer', color:T.muted, display:'flex', padding:4, borderRadius:T.r8 }}><X size={18}/></button>
          </div>
          <div style={{ padding:'18px 22px', display:'flex', flexDirection:'column', gap:10 }}>
            <div>
              <label style={{ fontSize:11, fontWeight:700, color:T.muted, display:'block', marginBottom:5 }}>Nome do paciente *</label>
              <FI value={apptName} set={setApptName} placeholder="Ex: Maria Silva" style={{ width:'100%' }}/>
            </div>
            <div>
              <label style={{ fontSize:11, fontWeight:700, color:T.muted, display:'block', marginBottom:5 }}>Telefone / WhatsApp *</label>
              <FI value={apptPhone} set={setApptPhone} placeholder="Ex: (11) 99999-9999" style={{ width:'100%' }}/>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:T.muted, display:'block', marginBottom:5 }}>Data *</label>
                <FI value={apptDate} set={setApptDate} type="date" style={{ width:'100%' }}/>
              </div>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:T.muted, display:'block', marginBottom:5 }}>Hora *</label>
                <FI value={apptTime} set={setApptTime} type="time" style={{ width:'100%' }}/>
              </div>
            </div>
            <div>
              <label style={{ fontSize:11, fontWeight:700, color:T.muted, display:'block', marginBottom:5 }}>Serviço</label>
              {services.length > 0 ? (
                <select value={apptServiceId} onChange={e=>{
                    const id = e.target.value
                    setApptServiceId(id)
                    const m = services.find(sv=>sv.id===id)?.modality
                    if (m === 'presencial' || m === 'online') setApptType(m)
                  }} style={{ width:'100%', padding:'9px 12px', fontSize:13, color:T.dark, background:T.off, border:`1.5px solid ${T.nude}`, borderRadius:T.r10, outline:'none', fontFamily:T.fontSans, cursor:'pointer' }}>
                  <option value="">Não especificar</option>
                  {services.map(sv => (
                    <option key={sv.id} value={sv.id}>
                      {sv.name}{sv.duration_minutes ? ` · ${sv.duration_minutes} min` : ''}{sv.price!=null ? ` · R$ ${Number(sv.price).toLocaleString('pt-BR',{minimumFractionDigits:2})}` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <p style={{ fontSize:12, color:T.muted, margin:0 }}>
                  Nenhum serviço cadastrado ainda. <Link href="/dashboard/servicos" style={{ color:T.sage, fontWeight:600 }}>Cadastrar serviços</Link>
                </p>
              )}
            </div>
            <div>
              <label style={{ fontSize:11, fontWeight:700, color:T.muted, display:'block', marginBottom:5 }}>Modalidade</label>
              <select value={apptType} onChange={e=>setApptType(e.target.value as any)} style={{ width:'100%', padding:'9px 12px', fontSize:13, color:T.dark, background:T.off, border:`1.5px solid ${T.nude}`, borderRadius:T.r10, outline:'none', fontFamily:T.fontSans, cursor:'pointer' }}>
                <option value="">Não especificar</option>
                <option value="presencial">📍 Presencial</option>
                <option value="online">💻 Online</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize:11, fontWeight:700, color:T.muted, display:'block', marginBottom:5 }}>Observações</label>
              <textarea rows={2} value={apptNotes} onChange={e=>setApptNotes(e.target.value)} placeholder="Opcional..."
                style={{ width:'100%', padding:'9px 11px', fontSize:13, color:T.dark, background:T.off, border:`1.5px solid ${T.nude}`, borderRadius:T.r12, outline:'none', resize:'vertical', fontFamily:T.fontSans, boxSizing:'border-box' }}/>
            </div>
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
              <label style={{ display:'flex', alignItems:'center', gap:7, fontSize:12, fontWeight:600, color:T.dark, cursor:'pointer' }}>
                <input type="checkbox" checked={apptRecur} onChange={e=>setApptRecur(e.target.checked)}/> Repetir semanalmente
              </label>
              {apptRecur && (
                <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                  <input type="number" min={2} max={52} value={apptRecurWeeks} onChange={e=>setApptRecurWeeks(e.target.value)}
                    style={{ width:54, padding:'6px 8px', fontSize:12, border:`1.5px solid ${T.nude}`, borderRadius:T.r8, fontFamily:T.fontSans }}/>
                  <span style={{ fontSize:11, color:T.muted }}>semanas</span>
                </div>
              )}
            </div>
            {apptError && <p style={{ fontSize:12, color:'#e05252', margin:0, fontWeight:600 }}>{apptError}</p>}
            {apptRecurResult && <p style={{ fontSize:12, color:T.sage, margin:0, fontWeight:600 }}>{apptRecurResult}</p>}
            <button onClick={addAppointment} disabled={apptSaving || !apptName.trim() || !apptPhone.trim() || !apptDate || !apptTime}
              style={{ width:'100%', padding:'11px', background:T.sage, color:T.cream, border:'none', borderRadius:T.r10, fontSize:13, fontWeight:700, cursor:(apptSaving || !apptName.trim() || !apptPhone.trim() || !apptDate || !apptTime)?'not-allowed':'pointer', fontFamily:T.fontSans, display:'flex', alignItems:'center', justifyContent:'center', gap:6, opacity:(apptSaving || !apptName.trim() || !apptPhone.trim() || !apptDate || !apptTime)?0.45:1, marginTop:4 }}>
              <Plus size={14}/> {apptSaving ? 'Salvando...' : 'Adicionar agendamento'}
            </button>
          </div>
        </div>
      </>)}

      {/* ── DRAWER ── */}
      {drawerType && (<>
        <div onClick={closeDrawer} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.35)', zIndex:100, backdropFilter:'blur(2px)', cursor:'pointer' }}/>
        <div style={{ position:'fixed', top:0, right:0, height:'100vh', width:420, maxWidth:'90vw', background:T.white, zIndex:101, boxShadow:'-4px 0 40px rgba(0,0,0,0.14)', display:'flex', flexDirection:'column', overflow:'hidden', animation:'slideInRight 0.25s ease', fontFamily:T.fontSans }}>

          {/* Drawer header */}
          <div style={{ padding:'16px 20px', borderBottom:`1px solid ${T.nude}`, display:'flex', alignItems:'center', justifyContent:'space-between', flexShrink:0 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              {drawerType==='tasks' && <><Check size={16} style={{color:T.sage}}/> Tarefas</>}
              {drawerType==='notes' && <>📝 Notas</>}
              {drawerType==='reminders' && <><Bell size={16} style={{color:T.sage}}/> Lembretes</>}
              {drawerType==='waitlist' && <>⏳ Lista de espera</>}
            </h2>
            <button onClick={closeDrawer} style={{ background:'none', border:'none', cursor:'pointer', color:T.muted, display:'flex', padding:4, borderRadius:T.r8, transition:'background 0.15s' }}
              onMouseEnter={e=>(e.currentTarget as HTMLElement).style.background=T.off} onMouseLeave={e=>(e.currentTarget as HTMLElement).style.background='none'}>
              <X size={18}/>
            </button>
          </div>

          {/* Search + filters */}
          <div style={{ padding:'12px 16px', borderBottom:`1px solid ${T.nude}`, flexShrink:0 }}>
            <div style={{ display:'flex', alignItems:'center', gap:8, background:T.off, borderRadius:T.r10, padding:'8px 12px', marginBottom: drawerType==='tasks' ? 10 : 0 }}>
              <Search size={13} style={{color:T.muted, flexShrink:0}}/>
              <input value={drawerSearch} onChange={e=>setDrawerSearch(e.target.value)} placeholder={`Buscar ${drawerType==='tasks'?'tarefas':drawerType==='notes'?'notas':'lembretes'}...`}
                style={{ flex:1, background:'none', border:'none', outline:'none', fontSize:13, color:T.dark, fontFamily:T.fontSans }}/>
              {drawerSearch && <button onClick={()=>setDrawerSearch('')} style={{ background:'none', border:'none', cursor:'pointer', color:T.muted, display:'flex', padding:0 }}><X size={11}/></button>}
            </div>
            {drawerType==='tasks' && (
              <div style={{ display:'flex', gap:6 }}>
                {(['all','today','pending','done'] as const).map(f=>{
                  const labels = {all:'Todas',today:'Hoje',pending:'Pendentes',done:'Concluídas'}
                  const active = taskFilter===f
                  return (
                    <button key={f} onClick={()=>setTaskFilter(f)}
                      style={{ padding:'5px 11px', borderRadius:T.r100, border:`1.5px solid ${active?T.sage:T.nude}`, background:active?T.sage:'none', color:active?T.cream:T.muted, fontSize:11, fontWeight:active?700:500, cursor:'pointer', fontFamily:T.fontSans, transition:'all 0.15s' }}>
                      {labels[f]}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Scrollable list */}
          <div style={{ flex:1, overflowY:'auto' }}>

            {/* Tasks list */}
            {drawerType==='tasks' && (
              <>
                {drawerFilTasks.length===0 && (taskFilter!=='all' || drawerDone.length===0) && (
                  <div style={{ padding:'36px 24px', textAlign:'center', color:T.muted }}>
                    <div style={{ fontSize:32, marginBottom:8 }}>✅</div>
                    <p style={{ fontSize:13, margin:0, fontWeight:600, color:T.dark }}>
                      {taskFilter==='today' ? 'Nenhuma tarefa para hoje.' : taskFilter==='done' ? 'Nenhuma tarefa concluída.' : 'Nenhuma tarefa pendente.'}
                    </p>
                  </div>
                )}
                {drawerFilTasks.map(t=>(
                  <div key={t.id} style={{ display:'flex', alignItems:'flex-start', gap:10, padding:'11px 20px', borderBottom:`1px solid ${T.nude}`, transition:'background 0.12s' }} className="drawer-task-row"
                    onMouseEnter={e=>(e.currentTarget as HTMLElement).style.background=`${T.sageG}50`} onMouseLeave={e=>(e.currentTarget as HTMLElement).style.background='transparent'}>
                    <button onClick={()=>toggleTask(t.id,!t.done)} style={{ width:18,height:18,borderRadius:5,border:`2px solid ${t.done?T.sage:T.nude}`,background:t.done?T.sage:'white',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0,marginTop:2,transition:'all 0.15s' }}
                      onMouseEnter={e=>e.currentTarget.style.borderColor=T.sage} onMouseLeave={e=>e.currentTarget.style.borderColor=t.done?T.sage:T.nude}>
                      {t.done && <Check size={9} color="white" strokeWidth={3}/>}
                    </button>
                    <div style={{ flex:1, minWidth:0, opacity:t.done?0.5:1 }}>
                      {editId===t.id ? (
                        <div style={{ display:'flex', gap:5 }}>
                          <input value={editText} onChange={e=>setEditText(e.target.value)} autoFocus
                            onKeyDown={e=>{if(e.key==='Enter')saveEditTask(t.id);if(e.key==='Escape')setEditId(null)}}
                            style={{ flex:1, padding:'4px 8px', fontSize:12, color:T.dark, background:T.off, border:`1.5px solid ${T.sage}`, borderRadius:T.r8, outline:'none', fontFamily:T.fontSans }}/>
                          <button onClick={()=>saveEditTask(t.id)} style={{ background:T.sage,color:'white',border:'none',borderRadius:T.r8,padding:'4px 7px',cursor:'pointer' }}><Save size={11}/></button>
                          <button onClick={()=>setEditId(null)} style={{ background:T.off,color:T.muted,border:`1px solid ${T.nude}`,borderRadius:T.r8,padding:'4px 7px',cursor:'pointer' }}><X size={11}/></button>
                        </div>
                      ) : (
                        <>
                          <p style={{ fontSize:13,fontWeight:500,color:T.dark,margin:0,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',textDecoration:t.done?'line-through':'none' }}>{t.title}</p>
                          <div style={{ display:'flex',gap:6,marginTop:2 }}>
                            <span style={{ fontSize:9,fontWeight:700,padding:'2px 6px',borderRadius:T.r100,background:PRIORITY_MAP[t.priority].bg,color:PRIORITY_MAP[t.priority].color }}><Flag size={7} style={{display:'inline',marginRight:2}}/>{PRIORITY_MAP[t.priority].label}</span>
                            {t.due_date && <span style={{ fontSize:9,color:t.due_date===todayStr?T.sage:T.muted,fontWeight:500 }}>📅 {t.due_date===todayStr?'Hoje':format(parseISO(t.due_date+'T12:00'),'dd/MM')}</span>}
                          </div>
                        </>
                      )}
                    </div>
                    {editId!==t.id && (
                      <div style={{ display:'flex',gap:3,opacity:0,transition:'opacity 0.15s' }} className="drawer-task-actions">
                        <button onClick={()=>{setEditId(t.id);setEditText(t.title)}} style={{ background:'none',border:'none',cursor:'pointer',color:T.muted,padding:3,display:'flex' }}><Edit2 size={12}/></button>
                        <button onClick={()=>deleteTask(t.id)} style={{ background:'none',border:'none',cursor:'pointer',color:T.muted,padding:3,display:'flex' }} onMouseEnter={e=>e.currentTarget.style.color='#ef4444'} onMouseLeave={e=>e.currentTarget.style.color=T.muted}><Trash2 size={12}/></button>
                      </div>
                    )}
                  </div>
                ))}
                {taskFilter==='all' && drawerDone.length>0 && (
                  <>
                    <div style={{ padding:'8px 20px 4px', fontSize:10, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.07em' }}>Concluídas ({drawerDone.length})</div>
                    {drawerDone.map(t=>(
                      <div key={t.id} style={{ display:'flex',alignItems:'center',gap:10,padding:'10px 20px',borderBottom:`1px solid ${T.nude}`,opacity:0.5 }}>
                        <button onClick={()=>toggleTask(t.id,false)} style={{ width:18,height:18,borderRadius:5,border:`2px solid ${T.sage}`,background:T.sage,display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0 }}>
                          <Check size={9} color="white" strokeWidth={3}/>
                        </button>
                        <p style={{ flex:1,fontSize:12,color:T.muted,margin:0,textDecoration:'line-through',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap' }}>{t.title}</p>
                        <button onClick={()=>deleteTask(t.id)} style={{ background:'none',border:'none',cursor:'pointer',color:T.nude,padding:2,display:'flex' }}><Trash2 size={11}/></button>
                      </div>
                    ))}
                  </>
                )}
              </>
            )}

            {/* Notes list */}
            {drawerType==='notes' && (
              <div style={{ padding:'12px 14px', display:'flex', flexDirection:'column', gap:10 }}>
                {drawerNotes.length===0 && (
                  <div style={{ padding:'36px 24px', textAlign:'center', color:T.muted }}>
                    <div style={{ fontSize:32, marginBottom:8 }}>📝</div>
                    <p style={{ fontSize:13, margin:0, fontWeight:600, color:T.dark }}>Nenhuma nota ainda.</p>
                  </div>
                )}
                {drawerNotes.map(n=>{
                  const c = NOTE_COLORS[n.color]||NOTE_COLORS.sage
                  return (
                    <div key={n.id} style={{ background:c.bg, border:`1px solid ${c.border}`, borderRadius:T.r14, padding:'11px 13px', boxShadow:T.shadowSm }}>
                      <p style={{ fontSize:12, color:c.text, lineHeight:1.6, margin:'0 0 6px', whiteSpace:'pre-wrap', wordBreak:'break-word' }}>{n.content}</p>
                      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                        <span style={{ fontSize:10, color:`${c.text}55`, fontWeight:500 }}>{format(parseISO(n.updated_at),'dd/MM HH:mm')}</span>
                        <div style={{ display:'flex', gap:4 }}>
                          <button onClick={()=>startEditNote(n)} style={{ background:'none',border:'none',cursor:'pointer',color:`${c.text}55`,padding:2,display:'flex' }}><Edit2 size={11}/></button>
                          <button onClick={()=>deleteNote(n.id)} style={{ background:'none',border:'none',cursor:'pointer',color:`${c.text}55`,padding:2,display:'flex' }}><Trash2 size={11}/></button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Reminders list */}
            {drawerType==='reminders' && (
              <>
                {drawerRem.length===0 && (
                  <div style={{ padding:'36px 24px', textAlign:'center', color:T.muted }}>
                    <div style={{ fontSize:32, marginBottom:8 }}>🔔</div>
                    <p style={{ fontSize:13, margin:0, fontWeight:600, color:T.dark }}>Nenhum lembrete ainda.</p>
                  </div>
                )}
                {drawerRem.map(r=>{
                  const dt = parseISO(r.remind_at)
                  const over = isBefore(dt,new Date())&&!r.done
                  const urg  = isBefore(dt,addDays(new Date(),2))&&!r.done
                  return (
                    <div key={r.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'12px 20px', borderBottom:`1px solid ${T.nude}`, opacity:r.done?0.45:1, background:over?'#fef2f208':'transparent' }}>
                      <button onClick={()=>toggleReminder(r.id,!r.done)} style={{ width:18,height:18,borderRadius:'50%',border:`2px solid ${r.done?T.sage:urg?'#e05252':T.nude}`,background:r.done?T.sage:'white',display:'flex',alignItems:'center',justifyContent:'center',cursor:'pointer',flexShrink:0,transition:'all 0.15s' }}>
                        {r.done&&<Check size={9} color="white" strokeWidth={3}/>}
                      </button>
                      <div style={{ flex:1, minWidth:0 }}>
                        <p style={{ fontWeight:600, fontSize:13, color:T.dark, margin:0, textDecoration:r.done?'line-through':'none', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{r.title}</p>
                        <p style={{ fontSize:11, color:over?'#e05252':T.muted, margin:0, display:'flex', alignItems:'center', gap:3 }}>
                          <Clock size={9}/> {format(dt,"dd/MM 'às' HH:mm")}
                          {over&&!r.done&&<span style={{ color:'#e05252', fontWeight:700 }}> · Vencido</span>}
                        </p>
                      </div>
                      <button onClick={()=>deleteReminder(r.id)} style={{ background:'none',border:'none',cursor:'pointer',color:T.nude,padding:2,display:'flex',transition:'color 0.15s' }} onMouseEnter={e=>e.currentTarget.style.color='#ef4444'} onMouseLeave={e=>e.currentTarget.style.color=T.nude}><Trash2 size={12}/></button>
                    </div>
                  )
                })}
              </>
            )}

            {drawerType==='waitlist' && (
              <>
                {waitlist.length===0 && (
                  <div style={{ padding:'36px 24px', textAlign:'center', color:T.muted }}>
                    <div style={{ fontSize:32, marginBottom:8 }}>⏳</div>
                    <p style={{ fontSize:13, margin:0, fontWeight:600, color:T.dark }}>Ninguém na lista de espera.</p>
                  </div>
                )}
                {waitlist.map(w=>(
                  <div key={w.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'12px 20px', borderBottom:`1px solid ${T.nude}` }}>
                    <div style={{ flex:1, minWidth:0 }}>
                      <p style={{ fontWeight:600, fontSize:13, color:T.dark, margin:0 }}>{w.client_name}</p>
                      <p style={{ fontSize:11, color:T.muted, margin:0 }}>{w.client_phone}{w.preferred_date?` · pref. ${format(parseISO(w.preferred_date),'dd/MM')}`:''}{w.preferred_period&&w.preferred_period!=='qualquer'?` · ${w.preferred_period}`:''}</p>
                    </div>
                    <button onClick={()=>removeFromWaitlist(w.id,'booked')} title="Marcar como agendado" style={{ background:'none',border:'none',cursor:'pointer',color:T.sage,padding:2 }}><Check size={14}/></button>
                    <button onClick={()=>removeFromWaitlist(w.id,'cancelled')} title="Remover" style={{ background:'none',border:'none',cursor:'pointer',color:T.nude,padding:2 }} onMouseEnter={e=>e.currentTarget.style.color='#ef4444'} onMouseLeave={e=>e.currentTarget.style.color=T.nude}><Trash2 size={12}/></button>
                  </div>
                ))}
              </>
            )}

          </div>

          {/* Drawer add form */}
          <div style={{ borderTop:`1px solid ${T.nude}`, padding:'14px 16px', flexShrink:0, background:T.white }}>

            {drawerType==='tasks' && (
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                <FI value={newTask} set={setNewTask} placeholder="Nova tarefa..." style={{ width:'100%' }} onKeyDown={(e:any)=>e.key==='Enter'&&addTask()}/>
                <div style={{ display:'flex', gap:7 }}>
                  <select value={taskPrio} onChange={e=>setTaskPrio(e.target.value as any)} style={{ flex:1, padding:'7px 10px', fontSize:12, color:T.dark, background:T.off, border:`1.5px solid ${T.nude}`, borderRadius:T.r10, outline:'none', fontFamily:T.fontSans, cursor:'pointer' }}>
                    <option value="low">🔵 Baixa</option>
                    <option value="normal">🟢 Normal</option>
                    <option value="high">🔴 Alta</option>
                  </select>
                  <FI value={taskDue} set={setTaskDue} type="date" style={{ flex:1 }}/>
                </div>
                <button onClick={addTask} disabled={!newTask.trim()}
                  style={{ width:'100%', padding:'9px', background:T.sage, color:T.cream, border:'none', borderRadius:T.r10, fontSize:13, fontWeight:700, cursor:newTask.trim()?'pointer':'not-allowed', fontFamily:T.fontSans, display:'flex', alignItems:'center', justifyContent:'center', gap:5, opacity:newTask.trim()?1:0.45 }}>
                  <Plus size={14}/> Adicionar tarefa
                </button>
              </div>
            )}

            {drawerType==='notes' && (
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                <textarea rows={3} value={noteText} onChange={e=>setNoteText(e.target.value)} placeholder={editNoteId?'Editar nota...':'Nova anotação...'}
                  style={{ width:'100%', padding:'9px 11px', fontSize:13, color:T.dark, background:T.off, border:`1.5px solid ${T.nude}`, borderRadius:T.r12, outline:'none', resize:'vertical', fontFamily:T.fontSans, transition:'border-color 0.15s', boxSizing:'border-box' }}
                  onFocus={e=>e.target.style.borderColor=T.sage} onBlur={e=>e.target.style.borderColor=T.nude}/>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <span style={{ fontSize:11, color:T.muted, fontWeight:600, flexShrink:0 }}>Cor:</span>
                  {Object.entries(NOTE_COLORS).map(([k,v])=>(
                    <button key={k} type="button" onClick={()=>setNoteColor(k)} style={{ width:18,height:18,borderRadius:'50%',background:v.bg,border:`2px solid ${noteColor===k?T.sage:v.border}`,cursor:'pointer',transition:'transform 0.15s',transform:noteColor===k?'scale(1.2)':'scale(1)',flexShrink:0 }}/>
                  ))}
                </div>
                <div style={{ display:'flex', gap:7 }}>
                  {editNoteId && (
                    <button onClick={()=>{setEditNoteId(null);setNoteText('');setNoteColor('sage')}}
                      style={{ padding:'8px 12px', background:'transparent', border:`1.5px solid ${T.nude}`, borderRadius:T.r10, fontSize:12, fontWeight:600, cursor:'pointer', color:T.muted, fontFamily:T.fontSans }}>
                      Cancelar
                    </button>
                  )}
                  <button onClick={saveNote} disabled={!noteText.trim()}
                    style={{ flex:1, padding:'9px', background:T.sage, color:T.cream, border:'none', borderRadius:T.r10, fontSize:13, fontWeight:700, cursor:noteText.trim()?'pointer':'not-allowed', fontFamily:T.fontSans, opacity:noteText.trim()?1:0.45 }}>
                    {editNoteId ? '💾 Salvar edição' : '+ Adicionar nota'}
                  </button>
                </div>
              </div>
            )}

            {drawerType==='reminders' && (
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                <FI value={remTitle} set={setRemTitle} placeholder="Ex: Ligar para paciente Maria" style={{ width:'100%' }} onKeyDown={(e:any)=>e.key==='Enter'&&(remDate&&remTime)&&addReminder()}/>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:7 }}>
                  <FI value={remDate} set={setRemDate} type="date" style={{ width:'100%' }}/>
                  <FI value={remTime} set={setRemTime} type="time" style={{ width:'100%' }}/>
                </div>
                <button onClick={addReminder} disabled={!remTitle.trim()||!remDate||!remTime}
                  style={{ width:'100%', padding:'9px', background:T.sage, color:T.cream, border:'none', borderRadius:T.r10, fontSize:13, fontWeight:700, cursor:(remTitle.trim()&&remDate&&remTime)?'pointer':'not-allowed', fontFamily:T.fontSans, display:'flex', alignItems:'center', justifyContent:'center', gap:5, opacity:(remTitle.trim()&&remDate&&remTime)?1:0.45 }}>
                  <Plus size={14}/> Adicionar lembrete
                </button>
              </div>
            )}

            {drawerType==='waitlist' && (
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                <FI value={wlName} set={setWlName} placeholder="Nome do paciente" style={{ width:'100%' }}/>
                <FI value={wlPhone} set={setWlPhone} placeholder="Telefone / WhatsApp" style={{ width:'100%' }}/>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:7 }}>
                  <FI value={wlDate} set={setWlDate} type="date" style={{ width:'100%' }}/>
                  <select value={wlPeriod} onChange={e=>setWlPeriod(e.target.value)} style={{ padding:'7px 10px', fontSize:12, color:T.dark, background:T.off, border:`1.5px solid ${T.nude}`, borderRadius:T.r10, outline:'none', fontFamily:T.fontSans, cursor:'pointer' }}>
                    <option value="qualquer">Qualquer período</option>
                    <option value="manha">Manhã</option>
                    <option value="tarde">Tarde</option>
                    <option value="noite">Noite</option>
                  </select>
                </div>
                <button onClick={addToWaitlist} disabled={wlSaving || !wlName.trim() || !wlPhone.trim()}
                  style={{ width:'100%', padding:'9px', background:T.sage, color:T.cream, border:'none', borderRadius:T.r10, fontSize:13, fontWeight:700, cursor:(wlName.trim()&&wlPhone.trim())?'pointer':'not-allowed', fontFamily:T.fontSans, display:'flex', alignItems:'center', justifyContent:'center', gap:5, opacity:(wlName.trim()&&wlPhone.trim())?1:0.45 }}>
                  <Plus size={14}/> Adicionar à lista de espera
                </button>
              </div>
            )}

          </div>
        </div>
      </>)}

    </div>
  )
}
