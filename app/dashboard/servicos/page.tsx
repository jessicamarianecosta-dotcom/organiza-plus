'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, Service } from '@/lib/supabase'
import { T, GlobalStyles, Btn, Input, Select, Alert, Badge } from '@/lib/ds'
import { ArrowLeft, Plus, X, Trash2, Pencil, Briefcase } from 'lucide-react'

const MODALITY_LABELS: Record<string, string> = { presencial: 'Presencial', online: 'Online', ambos: 'Presencial e online' }

type Form = { id?: string, name: string, description: string, duration_minutes: string, price: string, modality: 'presencial'|'online'|'ambos' }
const EMPTY_FORM: Form = { name: '', description: '', duration_minutes: '50', price: '', modality: 'presencial' }

export default function Servicos() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState('')
  const [services, setServices] = useState<Service[]>([])
  const [modal, setModal] = useState<Form | null>(null)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }
    setUserId(user.id)
    const { data } = await supabase.from('services').select('*').eq('professional_id', user.id).order('sort_order')
    setServices((data || []) as Service[])
    setLoading(false)
  }, [router])

  useEffect(() => { load() }, [load])

  async function save() {
    if (!modal || !userId) return
    setErr('')
    if (!modal.name.trim()) { setErr('Informe o nome do serviço.'); return }
    const duration = parseInt(modal.duration_minutes, 10)
    if (!duration || duration <= 0) { setErr('Duração inválida.'); return }
    const price = modal.price ? parseFloat(modal.price.replace(',', '.')) : null

    setSaving(true)
    const payload = {
      professional_id: userId, name: modal.name.trim(), description: modal.description.trim() || null,
      duration_minutes: duration, price, modality: modal.modality,
    }
    const { error } = modal.id
      ? await supabase.from('services').update(payload).eq('id', modal.id)
      : await supabase.from('services').insert({ ...payload, sort_order: services.length })
    setSaving(false)
    if (error) { setErr('Erro ao salvar: ' + error.message); return }
    setModal(null)
    load()
  }

  async function toggleActive(s: Service) {
    await supabase.from('services').update({ active: !s.active }).eq('id', s.id)
    load()
  }

  async function remove(s: Service) {
    if (!confirm(`Remover "${s.name}"? Agendamentos já feitos não são afetados.`)) return
    await supabase.from('services').delete().eq('id', s.id)
    load()
  }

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
          <span style={{ fontSize:13, color:T.muted }}>Serviços</span>
        </div>
      </div>

      <div style={{ maxWidth:860, margin:'0 auto', padding:'32px 24px 64px' }}>
        <div style={{ display:'flex', alignItems:'flex-end', justifyContent:'space-between', flexWrap:'wrap', gap:12, marginBottom:28 }}>
          <div>
            <h1 style={{ fontFamily:T.fontSerif, fontSize:32, color:T.dark, margin:'0 0 4px' }}>Serviços</h1>
            <p style={{ fontSize:14, color:T.muted }}>Catálogo de serviços, preços e modalidades — ilimitado em qualquer plano.</p>
          </div>
          <Btn onClick={() => setModal({ ...EMPTY_FORM })}><Plus size={16}/> Novo serviço</Btn>
        </div>

        {!services.length ? (
          <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:64, textAlign:'center', color:T.muted }}>
            <Briefcase size={32} style={{ marginBottom:12, opacity:0.4 }}/>
            <p>Nenhum serviço cadastrado ainda. Crie o primeiro para substituir os preços fixos do perfil.</p>
          </div>
        ) : (
          <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }}>
            {services.map(s => (
              <div key={s.id} style={{ display:'flex', alignItems:'center', gap:14, padding:'16px 20px', borderBottom:`1px solid ${T.nude}`, opacity:s.active?1:0.5 }}>
                <div style={{ flex:1 }}>
                  <p style={{ fontWeight:600, fontSize:14, color:T.dark, margin:0 }}>{s.name}</p>
                  <p style={{ fontSize:12, color:T.muted, margin:'2px 0 0' }}>
                    {s.duration_minutes} min · {MODALITY_LABELS[s.modality]}{s.price ? ` · R$ ${s.price.toLocaleString('pt-BR',{minimumFractionDigits:2})}` : ''}
                  </p>
                  {s.description && <p style={{ fontSize:12, color:T.muted, margin:'4px 0 0' }}>{s.description}</p>}
                </div>
                {!s.active && <Badge color="amber">Inativo</Badge>}
                <button onClick={() => toggleActive(s)} title={s.active ? 'Desativar' : 'Ativar'}
                  style={{ background:'none', border:`1px solid ${T.nude}`, borderRadius:T.r10, padding:'7px 10px', fontSize:11, cursor:'pointer', color:T.mid }}>
                  {s.active ? 'Desativar' : 'Ativar'}
                </button>
                <button onClick={() => setModal({ id:s.id, name:s.name, description:s.description||'', duration_minutes:String(s.duration_minutes), price:s.price?String(s.price):'', modality:s.modality })}
                  style={{ background:'none', border:'none', cursor:'pointer', color:T.muted, padding:6 }}><Pencil size={15}/></button>
                <button onClick={() => remove(s)} style={{ background:'none', border:'none', cursor:'pointer', color:T.red, padding:6 }}><Trash2 size={15}/></button>
              </div>
            ))}
          </div>
        )}
      </div>

      {modal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(44,53,48,0.5)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:50, padding:20 }} onClick={() => setModal(null)}>
          <div style={{ background:T.white, borderRadius:T.r20, padding:28, width:'100%', maxWidth:440, boxShadow:T.shadowXl }} onClick={e => e.stopPropagation()}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
              <h2 style={{ fontFamily:T.fontSerif, fontSize:20, color:T.dark, margin:0 }}>{modal.id ? 'Editar serviço' : 'Novo serviço'}</h2>
              <button onClick={() => setModal(null)} style={{ background:'none', border:'none', cursor:'pointer', color:T.muted }}><X size={18}/></button>
            </div>
            {err && <Alert>{err}</Alert>}
            <div style={{ display:'flex', flexDirection:'column', gap:12, marginTop:12 }}>
              <Input label="Nome" value={modal.name} onChange={v => setModal({ ...modal, name:v })} placeholder="Ex: Consulta inicial"/>
              <Input label="Descrição (opcional)" value={modal.description} onChange={v => setModal({ ...modal, description:v })} rows={2}/>
              <div style={{ display:'flex', gap:10 }}>
                <Input label="Duração (min)" type="number" value={modal.duration_minutes} onChange={v => setModal({ ...modal, duration_minutes:v })}/>
                <Input label="Preço (R$)" value={modal.price} onChange={v => setModal({ ...modal, price:v })} placeholder="opcional"/>
              </div>
              <Select label="Modalidade" value={modal.modality} onChange={v => setModal({ ...modal, modality: v as Form['modality'] })}
                options={[{value:'presencial',label:'Presencial'},{value:'online',label:'Online'},{value:'ambos',label:'Presencial e online'}]}/>
            </div>
            <div style={{ display:'flex', gap:10, marginTop:20 }}>
              <Btn variant="ghost" onClick={() => setModal(null)} style={{ flex:1 }}>Cancelar</Btn>
              <Btn onClick={save} loading={saving} style={{ flex:1 }}>Salvar</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
