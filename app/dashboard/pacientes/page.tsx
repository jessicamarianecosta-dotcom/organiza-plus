'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, Patient, VetTutor } from '@/lib/supabase'
import { T, GlobalStyles, Btn, Input, Alert, Badge } from '@/lib/ds'
import { ArrowLeft, Plus, X, Search, Users, Archive, RotateCcw } from 'lucide-react'
import { useDiscreteMode, maskName } from '@/lib/discreteMode'
import { panelForProfession } from '@/lib/panels'

type Form = { id?: string, name: string, phone: string, email: string, birth_date: string, cpf: string, notes: string }
const EMPTY: Form = { name:'', phone:'', email:'', birth_date:'', cpf:'', notes:'' }

export default function Pacientes() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState('')
  const [patients, setPatients] = useState<Patient[]>([])
  const [q, setQ] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const [modal, setModal] = useState<Form|null>(null)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const [discreet] = useDiscreteMode()
  const [isVet, setIsVet] = useState(false)
  const [view, setView] = useState<'animais'|'tutores'>('animais')
  const [tutors, setTutors] = useState<VetTutor[]>([])
  const [expandedTutorId, setExpandedTutorId] = useState<string|null>(null)
  const [tutorAnimals, setTutorAnimals] = useState<Record<string, Patient[]>>({})

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }
    setUserId(user.id)
    const [{ data }, { data: prof }] = await Promise.all([
      supabase.from('patients').select('*').eq('professional_id', user.id).order('name'),
      supabase.from('profiles').select('profession').eq('id', user.id).single(),
    ])
    setPatients((data || []) as Patient[])
    const vet = panelForProfession(prof?.profession) === 'veterinaria'
    setIsVet(vet)
    if (vet) {
      const { data: t } = await supabase.from('vet_tutors').select('*').eq('professional_id', user.id).order('name')
      setTutors((t || []) as VetTutor[])
    }
    setLoading(false)
  }, [router])

  async function toggleTutorAnimals(tutorId: string) {
    if (expandedTutorId === tutorId) { setExpandedTutorId(null); return }
    setExpandedTutorId(tutorId)
    if (!tutorAnimals[tutorId]) {
      const { data } = await supabase.from('patients').select('*').eq('vet_tutor_id', tutorId).order('name')
      setTutorAnimals(prev => ({ ...prev, [tutorId]: (data || []) as Patient[] }))
    }
  }

  useEffect(() => { load() }, [load])

  async function save() {
    if (!modal || !userId) return
    setErr('')
    if (!modal.name.trim()) { setErr('Informe o nome.'); return }
    if (!modal.phone.trim()) { setErr('Informe o telefone.'); return }
    setSaving(true)
    const payload = {
      professional_id: userId, name: modal.name.trim(), phone: modal.phone.replace(/\D/g,''),
      email: modal.email.trim() || null, birth_date: modal.birth_date || null, cpf: modal.cpf.replace(/\D/g,'') || null, notes: modal.notes.trim() || null,
    }
    const { error } = modal.id
      ? await supabase.from('patients').update(payload).eq('id', modal.id)
      : await supabase.from('patients').insert(payload)
    setSaving(false)
    if (error) {
      setErr(error.code === '23505' ? 'Já existe um paciente com esse telefone.' : 'Erro ao salvar: ' + error.message)
      return
    }
    setModal(null)
    load()
  }

  async function toggleArchive(p: Patient) {
    await supabase.from('patients').update({ status: p.status === 'active' ? 'archived' : 'active' }).eq('id', p.id)
    load()
  }

  const filtered = patients
    .filter(p => showArchived ? p.status === 'archived' : p.status === 'active')
    .filter(p => !q || p.name.toLowerCase().includes(q.toLowerCase()) || p.phone.includes(q.replace(/\D/g,'')))

  if (loading) return <div style={{ minHeight:'100vh', background:T.off }} />

  return (
    <div style={{ minHeight:'100vh', background:T.off, fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <div style={{ background:T.white, borderBottom:`1px solid ${T.nude}`, padding:'0 24px', position:'sticky', top:0, zIndex:10 }}>
        <div style={{ maxWidth:1080, margin:'0 auto', height:60, display:'flex', alignItems:'center', gap:16 }}>
          <Link href="/dashboard" style={{ display:'flex', alignItems:'center', gap:6, fontSize:13, color:T.muted, textDecoration:'none', fontWeight:500 }}>
            <ArrowLeft size={15}/> Dashboard
          </Link>
          <span style={{ color:T.nude }}>|</span>
          <span style={{ fontSize:13, color:T.muted }}>Pacientes</span>
        </div>
      </div>

      <div style={{ maxWidth:860, margin:'0 auto', padding:'32px 24px 64px' }}>
        <div style={{ display:'flex', alignItems:'flex-end', justifyContent:'space-between', flexWrap:'wrap', gap:12, marginBottom:20 }}>
          <div>
            <h1 style={{ fontFamily:T.fontSerif, fontSize:32, color:T.dark, margin:'0 0 4px' }}>Pacientes</h1>
            <p style={{ fontSize:14, color:T.muted }}>Cadastro completo, independente dos agendamentos. Ilimitado em qualquer plano.</p>
          </div>
          <Btn onClick={() => setModal({ ...EMPTY })}><Plus size={16}/> Novo paciente</Btn>
        </div>

        {isVet && (
          <div style={{ display:'flex', gap:8, marginBottom:20 }}>
            <button onClick={()=>setView('animais')}
              style={{ padding:'8px 16px', borderRadius:T.r100, border:`1px solid ${T.nude}`, background:view==='animais'?T.dark:T.white, color:view==='animais'?T.cream:T.mid, fontSize:12, fontWeight:600, cursor:'pointer' }}>Animais</button>
            <button onClick={()=>setView('tutores')}
              style={{ padding:'8px 16px', borderRadius:T.r100, border:`1px solid ${T.nude}`, background:view==='tutores'?T.dark:T.white, color:view==='tutores'?T.cream:T.mid, fontSize:12, fontWeight:600, cursor:'pointer' }}>Tutores</button>
          </div>
        )}

        {isVet && view === 'tutores' ? (
          <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }}>
            {!tutors.length ? (
              <div style={{ padding:64, textAlign:'center', color:T.muted }}>
                <Users size={32} style={{ marginBottom:12, opacity:0.4 }}/>
                <p>Nenhum tutor cadastrado ainda. Cadastre um tutor a partir da ficha de um animal.</p>
              </div>
            ) : tutors.map(t => (
              <div key={t.id} style={{ borderBottom:`1px solid ${T.nude}` }}>
                <button onClick={()=>toggleTutorAnimals(t.id)} style={{ width:'100%', textAlign:'left', background:'none', border:'none', cursor:'pointer', padding:'14px 20px', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <div>
                    <p style={{ fontWeight:600, fontSize:14, color:T.dark, margin:0 }}>{t.name}</p>
                    <p style={{ fontSize:12, color:T.muted, margin:0 }}>{t.phone || '—'}{t.email ? ` · ${t.email}` : ''}</p>
                  </div>
                </button>
                {expandedTutorId === t.id && (
                  <div style={{ padding:'0 20px 14px 20px', display:'flex', flexDirection:'column', gap:6 }}>
                    {!tutorAnimals[t.id]?.length ? <p style={{ fontSize:12, color:T.muted }}>Nenhum animal vinculado.</p> : tutorAnimals[t.id].map(a => (
                      <Link key={a.id} href={`/dashboard/pacientes/${a.id}`} style={{ fontSize:13, color:T.sage, textDecoration:'none' }}>🐾 {a.name}</Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : <>
        <div style={{ display:'flex', gap:10, marginBottom:20, alignItems:'center' }}>
          <div style={{ flex:1, position:'relative' }}>
            <Search size={15} style={{ position:'absolute', left:14, top:13, color:T.muted }}/>
            <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Buscar por nome ou telefone..."
              style={{ width:'100%', padding:'11px 14px 11px 38px', fontSize:14, border:`1px solid ${T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans }}/>
          </div>
          <button onClick={() => setShowArchived(a => !a)}
            style={{ display:'flex', alignItems:'center', gap:6, padding:'10px 14px', borderRadius:T.r12, border:`1px solid ${T.nude}`, background:showArchived?T.dark:T.white, color:showArchived?T.cream:T.mid, fontSize:12, fontWeight:600, cursor:'pointer' }}>
            <Archive size={13}/> Arquivados
          </button>
        </div>

        {!filtered.length ? (
          <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:64, textAlign:'center', color:T.muted }}>
            <Users size={32} style={{ marginBottom:12, opacity:0.4 }}/>
            <p>{showArchived ? 'Nenhum paciente arquivado.' : 'Nenhum paciente encontrado.'}</p>
          </div>
        ) : (
          <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }}>
            {filtered.map(p => (
              <div key={p.id} style={{ display:'flex', alignItems:'center', gap:14, padding:'14px 20px', borderBottom:`1px solid ${T.nude}` }}>
                <Link href={`/dashboard/pacientes/${p.id}`} style={{ flex:1, textDecoration:'none', display:'flex', alignItems:'center', gap:14 }}>
                  <div style={{ width:40, height:40, borderRadius:'50%', background:T.sageG, display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, color:T.sage, fontSize:15, flexShrink:0 }}>
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p style={{ fontWeight:600, fontSize:14, color:T.dark, margin:0 }}>{discreet ? maskName(p.name) : p.name}</p>
                    <p style={{ fontSize:12, color:T.muted, margin:0 }}>{p.phone}{p.email ? ` · ${p.email}` : ''}</p>
                  </div>
                </Link>
                {p.status === 'archived' && <Badge color="amber">Arquivado</Badge>}
                <button onClick={() => toggleArchive(p)} title={p.status==='active' ? 'Arquivar' : 'Reativar'}
                  style={{ background:'none', border:`1px solid ${T.nude}`, borderRadius:T.r10, padding:'7px 10px', cursor:'pointer', color:T.mid, display:'flex', alignItems:'center', gap:5, fontSize:11 }}>
                  {p.status === 'active' ? <Archive size={13}/> : <RotateCcw size={13}/>}
                </button>
              </div>
            ))}
          </div>
        )}
        </>}
      </div>

      {modal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(44,53,48,0.5)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:50, padding:20 }} onClick={() => setModal(null)}>
          <div style={{ background:T.white, borderRadius:T.r20, padding:28, width:'100%', maxWidth:440, boxShadow:T.shadowXl }} onClick={e => e.stopPropagation()}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
              <h2 style={{ fontFamily:T.fontSerif, fontSize:20, color:T.dark, margin:0 }}>{modal.id ? 'Editar paciente' : 'Novo paciente'}</h2>
              <button onClick={() => setModal(null)} style={{ background:'none', border:'none', cursor:'pointer', color:T.muted }}><X size={18}/></button>
            </div>
            {err && <Alert>{err}</Alert>}
            <div style={{ display:'flex', flexDirection:'column', gap:0, marginTop:12 }}>
              <Input label="Nome" value={modal.name} onChange={v => setModal({ ...modal, name:v })}/>
              <Input label="Telefone (WhatsApp)" value={modal.phone} onChange={v => setModal({ ...modal, phone:v })} placeholder="11999999999"/>
              <Input label="E-mail (opcional)" value={modal.email} onChange={v => setModal({ ...modal, email:v })}/>
              <Input label="Data de nascimento (opcional)" type="date" value={modal.birth_date} onChange={v => setModal({ ...modal, birth_date:v })}
                hint="Usada para a verificação de acesso à Jornada, quando ativada."/>
              <Input label="CPF (opcional)" value={modal.cpf} onChange={v => setModal({ ...modal, cpf:v })} placeholder="000.000.000-00"
                hint="Usado só para preencher o recibo no fechamento mensal."/>
              <Input label="Observações administrativas (opcional)" value={modal.notes} onChange={v => setModal({ ...modal, notes:v })} rows={3}
                hint="Não use para dado clínico sensível."/>
            </div>
            <div style={{ display:'flex', gap:10, marginTop:8 }}>
              <Btn variant="ghost" onClick={() => setModal(null)} style={{ flex:1 }}>Cancelar</Btn>
              <Btn onClick={save} loading={saving} style={{ flex:1 }}>Salvar</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
