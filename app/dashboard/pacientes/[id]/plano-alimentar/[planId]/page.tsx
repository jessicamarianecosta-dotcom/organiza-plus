'use client'
import { useEffect, useState, useCallback, useMemo } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, MealPlan, MealPlanMeal, MealPlanItem, FoodItem, Patient } from '@/lib/supabase'
import { T, GlobalStyles, Btn, Input, Badge } from '@/lib/ds'
import { ArrowLeft, Plus, Trash2, Printer, Share2, Archive, RotateCcw } from 'lucide-react'

type MealWithItems = MealPlanMeal & { items: MealPlanItem[] }

export default function MealPlanBuilder() {
  const router = useRouter()
  const params = useParams<{ id: string, planId: string }>()
  const [loading, setLoading] = useState(true)
  const [patient, setPatient] = useState<Patient | null>(null)
  const [plan, setPlan] = useState<MealPlan | null>(null)
  const [meals, setMeals] = useState<MealWithItems[]>([])
  const [foods, setFoods] = useState<FoodItem[]>([])
  const [titleDraft, setTitleDraft] = useState('')
  const [savingTitle, setSavingTitle] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [newMealName, setNewMealName] = useState('')
  const [addingMeal, setAddingMeal] = useState(false)
  const [itemFoodQuery, setItemFoodQuery] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }
    const { data: p } = await supabase.from('meal_plans').select('*').eq('id', params.planId).eq('professional_id', user.id).single()
    if (!p) { router.push(`/dashboard/pacientes/${params.id}`); return }
    setPlan(p as MealPlan)
    setTitleDraft(p.title)

    const [{ data: pat }, { data: mealRows }, { data: foodRows }] = await Promise.all([
      supabase.from('patients').select('*').eq('id', p.patient_id).single(),
      supabase.from('meal_plan_meals').select('*').eq('meal_plan_id', p.id).order('sort_order'),
      supabase.from('food_items').select('*').eq('active', true).order('name'),
    ])
    setPatient(pat as Patient)
    setFoods((foodRows || []) as FoodItem[])

    const mealIds = (mealRows || []).map((m: MealPlanMeal) => m.id)
    const { data: itemRows } = mealIds.length
      ? await supabase.from('meal_plan_items').select('*').in('meal_id', mealIds).order('sort_order')
      : { data: [] }
    setMeals(((mealRows || []) as MealPlanMeal[]).map(m => ({
      ...m, items: ((itemRows || []) as MealPlanItem[]).filter(it => it.meal_id === m.id),
    })))
    setLoading(false)
  }, [params.id, params.planId, router])

  useEffect(() => { load() }, [load])

  async function saveTitle() {
    if (!plan || !titleDraft.trim()) return
    setSavingTitle(true)
    await supabase.from('meal_plans').update({ title: titleDraft.trim() }).eq('id', plan.id)
    setSavingTitle(false)
    setPlan(p => p ? { ...p, title: titleDraft.trim() } : p)
  }

  async function toggleStatus() {
    if (!plan) return
    const status = plan.status === 'active' ? 'archived' : 'active'
    await supabase.from('meal_plans').update({ status }).eq('id', plan.id)
    setPlan(p => p ? { ...p, status } : p)
  }

  async function toggleShare() {
    if (!plan) return
    setSharing(true)
    if (!plan.shared_in_journey) {
      // Só um plano compartilhado por vez (restrição do banco) — desmarca
      // qualquer outro plano deste paciente antes de marcar este.
      await supabase.from('meal_plans').update({ shared_in_journey: false }).eq('patient_id', plan.patient_id).eq('shared_in_journey', true)
    }
    await supabase.from('meal_plans').update({ shared_in_journey: !plan.shared_in_journey }).eq('id', plan.id)
    setPlan(p => p ? { ...p, shared_in_journey: !p.shared_in_journey } : p)
    setSharing(false)
  }

  async function addMeal() {
    if (!plan || !newMealName.trim()) return
    setAddingMeal(true)
    const { data } = await supabase.from('meal_plan_meals').insert({
      meal_plan_id: plan.id, name: newMealName.trim(), sort_order: meals.length,
    }).select().single()
    setAddingMeal(false)
    if (data) { setMeals(p => [...p, { ...(data as MealPlanMeal), items: [] }]); setNewMealName('') }
  }

  async function removeMeal(mealId: string) {
    await supabase.from('meal_plan_meals').delete().eq('id', mealId)
    setMeals(p => p.filter(m => m.id !== mealId))
  }

  async function addItem(mealId: string, foodItemId: string | null, customLabel: string | null) {
    const meal = meals.find(m => m.id === mealId)
    const { data } = await supabase.from('meal_plan_items').insert({
      meal_id: mealId, food_item_id: foodItemId, custom_label: customLabel,
      quantity: 100, unit: 'g', sort_order: meal?.items.length || 0,
    }).select().single()
    if (data) setMeals(p => p.map(m => m.id === mealId ? { ...m, items: [...m.items, data as MealPlanItem] } : m))
    setItemFoodQuery(q => ({ ...q, [mealId]: '' }))
  }

  async function updateItem(itemId: string, mealId: string, patch: Partial<MealPlanItem>) {
    await supabase.from('meal_plan_items').update(patch).eq('id', itemId)
    setMeals(p => p.map(m => m.id === mealId ? { ...m, items: m.items.map(it => it.id === itemId ? { ...it, ...patch } : it) } : m))
  }

  async function removeItem(itemId: string, mealId: string) {
    await supabase.from('meal_plan_items').delete().eq('id', itemId)
    setMeals(p => p.map(m => m.id === mealId ? { ...m, items: m.items.filter(it => it.id !== itemId) } : m))
  }

  function foodFor(id: string | null) { return id ? foods.find(f => f.id === id) || null : null }

  // Só calcula quando a unidade é grama/ml (proporcional a 100g/100ml) —
  // nunca inventa valor quando a unidade é outra (ex. "unidade", "fatia").
  function itemKcal(item: MealPlanItem): number | null {
    const food = foodFor(item.food_item_id)
    if (!food || food.kcal == null || !item.quantity) return null
    const unit = (item.unit || '').toLowerCase()
    if (unit !== 'g' && unit !== 'ml') return null
    return Math.round(food.kcal * (item.quantity / 100))
  }

  const planTotalKcal = useMemo(() => {
    let total = 0, hasAny = false
    for (const m of meals) for (const it of m.items) {
      const k = itemKcal(it)
      if (k != null) { total += k; hasAny = true }
    }
    return hasAny ? Math.round(total) : null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meals, foods])

  function printPlan() {
    const w = window.open('', '_blank')
    if (!w || !plan || !patient) return
    const rows = meals.map(m => `
      <h3 style="margin:18px 0 6px;font-size:15px;">${m.name}${m.time ? ` — ${m.time.slice(0,5)}` : ''}</h3>
      <ul style="margin:0 0 10px;padding-left:18px;">
        ${m.items.map(it => {
          const food = foodFor(it.food_item_id)
          const label = food?.name || it.custom_label || 'Item'
          const kcal = itemKcal(it)
          return `<li>${label} — ${it.quantity ?? ''}${it.unit || ''}${kcal != null ? ` (${kcal} kcal)` : ''}${it.notes ? ` · ${it.notes}` : ''}</li>`
        }).join('')}
      </ul>`).join('')
    w.document.write(`
      <html><head><title>${plan.title}</title></head>
      <body style="font-family:sans-serif;padding:40px;color:#2C3530;">
        <h1 style="font-size:22px;margin-bottom:4px;">${plan.title}</h1>
        <p style="color:#5A6660;margin-bottom:20px;">${patient.name}</p>
        ${rows}
        ${planTotalKcal != null ? `<p style="margin-top:20px;font-weight:700;">Total estimado: ${planTotalKcal} kcal</p>` : ''}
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

        {meals.map(meal => (
          <section key={meal.id} style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
              <h2 style={{ fontFamily:T.fontSerif, fontSize:17, color:T.dark, margin:0 }}>{meal.name}</h2>
              <button onClick={()=>removeMeal(meal.id)} style={{ background:'none', border:'none', cursor:'pointer', color:T.red }}><Trash2 size={14}/></button>
            </div>

            <div style={{ display:'flex', flexDirection:'column', gap:10, marginBottom:14 }}>
              {meal.items.map(item => {
                const food = foodFor(item.food_item_id)
                const kcal = itemKcal(item)
                return (
                  <div key={item.id} style={{ display:'flex', alignItems:'center', gap:8, flexWrap:'wrap', padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                    <span style={{ fontSize:13, color:T.dark, flex:'1 1 180px' }}>{food?.name || item.custom_label}</span>
                    <input type="number" value={item.quantity ?? ''} onChange={e=>updateItem(item.id, meal.id, { quantity: e.target.value ? Number(e.target.value) : null })}
                      style={{ width:70, padding:'6px 8px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r8 }}/>
                    <input value={item.unit || ''} onChange={e=>updateItem(item.id, meal.id, { unit: e.target.value })} placeholder="g, ml, unid..."
                      style={{ width:90, padding:'6px 8px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r8 }}/>
                    {kcal != null && <span style={{ fontSize:11, color:T.muted }}>{kcal} kcal</span>}
                    <input value={item.notes || ''} onChange={e=>updateItem(item.id, meal.id, { notes: e.target.value })} placeholder="observação..."
                      style={{ flex:'1 1 140px', padding:'6px 8px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r8 }}/>
                    <button onClick={()=>removeItem(item.id, meal.id)} style={{ background:'none', border:'none', cursor:'pointer', color:T.red }}><Trash2 size={13}/></button>
                  </div>
                )
              })}
              {!meal.items.length && <p style={{ fontSize:12, color:T.muted }}>Nenhum item ainda.</p>}
            </div>

            <div style={{ display:'flex', gap:8 }}>
              <input
                value={itemFoodQuery[meal.id] || ''}
                onChange={e=>setItemFoodQuery(q=>({...q, [meal.id]: e.target.value}))}
                placeholder="Buscar alimento na biblioteca..."
                list={`foods-${meal.id}`}
                style={{ flex:1, padding:'8px 12px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}
              />
              <datalist id={`foods-${meal.id}`}>
                {foods.map(f => <option key={f.id} value={f.name}/>)}
              </datalist>
              <Btn size="sm" variant="outline" icon={<Plus size={13}/>} onClick={() => {
                const q = (itemFoodQuery[meal.id] || '').trim()
                if (!q) return
                const match = foods.find(f => f.name.toLowerCase() === q.toLowerCase())
                addItem(meal.id, match?.id || null, match ? null : q)
              }}>Adicionar</Btn>
            </div>
          </section>
        ))}

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:20 }}>
          <div style={{ display:'flex', gap:8 }}>
            <Input label="" value={newMealName} onChange={setNewMealName} placeholder="Ex: Café da manhã"/>
          </div>
          <Btn size="sm" onClick={addMeal} loading={addingMeal} icon={<Plus size={14}/>}>Adicionar refeição</Btn>
        </section>

        {planTotalKcal != null && (
          <p style={{ fontSize:13, color:T.dark, fontWeight:700, textAlign:'right' }}>Total estimado: {planTotalKcal} kcal</p>
        )}
      </div>
    </div>
  )
}
