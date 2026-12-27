'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, WorkoutPlan, WorkoutPlanDay, WorkoutPlanExercise, Exercise, Patient } from '@/lib/supabase'
import { T, GlobalStyles, Btn, Input, Badge } from '@/lib/ds'
import { ArrowLeft, Plus, Trash2, Printer, Share2, Archive, RotateCcw } from 'lucide-react'

type DayWithExercises = WorkoutPlanDay & { exercises: WorkoutPlanExercise[] }

export default function WorkoutPlanBuilder() {
  const router = useRouter()
  const params = useParams<{ id: string, planId: string }>()
  const [loading, setLoading] = useState(true)
  const [patient, setPatient] = useState<Patient | null>(null)
  const [plan, setPlan] = useState<WorkoutPlan | null>(null)
  const [days, setDays] = useState<DayWithExercises[]>([])
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [titleDraft, setTitleDraft] = useState('')
  const [savingTitle, setSavingTitle] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [newDayName, setNewDayName] = useState('')
  const [addingDay, setAddingDay] = useState(false)
  const [itemExerciseQuery, setItemExerciseQuery] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }
    const { data: p } = await supabase.from('workout_plans').select('*').eq('id', params.planId).eq('professional_id', user.id).single()
    if (!p) { router.push(`/dashboard/pacientes/${params.id}`); return }
    setPlan(p as WorkoutPlan)
    setTitleDraft(p.title)

    const [{ data: pat }, { data: dayRows }, { data: exerciseRows }] = await Promise.all([
      supabase.from('patients').select('*').eq('id', p.patient_id).single(),
      supabase.from('workout_plan_days').select('*').eq('workout_plan_id', p.id).order('sort_order'),
      supabase.from('exercises').select('*').eq('active', true).order('name'),
    ])
    setPatient(pat as Patient)
    setExercises((exerciseRows || []) as Exercise[])

    const dayIds = (dayRows || []).map((d: WorkoutPlanDay) => d.id)
    const { data: itemRows } = dayIds.length
      ? await supabase.from('workout_plan_exercises').select('*').in('day_id', dayIds).order('sort_order')
      : { data: [] }
    setDays(((dayRows || []) as WorkoutPlanDay[]).map(d => ({
      ...d, exercises: ((itemRows || []) as WorkoutPlanExercise[]).filter(it => it.day_id === d.id),
    })))
    setLoading(false)
  }, [params.id, params.planId, router])

  useEffect(() => { load() }, [load])

  async function saveTitle() {
    if (!plan || !titleDraft.trim()) return
    setSavingTitle(true)
    await supabase.from('workout_plans').update({ title: titleDraft.trim() }).eq('id', plan.id)
    setSavingTitle(false)
    setPlan(p => p ? { ...p, title: titleDraft.trim() } : p)
  }

  async function toggleStatus() {
    if (!plan) return
    const status = plan.status === 'active' ? 'archived' : 'active'
    await supabase.from('workout_plans').update({ status }).eq('id', plan.id)
    setPlan(p => p ? { ...p, status } : p)
  }

  async function toggleShare() {
    if (!plan) return
    setSharing(true)
    if (!plan.shared_in_journey) {
      // Só um plano compartilhado por vez (restrição do banco) — desmarca
      // qualquer outro plano deste aluno antes de marcar este.
      await supabase.from('workout_plans').update({ shared_in_journey: false }).eq('patient_id', plan.patient_id).eq('shared_in_journey', true)
    }
    await supabase.from('workout_plans').update({ shared_in_journey: !plan.shared_in_journey }).eq('id', plan.id)
    setPlan(p => p ? { ...p, shared_in_journey: !p.shared_in_journey } : p)
    setSharing(false)
  }

  async function addDay() {
    if (!plan || !newDayName.trim()) return
    setAddingDay(true)
    const { data } = await supabase.from('workout_plan_days').insert({
      workout_plan_id: plan.id, name: newDayName.trim(), sort_order: days.length,
    }).select().single()
    setAddingDay(false)
    if (data) { setDays(p => [...p, { ...(data as WorkoutPlanDay), exercises: [] }]); setNewDayName('') }
  }

  async function removeDay(dayId: string) {
    await supabase.from('workout_plan_days').delete().eq('id', dayId)
    setDays(p => p.filter(d => d.id !== dayId))
  }

  async function addExerciseToDay(dayId: string, exerciseId: string | null, customLabel: string | null) {
    const day = days.find(d => d.id === dayId)
    const { data } = await supabase.from('workout_plan_exercises').insert({
      day_id: dayId, exercise_id: exerciseId, custom_label: customLabel,
      sets: 3, reps: '10-12', sort_order: day?.exercises.length || 0,
    }).select().single()
    if (data) setDays(p => p.map(d => d.id === dayId ? { ...d, exercises: [...d.exercises, data as WorkoutPlanExercise] } : d))
    setItemExerciseQuery(q => ({ ...q, [dayId]: '' }))
  }

  async function updateItem(itemId: string, dayId: string, patch: Partial<WorkoutPlanExercise>) {
    await supabase.from('workout_plan_exercises').update(patch).eq('id', itemId)
    setDays(p => p.map(d => d.id === dayId ? { ...d, exercises: d.exercises.map(it => it.id === itemId ? { ...it, ...patch } : it) } : d))
  }

  async function removeItem(itemId: string, dayId: string) {
    await supabase.from('workout_plan_exercises').delete().eq('id', itemId)
    setDays(p => p.map(d => d.id === dayId ? { ...d, exercises: d.exercises.filter(it => it.id !== itemId) } : d))
  }

  function exerciseFor(id: string | null) { return id ? exercises.find(e => e.id === id) || null : null }

  function printPlan() {
    const w = window.open('', '_blank')
    if (!w || !plan || !patient) return
    const rows = days.map(d => `
      <h3 style="margin:18px 0 6px;font-size:15px;">${d.name}${d.weekday ? ` — ${d.weekday}` : ''}</h3>
      <ul style="margin:0 0 10px;padding-left:18px;">
        ${d.exercises.map(it => {
          const ex = exerciseFor(it.exercise_id)
          const label = ex?.name || it.custom_label || 'Exercício'
          return `<li>${label} — ${it.sets ?? ''}x${it.reps ?? ''}${it.load_kg ? ` · ${it.load_kg} kg` : ''}${it.rest_seconds ? ` · descanso ${it.rest_seconds}s` : ''}${it.instructions ? ` · ${it.instructions}` : ''}</li>`
        }).join('')}
      </ul>`).join('')
    w.document.write(`
      <html><head><title>${plan.title}</title></head>
      <body style="font-family:sans-serif;padding:40px;color:#2C3530;">
        <h1 style="font-size:22px;margin-bottom:4px;">${plan.title}</h1>
        <p style="color:#5A6660;margin-bottom:20px;">${patient.name}</p>
        ${rows}
      </body></html>`)
    w.document.close(); w.focus(); w.print()
  }

  if (loading || !plan || !patient) return <div style={{ minHeight:'100vh', background:T.off }} />

  return (
    <div style={{ minHeight:'100vh', background:T.off, fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <div style={{ background:T.white, borderBottom:`1px solid ${T.nude}`, padding:'0 24px', position:'sticky', top:0, zIndex:10 }}>
        <div style={{ maxWidth:1080, margin:'0 auto', height:60, display:'flex', alignItems:'center', gap:16 }}>
          <Link href={`/dashboard/pacientes/${params.id}`} style={{ display:'flex', alignItems:'center', gap:6, fontSize:13, color:T.muted, textDecoration:'none', fontWeight:500 }}><ArrowLeft size={15}/> {patient.name}</Link>
        </div>
      </div>

      <div style={{ maxWidth:860, margin:'0 auto', padding:'32px 24px 64px', display:'flex', flexDirection:'column', gap:20 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:12 }}>
          <div style={{ display:'flex', gap:8, alignItems:'center', flex:1, minWidth:260 }}>
            <input value={titleDraft} onChange={e=>setTitleDraft(e.target.value)} onBlur={saveTitle}
              style={{ fontFamily:T.fontSerif, fontSize:24, color:T.dark, border:'none', background:'transparent', outline:'none', flex:1 }}/>
            {savingTitle && <span style={{ fontSize:11, color:T.muted }}>salvando...</span>}
          </div>
          <div style={{ display:'flex', gap:8 }}>
            <Badge color={plan.status === 'active' ? 'sage' : 'amber'}>{plan.status === 'active' ? 'Ativo' : 'Arquivado'}</Badge>
            {plan.shared_in_journey && <Badge color="green">Na Jornada</Badge>}
          </div>
        </div>

        <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
          <Btn size="sm" variant="outline" icon={<Printer size={14}/>} onClick={printPlan}>Gerar PDF</Btn>
          <Btn size="sm" variant={plan.shared_in_journey ? 'outline' : 'primary'} icon={<Share2 size={14}/>} onClick={toggleShare} loading={sharing}>
            {plan.shared_in_journey ? 'Remover da Jornada' : 'Compartilhar na Jornada'}
          </Btn>
          <Btn size="sm" variant="ghost" icon={plan.status === 'active' ? <Archive size={14}/> : <RotateCcw size={14}/>} onClick={toggleStatus}>
            {plan.status === 'active' ? 'Arquivar' : 'Reativar'}
          </Btn>
        </div>

        {days.map(day => (
          <section key={day.id} style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
              <h2 style={{ fontFamily:T.fontSerif, fontSize:17, color:T.dark, margin:0 }}>{day.name}</h2>
              <button onClick={()=>removeDay(day.id)} style={{ background:'none', border:'none', cursor:'pointer', color:T.red }}><Trash2 size={14}/></button>
            </div>

            <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:14 }}>
              {day.exercises.map(item => {
                const ex = exerciseFor(item.exercise_id)
                return (
                  <div key={item.id} style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap', padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                    <span style={{ fontSize:13, color:T.dark, flex:'1 1 180px' }}>{ex?.name || item.custom_label}</span>
                    <input type="number" value={item.sets ?? ''} placeholder="séries" onChange={e=>updateItem(item.id, day.id, { sets: e.target.value ? Number(e.target.value) : null })}
                      style={{ width:60, padding:'6px 8px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r8 }}/>
                    <input value={item.reps || ''} placeholder="reps" onChange={e=>updateItem(item.id, day.id, { reps: e.target.value })}
                      style={{ width:70, padding:'6px 8px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r8 }}/>
                    <input type="number" value={item.load_kg ?? ''} placeholder="carga (kg)" onChange={e=>updateItem(item.id, day.id, { load_kg: e.target.value ? Number(e.target.value) : null })}
                      style={{ width:90, padding:'6px 8px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r8 }}/>
                    <input type="number" value={item.rest_seconds ?? ''} placeholder="descanso (s)" onChange={e=>updateItem(item.id, day.id, { rest_seconds: e.target.value ? Number(e.target.value) : null })}
                      style={{ width:100, padding:'6px 8px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r8 }}/>
                    <input value={item.instructions || ''} onChange={e=>updateItem(item.id, day.id, { instructions: e.target.value })} placeholder="instruções..."
                      style={{ flex:'1 1 140px', padding:'6px 8px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r8 }}/>
                    <button onClick={()=>removeItem(item.id, day.id)} style={{ background:'none', border:'none', cursor:'pointer', color:T.red }}><Trash2 size={13}/></button>
                  </div>
                )
              })}
              {!day.exercises.length && <p style={{ fontSize:12, color:T.muted }}>Nenhum exercício ainda.</p>}
            </div>

            <div style={{ display:'flex', gap:8 }}>
              <input
                value={itemExerciseQuery[day.id] || ''}
                onChange={e=>setItemExerciseQuery(q=>({...q, [day.id]: e.target.value}))}
                placeholder="Buscar exercício na biblioteca..."
                list={`exercises-${day.id}`}
                style={{ flex:1, padding:'8px 12px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}
              />
              <datalist id={`exercises-${day.id}`}>
                {exercises.map(ex => <option key={ex.id} value={ex.name}/>)}
              </datalist>
              <Btn size="sm" variant="outline" icon={<Plus size={13}/>} onClick={() => {
                const q = (itemExerciseQuery[day.id] || '').trim()
                if (!q) return
                const match = exercises.find(ex => ex.name.toLowerCase() === q.toLowerCase())
                addExerciseToDay(day.id, match?.id || null, match ? null : q)
              }}>Adicionar</Btn>
            </div>
          </section>
        ))}

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:20 }}>
          <div style={{ display:'flex', gap:8 }}>
            <Input label="" value={newDayName} onChange={setNewDayName} placeholder="Ex: Treino A — Peito/Tríceps"/>
          </div>
          <Btn size="sm" onClick={addDay} loading={addingDay} icon={<Plus size={14}/>}>Adicionar dia de treino</Btn>
        </section>
      </div>
    </div>
  )
}
