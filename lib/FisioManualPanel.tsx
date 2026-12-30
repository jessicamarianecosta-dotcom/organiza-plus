'use client'
// Partes do painel de Fisioterapia que vieram com Quiropraxia e Osteopatia
// (mesmo painel, mesmo ramo): cuidados antes de técnica manual, avaliação
// postural com fotos e registro de técnicas e ajustes por sessão.
// Nada aqui interpreta, pontua ou libera nada automaticamente: são
// registros da profissional, e a decisão clínica é sempre dela.
import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { supabase, Patient, PosturalEvaluation, PosturalImage, ManualIntervention } from '@/lib/supabase'
import { T, Btn, Input, Select } from '@/lib/ds'

/** Itens de atenção antes de manipulação ou técnica manual. Vocabulário só aqui (sem check no banco). */
export const MANUAL_CAUTIONS: { key: string; label: string }[] = [
  { key: 'osteoporose', label: 'Osteoporose ou baixa densidade óssea' },
  { key: 'anticoagulante', label: 'Usa anticoagulante' },
  { key: 'cirurgia_recente', label: 'Cirurgia recente (coluna ou articulação)' },
  { key: 'trauma_recente', label: 'Queda, batida ou acidente recente' },
  { key: 'formigamento', label: 'Formigamento, dormência ou perda de força' },
  { key: 'tontura', label: 'Tontura, visão turva ou dor de cabeça forte e diferente' },
  { key: 'gestacao', label: 'Gestação' },
  { key: 'protese_implante', label: 'Prótese ou implante na região' },
  { key: 'doenca_inflamatoria', label: 'Doença inflamatória ou reumática' },
]

const VIEW_LABELS: Record<PosturalImage['view'], string> = {
  frente: 'Frente', lado_direito: 'Lado direito', lado_esquerdo: 'Lado esquerdo', costas: 'Costas', outro: 'Outro',
}

const SIDE_OPTIONS = [
  { value: '', label: 'Não se aplica' }, { value: 'direito', label: 'Direito' }, { value: 'esquerdo', label: 'Esquerdo' },
  { value: 'bilateral', label: 'Bilateral' }, { value: 'central', label: 'Central' },
]

const card = { background: T.white, borderRadius: T.r20, boxShadow: T.shadowCard, padding: 24 } as const
const h2 = { fontFamily: T.fontSerif, fontSize: 18, color: T.dark, margin: 0 } as const
const sub = { background: T.off, borderRadius: T.r14, padding: 16, marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 10 } as const

const EMPTY_POSTURAL = { anterior_view: '', lateral_view: '', posterior_view: '', head_neck: '', shoulders: '', spine: '', pelvis: '', knees_feet: '', clinical_notes: '' }
const EMPTY_TECH = { region: '', segment: '', technique: '', side: '', patient_response: '', notes: '' }

