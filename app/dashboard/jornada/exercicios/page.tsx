'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, Exercise } from '@/lib/supabase'
import { T, GlobalStyles, Btn, Input, Badge } from '@/lib/ds'
import { ArrowLeft, Plus, Trash2, Search } from 'lucide-react'

export default function ExerciseLibrary() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [professionalId, setProfessionalId] = useState('')
  const [exercises, setExercises] = useState<Exercise[]>([])
  const [query, setQuery] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [newExercise, setNewExercise] = useState({
    name:'', muscle_group:'', category:'', equipment:'', description:'', instructions:'',
    image_url:'', video_url:'', difficulty:'', notes:'',
  })

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }
    setProfessionalId(user.id)
    const { data: ex } = await supabase.from('exercises').select('*').eq('active', true).order('name')
    setExercises((ex || []) as Exercise[])
    setLoading(false)
  }, [router])

  useEffect(() => { load() }, [load])

  async function addExercise() {
    if (!newExercise.name.trim() || !professionalId) return
    setSaving(true)
    const { data } = await supabase.from('exercises').insert({
      professional_id: professionalId,
      name: newExercise.name.trim(),
      muscle_group: newExercise.muscle_group.trim() || null,
      category: newExercise.category.trim() || null,
      equipment: newExercise.equipment.trim() || null,
      description: newExercise.description.trim() || null,
      instructions: newExercise.instructions.trim() || null,
      image_url: newExercise.image_url.trim() || null,
      video_url: newExercise.video_url.trim() || null,
      difficulty: newExercise.difficulty || null,
      notes: newExercise.notes.trim() || null,
      source: 'personalizado',
    }).select().single()
    setSaving(false)
    if (data) {
      setExercises(p => [...p, data as Exercise].sort((a,b) => a.name.localeCompare(b.name)))
      setNewExercise({ name:'', muscle_group:'', category:'', equipment:'', description:'', instructions:'', image_url:'', video_url:'', difficulty:'', notes:'' })
      setShowForm(false)
    }
  }

  async function deleteExercise(id: string) {
    await supabase.from('exercises').delete().eq('id', id)
    setExercises(p => p.filter(e => e.id !== id))
  }

  const filtered = query.trim()
    ? exercises.filter(e => e.name.toLowerCase().includes(query.toLowerCase()) || (e.muscle_group || '').toLowerCase().includes(query.toLowerCase()))
    : exercises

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
          <h1 style={{ fontFamily:T.fontSerif, fontSize:30, color:T.dark, margin:'0 0 4px' }}>Biblioteca de exercícios</h1>
          <p style={{ fontSize:13, color:T.muted }}>Exercícios de referência + seus exercícios personalizados. Usada no montador de treinos.</p>
        </div>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14, gap:10, flexWrap:'wrap' }}>
            <div style={{ position:'relative', flex:1, minWidth:220 }}>
              <Search size={14} color={T.muted} style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)' }}/>
              <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar por nome ou grupo muscular..."
                style={{ width:'100%', padding:'9px 14px 9px 34px', fontSize:13, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
            </div>
            <Btn size="sm" variant="outline" icon={<Plus size={14}/>} onClick={()=>setShowForm(v=>!v)}>{showForm ? 'Cancelar' : 'Novo exercício'}</Btn>
          </div>

          {showForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16 }}>
              <Input label="Nome" value={newExercise.name} onChange={v=>setNewExercise(f=>({...f,name:v}))}/>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                <Input label="Grupo muscular" value={newExercise.muscle_group} onChange={v=>setNewExercise(f=>({...f,muscle_group:v}))}/>
                <Input label="Categoria" value={newExercise.category} onChange={v=>setNewExercise(f=>({...f,category:v}))}/>
                <Input label="Equipamento" value={newExercise.equipment} onChange={v=>setNewExercise(f=>({...f,equipment:v}))}/>
                <div>
                  <label style={{ fontSize:12, fontWeight:700, color:T.muted, display:'block', marginBottom:6 }}>Dificuldade</label>
                  <select value={newExercise.difficulty} onChange={e=>setNewExercise(f=>({...f,difficulty:e.target.value}))}
                    style={{ width:'100%', padding:'10px 14px', fontSize:13, border:`1px solid ${T.nude}`, borderRadius:T.r10, background:T.off, color:T.dark, fontFamily:T.fontSans }}>
                    <option value="">—</option>
                    <option value="iniciante">Iniciante</option>
                    <option value="intermediario">Intermediário</option>
                    <option value="avancado">Avançado</option>
                  </select>
                </div>
              </div>
              <Input label="Descrição" value={newExercise.description} onChange={v=>setNewExercise(f=>({...f,description:v}))} rows={2}/>
              <Input label="Instruções de execução" value={newExercise.instructions} onChange={v=>setNewExercise(f=>({...f,instructions:v}))} rows={2}/>
              <Input label="Link de imagem demonstrativa (opcional)" value={newExercise.image_url} onChange={v=>setNewExercise(f=>({...f,image_url:v}))}
                hint="Cole o link de uma imagem que você tem o direito de usar."/>
              <Input label="Link de vídeo demonstrativo (opcional)" value={newExercise.video_url} onChange={v=>setNewExercise(f=>({...f,video_url:v}))}
                hint="Use apenas um vídeo que você tem o direito de usar — não baixamos/hospedamos vídeo de terceiros."/>
              <Input label="Observações" value={newExercise.notes} onChange={v=>setNewExercise(f=>({...f,notes:v}))} rows={2}/>
              <Btn size="sm" onClick={addExercise} loading={saving}>Salvar exercício</Btn>
            </div>
          )}

          <div style={{ display:'flex', flexDirection:'column', gap:6, maxHeight:460, overflowY:'auto' }}>
            {filtered.map(ex => (
              <div key={ex.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 4px', borderBottom:`1px solid ${T.nude}` }}>
                <div>
                  <span style={{ fontSize:13, color:T.dark, fontWeight:500 }}>{ex.name}</span>
                  {ex.muscle_group && <span style={{ fontSize:11, color:T.muted, marginLeft:8 }}>{ex.muscle_group}</span>}
                  <div style={{ fontSize:11, color:T.muted, marginTop:2 }}>
                    {ex.category || '—'}{ex.equipment ? ` · ${ex.equipment}` : ''}{ex.difficulty ? ` · ${ex.difficulty}` : ''}
                  </div>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <Badge color={ex.source === 'seed' ? 'blue' : 'sage'}>{ex.source === 'seed' ? 'Biblioteca' : 'Seu'}</Badge>
                  {ex.professional_id && <button onClick={()=>deleteExercise(ex.id)} style={{ background:'none', border:'none', cursor:'pointer', color:T.red }}><Trash2 size={13}/></button>}
                </div>
              </div>
            ))}
            {!filtered.length && <p style={{ fontSize:13, color:T.muted, padding:'12px 0' }}>Nenhum exercício encontrado.</p>}
          </div>
        </section>
      </div>
    </div>
  )
}
