'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, Journey, Patient, JourneyActivityType, JourneyEntry, JourneyGoal, JourneyPhoto, JourneyAchievement, JourneyFile } from '@/lib/supabase'
import { T, GlobalStyles, Btn, Input, Badge, Alert } from '@/lib/ds'
import { ArrowLeft, Copy, Check, Archive, RotateCcw, Plus, Trash2, Camera, FileText, RefreshCcw } from 'lucide-react'
import { ACTIVITY_DEFS } from '@/lib/journeyTemplates'
import { format } from 'date-fns'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || (typeof window !== 'undefined' ? window.location.origin : '')

export default function JourneyDetail() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const [loading, setLoading] = useState(true)
  const [journey, setJourney] = useState<Journey | null>(null)
  const [patient, setPatient] = useState<Patient | null>(null)
  const [activityTypes, setActivityTypes] = useState<JourneyActivityType[]>([])
  const [entries, setEntries] = useState<JourneyEntry[]>([])
  const [goals, setGoals] = useState<JourneyGoal[]>([])
  const [photos, setPhotos] = useState<JourneyPhoto[]>([])
  const [files, setFiles] = useState<JourneyFile[]>([])
  const [achievements, setAchievements] = useState<JourneyAchievement[]>([])
  const [copied, setCopied] = useState(false)
  const [generatingCode, setGeneratingCode] = useState(false)
  const [newGoal, setNewGoal] = useState({ title: '', kind: 'goal' as 'goal'|'challenge' })
  const [savingGoal, setSavingGoal] = useState(false)

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }
    const { data: j } = await supabase.from('journeys').select('*').eq('id', params.id).eq('professional_id', user.id).single()
    if (!j) { router.push('/dashboard/jornada'); return }
    setJourney(j as Journey)

    const [{ data: p }, { data: at }, { data: en }, { data: g }, { data: ph }, { data: fl }, { data: ach }] = await Promise.all([
      supabase.from('patients').select('*').eq('id', j.patient_id).single(),
      supabase.from('journey_activity_types').select('*').eq('journey_id', j.id).order('sort_order'),
      supabase.from('journey_entries').select('*').eq('journey_id', j.id).order('created_at', { ascending: false }).limit(30),
      supabase.from('journey_goals').select('*').eq('journey_id', j.id).order('created_at', { ascending: false }),
      supabase.from('journey_photos').select('*').eq('journey_id', j.id).order('created_at', { ascending: false }),
      supabase.from('journey_files').select('*').eq('journey_id', j.id).order('created_at', { ascending: false }),
      supabase.from('journey_achievements').select('*').eq('journey_id', j.id).order('earned_at', { ascending: false }),
    ])
    setPatient(p as Patient)
    setActivityTypes((at || []) as JourneyActivityType[])
    setEntries((en || []) as JourneyEntry[])
    setGoals((g || []) as JourneyGoal[])
    setPhotos((ph || []) as JourneyPhoto[])
    setFiles((fl || []) as JourneyFile[])
    setAchievements((ach || []) as JourneyAchievement[])
    setLoading(false)
  }, [params.id, router])

  useEffect(() => { load() }, [load])

  const link = journey ? `${APP_URL}/jornada/${journey.access_token}` : ''

  function copyLink() {
    navigator.clipboard.writeText(link)
    setCopied(true); setTimeout(() => setCopied(false), 2000)
  }

  async function toggleActivity(a: JourneyActivityType) {
    await supabase.from('journey_activity_types').update({ enabled: !a.enabled }).eq('id', a.id)
    load()
  }

  async function toggleGamification() {
    if (!journey) return
    await supabase.from('journeys').update({ gamification_enabled: !journey.gamification_enabled }).eq('id', journey.id)
    load()
  }

  async function toggleStatus() {
    if (!journey) return
    await supabase.from('journeys').update({ status: journey.status === 'active' ? 'archived' : 'active' }).eq('id', journey.id)
    load()
  }

  async function addGoal() {
    if (!journey || !newGoal.title.trim()) return
    setSavingGoal(true)
    await supabase.from('journey_goals').insert({ journey_id: journey.id, kind: newGoal.kind, title: newGoal.title.trim() })
    setNewGoal({ title: '', kind: 'goal' })
    setSavingGoal(false)
    load()
  }

  async function removeGoal(id: string) {
    await supabase.from('journey_goals').delete().eq('id', id)
    load()
  }

  async function viewPhoto(id: string) {
    const res = await fetch(`/api/jornada/photos/${id}/signed-url`)
    const json = await res.json()
    if (json.url) window.open(json.url, '_blank')
  }

  async function viewFile(id: string) {
    const res = await fetch(`/api/jornada/file/${id}/signed-url`)
    const json = await res.json()
    if (json.url) window.open(json.url, '_blank')
  }

  async function generateContactCode() {
    if (!journey) return
    setGeneratingCode(true)
    const code = String(Math.floor(100000 + Math.random() * 900000))
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    await supabase.from('journeys').update({ contact_verification_code: code, contact_code_expires_at: expires }).eq('id', journey.id)
    setGeneratingCode(false)
    load()
  }

  if (loading || !journey || !patient) return <div style={{ minHeight:'100vh', background:T.off }} />

  return (
    <div style={{ minHeight:'100vh', background:T.off, fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <div style={{ background:T.white, borderBottom:`1px solid ${T.nude}`, padding:'0 24px', position:'sticky', top:0, zIndex:10 }}>
        <div style={{ maxWidth:1080, margin:'0 auto', height:60, display:'flex', alignItems:'center', gap:16 }}>
          <Link href="/dashboard/jornada" style={{ display:'flex', alignItems:'center', gap:6, fontSize:13, color:T.muted, textDecoration:'none', fontWeight:500 }}><ArrowLeft size={15}/> Jornada</Link>
        </div>
      </div>

      <div style={{ maxWidth:860, margin:'0 auto', padding:'32px 24px 64px', display:'flex', flexDirection:'column', gap:24 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:12 }}>
          <div>
            <h1 style={{ fontFamily:T.fontSerif, fontSize:28, color:T.dark, margin:'0 0 4px' }}>{patient.name}</h1>
            <Badge color={journey.status === 'active' ? 'green' : 'amber'}>{journey.status === 'active' ? 'Jornada ativa' : 'Arquivada'}</Badge>
          </div>
          <Btn size="sm" variant={journey.status === 'active' ? 'outline' : 'primary'} onClick={toggleStatus} icon={journey.status === 'active' ? <Archive size={14}/> : <RotateCcw size={14}/>}>
            {journey.status === 'active' ? 'Arquivar Jornada' : 'Reativar Jornada'}
          </Btn>
        </div>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:17, color:T.dark, margin:'0 0 10px' }}>Link de acesso do paciente</h2>
          <p style={{ fontSize:12, color:T.muted, marginBottom:12 }}>
            Envie por WhatsApp ou e-mail. O paciente precisará confirmar {journey.verification_method === 'birth_date' ? 'a data de nascimento' : 'os últimos 4 dígitos do telefone'} antes de acessar os dados.
          </p>
          <div style={{ display:'flex', gap:8 }}>
            <input readOnly value={link} style={{ flex:1, padding:'10px 14px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10, background:T.off, fontFamily:'monospace' }}/>
            <Btn size="sm" onClick={copyLink} icon={copied ? <Check size={14}/> : <Copy size={14}/>}>{copied ? 'Copiado' : 'Copiar'}</Btn>
          </div>
          {!journey.consent_accepted_at && <p style={{ fontSize:12, color:T.amber, marginTop:10 }}>⚠ Consentimento ainda não aceito pelo paciente.</p>}
        </section>

        {journey.verification_method === 'contact_code' && (
          <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:17, color:T.dark, margin:'0 0 10px' }}>Código de verificação do contato</h2>
            <p style={{ fontSize:12, color:T.muted, marginBottom:12 }}>
              Por segurança, o acesso exige CPF + nome e, em seguida, este código — envie-o manualmente por
              WhatsApp/SMS ao contato pré-cadastrado do paciente. Não há envio automático nesta versão.
            </p>
            {journey.contact_verification_code && journey.contact_code_expires_at && new Date(journey.contact_code_expires_at) > new Date() ? (
              <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:10 }}>
                <span style={{ fontFamily:'monospace', fontSize:22, fontWeight:700, color:T.sage, letterSpacing:4 }}>{journey.contact_verification_code}</span>
                <span style={{ fontSize:11, color:T.muted }}>válido até {format(new Date(journey.contact_code_expires_at), 'dd/MM HH:mm')}</span>
              </div>
            ) : <p style={{ fontSize:12, color:T.amber, marginBottom:10 }}>Nenhum código válido no momento.</p>}
            <Btn size="sm" variant="outline" onClick={generateContactCode} loading={generatingCode} icon={<RefreshCcw size={14}/>}>Gerar novo código</Btn>
          </section>
        )}

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:17, color:T.dark, margin:0 }}>Atividades disponíveis</h2>
            <label style={{ display:'flex', alignItems:'center', gap:8, fontSize:12, color:T.muted, cursor:'pointer' }}>
              <input type="checkbox" checked={journey.gamification_enabled} onChange={toggleGamification}/> Gamificação ativada
            </label>
          </div>
          <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
            {activityTypes.map(a => {
              const def = ACTIVITY_DEFS[a.type_key as keyof typeof ACTIVITY_DEFS]
              return (
                <button key={a.id} onClick={() => toggleActivity(a)}
                  style={{ display:'flex', alignItems:'center', gap:6, padding:'8px 14px', borderRadius:T.r100, border:`1px solid ${a.enabled?T.sage:T.nude}`, background:a.enabled?T.sageG:T.off, color:a.enabled?T.sage:T.muted, fontSize:12, fontWeight:600, cursor:'pointer' }}>
                  {def?.icon} {def?.label || a.label}
                </button>
              )
            })}
          </div>
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:17, color:T.dark, margin:'0 0 12px' }}>Metas e desafios</h2>
          <div style={{ display:'flex', gap:8, marginBottom:16 }}>
            <input value={newGoal.title} onChange={e => setNewGoal({ ...newGoal, title: e.target.value })} placeholder="Ex: Beber 2L de água por dia"
              style={{ flex:1, padding:'10px 14px', fontSize:13, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
            <select value={newGoal.kind} onChange={e => setNewGoal({ ...newGoal, kind: e.target.value as 'goal'|'challenge' })}
              style={{ padding:'10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}>
              <option value="goal">Meta</option>
              <option value="challenge">Desafio</option>
            </select>
            <Btn size="sm" onClick={addGoal} loading={savingGoal} icon={<Plus size={14}/>}>Adicionar</Btn>
          </div>
          {!goals.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma meta ou desafio definido ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {goals.map(g => (
                <div key={g.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <div><Badge color={g.kind==='goal'?'blue':'sage'}>{g.kind==='goal'?'Meta':'Desafio'}</Badge> <span style={{ fontSize:13, marginLeft:8 }}>{g.title}</span></div>
                  <button onClick={() => removeGoal(g.id)} style={{ background:'none', border:'none', cursor:'pointer', color:T.red }}><Trash2 size={14}/></button>
                </div>
              ))}
            </div>
          )}
        </section>

        {!!achievements.length && (
          <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:17, color:T.dark, margin:'0 0 12px' }}>Conquistas</h2>
            <div style={{ display:'flex', flexWrap:'wrap', gap:10 }}>
              {achievements.map(a => (
                <div key={a.id} style={{ display:'flex', alignItems:'center', gap:6, padding:'8px 14px', borderRadius:T.r100, background:T.sageG, color:T.sage, fontSize:12, fontWeight:600 }}>
                  {a.icon} {a.label}
                </div>
              ))}
            </div>
          </section>
        )}

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:17, color:T.dark, margin:'0 0 12px' }}>Registros recentes ({entries.length})</h2>
          {!entries.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum registro ainda — o paciente ainda não usou a Jornada.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {entries.map(e => {
                const def = ACTIVITY_DEFS[e.type_key as keyof typeof ACTIVITY_DEFS]
                return (
                  <div key={e.id} style={{ display:'flex', justifyContent:'space-between', fontSize:13, padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                    <span>{def?.icon} {def?.label || e.type_key} — {JSON.stringify(e.data).slice(0, 80)}</span>
                    <span style={{ color:T.muted }}>{format(new Date(e.entry_date+'T12:00'), 'dd/MM')}</span>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:17, color:T.dark, margin:'0 0 12px', display:'flex', alignItems:'center', gap:8 }}>
            <Camera size={16} color={T.sage}/> Fotografias ({photos.length})
          </h2>
          {!photos.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma foto enviada.</p> : (
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(90px, 1fr))', gap:10 }}>
              {photos.map(p => (
                <button key={p.id} onClick={() => viewPhoto(p.id)} style={{ aspectRatio:'1', borderRadius:T.r10, background:T.sageG, border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', color:T.sage, fontSize:11 }}>
                  Ver foto
                </button>
              ))}
            </div>
          )}
        </section>

        {!!files.length && (
          <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:17, color:T.dark, margin:'0 0 12px', display:'flex', alignItems:'center', gap:8 }}>
              <FileText size={16} color={T.sage}/> Arquivos enviados ({files.length})
            </h2>
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {files.map(f => (
                <button key={f.id} onClick={() => viewFile(f.id)} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 12px', borderRadius:T.r10, border:`1px solid ${T.nude}`, background:T.off, cursor:'pointer', textAlign:'left' }}>
                  <span style={{ fontSize:13, color:T.dark }}>{f.caption || 'Arquivo enviado'}</span>
                  <span style={{ fontSize:11, color:T.sage, fontWeight:600 }}>Ver arquivo</span>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