export default function FisioManualPanel({ patient }: { patient: Patient }) {
  // ── cuidados antes da técnica manual (ficam no paciente) ──
  const [cautions, setCautions] = useState<string[]>(Array.isArray(patient.physio_manual_cautions) ? patient.physio_manual_cautions : [])
  const [cautionNotes, setCautionNotes] = useState(patient.physio_manual_cautions_notes || '')
  const [savingCautions, setSavingCautions] = useState(false)
  const [cautionsSaved, setCautionsSaved] = useState(false)

  const [posturals, setPosturals] = useState<PosturalEvaluation[]>([])
  const [images, setImages] = useState<PosturalImage[]>([])
  const [techs, setTechs] = useState<ManualIntervention[]>([])
  const [loadErr, setLoadErr] = useState(false)

  const [showPostural, setShowPostural] = useState(false)
  const [newPostural, setNewPostural] = useState(EMPTY_POSTURAL)
  const [savingPostural, setSavingPostural] = useState(false)

  const [imgView, setImgView] = useState<PosturalImage['view']>('frente')
  const [uploading, setUploading] = useState(false)
  const [uploadErr, setUploadErr] = useState('')
  const [compare, setCompare] = useState<string[]>([])

  const [showTech, setShowTech] = useState(false)
  const [newTech, setNewTech] = useState(EMPTY_TECH)
  const [savingTech, setSavingTech] = useState(false)

  useEffect(() => {
    let alive = true
    Promise.all([
      supabase.from('postural_evaluations').select('*').eq('patient_id', patient.id).order('evaluation_date', { ascending: false }),
      supabase.from('postural_images').select('*').eq('patient_id', patient.id).order('taken_at', { ascending: false }),
      supabase.from('manual_interventions').select('*').eq('patient_id', patient.id).order('session_date', { ascending: false }).order('created_at', { ascending: false }),
    ]).then(([pe, pi, mi]) => {
      if (!alive) return
      if (pe.error || pi.error || mi.error) setLoadErr(true)
      setPosturals((pe.data || []) as PosturalEvaluation[])
      setImages((pi.data || []) as PosturalImage[])
      setTechs((mi.data || []) as ManualIntervention[])
    })
    return () => { alive = false }
  }, [patient.id])

  function toggleCaution(k: string) { setCautionsSaved(false); setCautions(c => c.includes(k) ? c.filter(x => x !== k) : [...c, k]) }

  async function saveCautions() {
    setSavingCautions(true)
    const { error } = await supabase.from('patients').update({
      physio_manual_cautions: cautions, physio_manual_cautions_notes: cautionNotes.trim() || null,
    }).eq('id', patient.id)
    setSavingCautions(false)
    if (!error) setCautionsSaved(true)
  }

  async function addPostural() {
    setSavingPostural(true)
    const row: Record<string, string | null> = {}
    for (const k of Object.keys(EMPTY_POSTURAL) as (keyof typeof EMPTY_POSTURAL)[]) row[k] = newPostural[k].trim() || null
    const { data } = await supabase.from('postural_evaluations').insert({ patient_id: patient.id, professional_id: patient.professional_id, ...row }).select().single()
    setSavingPostural(false)
    if (data) { setPosturals(p => [data as PosturalEvaluation, ...p]); setNewPostural(EMPTY_POSTURAL); setShowPostural(false) }
  }

  async function uploadImage(file: File) {
    setUploading(true); setUploadErr('')
    const body = new FormData()
    body.append('file', file)
    body.append('view', imgView)
    if (posturals[0]) body.append('evaluation_id', posturals[0].id)
    const res = await fetch(`/api/patients/${patient.id}/postural-images`, { method: 'POST', body })
    setUploading(false)
    if (res.ok) { const json = await res.json(); setImages(p => [json.image as PosturalImage, ...p]) }
    else { const json = await res.json().catch(() => ({})); setUploadErr(json.error || 'Não foi possível enviar a foto.') }
  }

  async function viewImage(id: string) {
    const res = await fetch(`/api/patients/postural-images/${id}/signed-url`)
    if (res.ok) { const json = await res.json(); window.open(json.url, '_blank') }
  }

  function toggleCompare(id: string) { setCompare(p => p.includes(id) ? p.filter(x => x !== id) : p.length >= 2 ? [p[1], id] : [...p, id]) }

  async function addTech() {
    if (!newTech.region.trim() || !newTech.technique.trim()) return
    setSavingTech(true)
    const { data } = await supabase.from('manual_interventions').insert({
      patient_id: patient.id, professional_id: patient.professional_id,
      region: newTech.region.trim(), segment: newTech.segment.trim() || null, technique: newTech.technique.trim(),
      side: newTech.side || null, patient_response: newTech.patient_response.trim() || null, notes: newTech.notes.trim() || null,
    }).select().single()
    setSavingTech(false)
    if (data) { setTechs(p => [data as ManualIntervention, ...p]); setNewTech(EMPTY_TECH); setShowTech(false) }
  }

  const fmt = (d: string) => format(new Date(d + 'T12:00'), 'dd/MM/yyyy')

  return <>
    <section style={card}>
      <h2 style={{ ...h2, marginBottom: 6 }}>Cuidados antes da técnica manual</h2>
      <p style={{ fontSize: 12, color: T.muted, margin: '0 0 14px' }}>Marque o que a pessoa relatou. Serve de lembrete para a sua avaliação; o sistema não libera nem bloqueia nenhuma técnica.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))', gap: 8, marginBottom: 12 }}>
        {MANUAL_CAUTIONS.map(c => (
          <label key={c.key} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, color: T.dark, cursor: 'pointer' }}>
            <input type="checkbox" checked={cautions.includes(c.key)} onChange={() => toggleCaution(c.key)} style={{ marginTop: 3 }}/>{c.label}
          </label>
        ))}
      </div>
      <Input label="Observações sobre esses cuidados" value={cautionNotes} onChange={v => { setCautionsSaved(false); setCautionNotes(v) }} rows={2}/>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Btn size="sm" onClick={saveCautions} loading={savingCautions}>Salvar cuidados</Btn>
        {cautionsSaved && <span style={{ fontSize: 12, color: T.sage }}>Salvo</span>}
      </div>
    </section>

    <section style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h2 style={h2}>Avaliação postural ({posturals.length})</h2>
        <Btn size="sm" variant="outline" onClick={() => setShowPostural(v => !v)}>{showPostural ? 'Cancelar' : 'Nova avaliação'}</Btn>
      </div>
      {loadErr && <p style={{ fontSize: 12, color: T.red, margin: '0 0 10px' }}>Não foi possível carregar estes registros agora.</p>}
      {showPostural && (
        <div style={sub}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 12 }}>
            <Input label="Vista de frente" value={newPostural.anterior_view} onChange={v => setNewPostural(f => ({ ...f, anterior_view: v }))} rows={2}/>
            <Input label="Vista de lado" value={newPostural.lateral_view} onChange={v => setNewPostural(f => ({ ...f, lateral_view: v }))} rows={2}/>
            <Input label="Vista de costas" value={newPostural.posterior_view} onChange={v => setNewPostural(f => ({ ...f, posterior_view: v }))} rows={2}/>
            <Input label="Cabeça e pescoço" value={newPostural.head_neck} onChange={v => setNewPostural(f => ({ ...f, head_neck: v }))} rows={2}/>
            <Input label="Ombros" value={newPostural.shoulders} onChange={v => setNewPostural(f => ({ ...f, shoulders: v }))} rows={2}/>
            <Input label="Coluna" value={newPostural.spine} onChange={v => setNewPostural(f => ({ ...f, spine: v }))} rows={2}/>
            <Input label="Pelve e quadril" value={newPostural.pelvis} onChange={v => setNewPostural(f => ({ ...f, pelvis: v }))} rows={2}/>
            <Input label="Joelhos e pés" value={newPostural.knees_feet} onChange={v => setNewPostural(f => ({ ...f, knees_feet: v }))} rows={2}/>
          </div>
          <Input label="Observações clínicas" value={newPostural.clinical_notes} onChange={v => setNewPostural(f => ({ ...f, clinical_notes: v }))} rows={2}/>
          <div><Btn size="sm" onClick={addPostural} loading={savingPostural}>Salvar avaliação</Btn></div>
        </div>
      )}
      {!posturals.length ? <p style={{ fontSize: 13, color: T.muted }}>Nenhuma avaliação postural registrada ainda.</p> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {posturals.map(pe => (
            <div key={pe.id} style={{ padding: '8px 0', borderBottom: `1px solid ${T.nude}` }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: T.sage, margin: '0 0 4px' }}>{fmt(pe.evaluation_date)}</p>
              <p style={{ fontSize: 13, color: T.dark, margin: 0 }}>
                {[pe.anterior_view && `Frente: ${pe.anterior_view}`, pe.lateral_view && `Lado: ${pe.lateral_view}`, pe.posterior_view && `Costas: ${pe.posterior_view}`,
                  pe.head_neck && `Cabeça e pescoço: ${pe.head_neck}`, pe.shoulders && `Ombros: ${pe.shoulders}`, pe.spine && `Coluna: ${pe.spine}`,
                  pe.pelvis && `Pelve: ${pe.pelvis}`, pe.knees_feet && `Joelhos e pés: ${pe.knees_feet}`, pe.clinical_notes && `Observações: ${pe.clinical_notes}`].filter(Boolean).join(' · ') || 'Sem anotações.'}
              </p>
            </div>
          ))}
        </div>
      )}

      <h3 style={{ fontSize: 14, color: T.dark, margin: '20px 0 10px' }}>Fotos da postura ({images.length})</h3>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', marginBottom: 12 }}>
        <Select label="Vista" value={imgView} onChange={v => setImgView(v as PosturalImage['view'])}
          options={(Object.keys(VIEW_LABELS) as PosturalImage['view'][]).map(k => ({ value: k, label: VIEW_LABELS[k] }))}/>
        <label style={{ padding: '10px 16px', borderRadius: T.r10, background: T.sage, color: T.cream, fontSize: 13, cursor: 'pointer' }}>
          {uploading ? 'Enviando...' : 'Enviar foto'}
          <input type="file" hidden accept="image/*" disabled={uploading} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) uploadImage(f) }}/>
        </label>
      </div>
      <p style={{ fontSize: 12, color: T.muted, margin: '0 0 10px' }}>As fotos ficam guardadas de forma privada e só abrem para você. Combine com a pessoa antes de fotografar.</p>
      {uploadErr && <p style={{ fontSize: 12, color: T.red, margin: '0 0 10px' }}>{uploadErr}</p>}
      {!!images.length && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {images.map(img => (
            <div key={img.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: `1px solid ${T.nude}` }}>
              <span style={{ fontSize: 12, color: T.dark }}>{fmt(img.taken_at)} · {VIEW_LABELS[img.view] || img.view}</span>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <label style={{ fontSize: 11, color: T.muted, display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                  <input type="checkbox" checked={compare.includes(img.id)} onChange={() => toggleCompare(img.id)}/> Comparar
                </label>
                <button onClick={() => viewImage(img.id)} style={{ fontSize: 11, color: T.sage, background: 'none', border: 'none', cursor: 'pointer' }}>Ver</button>
              </div>
            </div>
          ))}
          {compare.length === 2 && (
            <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
              {compare.map(id => { const im = images.find(i => i.id === id); return <Btn key={id} size="sm" variant="outline" onClick={() => viewImage(id)}>Ver {im ? `${fmt(im.taken_at)} · ${VIEW_LABELS[im.view]}` : ''}</Btn> })}
            </div>
          )}
        </div>
      )}
    </section>

    <section style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <h2 style={h2}>Técnicas e ajustes por sessão ({techs.length})</h2>
        <Btn size="sm" variant="outline" onClick={() => setShowTech(v => !v)}>{showTech ? 'Cancelar' : 'Novo registro'}</Btn>
      </div>
      <p style={{ fontSize: 12, color: T.muted, margin: '0 0 14px' }}>Quiropraxia, osteopatia e terapia manual. Histórico em ordem, sem edição: uma correção entra como novo registro.</p>
      {showTech && (
        <div style={sub}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12 }}>
            <Input label="Região (ex.: coluna lombar, ombro)" value={newTech.region} onChange={v => setNewTech(f => ({ ...f, region: v }))}/>
            <Input label="Segmento (ex.: L4-L5, C5) (opcional)" value={newTech.segment} onChange={v => setNewTech(f => ({ ...f, segment: v }))}/>
            <Input label="Técnica usada" value={newTech.technique} onChange={v => setNewTech(f => ({ ...f, technique: v }))}/>
            <Select label="Lado" value={newTech.side} onChange={v => setNewTech(f => ({ ...f, side: v }))} options={SIDE_OPTIONS}/>
          </div>
          <Input label="Como a pessoa reagiu" value={newTech.patient_response} onChange={v => setNewTech(f => ({ ...f, patient_response: v }))} rows={2}/>
          <Input label="Observações (opcional)" value={newTech.notes} onChange={v => setNewTech(f => ({ ...f, notes: v }))} rows={2}/>
          <div><Btn size="sm" onClick={addTech} loading={savingTech} disabled={!newTech.region.trim() || !newTech.technique.trim()}>Salvar registro</Btn></div>
        </div>
      )}
      {!techs.length ? <p style={{ fontSize: 13, color: T.muted }}>Nenhuma técnica registrada ainda.</p> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {techs.map(t => (
            <div key={t.id} style={{ padding: '8px 0', borderBottom: `1px solid ${T.nude}` }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: T.sage, margin: '0 0 4px' }}>{fmt(t.session_date)} · {t.region}{t.segment ? ` (${t.segment})` : ''}{t.side ? ` · ${t.side}` : ''}</p>
              <p style={{ fontSize: 13, color: T.dark, margin: 0 }}>{[t.technique, t.patient_response && `Reação: ${t.patient_response}`, t.notes].filter(Boolean).join(' · ')}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  </>
}
