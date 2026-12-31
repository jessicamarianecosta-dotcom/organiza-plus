'use client'
// Painel de Terapias Integrativas (reiki, acupuntura, auriculoterapia,
// aromaterapia, constelação, hipnoterapia, meditação, florais e afins):
// anamnese integrativa, cuidados antes da prática, registro de prática por
// sessão, plano de sessões e o que a pessoa envia pela Jornada.
// As práticas complementam e não substituem o tratamento médico: o painel
// lembra isso, mas não interpreta, pontua nem libera nada automaticamente.
import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { supabase, Patient, IntegrativeSession, TreatmentPlan } from '@/lib/supabase'
import { T, Btn, Input, Select } from '@/lib/ds'
import { ACTIVITY_DEFS, JourneyActivityKey } from '@/lib/journeyTemplates'

/** Itens de atenção antes da prática. Vocabulário só aqui (sem check no banco). */
export const INTEGRATIVE_CAUTIONS: { key: string; label: string }[] = [
  { key: 'gestacao', label: 'Gestação ou amamentação' },
  { key: 'anticoagulante', label: 'Usa anticoagulante ou tem facilidade para sangrar' },
  { key: 'agulhas', label: 'Medo de agulhas ou já desmaiou com agulha' },
  { key: 'marcapasso', label: 'Marcapasso ou aparelho implantado' },
  { key: 'epilepsia', label: 'Epilepsia ou crises convulsivas' },
  { key: 'alergia_oleos', label: 'Alergia a óleos, cheiros fortes ou plantas' },
  { key: 'pele', label: 'Pele sensível, feridas ou lesões na região' },
  { key: 'saude_mental', label: 'Em acompanhamento psiquiátrico ou psicológico' },
  { key: 'diabetes_pressao', label: 'Diabetes ou pressão alta' },
]

export const INTEGRATIVE_PRACTICES = [
  'Reiki', 'Acupuntura', 'Auriculoterapia', 'Aromaterapia', 'Constelação familiar', 'Hipnoterapia',
  'Meditação guiada', 'Florais', 'Reflexologia', 'Ventosaterapia', 'Massagem relaxante', 'Outra',
]

const ANAMNESIS_FIELDS: { key: keyof typeof EMPTY_ANAMNESIS; label: string }[] = [
  { key: 'integrative_reason', label: 'O que trouxe a pessoa até aqui' },
  { key: 'integrative_medical_treatment', label: 'Tratamento médico em andamento (qual, com quem)' },
  { key: 'integrative_medications', label: 'Medicamentos, chás ou suplementos em uso' },
  { key: 'integrative_health_notes', label: 'Condições de saúde que ela contou' },
  { key: 'integrative_previous_practices', label: 'Práticas que já fez e como foi' },
  { key: 'integrative_expectations', label: 'O que ela espera das sessões' },
]

const EMPTY_ANAMNESIS = {
  integrative_reason: '', integrative_medical_treatment: '', integrative_medications: '',
  integrative_health_notes: '', integrative_previous_practices: '', integrative_expectations: '',
}
const EMPTY_SESSION = { practice: 'Reiki', other: '', points_areas: '', duration_min: '', wellbeing_before: '', wellbeing_after: '', patient_response: '', home_guidance: '', notes: '' }
const EMPTY_PLAN = { objectives: '', frequency: '', estimated_duration: '', goals: '', guidelines: '' }

const JOURNEY_TYPES: JourneyActivityKey[] = ['wellbeing_checkin', 'home_practice', 'reflection', 'question_log']

const card = { background: T.white, borderRadius: T.r20, boxShadow: T.shadowCard, padding: 24 } as const
const h2 = { fontFamily: T.fontSerif, fontSize: 18, color: T.dark, margin: 0 } as const
const sub = { background: T.off, borderRadius: T.r14, padding: 16, marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 10 } as const

type JEntry = { id: string; type_key: string; entry_date: string; data: Record<string, unknown> | null; note: string | null }

