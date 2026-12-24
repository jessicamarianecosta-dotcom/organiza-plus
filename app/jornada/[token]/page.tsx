'use client'
import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import { ACTIVITY_DEFS, JourneyActivityKey } from '@/lib/journeyTemplates'

const C = { bg:'#FAFAF7', card:'#FFFFFF', sage:'#7A9E87', sageL:'#EAF3EC', dark:'#2C3530', muted:'#8A9690', nude:'#EDE8E0', amber:'#d97706' }

type Info = {
  needsVerification: boolean
  verificationMethod: 'none'|'birth_date'|'phone_last4'
  professionalName: string | null
  consentAccepted: boolean
  gamificationEnabled: boolean
  template: { label: string; activities: JourneyActivityKey[] }
  patientName?: string
  activityTypes?: { id:string, type_key:string, label:string }[]
}

type Summary = {
  entries: { id: string; type_key: string; entry_date: string; data: Record<string, unknown> }[]
  goals: { id: string; kind: 'goal'|'challenge'; title: string }[]
  achievements: { id: string; icon: string | null; label: string }[]
}

export default function JornadaPatientPage() {
  const params = useParams<{ token: string }>()
  const token = params.token
  const [info, setInfo] = useState<Info | null>(null)
  const [summary, setSummary] = useState<Summary | null>(null)
  const [loading, setLoading] = useState(true)
  const [verifyValue, setVerifyValue] = useState('')
  const [verifyErr, setVerifyErr] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [accepting, setAccepting] = useState(false)
  const [activeForm, setActiveForm] = useState<JourneyActivityKey | null>(null)

  const loadInfo = useCallback(async () => {
    const res = await fetch(`/api/jornada/${token}`)
    const json = await res.json()
    if (!res.ok) { setInfo(null); setLoading(false); return }
    setInfo(json)
    if (!json.needsVerification && json.consentAccepted) {
      const r2 = await fetch(`/api/jornada/${token}/entries`)
      if (r2.ok) setSummary(await r2.json())
    }
    setLoading(false)
  }, [token])

  useEffect(() => { loadInfo() }, [loadInfo])

  async function doVerify() {
    setVerifying(true); setVerifyErr('')
    const res = await fetch(`/api/jornada/${token}/verify`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ value: verifyValue }),
    })
    setVerifying(false)
    if (!res.ok) { const j = await res.json(); setVerifyErr(j.error || 'Não foi possível verificar.'); return }
    loadInfo()
  }

  async function acceptConsent() {
    setAccepting(true)
    await fetch(`/api/jornada/${token}/consent`, { method: 'POST' })
    setAccepting(false)
    loadInfo()
  }

  if (loading) return <Shell><p style={{ color:C.muted, textAlign:'center', marginTop:60 }}>Carregando...</p></Shell>

  if (!info) return (
    <Shell>
      <div style={{ textAlign:'center', marginTop:60 }}>
        <div style={{ fontSize:40, marginBottom:12 }}>🔒</div>
        <p style={{ color:C.dark, fontWeight:600 }}>Link indisponível</p>
        <p style={{ color:C.muted, fontSize:13, marginTop:6 }}>Peça um novo link ao seu profissional.</p>
      </div>
    </Shell>
  )

  if (info.needsVerification) {
    return (
      <Shell>
        <div style={{ textAlign:'center', marginBottom:28 }}>
          <div style={{ fontSize:38, marginBottom:10 }}>👋</div>
          <h1 style={{ fontSize:20, fontWeight:700, color:C.dark, margin:'0 0 6px' }}>Olá! Bem-vindo(a) à sua Jornada</h1>
          <p style={{ fontSize:13, color:C.muted }}>com {info.professionalName}</p>
        </div>
        <Card>
          <p style={{ fontSize:13, color:C.dark, marginBottom:14 }}>
            Para sua segurança, confirme {info.verificationMethod === 'birth_date' ? 'sua data de nascimento' : 'os últimos 4 dígitos do seu telefone'}:
          </p>
          <input value={verifyValue} onChange={e => setVerifyValue(e.target.value)}
            type={info.verificationMethod === 'birth_date' ? 'date' : 'text'}
            placeholder={info.verificationMethod === 'birth_date' ? undefined : '0000'}
            style={inputStyle}/>
          {verifyErr && <p style={{ color:'#dc2626', fontSize:12, marginTop:8 }}>{verifyErr}</p>}
          <button onClick={doVerify} disabled={verifying || !verifyValue} style={btnStyle(verifying || !verifyValue)}>
            {verifying ? 'Verificando...' : 'Continuar'}
          </button>
        </Card>
      </Shell>
    )
  }

  if (!info.consentAccepted) {
    return (
      <Shell>
        <div style={{ textAlign:'center', marginBottom:20 }}>
          <div style={{ fontSize:38, marginBottom:10 }}>📋</div>
          <h1 style={{ fontSize:20, fontWeight:700, color:C.dark, margin:0 }}>Antes de começar</h1>
        </div>
        <Card>
          <p style={{ fontSize:13, color:C.dark, lineHeight:1.6, marginBottom:14 }}>
            Esta é a sua Jornada: um espaço privado para registrar atividades, fotos e metas combinadas com {info.professionalName},
            para que seu acompanhamento continue também entre as consultas.
          </p>
          <p style={{ fontSize:12, color:C.muted, lineHeight:1.6, marginBottom:14 }}>
            Seus registros e fotos ficam visíveis apenas para você e para seu profissional. Você pode pedir a revogação deste link
            a qualquer momento. Ao continuar, você concorda com o uso dos seus dados para esse acompanhamento, conforme a LGPD.
          </p>
          <button onClick={acceptConsent} disabled={accepting} style={btnStyle(accepting)}>
            {accepting ? 'Confirmando...' : 'Concordo e quero continuar'}
          </button>
        </Card>
      </Shell>
    )
  }

  if (activeForm) {
    return <ActivityForm token={token} activityKey={activeForm} onDone={() => { setActiveForm(null); loadInfo() }} onBack={() => setActiveForm(null)}/>
  }

  return (
    <Shell>
      <div style={{ marginBottom:20 }}>
        <p style={{ fontSize:13, color:C.muted, margin:0 }}>Sua Jornada com</p>
        <h1 style={{ fontSize:22, fontWeight:700, color:C.dark, margin:0 }}>{info.professionalName}</h1>
      </div>

      <p style={{ fontSize:13, fontWeight:600, color:C.dark, marginBottom:10 }}>O que você quer registrar hoje?</p>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:24 }}>
        {(info.activityTypes || []).map(a => {
          const def = ACTIVITY_DEFS[a.type_key as JourneyActivityKey]
          return (
            <button key={a.id} onClick={() => setActiveForm(a.type_key as JourneyActivityKey)} style={activityBtnStyle}>
              <span style={{ fontSize:26 }}>{def?.icon}</span>
              <span style={{ fontSize:12, fontWeight:600, color:C.dark }}>{def?.label || a.label}</span>
            </button>
          )
        })}
      </div>

      {!!summary?.goals?.length && (
        <Section title="Suas metas e desafios">
          {summary.goals.map(g => (
            <div key={g.id} style={{ fontSize:13, color:C.dark, padding:'8px 0', borderBottom:`1px solid ${C.nude}` }}>{g.kind === 'goal' ? '🎯' : '🏅'} {g.title}</div>
          ))}
        </Section>
      )}

      {info.gamificationEnabled && !!summary?.achievements?.length && (
        <Section title="Suas conquistas">
          <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
            {summary.achievements.map(a => (
              <span key={a.id} style={{ padding:'6px 12px', borderRadius:100, background:C.sageL, color:C.sage, fontSize:12, fontWeight:600 }}>{a.icon} {a.label}</span>
            ))}
          </div>
        </Section>
      )}

      {!!summary?.entries?.length && (
        <Section title="Seus últimos registros">
          {summary.entries.slice(0, 8).map(e => {
            const def = ACTIVITY_DEFS[e.type_key as JourneyActivityKey]
            return <div key={e.id} style={{ fontSize:12, color:C.muted, padding:'6px 0' }}>{def?.icon} {def?.label} · {e.entry_date}</div>
          })}
        </Section>
      )}
    </Shell>
  )
}

