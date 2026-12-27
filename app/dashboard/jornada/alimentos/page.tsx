'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, FoodItem, FoodSubstitutionGroup, FoodSubstitutionItem } from '@/lib/supabase'
import { T, GlobalStyles, Btn, Input, Badge } from '@/lib/ds'
import { ArrowLeft, Plus, Trash2, Search } from 'lucide-react'

export default function FoodLibrary() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [professionalId, setProfessionalId] = useState('')
  const [foods, setFoods] = useState<FoodItem[]>([])
  const [query, setQuery] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [newFood, setNewFood] = useState({ name:'', category:'', kcal:'', protein_g:'', carb_g:'', fat_g:'', fiber_g:'' })

  const [groups, setGroups] = useState<(FoodSubstitutionGroup & { items: FoodSubstitutionItem[] })[]>([])
  const [newGroupLabel, setNewGroupLabel] = useState('')
  const [savingGroup, setSavingGroup] = useState(false)

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }
    setProfessionalId(user.id)
    const [{ data: f }, { data: g }, { data: gi }] = await Promise.all([
      supabase.from('food_items').select('*').eq('active', true).order('name'),
      supabase.from('food_substitution_groups').select('*').eq('professional_id', user.id).order('created_at', { ascending: false }),
      supabase.from('food_substitution_items').select('*'),
    ])
    setFoods((f || []) as FoodItem[])
    const groupIds = new Set((g || []).map(x => x.id))
    setGroups(((g || []) as FoodSubstitutionGroup[]).map(grp => ({
      ...grp,
      items: ((gi || []) as FoodSubstitutionItem[]).filter(it => it.group_id === grp.id && groupIds.has(grp.id)),
    })))
    setLoading(false)
  }, [router])

  useEffect(() => { load() }, [load])

  async function addFood() {
    if (!newFood.name.trim() || !professionalId) return
    setSaving(true)
    const { data } = await supabase.from('food_items').insert({
      professional_id: professionalId,
      name: newFood.name.trim(),
      category: newFood.category.trim() || null,
      kcal: newFood.kcal ? Number(newFood.kcal) : null,
      protein_g: newFood.protein_g ? Number(newFood.protein_g) : null,
      carb_g: newFood.carb_g ? Number(newFood.carb_g) : null,
      fat_g: newFood.fat_g ? Number(newFood.fat_g) : null,
      fiber_g: newFood.fiber_g ? Number(newFood.fiber_g) : null,
      source: 'personalizado',
    }).select().single()
    setSaving(false)
    if (data) {
      setFoods(p => [...p, data as FoodItem].sort((a,b) => a.name.localeCompare(b.name)))
      setNewFood({ name:'', category:'', kcal:'', protein_g:'', carb_g:'', fat_g:'', fiber_g:'' })
      setShowForm(false)
    }
  }

  async function deleteFood(id: string) {
    await supabase.from('food_items').delete().eq('id', id)
    setFoods(p => p.filter(f => f.id !== id))
  }

  async function addGroup() {
    if (!newGroupLabel.trim() || !professionalId) return
    setSavingGroup(true)
    const { data } = await supabase.from('food_substitution_groups').insert({ professional_id: professionalId, label: newGroupLabel.trim() }).select().single()
    setSavingGroup(false)
    if (data) { setGroups(p => [{ ...(data as FoodSubstitutionGroup), items: [] }, ...p]); setNewGroupLabel('') }
  }

  async function deleteGroup(id: string) {
    await supabase.from('food_substitution_groups').delete().eq('id', id)
    setGroups(p => p.filter(g => g.id !== id))
  }

  const filtered = query.trim()
    ? foods.filter(f => f.name.toLowerCase().includes(query.toLowerCase()) || (f.category || '').toLowerCase().includes(query.toLowerCase()))
    : foods

  if (loading) return <div style={{ minHeight:'100vh', background:T.off }} />

  return (
    <div style={{ minHeight:'100vh', background:T.off, fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <div style={{ background:T.white, borderBottom:`1px solid ${T.nude}`, padding:'0 24px', position:'sticky', top:0, zIndex:10 }}>
        <div style={{ maxWidth:1080, margin:'0 auto', height:60, display:'flex', alignItems:'center', gap:16 }}>
          <Link href="/dashboard/jornada" style={{ display:'flex', alignItems:'center', gap:6, fontSize:13, color:T.muted, textDecoration:'none', fontWeight:500 }}><ArrowLeft size={15}/> Jornada</Link>
        </div>
      </div>

      <div style={{ maxWidth:860, margin:'0 auto', padding:'32px 24px 64px', display:'flex', flexDirection:'column', gap:24 }}>
        <div>
          <h1 style={{ fontFamily:T.fontSerif, fontSize:30, color:T.dark, margin:'0 0 4px' }}>Biblioteca de alimentos</h1>
          <p style={{ fontSize:13, color:T.muted }}>Alimentos de referência (Tabela TACO) + seus alimentos personalizados. Usada no plano alimentar e nas substituições.</p>
        </div>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14, gap:10, flexWrap:'wrap' }}>
            <div style={{ position:'relative', flex:1, minWidth:220 }}>
              <Search size={14} color={T.muted} style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)' }}/>
              <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por nome ou categoria..."
                style={{ width:'100%', padding:'9px 14px 9px 34px', fontSize:13, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
            </div>
            <Btn size="sm" variant="outline" icon={<Plus size={14}/>} onClick={()=>setShowForm(v=>!v)}>{showForm ? 'Cancelar' : 'Novo alimento'}</Btn>
          </div>

          {showForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <Input label="Nome" value={newFood.name} onChange={v=>setNewFood(f=>({...f,name:v}))}/>
              <Input label="Categoria (opcional)" value={newFood.category} onChange={v=>setNewFood(f=>({...f,category:v}))}/>
              <p style={{ fontSize:11, color:T.muted, margin:'-8px 0 10px' }}>Valores por 100 g/100 ml. Deixe em branco o que não souber — nunca invente um valor.</p>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr 1fr', gap:10 }}>
                <Input label="Kcal" type="number" value={newFood.kcal} onChange={v=>setNewFood(f=>({...f,kcal:v}))}/>
                <Input label="Proteína (g)" type="number" value={newFood.protein_g} onChange={v=>setNewFood(f=>({...f,protein_g:v}))}/>
                <Input label="Carboidrato (g)" type="number" value={newFood.carb_g} onChange={v=>setNewFood(f=>({...f,carb_g:v}))}/>
                <Input label="Gordura (g)" type="number" value={newFood.fat_g} onChange={v=>setNewFood(f=>({...f,fat_g:v}))}/>
              </div>
              <Input label="Fibra (g)" type="number" value={newFood.fiber_g} onChange={v=>setNewFood(f=>({...f,fiber_g:v}))}/>
              <Btn size="sm" onClick={addFood} loading={saving}>Salvar alimento</Btn>
            </div>
          )}

          <div style={{ display:'flex', flexDirection:'column', gap:6, maxHeight:420, overflowY:'auto' }}>
            {filtered.map(f => (
              <div key={f.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 4px', borderBottom:`1px solid ${T.nude}` }}>
                <div>
                  <span style={{ fontSize:13, color:T.dark, fontWeight:500 }}>{f.name}</span>
                  {f.category && <span style={{ fontSize:11, color:T.muted, marginLeft:8 }}>{f.category}</span>}
                  <div style={{ fontSize:11, color:T.muted, marginTop:2 }}>
                    {f.kcal != null ? `${f.kcal} kcal` : '—'} · P {f.protein_g ?? '—'}g · C {f.carb_g ?? '—'}g · G {f.fat_g ?? '—'}g (100g)
                  </div>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <Badge color={f.source === 'taco' ? 'blue' : 'sage'}>{f.source === 'taco' ? 'TACO' : 'Seu'}</Badge>
                  {f.professional_id && <button onClick={()=>deleteFood(f.id)} style={{ background:'none', border:'none', cursor:'pointer', color:T.red }}><Trash2 size={13}/></button>}
                </div>
              </div>
            ))}
            {!filtered.length && <p style={{ fontSize:13, color:T.muted, padding:'12px 0' }}>Nenhum alimento encontrado.</p>}
          </div>
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Grupos de substituição</h2>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Crie grupos (ex.: "Fontes de carboidrato") e, dentro de cada plano alimentar, vincule os alimentos equivalentes.</p>
          <div style={{ display:'flex', gap:8, marginBottom:16 }}>
            <input value={newGroupLabel} onChange={e=>setNewGroupLabel(e.target.value)} placeholder="Nome do grupo..."
              style={{ flex:1, padding:'10px 14px', fontSize:13, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
            <Btn size="sm" onClick={addGroup} loading={savingGroup} icon={<Plus size={14}/>}>Criar grupo</Btn>
          </div>
          {!groups.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum grupo criado ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {groups.map(g => (
                <div key={g.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <span style={{ fontSize:13, color:T.dark }}>{g.label} <span style={{ color:T.muted }}>({g.items.length} itens)</span></span>
                  <button onClick={()=>deleteGroup(g.id)} style={{ background:'none', border:'none', cursor:'pointer', color:T.red }}><Trash2 size={13}/></button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
