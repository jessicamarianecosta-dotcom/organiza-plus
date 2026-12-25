'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, Patient, Appointment, FinancialTransaction, PatientDocument, Journey, ClinicalRecord, PrivateNote, Profile } from '@/lib/supabase'
import { T, GlobalStyles, Btn, Input, Alert, Badge } from '@/lib/ds'
import { panelForProfession } from '@/lib/panels'
import { useDiscreteMode, maskName } from '@/lib/discreteMode'
import { DOC_TEMPLATES, DocTemplateId, buildDocument } from '@/lib/documentTemplates'
import { ArrowLeft, Calendar, Wallet, FileText, Sparkles, Upload, Trash2, ClipboardList, Lock, Phone, Copy, Printer, X } from 'lucide-react'

const DOC_TYPE_LABELS: Record<string,string> = {
  documento: 'Documento', encaminhamento: 'Encaminhamento', relatorio: 'Relatório',
  consentimento: 'Consentimento', contrato: 'Contrato',
}
const FOLLOW_UP_LABELS: Record<string,{label:string,color:'green'|'amber'|'red'}> = {
  active: { label:'Em acompanhamento', color:'green' },
  paused: { label:'Pausado', color:'amber' },
  ended:  { label:'Encerrado', color:'red' },
}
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
  const [profile, setProfile] = useState<Profile | null>(null)
  const [docTemplateId, setDocTemplateId] = useState<DocTemplateId | null>(null)
  const [docTemplateText, setDocTemplateText] = useState('')
  const [docCopied, setDocCopied] = useState(false)
  const [isPsych, setIsPsych] = useState(false)
  const [discreet] = useDiscreteMode()
  const [notes, setNotes] = useState('')
  const [savingNotes, setSavingNotes] = useState(false)
  const [creatingJourney, setCreatingJourney] = useState(false)
  const [journeyErr, setJourneyErr] = useState('')
  const [uploading, setUploading] = useState(false)
  const [docType, setDocType] = useState('documento')

  // Prontuário clínico (documentação profissional do acompanhamento).
  const [records, setRecords] = useState<ClinicalRecord[]>([])
  const [newRecord, setNewRecord] = useState({ themes_worked:'', evolution:'', objectives:'', clinical_notes:'', agreements:'' })
  const [savingRecord, setSavingRecord] = useState(false)
  const [showRecordForm, setShowRecordForm] = useState(false)

  // Anotações privativas — estritamente separadas do prontuário acima.
  const [privNotes, setPrivNotes] = useState<PrivateNote[]>([])
  const [newPrivNote, setNewPrivNote] = useState('')
  const [savingPrivNote, setSavingPrivNote] = useState(false)

  // Campos administrativos adicionais (emergência, objetivos, situação).
  const [emName, setEmName] = useState('')
  const [emPhone, setEmPhone] = useState('')
  const [goals, setGoals] = useState('')
  const [followUp, setFollowUp] = useState<'active'|'paused'|'ended'>('active')
  const [cpf, setCpf] = useState('')
  const [savingCpf, setSavingCpf] = useState(false)
  const [savingExtra, setSavingExtra] = useState(false)

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }

    const [{ data: p }, { data: prof }] = await Promise.all([
      supabase.from('patients').select('*').eq('id', params.id).eq('professional_id', user.id).single(),
      supabase.from('profiles').select('plan, plan_active, profession, name, crm_cro_crp, city, state').eq('id', user.id).single(),
    ])
    if (!p) { router.push('/dashboard/pacientes'); return }
    setPatient(p as Patient)
    setNotes(p.notes || '')
    setEmName(p.emergency_contact_name || ''); setEmPhone(p.emergency_contact_phone || '')
    setGoals(p.therapeutic_goals || ''); setFollowUp(p.follow_up_status || 'active')
    setCpf(p.cpf || '')
    setPlanPremium(!!(prof?.plan === 'premium' && prof?.plan_active))
    setProfile(prof as Profile)
    setIsPsych(panelForProfession(prof?.profession) === 'psicologia')

    const [{ data: a }, { data: t }, { data: d }, { data: j }, { data: cr }, { data: pn }] = await Promise.all([
      supabase.from('appointments').select('*').eq('patient_id', params.id).order('appt_date', { ascending: false }),
      supabase.from('financial_transactions').select('*').eq('patient_id', params.id).order('occurred_at', { ascending: false }),
      supabase.from('patient_documents').select('*').eq('patient_id', params.id).order('created_at', { ascending: false }),
      supabase.from('journeys').select('*').eq('patient_id', params.id).maybeSingle(),
      supabase.from('clinical_records').select('*').eq('patient_id', params.id).order('session_date', { ascending: false }),
      supabase.from('private_notes').select('*').eq('patient_id', params.id).order('created_at', { ascending: false }),
    ])
    setAppts((a || []) as Appointment[])
    setTxs((t || []) as FinancialTransaction[])
    setDocs((d || []) as PatientDocument[])
    setJourney(j as Journey | null)
    setRecords((cr || []) as ClinicalRecord[])
    setPrivNotes((pn || []) as PrivateNote[])
    setLoading(false)
  }, [params.id, router])

  useEffect(() => { load() }, [load])

  async function saveNotes() {
    if (!patient) return
    setSavingNotes(true)
    await supabase.from('patients').update({ notes: notes || null }).eq('id', patient.id)
    setSavingNotes(false)
  }

  async function saveExtra() {
    if (!patient) return
    setSavingExtra(true)
    await supabase.from('patients').update({
      emergency_contact_name: emName.trim() || null,
      emergency_contact_phone: emPhone.trim() || null,
      therapeutic_goals: goals.trim() || null,
      follow_up_status: followUp,
    }).eq('id', patient.id)
    setSavingExtra(false)
  }

  async function saveCpf() {
    if (!patient) return
    setSavingCpf(true)
    await supabase.from('patients').update({ cpf: cpf.replace(/\D/g,'') || null }).eq('id', patient.id)
    setSavingCpf(false)
  }

  async function addRecord() {
    if (!patient) return
    if (!newRecord.themes_worked.trim() && !newRecord.evolution.trim() && !newRecord.objectives.trim() && !newRecord.clinical_notes.trim() && !newRecord.agreements.trim()) return
    setSavingRecord(true)
    const { data } = await supabase.from('clinical_records').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      themes_worked: newRecord.themes_worked.trim() || null,
      evolution: newRecord.evolution.trim() || null,
      objectives: newRecord.objectives.trim() || null,
      clinical_notes: newRecord.clinical_notes.trim() || null,
      agreements: newRecord.agreements.trim() || null,
    }).select().single()
    setSavingRecord(false)
    if (data) {
      setRecords(p => [data as ClinicalRecord, ...p])
      setNewRecord({ themes_worked:'', evolution:'', objectives:'', clinical_notes:'', agreements:'' })
      setShowRecordForm(false)
    }
  }

  async function addPrivNote() {
    if (!patient || !newPrivNote.trim()) return
    setSavingPrivNote(true)
    const { data } = await supabase.from('private_notes').insert({
      patient_id: patient.id, professional_id: patient.professional_id, content: newPrivNote.trim(),
    }).select().single()
    setSavingPrivNote(false)
    if (data) { setPrivNotes(p => [data as PrivateNote, ...p]); setNewPrivNote('') }
  }

  async function deletePrivNote(id: string) {
    await supabase.from('private_notes').delete().eq('id', id)
    setPrivNotes(p => p.filter(n => n.id !== id))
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

  function openTemplate(id: DocTemplateId) {
    if (!patient || !profile) return
    const lastAppt = appts.find(a => a.status === 'completed')?.appt_date || null
    setDocTemplateId(id)
    setDocTemplateText(buildDocument(id, patient, profile, lastAppt))
    setDocCopied(false)
  }

  async function copyTemplate() {
    await navigator.clipboard.writeText(docTemplateText)
    setDocCopied(true)
    setTimeout(() => setDocCopied(false), 2500)
  }

  function printTemplate() {
    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(`<pre style="font-family:sans-serif;font-size:14px;white-space:pre-wrap;padding:40px;">${docTemplateText.replace(/</g, '&lt;')}</pre>`)
    w.document.close()
    w.focus()
    w.print()
  }

  async function uploadDoc(file: File) {
    if (!patient) return
    setUploading(true)
    const body = new FormData()
    body.append('file', file)
    body.append('document_type', docType)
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
            <h1 style={{ fontFamily:T.fontSerif, fontSize:26, color:T.dark, margin:0 }}>{discreet ? maskName(patient.name) : patient.name}</h1>
            <p style={{ fontSize:13, color:T.muted, margin:0 }}>{patient.phone}{patient.email ? ` · ${patient.email}` : ''}{patient.birth_date ? ` · nasc. ${format(new Date(patient.birth_date+'T12:00'),'dd/MM/yyyy')}` : ''}</p>
          </div>
          {patient.status === 'archived' && <Badge color="amber">Arquivado</Badge>}
          {isPsych && <Badge color={FOLLOW_UP_LABELS[followUp].color}>{FOLLOW_UP_LABELS[followUp].label}</Badge>}
        </div>

        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Dados para recibo</h2>
          <div style={{ display:'flex', gap:14, alignItems:'flex-end', flexWrap:'wrap' }}>
            <div style={{ flex:'1 1 200px' }}>
              <Input label="CPF (opcional)" value={cpf} onChange={setCpf} placeholder="000.000.000-00"/>
            </div>
            <Btn size="sm" onClick={saveCpf} loading={savingCpf}>Salvar</Btn>
          </div>
        </section>

        {/* Seções clínicas — só no painel de Psicologia/Psicoterapia/Psicanálise */}
        {isPsych && <>
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px', display:'flex', alignItems:'center', gap:8 }}>
            <Phone size={17} color={T.sage}/> Contato de emergência e acompanhamento
          </h2>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:14 }}>
            <Input label="Contato de emergência — nome" value={emName} onChange={setEmName}/>
            <Input label="Contato de emergência — telefone" value={emPhone} onChange={setEmPhone}/>
          </div>
          <div style={{ marginBottom:14 }}>
            <label style={{ fontSize:12, fontWeight:700, color:T.muted, display:'block', marginBottom:6 }}>Situação do acompanhamento</label>
            <select value={followUp} onChange={e=>setFollowUp(e.target.value as any)}
              style={{ padding:'10px 14px', fontSize:13, border:`1px solid ${T.nude}`, borderRadius:T.r10, background:T.off, color:T.dark, fontFamily:T.fontSans }}>
              <option value="active">Em acompanhamento</option>
              <option value="paused">Pausado</option>
              <option value="ended">Encerrado</option>
            </select>
          </div>
          <div style={{ marginBottom:14 }}>
            <Input label="Objetivos terapêuticos" value={goals} onChange={setGoals} rows={3} hint="Visão geral do que está sendo trabalhado no acompanhamento."/>
          </div>
          <Btn size="sm" onClick={saveExtra} loading={savingExtra}>Salvar</Btn>
        </section>

        {/* Para a próxima sessão — vem do registro mais recente */}
        {records.length > 0 && (records[0].objectives || records[0].agreements) && (
          <section style={{ background:T.limeL, border:`1px solid ${T.limeB}`, borderRadius:T.r20, padding:'18px 24px' }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:16, color:T.lime, margin:'0 0 8px' }}>Para a próxima sessão</h2>
            {records[0].agreements && <p style={{ fontSize:13, color:T.dark, margin:'0 0 4px' }}><b>Combinados:</b> {records[0].agreements}</p>}
            {records[0].objectives && <p style={{ fontSize:13, color:T.dark, margin:0 }}><b>Retomar:</b> {records[0].objectives}</p>}
          </section>
        )}

        {/* Prontuário clínico */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <ClipboardList size={17} color={T.sage}/> Prontuário clínico ({records.length})
            </h2>
            <Btn size="sm" variant="outline" onClick={()=>setShowRecordForm(v=>!v)}>{showRecordForm ? 'Cancelar' : 'Novo registro'}</Btn>
          </div>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Documentação profissional do acompanhamento. Não é a mesma coisa que as anotações privativas abaixo.</p>
          {showRecordForm && (
            <div style={{ background:T.off, borderRadius:T.r14, padding:16, marginBottom:16, display:'flex', flexDirection:'column', gap:10 }}>
              <Input label="Síntese da sessão" value={newRecord.themes_worked} onChange={v=>setNewRecord(r=>({...r,themes_worked:v}))} rows={2} hint="Como foi a sessão, temas trabalhados."/>
              <Input label="Procedimentos" value={newRecord.clinical_notes} onChange={v=>setNewRecord(r=>({...r,clinical_notes:v}))} rows={2} hint="Técnicas/abordagens utilizadas."/>
              <Input label="Combinados" value={newRecord.agreements} onChange={v=>setNewRecord(r=>({...r,agreements:v}))} rows={2} hint="O que ficou acertado com o paciente — um por linha."/>
              <Input label="Para retomar na próxima" value={newRecord.objectives} onChange={v=>setNewRecord(r=>({...r,objectives:v}))} rows={2} hint="O que não terminou e precisa voltar na sessão seguinte — um por linha."/>
              <Input label="Evolução" value={newRecord.evolution} onChange={v=>setNewRecord(r=>({...r,evolution:v}))} rows={2}/>
              <Btn size="sm" onClick={addRecord} loading={savingRecord}>Salvar registro</Btn>
            </div>
          )}
          {!records.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum registro de prontuário ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              {records.map(r => (
                <div key={r.id} style={{ borderLeft:`3px solid ${T.sageP}`, paddingLeft:14 }}>
                  <p style={{ fontSize:12, fontWeight:700, color:T.sage, margin:'0 0 4px' }}>{format(new Date(r.session_date+'T12:00'), "dd 'de' MMM yyyy", { locale: ptBR })}</p>
                  {r.themes_worked && <p style={{ fontSize:13, color:T.dark, margin:'0 0 4px' }}><b>Síntese:</b> {r.themes_worked}</p>}
                  {r.clinical_notes && <p style={{ fontSize:13, color:T.dark, margin:'0 0 4px' }}><b>Procedimentos:</b> {r.clinical_notes}</p>}
                  {r.agreements && <p style={{ fontSize:13, color:T.dark, margin:'0 0 4px' }}><b>Combinados:</b> {r.agreements}</p>}
                  {r.objectives && <p style={{ fontSize:13, color:T.dark, margin:'0 0 4px' }}><b>Para retomar:</b> {r.objectives}</p>}
                  {r.evolution && <p style={{ fontSize:13, color:T.mid, margin:0, fontStyle:'italic' }}>{r.evolution}</p>}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Anotações privativas — nunca misturadas com o prontuário acima */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24, border:`1px dashed ${T.nude}` }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 6px', display:'flex', alignItems:'center', gap:8 }}>
            <Lock size={17} color={T.muted}/> Anotações privativas ({privNotes.length})
          </h2>
          <p style={{ fontSize:12, color:T.muted, margin:'0 0 14px' }}>Acesso restrito a você. Nunca aparece para o paciente, na Jornada ou em relatórios compartilhados.</p>
          <div style={{ display:'flex', gap:8, marginBottom:16 }}>
            <input value={newPrivNote} onChange={e=>setNewPrivNote(e.target.value)} placeholder="Adicionar anotação privativa..."
              style={{ flex:1, padding:'10px 14px', fontSize:13, border:`1px solid ${T.nude}`, borderRadius:T.r10 }}/>
            <Btn size="sm" onClick={addPrivNote} loading={savingPrivNote}>Adicionar</Btn>
          </div>
          {!privNotes.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhuma anotação privativa ainda.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {privNotes.map(n => (
                <div key={n.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:10, padding:'10px 0', borderBottom:`1px solid ${T.nude}` }}>
                  <div>
                    <p style={{ fontSize:13, color:T.dark, margin:0 }}>{n.content}</p>
                    <p style={{ fontSize:11, color:T.muted, margin:'3px 0 0' }}>{format(new Date(n.created_at), 'dd/MM/yyyy HH:mm')}</p>
                  </div>
                  <button onClick={()=>deletePrivNote(n.id)} style={{ background:'none', border:'none', cursor:'pointer', color:T.red, flexShrink:0 }}><Trash2 size={14}/></button>
                </div>
              ))}
            </div>
          )}
        </section>
        </>}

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

        {/* Documentos prontos — preenchidos com os dados da ficha, sem IA */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:'0 0 12px' }}>Documentos prontos</h2>
          <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
            {(Object.keys(DOC_TEMPLATES) as DocTemplateId[]).map(id => (
              <button key={id} onClick={() => openTemplate(id)} style={{ background:T.off, border:`1px solid ${T.nude}`, borderRadius:T.r10, padding:'9px 14px', fontSize:13, fontWeight:600, color:T.dark, cursor:'pointer', display:'flex', alignItems:'center', gap:6 }}>
                <FileText size={14} color={T.sage}/> {DOC_TEMPLATES[id].label}
              </button>
            ))}
          </div>
        </section>

        {/* Documentos */}
        <section style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0, display:'flex', alignItems:'center', gap:8 }}>
              <FileText size={17} color={T.sage}/> Documentos ({docs.length})
            </h2>
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
              <select value={docType} onChange={e=>setDocType(e.target.value)}
                style={{ padding:'6px 10px', fontSize:12, border:`1px solid ${T.nude}`, borderRadius:T.r10, background:T.off, color:T.dark, fontFamily:T.fontSans }}>
                {Object.entries(DOC_TYPE_LABELS).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <label style={{ display:'flex', alignItems:'center', gap:6, fontSize:12, fontWeight:600, color:T.sage, cursor:'pointer' }}>
                <Upload size={13}/> {uploading ? 'Enviando...' : 'Anexar'}
                <input type="file" hidden disabled={uploading} onChange={e => e.target.files?.[0] && uploadDoc(e.target.files[0])}/>
              </label>
            </div>
          </div>
          <p style={{ fontSize:11, color:T.muted, margin:'0 0 12px' }}>Armazenamento privado. Documentos nunca ficam acessíveis por link público — a visualização gera uma URL temporária.</p>
          {!docs.length ? <p style={{ fontSize:13, color:T.muted }}>Nenhum documento administrativo anexado.</p> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {docs.map(d => (
                <button key={d.id} onClick={() => openDoc(d.id)} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', fontSize:13, padding:'8px 0', borderTop:'none', borderLeft:'none', borderRight:'none', borderBottom:`1px solid ${T.nude}`, color:T.dark, background:'none', cursor:'pointer', width:'100%', textAlign:'left' }}>
                  <span style={{ display:'flex', alignItems:'center', gap:8 }}>
                    {d.file_name}
                    <Badge color="sage">{DOC_TYPE_LABELS[d.document_type] || 'Documento'}</Badge>
                  </span>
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

      {docTemplateId && (
        <div style={{ position:'fixed', inset:0, background:'rgba(44,53,48,0.5)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:50, padding:20 }} onClick={() => setDocTemplateId(null)}>
          <div style={{ background:T.white, borderRadius:T.r20, padding:28, width:'100%', maxWidth:560, boxShadow:T.shadowXl, maxHeight:'85vh', display:'flex', flexDirection:'column' }} onClick={e => e.stopPropagation()}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
              <h2 style={{ fontFamily:T.fontSerif, fontSize:18, color:T.dark, margin:0 }}>{DOC_TEMPLATES[docTemplateId].label}</h2>
              <button onClick={() => setDocTemplateId(null)} style={{ background:'none', border:'none', cursor:'pointer', color:T.muted }}><X size={18}/></button>
            </div>
            <p style={{ fontSize:11, color:T.muted, margin:'0 0 10px' }}>Revise e ajuste o texto antes de usar — preenchido com os dados da ficha.</p>
            <textarea value={docTemplateText} onChange={e => setDocTemplateText(e.target.value)} rows={14}
              style={{ flex:1, fontFamily:T.fontSans, fontSize:13, color:T.dark, padding:14, border:`1px solid ${T.nude}`, borderRadius:T.r14, background:T.off, resize:'vertical', outline:'none' }}/>
            <div style={{ display:'flex', gap:10, marginTop:14 }}>
              <Btn variant="outline" onClick={copyTemplate} style={{ flex:1 }}><Copy size={14}/> {docCopied ? 'Copiado!' : 'Copiar texto'}</Btn>
              <Btn onClick={printTemplate} style={{ flex:1 }}><Printer size={14}/> Imprimir / PDF</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