function ActivityForm({ token, activityKey, onDone, onBack }: { token: string, activityKey: JourneyActivityKey, onDone: () => void, onBack: () => void }) {
  const def = ACTIVITY_DEFS[activityKey]
  const [values, setValues] = useState<Record<string, string>>({})
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  async function submit() {
    setSaving(true); setErr('')
    const data: Record<string, unknown> = {}
    for (const f of def.fields) {
      if (f.type === 'photo') continue
      if (f.type === 'number') data[f.key] = values[f.key] ? Number(values[f.key]) : null
      else if (f.type === 'boolean') data[f.key] = values[f.key] === 'true'
      else data[f.key] = values[f.key] || null
    }
    const res = await fetch(`/api/jornada/${token}/entries`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type_key: activityKey, data }),
    })
    const json = await res.json()
    if (!res.ok) { setErr(json.error || 'Erro ao salvar.'); setSaving(false); return }

    if (photoFile) {
      const body = new FormData()
      body.append('file', photoFile)
      body.append('entry_id', json.entry.id)
      const pr = await fetch(`/api/jornada/${token}/photos`, { method: 'POST', body })
      if (!pr.ok) { const pj = await pr.json(); setErr(pj.error || 'Registro salvo, mas a foto falhou.'); setSaving(false); return }
    }
    setSaving(false)
    onDone()
  }

  return (
    <Shell>
      <button onClick={onBack} style={{ background:'none', border:'none', color:C.muted, fontSize:13, cursor:'pointer', marginBottom:16, padding:0 }}>← Voltar</button>
      <h1 style={{ fontSize:20, fontWeight:700, color:C.dark, margin:'0 0 16px' }}>{def.icon} {def.label}</h1>
      <Card>
        {def.fields.map(f => (
          <div key={f.key} style={{ marginBottom:14 }}>
            <label style={{ display:'block', fontSize:12, fontWeight:600, color:C.dark, marginBottom:6 }}>{f.label}</label>
            {f.type === 'textarea' && <textarea rows={3} value={values[f.key]||''} onChange={e => setValues({ ...values, [f.key]: e.target.value })} style={inputStyle}/>}
            {f.type === 'number' && <input type="number" value={values[f.key]||''} onChange={e => setValues({ ...values, [f.key]: e.target.value })} style={inputStyle}/>}
            {f.type === 'text' && <input value={values[f.key]||''} onChange={e => setValues({ ...values, [f.key]: e.target.value })} style={inputStyle}/>}
            {f.type === 'boolean' && (
              <div style={{ display:'flex', gap:10 }}>
                <button onClick={() => setValues({ ...values, [f.key]: 'true' })} style={{ ...activityBtnStyle, flex:1, padding:'10px', background: values[f.key]==='true' ? C.sageL : '#fff' }}>Sim</button>
                <button onClick={() => setValues({ ...values, [f.key]: 'false' })} style={{ ...activityBtnStyle, flex:1, padding:'10px', background: values[f.key]==='false' ? C.sageL : '#fff' }}>Não</button>
              </div>
            )}
            {f.type === 'photo' && (
              <input type="file" accept="image/*" capture="environment" onChange={e => setPhotoFile(e.target.files?.[0] || null)} style={{ fontSize:12 }}/>
            )}
          </div>
        ))}
        {err && <p style={{ color:'#dc2626', fontSize:12, marginBottom:10 }}>{err}</p>}
        <button onClick={submit} disabled={saving} style={btnStyle(saving)}>{saving ? 'Salvando...' : 'Salvar registro'}</button>
      </Card>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight:'100vh', background:C.bg, fontFamily:"'DM Sans', system-ui, sans-serif", padding:'32px 20px 60px' }}>
      <div style={{ maxWidth:420, margin:'0 auto' }}>{children}</div>
    </div>
  )
}
function Card({ children }: { children: React.ReactNode }) {
  return <div style={{ background:C.card, borderRadius:20, padding:22, boxShadow:'0 2px 16px rgba(44,53,48,0.08)' }}>{children}</div>
}
function Section({ title, children }: { title: string, children: React.ReactNode }) {
  return (
    <div style={{ marginBottom:20 }}>
      <p style={{ fontSize:13, fontWeight:700, color:C.dark, marginBottom:8 }}>{title}</p>
      <div style={{ background:C.card, borderRadius:16, padding:16, boxShadow:'0 2px 16px rgba(44,53,48,0.06)' }}>{children}</div>
    </div>
  )
}

const inputStyle: React.CSSProperties = { width:'100%', padding:'12px 14px', fontSize:14, border:`1.5px solid ${C.nude}`, borderRadius:12, outline:'none', fontFamily:'inherit', boxSizing:'border-box' }
const activityBtnStyle: React.CSSProperties = { display:'flex', flexDirection:'column', alignItems:'center', gap:6, padding:'18px 10px', borderRadius:16, border:`1.5px solid ${C.nude}`, background:'#fff', cursor:'pointer' }
const btnStyle = (disabled: boolean): React.CSSProperties => ({ width:'100%', marginTop:6, padding:'13px', borderRadius:14, border:'none', background: disabled ? C.muted : C.sage, color:'#fff', fontWeight:700, fontSize:14, cursor: disabled ? 'not-allowed' : 'pointer' })