function score(v: string): number | null {
  if (v.trim() === '') return null
  const n = Math.round(Number(v))
  return Number.isFinite(n) ? Math.min(10, Math.max(0, n)) : null
}

export default function IntegrativePanel({ patient }: { patient: Patient }) {
  const [anam, setAnam] = useState(() => {
    const a = { ...EMPTY_ANAMNESIS }
    for (const k of Object.keys(a) as (keyof typeof EMPTY_ANAMNESIS)[]) a[k] = (patient[k] as string | null | undefined) || ''
    return a
  })
  const [savingAnam, setSavingAnam] = useState(false)
  const [anamSaved, setAnamSaved] = useState(false)

  const [cautions, setCautions] = useState<string[]>(Array.isArray(patient.integrative_cautions) ? patient.integrative_cautions : [])
  const [cautionNotes, setCautionNotes] = useState(patient.integrative_cautions_notes || '')
  const [savingCautions, setSavingCautions] = useState(false)
  const [cautionsSaved, setCautionsSaved] = useState(false)

  const [sessions, setSessions] = useState<IntegrativeSession[]>([])
  const [plans, setPlans] = useState<TreatmentPlan[]>([])
  const [entries, setEntries] = useState<JEntry[]>([])
  const [loadErr, setLoadErr] = useState(false)

  const [showSession, setShowSession] = useState(false)
  const [newSession, setNewSession] = useState(EMPTY_SESSION)
  const [savingSession, setSavingSession] = useState(false)

  const [showPlan, setShowPlan] = useState(false)
  const [newPlan, setNewPlan] = useState(EMPTY_PLAN)
  const [savingPlan, setSavingPlan] = useState(false)

  useEffect(() => {
    let alive = true
    ;(async () => {
      const [is, tp, jr] = await Promise.all([
        supabase.from('integrative_sessions').select('*').eq('patient_id', patient.id).order('session_date', { ascending: false }).order('created_at', { ascending: false }),
        supabase.from('treatment_plans').select('*').eq('patient_id', patient.id).order('created_at', { ascending: false }),
        supabase.from('journeys').select('id').eq('patient_id', patient.id).maybeSingle(),
      ])
      if (!alive) return
      if (is.error || tp.error) setLoadErr(true)
      setSessions((is.data || []) as IntegrativeSession[])
      setPlans((tp.data || []) as TreatmentPlan[])
      if (jr.data?.id) {
        const { data } = await supabase.from('journey_entries').select('id, type_key, entry_date, data, note')
          .eq('journey_id', jr.data.id).in('type_key', JOURNEY_TYPES).order('entry_date', { ascending: false }).limit(30)
        if (alive) setEntries((data || []) as JEntry[])
      }
    })()
    return () => { alive = false }
  }, [patient.id])

  async function saveAnam() {
    setSavingAnam(true)
    const row: Record<string, string | null> = {}
    for (const k of Object.keys(anam) as (keyof typeof EMPTY_ANAMNESIS)[]) row[k] = anam[k].trim() || null
    const { error } = await supabase.from('patients').update(row).eq('id', patient.id)
    setSavingAnam(false)
    if (!error) setAnamSaved(true)
  }

  function toggleCaution(k: string) { setCautionsSaved(false); setCautions(c => c.includes(k) ? c.filter(x => x !== k) : [...c, k]) }

  async function saveCautions() {
    setSavingCautions(true)
    const { error } = await supabase.from('patients').update({
      integrative_cautions: cautions, integrative_cautions_notes: cautionNotes.trim() || null,
    }).eq('id', patient.id)
    setSavingCautions(false)
    if (!error) setCautionsSaved(true)
  }

  const practiceName = newSession.practice === 'Outra' ? newSession.other.trim() : newSession.practice

  async function addSession() {
    if (!practiceName) return
    setSavingSession(true)
    const dur = newSession.duration_min.trim() ? Math.round(Number(newSession.duration_min)) : null
    const { data } = await supabase.from('integrative_sessions').insert({
      patient_id: patient.id, professional_id: patient.professional_id, practice: practiceName,
      points_areas: newSession.points_areas.trim() || null,
      duration_min: dur && dur > 0 && dur <= 600 ? dur : null,
      wellbeing_before: score(newSession.wellbeing_before), wellbeing_after: score(newSession.wellbeing_after),
      patient_response: newSession.patient_response.trim() || null, home_guidance: newSession.home_guidance.trim() || null,
      notes: newSession.notes.trim() || null,
    }).select().single()
    setSavingSession(false)
    if (data) { setSessions(p => [data as IntegrativeSession, ...p]); setNewSession(EMPTY_SESSION); setShowSession(false) }
  }

  async function addPlan() {
    if (!newPlan.objectives.trim()) return
    setSavingPlan(true)
    const { data } = await supabase.from('treatment_plans').insert({
      patient_id: patient.id, professional_id: patient.professional_id, title: 'Plano de sessões',
      objectives: newPlan.objectives.trim(), frequency: newPlan.frequency.trim() || null,
      estimated_duration: newPlan.estimated_duration.trim() || null, goals: newPlan.goals.trim() || null,
      guidelines: newPlan.guidelines.trim() || null,
    }).select().single()
    setSavingPlan(false)
    if (data) { setPlans(p => [data as TreatmentPlan, ...p]); setNewPlan(EMPTY_PLAN); setShowPlan(false) }
  }

  const fmt = (d: string) => format(new Date(d + 'T12:00'), 'dd/MM/yyyy')
  const withScores = sessions.filter(s => s.wellbeing_before != null && s.wellbeing_after != null).slice(0, 8).reverse()

  return <>
    <section style={{ background: T.amberL, border: `1px solid ${T.amberB}`, borderRadius: T.r20, padding: '16px 22px' }}>
      <p style={{ fontSize: 13, color: T.dark, margin: 0 }}>
        <b>Lembrete:</b> as práticas integrativas complementam o cuidado e não substituem tratamento médico. Se a pessoa usa remédio ou faz tratamento, oriente que ela não pare nada sem falar com quem a acompanha.
      </p>
    </section>

    <section style={card}>
      <h2 style={{ ...h2, marginBottom: 12 }}>Anamnese integrativa</h2>
      {ANAMNESIS_FIELDS.map(f => (
        <Input key={f.key} label={f.label} value={anam[f.key]} onChange={v => { setAnamSaved(false); setAnam(a => ({ ...a, [f.key]: v })) }} rows={2}/>
      ))}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Btn size="sm" onClick={saveAnam} loading={savingAnam}>Salvar anamnese</Btn>
        {anamSaved && <span style={{ fontSize: 12, color: T.sage }}>Salvo</span>}
      </div>
    </section>

    <section style={card}>
      <h2 style={{ ...h2, marginBottom: 6 }}>Cuidados antes da prática</h2>
      <p style={{ fontSize: 12, color: T.muted, margin: '0 0 14px' }}>Marque o que a pessoa contou. É um lembrete para a sua avaliação; o sistema não libera nem bloqueia nenhuma prática.</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))', gap: 8, marginBottom: 12 }}>
        {INTEGRATIVE_CAUTIONS.map(c => (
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <h2 style={h2}>Registro de prática por sessão ({sessions.length})</h2>
        <Btn size="sm" variant="outline" onClick={() => setShowSession(v => !v)}>{showSession ? 'Cancelar' : 'Novo registro'}</Btn>
      </div>
      <p style={{ fontSize: 12, color: T.muted, margin: '0 0 14px' }}>Histórico em ordem, sem edição: uma correção entra como novo registro. O bem-estar é como a pessoa se sente, de 0 a 10, antes e depois.</p>
      {loadErr && <p style={{ fontSize: 12, color: T.red, margin: '0 0 10px' }}>Não foi possível carregar estes registros agora.</p>}
      {showSession && (
        <div style={sub}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12 }}>
            <Select label="Prática" value={newSession.practice} onChange={v => setNewSession(f => ({ ...f, practice: v }))}
              options={INTEGRATIVE_PRACTICES.map(p => ({ value: p, label: p }))}/>
            {newSession.practice === 'Outra' && <Input label="Qual prática" value={newSession.other} onChange={v => setNewSession(f => ({ ...f, other: v }))}/>}
            <Input label="Duração (minutos)" type="number" value={newSession.duration_min} onChange={v => setNewSession(f => ({ ...f, duration_min: v }))}/>
            <Input label="Bem-estar antes (0 a 10)" type="number" value={newSession.wellbeing_before} onChange={v => setNewSession(f => ({ ...f, wellbeing_before: v }))}/>
            <Input label="Bem-estar depois (0 a 10)" type="number" value={newSession.wellbeing_after} onChange={v => setNewSession(f => ({ ...f, wellbeing_after: v }))}/>
          </div>
          <Input label="Pontos ou locais trabalhados (ex.: Shen Men, chacras, pés)" value={newSession.points_areas} onChange={v => setNewSession(f => ({ ...f, points_areas: v }))} rows={2}/>
          <Input label="Como a pessoa reagiu" value={newSession.patient_response} onChange={v => setNewSession(f => ({ ...f, patient_response: v }))} rows={2}/>
          <Input label="Orientação para casa (opcional)" value={newSession.home_guidance} onChange={v => setNewSession(f => ({ ...f, home_guidance: v }))} rows={2}/>
          <Input label="Observações (opcional)" value={newSession.notes} onChange={v => setNewSession(f => ({ ...f, notes: v }))} rows={2}/>
          <div><Btn size="sm" onClick={addSession} loading={savingSession} disabled={!practiceName}>Salvar registro</Btn></div>
        </div>
      )}
      {withScores.length >= 2 && (
        <div style={{ marginBottom: 14 }}>
          <p style={{ fontSize: 12, fontWeight: 700, color: T.muted, margin: '0 0 6px' }}>Bem-estar antes e depois nas últimas sessões</p>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', height: 70 }}>
            {withScores.map(s => (
              <div key={s.id} title={`${fmt(s.session_date)}: ${s.wellbeing_before} → ${s.wellbeing_after}`} style={{ display: 'flex', gap: 2, alignItems: 'flex-end', height: '100%' }}>
                <span style={{ width: 8, height: `${(s.wellbeing_before as number) * 10}%`, minHeight: 2, background: T.nude, borderRadius: 3 }}/>
                <span style={{ width: 8, height: `${(s.wellbeing_after as number) * 10}%`, minHeight: 2, background: T.sage, borderRadius: 3 }}/>
              </div>
            ))}
          </div>
          <p style={{ fontSize: 11, color: T.muted, margin: '4px 0 0' }}>Barra clara: antes · barra verde: depois</p>
        </div>
      )}
      {!sessions.length ? <p style={{ fontSize: 13, color: T.muted }}>Nenhuma prática registrada ainda.</p> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {sessions.map(s => (
            <div key={s.id} style={{ padding: '8px 0', borderBottom: `1px solid ${T.nude}` }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: T.sage, margin: '0 0 4px' }}>
                {fmt(s.session_date)} · {s.practice}{s.duration_min ? ` · ${s.duration_min} min` : ''}
                {s.wellbeing_before != null && s.wellbeing_after != null ? ` · bem-estar ${s.wellbeing_before} → ${s.wellbeing_after}` : ''}
              </p>
              <p style={{ fontSize: 13, color: T.dark, margin: 0 }}>
                {[s.points_areas && `Pontos/locais: ${s.points_areas}`, s.patient_response && `Reação: ${s.patient_response}`,
                  s.home_guidance && `Para casa: ${s.home_guidance}`, s.notes].filter(Boolean).join(' · ') || 'Sem anotações.'}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>

    <section style={card}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h2 style={h2}>Plano de sessões ({plans.length})</h2>
        <Btn size="sm" variant="outline" onClick={() => setShowPlan(v => !v)}>{showPlan ? 'Cancelar' : 'Novo plano'}</Btn>
      </div>
      {showPlan && (
        <div style={sub}>
          <Input label="Objetivo combinado com a pessoa" value={newPlan.objectives} onChange={v => setNewPlan(f => ({ ...f, objectives: v }))} rows={2}/>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12 }}>
            <Input label="Frequência (ex.: 1 vez por semana)" value={newPlan.frequency} onChange={v => setNewPlan(f => ({ ...f, frequency: v }))}/>
            <Input label="Quantas sessões, por enquanto" value={newPlan.estimated_duration} onChange={v => setNewPlan(f => ({ ...f, estimated_duration: v }))}/>
          </div>
          <Input label="Práticas previstas" value={newPlan.goals} onChange={v => setNewPlan(f => ({ ...f, goals: v }))} rows={2}/>
          <Input label="Combinados e prática em casa" value={newPlan.guidelines} onChange={v => setNewPlan(f => ({ ...f, guidelines: v }))} rows={2}/>
          <div><Btn size="sm" onClick={addPlan} loading={savingPlan} disabled={!newPlan.objectives.trim()}>Salvar plano</Btn></div>
        </div>
      )}
      {!plans.length ? <p style={{ fontSize: 13, color: T.muted }}>Nenhum plano de sessões ainda.</p> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {plans.map(pl => (
            <div key={pl.id} style={{ padding: '8px 0', borderBottom: `1px solid ${T.nude}`, opacity: pl.status === 'archived' ? .6 : 1 }}>
              <p style={{ fontSize: 12, fontWeight: 700, color: T.sage, margin: '0 0 4px' }}>{format(new Date(pl.created_at), 'dd/MM/yyyy')} · {pl.title}{pl.frequency ? ` · ${pl.frequency}` : ''}{pl.estimated_duration ? ` · ${pl.estimated_duration}` : ''}</p>
              <p style={{ fontSize: 13, color: T.dark, margin: 0 }}>{[pl.objectives, pl.goals && `Práticas: ${pl.goals}`, pl.guidelines && `Combinados: ${pl.guidelines}`].filter(Boolean).join(' · ')}</p>
            </div>
          ))}
        </div>
      )}
    </section>

    <section style={card}>
      <h2 style={{ ...h2, marginBottom: 6 }}>O que chegou pela Jornada</h2>
      <p style={{ fontSize: 12, color: T.muted, margin: '0 0 14px' }}>Como a pessoa está, a prática em casa, reflexões e dúvidas que ela mandou entre as sessões.</p>
      {!entries.length ? <p style={{ fontSize: 13, color: T.muted }}>Nenhum registro enviado pela Jornada ainda.</p> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {entries.map(e => {
            const def = ACTIVITY_DEFS[e.type_key as JourneyActivityKey]
            const d = (e.data || {}) as Record<string, unknown>
            const parts = (def?.fields || []).map(f => {
              const v = d[f.key]
              if (v === undefined || v === null || v === '') return null
              return `${f.label.replace(/\s*\(.*?\)\s*$/, '').replace(/\?$/, '')}: ${typeof v === 'boolean' ? (v ? 'sim' : 'não') : String(v)}${f.unit ? ' ' + f.unit : ''}`
            }).filter(Boolean)
            return (
              <div key={e.id} style={{ padding: '8px 0', borderBottom: `1px solid ${T.nude}` }}>
                <p style={{ fontSize: 12, fontWeight: 700, color: T.sage, margin: '0 0 2px' }}>{def?.icon} {def?.label || e.type_key} · {fmt(e.entry_date)}</p>
                <p style={{ fontSize: 13, color: T.dark, margin: 0 }}>{[...parts, e.note].filter(Boolean).join(' · ') || 'Sem detalhes.'}</p>
              </div>
            )
          })}
        </div>
      )}
    </section>
  </>
}
