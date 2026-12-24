'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, Patient, Appointment, FinancialTransaction, PatientDocument, Journey } from '@/lib/supabase'
import { T, GlobalStyles, Btn, Input, Alert, Badge } from '@/lib/ds'
import { ArrowLeft, Calendar, Wallet, FileText, Sparkles, Upload, Trash2 } from 'lucide-react'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

export default function PatientDetail() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const [loading, setLoading] = useState(true)
  const [patient, setPatient] = useState<Patient | null>(null)
  const [appts, setAppts] = useState<Appointment[]>([])
  const [txs, setTxs] = useState<FinancialTransaction[]>([])
  const [docs, setDocs] = useState<PatientDocument[]>([])
  const [journey, setJourney] = useState<Journey | null>(null)
  const [planPremium, setPlanPremium] = useState(false)
  const [notes, setNotes] = useState('')
  const [savingNotes, setSavingNotes] = useState(false)
  const [creatingJourney, setCreatingJourney] = useState(false)
  const [journeyErr, setJourneyErr] = useState('')
  const [uploading, setUploading] = useState(false)

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }

    const [{ data: p }, { data: prof }] = await Promise.all([
      supabase.from('patients').select('*').eq('id', params.id).eq('professional_id', user.id).single(),
      supabase.from('profiles').select('plan, plan_active').eq('id', user.id).single(),
    ])
    if (!p) { router.push('/dashboard/pacientes'); return }
    setPatient(p as Patient)
    setNotes(p.notes || '')
    setPlanPremium(!!(prof?.plan === 'premium' && prof?.plan_active))

    const [{ data: a }, { data: t }, { data: d }, { data: j }] = await Promise.all([
      supabase.from('appointments').select('*').eq('patient_id', params.id).order('appt_date', { ascending: false }),
      supabase.from('financial_transactions').select('*').eq('patient_id', params.id).order('occurred_at', { ascending: false }),
      supabase.from('patient_documents').select('*').eq('patient_id', params.id).order('created_at', { ascending: false }),
      supabase.from('journeys').select('*').eq('patient_id', params.id).maybeSingle(),
    ])
    setAppts((a || []) as Appointment[])
    setTxs((t || []) as FinancialTransaction[])
    setDocs((d || []) as PatientDocument[])
    setJourney(j as Journey | null)
    setLoading(false)
  }, [params.id, router])

  useEffect(() => { load() }, [load])

  async function saveNotes() {
    if (!patient) return
    setSavingNotes(true)
    await supabase.from('patients').update({ notes: notes || null }).eq('id', patient.id)
    setSavingNotes(false)
  }

  async function createJourney() {
    setCreatingJourney(true); setJourneyErr('')
    const res = await fetch('/api/jornada/create', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patient_id: patient!.id, verification_method: patient!.birth_date ? 'birth_date' : 'phone_last4' }),
    })
    const json = await res.json()
    setCreatingJourney(false)
    if (!res.ok) { setJourneyErr(json.error || 'Erro ao criar Jornada.'); return }
    setJourney(json.journey)
  }

  async function uploadDoc(file: File) {
    if (!patient) return
    setUploading(true)
    const body = new FormData()
    body.append('file', file)
    await fetch(`/api/patients/${patient.id}/documents`, { method: 'POST', body })
    await load()
    setUploading(false)
  }

  async function openDoc(docId: string) {
    const res = await fetch(`/api/patients/documents/${docId}/signed-url`)
    const json = await res.json()
    if (json.url) window.open(json.url, '_blank')
  }

  if (loading || !patient) return <div style={{ minHeight:'100vh', background:T.off }} />

  return (
    <div style={{ minHeight:'100vh', background:T.off, fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <div style={{ background:T.white, borderBottom:`1px solid ${T.nude}`, padding:'0 24px', position:'sticky', top:0, zIndex:10 }}>
        <div style={{ maxWidth:1080, margin:'0 auto', height:60, display:'flex', alignItems:'center', gap:16 }}>
          <Link href="/dashboard/pacientes" style={{ display:'flex', alignItems:'center', gap:6, fontSize:13, color:T.muted, textDecoration:'none', fontWeight:500 }}>
            <ArrowLeft size={15}/> Pacientes
          </Link>
        </div>
      </div>

      <div style={{ maxWidth:860, margin:'0 auto', padding:'32px 24px 64px', display:'flex', flexDirection:'column', gap:24 }}>
        <div style={{ display:'flex', alignItems:'center', gap:16 }}>
          <div style={{ width:56, height:56, borderRadius:'50%', background:T.sageG, display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, color:T.sage, fontSize:22 }}>
            {patient.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 style={{ fontFamily:T.fontSerif, fontSize:26, color:T.dark, margin:0 }}>{patient.name}</h1>
            <p style={{ fontSize:13, color:T.muted, margin:0 }}>{patient.phone}{patient.email ? ` · ${patient.email}` : ''}{patient.birth_date ? ` · nasc. ${format(new Date(patient.birth_date+'T12:00'),'dd/MM/yyyy')}` : ''}</p>
          </div>
          {patient.status === 'archived' && <Badge color="amber">Arquivado</Badge>}
        </div>

        {/* Jornada */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px', display:'flex', alignItems:'center', gap:8 }}>
            <Sparkles size={17} color={T.sage}/> Organiza+ Jornada
          </h2>
          {!planPremium ? (
            <div>
              <p style={{ fontSize:13, color:T.muted, marginBottom:12 }}>Disponível no plano Jornada.</p>
              <Link href="/planos" style={{ fontSize:13, color:T.sage, fontWeight:700, textDecoration:'none' }}>Ver planos →</Link>
            </div>
          ) : journey ? (
            <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
              <div>
                <Badge color={journey.status === 'active' ? 'green' : 'amber'}>{journey.status === 'active' ? 'Ativa' : 'Arquivada'}</Badge>
                <p style={{ fontSize:12, color:T.muted, margin:'8px 0 0' }}>Consentimento: {journey.consent_accepted_at ? 'aceito' : 'pendente'}</p>
              </div>
              <Link href={`/dashboard/jornada/${journey.id}`} style={{ textDecoration:'none' }}><Btn size="sm">Abrir Jornada →</Btn></Link>
            </div>
          ) : (
            <div>
              <p style={{ fontSize:13, color:T.muted, marginBottom:12 }}>
                Crie uma Jornada para que {patient.name.split(' ')[0]} registre atividades, fotos e metas entre as consultas.
              </p>
              {journeyErr && <Alert>{journeyErr}</Alert>}
              <Btn size="sm" onClick={createJourney} loading={creatingJourney}>Criar Jornada</Btn>
            </div>
          )}
        </section>

        {/* Histórico de agendamentos */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px', display:'flex', alignItems:'center', gap:8 }}>
            <Calendar size={17} color={T.sage}/> Histórico de agendamentos ({appts.length})
          </h2>
          {!appts.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum agendamento ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {appts.slice(0, 10).map(a => (
                <div key={a.id} style={{ display:'flex', justifyContent:'space-between', fontSize:13, padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <span>{format(new Date(a.appt_date+'T12:00'), "dd 'de' MMM", { locale: ptBR })} às {a.appt_time.slice(0,5)}</span>
                  <Badge color={a.status==='confirmed'?'green':a.status==='cancelled'?'red':a.status==='completed'?'blue':'amber'}>{a.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Histórico financeiro */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px', display:'flex', alignItems:'center', gap:8 }}>
            <Wallet size={17} color={T.sage}/> Histórico financeiro ({txs.length})
          </h2>
          {!txs.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum lançamento vinculado a este paciente ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {txs.slice(0, 10).map(t => (
                <div key={t.id} style={{ display:'flex', justifyContent:'space-between', fontSize:13, padding:'8px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <span>{t.description || t.category || '—'}</span>
                  <span style={{ color: t.type==='receita' ? T.green : T.red, fontWeight:600 }}>
                    {t.type==='receita'?'+':'-'} R$ {t.amount.toLocaleString('pt-BR',{minimumFractionDigits:2})}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Documentos */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <FileText size={17} color={T.sage}/> Documentos ({docs.length})
            </h2>
            <label style={{ display:'flex', alignItems:'center', gap:6, fontSize:12, fontWeight:600, color:T.sage, cursor:'pointer' }}>
              <Upload size={13}/> {uploading ? 'Enviando...' : 'Anexar'}
              <input type="file" hidden disabled={uploading} onChange={e => e.target.files?.[0] && uploadDoc(e.target.files[0])}/>
            </label>
          </div>
          {!docs.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum documento administrativo anexado.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {docs.map(d => (
                <button key={d.id} onClick={() => openDoc(d.id)} style={{ display:'flex', justifyContent:'space-between', fontSize:13, padding:'8px 0', borderTop:'none', borderLeft:'none', borderRight:'none', borderBottom:`1px solid ${T.nude}`, color:T.dark, background:'none', cursor:'pointer', width:'100%', textAlign:'left' }}>
                  <span>{d.file_name}</span>
                  <span style={{ color:T.muted }}>{format(new Date(d.created_at), 'dd/MM/yyyy')}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Observações */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Observações administrativas</h2>
          <Input label="" value={notes} onChange={setNotes} rows={4} hint="Não use para dado clínico sensível ou prontuário."/>
          <Btn size="sm" onClick={saveNotes} loading={savingNotes}>Salvar observações</Btn>
        </section>
      </div>
    </div>
  )
}
