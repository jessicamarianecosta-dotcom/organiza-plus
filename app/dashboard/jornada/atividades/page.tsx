'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, TherapyActivity } from '@/lib/supabase'
import { T, GlobalStyles, Btn, Input, Badge } from '@/lib/ds'
import { ArrowLeft, Plus, Trash2, Search } from 'lucide-react'

export default function TherapyActivityLibrary() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [professionalId, setProfessionalId] = useState('')
  const [activities, setActivities] = useState<TherapyActivity[]>([])
  const [query, setQuery] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [newActivity, setNewActivity] = useState({
    name:'', category:'', skill_area:'', objective:'', description:'', instructions:'',
    materials_needed:'', difficulty_level:'', age_range:'', notes:'',
  })

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }
    setProfessionalId(user.id)
    const { data: act } = await supabase.from('therapy_activities').select('*').eq('active', true).order('name')
    setActivities((act || []) as TherapyActivity[])
    setLoading(false)
  }, [router])

  useEffect(() => { load() }, [load])

  async function addActivity() {
    if (!newActivity.name.trim() || !professionalId) return
    setSaving(true)
    const { data } = await supabase.from('therapy_activities').insert({
      professional_id: professionalId,
      name: newActivity.name.trim(),
      category: newActivity.category.trim() || null,
      skill_area: newActivity.skill_area.trim() || null,
      objective: newActivity.objective.trim() || null,
      description: newActivity.description.trim() || null,
      instructions: newActivity.instructions.trim() || null,
      materials_needed: newActivity.materials_needed.trim() || null,
      difficulty_level: newActivity.difficulty_level.trim() || null,
      age_range: newActivity.age_range.trim() || null,
      source: 'custom',
    }).select().single()
    setSaving(false)
    if (data) {
      setActivities(p => [...p, data as TherapyActivity].sort((a,b) => a.name.localeCompare(b.name)))
      setNewActivity({ name:'', category:'', skill_area:'', objective:'', description:'', instructions:'', materials_needed:'', difficulty_level:'', age_range:'', notes:'' })
      setShowForm(false)
    }
  }

  async function deleteActivity(id: string) {
    await supabase.from('therapy_activities').delete().eq('id', id)
    setActivities(p => p.filter(a => a.id !== id))
  }

  const filtered = query.trim()
    ? activities.filter(a => a.name.toLowerCase().includes(query.toLowerCase()) || (a.category || '').toLowerCase().includes(query.toLowerCase()) || (a.skill_area || '').toLowerCase().includes(query.toLowerCase()))
    : activities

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
          <h1 style={{ fontFamily:T.fontSerif, fontSize:30, color:T.dark, margin:'0 0 4px' }}>Biblioteca de atividades</h1>
          <p style={{ fontSize:13, color:T.muted }}>Atividades terapêuticas de referência + suas atividades personalizadas, organizadas por habilidade.</p>
        </div>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14, gap:10, flexWrap:'wrap' }}>
            <div style={{ position:'relative', flex:1, minWidth:220 }}>
              <Search size={14} color={T.muted} style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)' }}/>
              <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por nome, categoria ou habilidade..."
                style={{ width:'100%', padding:'9px 14px 9px 34px', fontSize:13, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
            </div>
            <Btn size="sm" variant="outline" icon={<Plus size={14}/>} onClick={()=>setShowForm(v=>!v)}>{showForm ? 'Cancelar' : 'Nova atividade'}</Btn>
          </div>

          {showForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <Input label="Nome" value={newActivity.name} onChange={v=>setNewActivity(f=>({...f,name:v}))}/>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                <Input label="Categoria" value={newActivity.category} onChange={v=>setNewActivity(f=>({...f,category:v}))} placeholder="linguagem, articulação, fonologia..."/>
                <Input label="Habilidade trabalhada" value={newActivity.skill_area} onChange={v=>setNewActivity(f=>({...f,skill_area:v}))}/>
                <Input label="Dificuldade" value={newActivity.difficulty_level} onChange={v=>setNewActivity(f=>({...f,difficulty_level:v}))} placeholder="iniciante, intermediário, avançado"/>
                <Input label="Faixa etária sugerida" value={newActivity.age_range} onChange={v=>setNewActivity(f=>({...f,age_range:v}))} placeholder="infantil, adulto, todas as idades"/>
              </div>
              <Input label="Objetivo" value={newActivity.objective} onChange={v=>setNewActivity(f=>({...f,objective:v}))}/>
              <Input label="Descrição" value={newActivity.description} onChange={v=>setNewActivity(f=>({...f,description:v}))} rows={2}/>
              <Input label="Instruções de aplicação" value={newActivity.instructions} onChange={v=>setNewActivity(f=>({...f,instructions:v}))} rows={2}/>
              <Input label="Materiais necessários" value={newActivity.materials_needed} onChange={v=>setNewActivity(f=>({...f,materials_needed:v}))} rows={2}/>
              <Btn size="sm" onClick={addActivity} loading={saving}>Salvar atividade</Btn>
            </div>
          )}

          <div style={{ display:'flex', flexDirection:'column', gap:6, maxHeight:460, overflowY:'auto' }}>
            {filtered.map(a => (
              <div key={a.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 4px', borderBottom:`1px solid ${T.nude}` }}>
                <div>
                  <span style={{ fontSize:13, color:T.dark, fontWeight:500 }}>{a.name}</span>
                  {a.skill_area && <span style={{ fontSize:11, color:T.muted, marginLeft:8 }}>{a.skill_area}</span>}
                  <div style={{ fontSize:11, color:T.muted, marginTop:2 }}>
                    {a.category || '—'}{a.difficulty_level ? ` · ${a.difficulty_level}` : ''}{a.age_range ? ` · ${a.age_range}` : ''}
                  </div>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <Badge color={a.source === 'seed' ? 'blue' : 'sage'}>{a.source === 'seed' ? 'Biblioteca' : 'Sua'}</Badge>
                  {a.professional_id && <button onClick={()=>deleteActivity(a.id)} style={{ background:'none', border:'none', cursor:'pointer', color:T.red }}><Trash2 size={13}/></button>}
                </div>
              </div>
            ))}
            {!filtered.length && <p style={{ fontSize:13, color:T.muted, padding:'12px 0' }}>Nenhuma atividade encontrada.</p>}
          </div>
        </section>
      </div>
    </div>
  )
}
