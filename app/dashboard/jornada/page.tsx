'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase, getUserSafe, Journey, Patient, AccountEntitlements, AccountUsage } from '@/lib/supabase'
import { T, GlobalStyles, Btn, Badge } from '@/lib/ds'
import { panelForProfession } from '@/lib/panels'
import { ArrowLeft, Sparkles, Users, Apple, Dumbbell, BookOpen } from 'lucide-react'

type Row = Journey & { patient?: Patient }

export default function JornadaList() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState<Row[]>([])
  const [ent, setEnt] = useState<AccountEntitlements | null>(null)
  const [usage, setUsage] = useState<AccountUsage | null>(null)
  const [planPremium, setPlanPremium] = useState(false)
  const [isNutri, setIsNutri] = useState(false)
  const [isPersonal, setIsPersonal] = useState(false)
  const [isFisio, setIsFisio] = useState(false)
  const [isFono, setIsFono] = useState(false)
  const [isTO, setIsTO] = useState(false)

  const load = useCallback(async () => {
    const { user } = await getUserSafe()
    if (!user) { router.push('/login'); return }

    const [{ data: prof }, { data: journeys }, { data: entitlements }, { data: usageRow }] = await Promise.all([
      supabase.from('profiles').select('plan, plan_active, profession').eq('id', user.id).single(),
      supabase.from('journeys').select('*, patients(*)').eq('professional_id', user.id).order('created_at', { ascending: false }),
      supabase.from('account_entitlements').select('*').eq('professional_id', user.id).single(),
      supabase.from('account_usage').select('*').eq('professional_id', user.id).single(),
    ])
    setPlanPremium(!!(prof?.plan === 'premium' && prof?.plan_active))
    const panel = panelForProfession(prof?.profession)
    setIsNutri(panel === 'nutricao')
    setIsPersonal(panel === 'personal')
    setIsFisio(panel === 'fisioterapia')
    setIsFono(panel === 'fonoaudiologia')
    setIsTO(panel === 'terapia_ocupacional')
    setRows(((journeys || []) as (Journey & { patients?: Patient })[]).map(j => ({ ...j, patient: j.patients })))
    setEnt(entitlements as AccountEntitlements | null)
    setUsage(usageRow as AccountUsage | null)
    setLoading(false)
  }, [router])

  useEffect(() => { load() }, [load])

  if (loading) return <div style={{ minHeight:'100vh', background:T.off }} />

  if (!planPremium) return (
    <div style={{ minHeight:'100vh', background:T.off, fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <div style={{ background:T.white, borderBottom:`1px solid ${T.nude}`, padding:'0 24px' }}>
        <div style={{ maxWidth:1080, margin:'0 auto', height:60, display:'flex', alignItems:'center', gap:16 }}>
          <Link href="/dashboard" style={{ display:'flex', alignItems:'center', gap:6, fontSize:13, color:T.muted, textDecoration:'none', fontWeight:500 }}><ArrowLeft size={15}/> Dashboard</Link>
        </div>
      </div>
      <div style={{ maxWidth:480, margin:'80px auto', padding:'0 24px', textAlign:'center' }}>
        <Sparkles size={36} color={T.sage} style={{ marginBottom:16 }}/>
        <h1 style={{ fontFamily:T.fontSerif, fontSize:26, color:T.dark, margin:'0 0 10px' }}>Organiza+ Jornada</h1>
        <p style={{ fontSize:14, color:T.muted, marginBottom:24, lineHeight:1.6 }}>
          Acompanhe seus pacientes também entre as consultas: diários, fotos, metas, desafios e conquistas — tudo configurável por você.
          Disponível no plano Jornada.
        </p>
        <Link href="/planos" style={{ display:'inline-block', padding:'13px 28px', background:T.dark, color:T.cream, borderRadius:T.r12, fontSize:14, fontWeight:700, textDecoration:'none' }}>Ver plano Jornada →</Link>
      </div>
    </div>
  )

  const pct = ent && usage ? Math.min(100, Math.round((usage.active_journeys / ent.journey_patient_limit) * 100)) : 0
  const atLimit = !!(ent && usage && usage.active_journeys >= ent.journey_patient_limit)

  return (
    <div style={{ minHeight:'100vh', background:T.off, fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <div style={{ background:T.white, borderBottom:`1px solid ${T.nude}`, padding:'0 24px', position:'sticky', top:0, zIndex:10 }}>
        <div style={{ maxWidth:1080, margin:'0 auto', height:60, display:'flex', alignItems:'center', gap:16 }}>
          <Link href="/dashboard" style={{ display:'flex', alignItems:'center', gap:6, fontSize:13, color:T.muted, textDecoration:'none', fontWeight:500 }}><ArrowLeft size={15}/> Dashboard</Link>
          <span style={{ color:T.nude }}>|</span>
          <span style={{ fontSize:13, color:T.muted }}>Jornada</span>
        </div>
      </div>

      <div style={{ maxWidth:860, margin:'0 auto', padding:'32px 24px 64px' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:12, flexWrap:'wrap' }}>
          <div>
            <h1 style={{ fontFamily:T.fontSerif, fontSize:32, color:T.dark, margin:'0 0 4px' }}>Organiza+ Jornada</h1>
            <p style={{ fontSize:14, color:T.muted, marginBottom:20 }}>Pacientes com acompanhamento ativo entre consultas.</p>
          </div>
          {isNutri && (
            <Link href="/dashboard/jornada/alimentos" style={{ textDecoration:'none' }}>
              <Btn size="sm" variant="outline" icon={<Apple size={14}/>}>Biblioteca de alimentos</Btn>
            </Link>
          )}
          {(isPersonal || isFisio) && (
            <Link href="/dashboard/jornada/exercicios" style={{ textDecoration:'none' }}>
              <Btn size="sm" variant="outline" icon={<Dumbbell size={14}/>}>Biblioteca de exercícios</Btn>
            </Link>
          )}
          {(isFono || isTO) && (
            <Link href="/dashboard/jornada/atividades" style={{ textDecoration:'none' }}>
              <Btn size="sm" variant="outline" icon={<BookOpen size={14}/>}>Biblioteca de atividades</Btn>
            </Link>
          )}
        </div>

        {ent && usage && (
          <div style={{ background:T.white, borderRadius:T.r16, boxShadow:T.shadowCard, padding:'16px 20px', marginBottom:24, display:'flex', alignItems:'center', gap:16, flexWrap:'wrap' }}>
            <div style={{ flex:1, minWidth:200 }}>
              <div style={{ display:'flex', justifyContent:'space-between', fontSize:12, color:T.muted, marginBottom:6 }}>
                <span>Jornadas ativas</span><span>{usage.active_journeys} / {ent.journey_patient_limit}</span>
              </div>
              <div style={{ height:8, borderRadius:4, background:T.nude, overflow:'hidden' }}>
                <div style={{ height:'100%', width:`${pct}%`, background: pct>=100 ? T.red : pct>=80 ? T.amber : T.sage, transition:'width .3s' }}/>
              </div>
            </div>
            {pct >= 80 && (
              <Link href="/dashboard/jornada/complementos" style={{ fontSize:12, fontWeight:700, color:T.sage, textDecoration:'none' }}>
                Ampliar capacidade →
              </Link>
            )}
          </div>
        )}

        {!rows.length ? (
          <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, padding:64, textAlign:'center', color:T.muted }}>
            <Users size={32} style={{ marginBottom:12, opacity:0.4 }}/>
            <p style={{ marginBottom:16 }}>Nenhuma Jornada criada ainda.</p>
            <Link href="/dashboard/pacientes" style={{ fontSize:13, color:T.sage, fontWeight:700, textDecoration:'none' }}>Ir para Pacientes e criar a primeira →</Link>
          </div>
        ) : (
          <div style={{ background:T.white, borderRadius:T.r20, boxShadow:T.shadowCard, overflow:'hidden' }}>
            {rows.map(r => (
              <Link key={r.id} href={`/dashboard/jornada/${r.id}`} style={{ display:'flex', alignItems:'center', gap:14, padding:'16px 20px', borderBottom:`1px solid ${T.nude}`, textDecoration:'none' }}>
                <div style={{ width:40, height:40, borderRadius:'50%', background:T.sageG, display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, color:T.sage, fontSize:15 }}>
                  {(r.patient?.name || '?').charAt(0).toUpperCase()}
                </div>
                <div style={{ flex:1 }}>
                  <p style={{ fontWeight:600, fontSize:14, color:T.dark, margin:0 }}>{r.patient?.name}</p>
                  <p style={{ fontSize:12, color:T.muted, margin:0 }}>{r.profession_template}</p>
                </div>
                <Badge color={r.status === 'active' ? 'green' : 'amber'}>{r.status === 'active' ? 'Ativa' : 'Arquivada'}</Badge>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
