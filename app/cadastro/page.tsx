'use client'
import { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase, getUserSafe, withTimeout } from '@/lib/supabase'
import { T, GlobalStyles } from '@/lib/ds'

const PROFESSIONS = [
  'Psicólogo(a)','Psicopedagogo(a)','Psiquiatra','Nutricionista','Médico(a) Nutrólogo(a)','Fisioterapeuta','Quiropraxista','Osteopata','Instrutor(a) de Pilates','Massoterapeuta','Fonoaudiólogo(a)','Terapeuta Ocupacional','Médico(a)','Enfermeiro(a)',
  'Dentista','Médico(a) Veterinário(a)','Esteticista','Terapeuta','Terapeuta Integrativo(a)','Acupunturista','Coach','Educador Físico','Personal Trainer','Outro',
]

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

type FIProps = {
  label: string
  type?: string
  value: string
  set: (v: string) => void
  placeholder?: string
  auto?: string
  err?: string
  hint?: string
  autoFocus?: boolean
}
function FI({ label, type='text', value, set, placeholder, auto, err, hint, autoFocus }: FIProps) {
  const [f, setF] = useState(false)
  return (
    <div style={{ marginBottom:14 }}>
      <label style={{ display:'block', fontSize:13, fontWeight:600, color:T.dark, marginBottom:6 }}>{label}</label>
      <input type={type} value={value} onChange={e=>set(e.target.value)} placeholder={placeholder}
        autoComplete={auto} autoFocus={autoFocus}
        style={{ width:'100%', padding:'12px 16px', fontSize:14, color:T.dark, background:T.off, border:`2px solid ${err?T.red:f?T.sage:T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, transition:'border-color 0.2s' }}
        onFocus={()=>setF(true)} onBlur={()=>setF(false)}/>
      {err  && <p style={{ fontSize:11, color:T.red,   marginTop:5 }}>⚠ {err}</p>}
      {hint && !err && <p style={{ fontSize:11, color:T.muted, marginTop:5 }}>{hint}</p>}
    </div>
  )
}

function CadastroForm() {
  const router  = useRouter()
  const params  = useSearchParams()
  const plano   = params.get('plano') || 'basic'

  const [mounted,  setMounted]  = useState(false)
  const [checking, setChecking] = useState(true)
  const [step,     setStep]     = useState<1|2>(1)
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState('')
  const [showPw,   setShowPw]   = useState(false)
  const [emailTaken, setEmailTaken] = useState(false)
  // Set whenever this page is reached by an already-authenticated user whose
  // account exists but onboarding isn't finished — via the onboarding
  // "Voltar" button, the browser/Android back gesture, or a direct URL hit.
  // Submitting must then update the existing profile, never call signup
  // again (that would either fail as "already registered" or, worse, create
  // a second account).
  const [editingProfileId, setEditingProfileId] = useState('')

  const [name,     setName]     = useState('')
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [profession,   setProfession]   = useState('')
  const [customProf,   setCustomProf]   = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)

  const [nameErr,  setNameErr]  = useState('')
  const [emailErr, setEmailErr] = useState('')
  const [pwErr,    setPwErr]    = useState('')

  useEffect(() => {
    setMounted(true)
    ;(async () => {
      try {
        const { user } = await getUserSafe()
        if (!user) { setChecking(false); return }
        const { data: p } = await withTimeout(
          supabase.from('profiles').select('onboarding_done, name, profession').eq('id', user.id).single()
        )
        if (!p) { setChecking(false); return }
        if (!p.onboarding_done) {
          // Account already exists but onboarding isn't finished: never
          // bounce this user forward, however they landed here (our own
          // "Voltar" button, a back gesture, or a direct URL hit) — show
          // their data prefilled and editable instead of the fresh signup
          // form, so nothing gets resubmitted and nothing is lost.
          setEditingProfileId(user.id)
          setName(p.name || '')
          if (p.profession && !PROFESSIONS.includes(p.profession)) {
            setProfession('Outro'); setCustomProf(p.profession)
          } else {
            setProfession(p.profession || '')
          }
          setAcceptedTerms(true)
          setStep(2)
          setChecking(false)
          return
        }
        // Onboarding already finished: nothing to do on /cadastro.
        void router.push('/dashboard')
      } catch {
        setChecking(false)
      }
    })()
  }, [router])

  function validateStep1() {
    let ok = true
    setNameErr(''); setEmailErr(''); setPwErr('')
    if (!name.trim() || name.trim().length < 2) { setNameErr('Nome precisa ter ao menos 2 caracteres.'); ok=false }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setEmailErr('E-mail inválido.'); ok=false }
    if (password.length < 6) { setPwErr('Senha precisa ter ao menos 6 caracteres.'); ok=false }
    return ok
  }

  function handleStep1(e: React.FormEvent) {
    e.preventDefault()
    if (!validateStep1()) return
    setError(''); setStep(2)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const finalProf = profession === 'Outro' ? (customProf.trim() || 'Outro') : profession
    if (!finalProf) { setError('Selecione ou informe sua profissão.'); return }
    setError(''); setEmailTaken(false); setLoading(true)

    if (editingProfileId) {
      // Account already exists (we got here via the onboarding back button,
      // a back gesture, or a direct URL hit): update the profile in place,
      // never call signup again.
      if (!name.trim()) { setLoading(false); setError('Informe seu nome.'); return }
      const { error: updErr } = await supabase.from('profiles').update({ name: name.trim(), profession: finalProf }).eq('id', editingProfileId)
      setLoading(false)
      if (updErr) { setError(`Erro ao salvar: ${updErr.message}`); return }
      router.push('/onboarding')
      return
    }

    const payload = {
      email: email.trim(),
      password,
      name: name.trim(),
      profession: finalProf,
      plan: plano,
    }
    console.log('[Cadastro] Payload enviado:', { ...payload, password: '***' })
    console.log('[Cadastro] URL da Edge Function:', `${SUPABASE_URL}/functions/v1/signup`)

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // The Supabase Edge Functions gateway rejects requests missing
          // this header before they reach the function — even when the
          // function itself has verify_jwt disabled — and that rejection
          // comes back without CORS headers, which the browser surfaces as
          // an opaque "Failed to fetch" instead of a real error status.
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify(payload),
      })

      console.log('[Cadastro] HTTP status:', res.status, res.statusText)

      let data: { error?: string; session?: { access_token: string; refresh_token: string } } = {}
      try {
        data = await res.json()
        console.log('[Cadastro] Resposta da Edge Function:', data)
      } catch (jsonErr) {
        console.error('[Cadastro] Falha ao parsear resposta JSON:', jsonErr)
        setError(`Resposta inválida do servidor (status ${res.status}).`)
        setLoading(false)
        return
      }

      if (!res.ok || data.error) {
        const msg = data.error || `Erro HTTP ${res.status}`
        console.error('[Cadastro] Erro da Edge Function:', msg)
        if (msg.includes('already registered') || msg.includes('already exists') || msg.includes('already been registered')) {
          setError('Este e-mail já está cadastrado.')
          setEmailTaken(true)
        } else if (msg.toLowerCase().includes('password')) {
          setError('Senha muito fraca. Use ao menos 6 caracteres.')
        } else if (msg.toLowerCase().includes('valid email') || msg.toLowerCase().includes('invalid email')) {
          setError('E-mail inválido. Verifique e tente novamente.')
        } else {
          setError(`Erro: ${msg}`)
        }
        setLoading(false)
        return
      }

      console.log('[Cadastro] Conta criada. Configurando sessão...')

      if (data.session) {
        const { error: sessionErr } = await supabase.auth.setSession({
          access_token:  data.session.access_token,
          refresh_token: data.session.refresh_token,
        })
        if (sessionErr) {
          console.error('[Cadastro] Erro ao configurar sessão:', sessionErr)
          setError(`Conta criada mas falha ao iniciar sessão: ${sessionErr.message}`)
          setLoading(false)
          return
        }
      }

      console.log('[Cadastro] Sucesso! Redirecionando para /onboarding')
      router.push('/onboarding')

    } catch (err) {
      console.error('[Cadastro] Erro de rede/inesperado:', err)
      const detail = err instanceof Error ? err.message : String(err)
      setError(`Erro de conexão: ${detail}`)
      setLoading(false)
    }
  }

  if (checking) return (
    <div style={{ minHeight:'100vh', background:T.off, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <div style={{ textAlign:'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-square-dark.png" alt="Organiza+" style={{ height:48, width:'auto', marginBottom:12 }}/>
        <div style={{ width:24, height:24, border:`3px solid ${T.sageP}`, borderTopColor:T.sage, borderRadius:'50%', animation:'spin 0.7s linear infinite', margin:'0 auto' }}/>
      </div>
    </div>
  )

  return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', padding:'24px 16px', fontFamily:T.fontSans, background:`radial-gradient(ellipse 80% 60% at 50% -10%, rgba(122,158,135,0.13) 0%, transparent 60%), ${T.off}`, opacity:mounted?1:0, transition:'opacity 0.4s' }}>
      <GlobalStyles/>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}} input::placeholder{color:#8A9690}`}</style>
      <div style={{ width:'100%', maxWidth:460 }}>

        <Link href="/" style={{ display:'inline-flex', alignItems:'center', gap:6, fontSize:13, color:T.muted, textDecoration:'none', marginBottom:24 }}
          onMouseEnter={e=>e.currentTarget.style.color=T.dark} onMouseLeave={e=>e.currentTarget.style.color=T.muted}>
          ← Voltar ao início
        </Link>

        {/* Progress bar */}
        <div style={{ marginBottom:24 }}>
          <div style={{ display:'flex', justifyContent:'space-between', marginBottom:7 }}>
            <span style={{ fontSize:12, fontWeight:600, color:T.muted }}>{step===1?'Dados de acesso':'Sua profissão'}</span>
            <span style={{ fontSize:12, fontWeight:700, color:T.sage }}>Passo {step} de 2</span>
          </div>
          <div style={{ height:4, background:T.nude, borderRadius:4, overflow:'hidden' }}>
            <div style={{ height:'100%', background:T.sage, width:step===1?'50%':'100%', borderRadius:4, transition:'width 0.4s ease' }}/>
          </div>
        </div>

        <div style={{ background:T.white, borderRadius:T.r24, padding:'36px', boxShadow:`0 8px 40px rgba(44,53,48,0.10), 0 0 0 1px rgba(237,232,224,0.5)` }}>
          {/* Logo */}
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:22 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-square-dark.png" alt="Organiza+" style={{ height:44, width:'auto' }}/>
            <span style={{ background:T.sageG, color:T.sage, fontSize:11, fontWeight:700, padding:'3px 10px', borderRadius:T.r100, border:`1px solid ${T.sageP}` }}>
              {plano==='premium'?'💎 Premium':'🌿 Basic'}
            </span>
          </div>

          <h1 style={{ fontFamily:T.fontSerif, fontSize:24, color:T.dark, margin:'0 0 4px' }}>
            {editingProfileId ? 'Confira seus dados' : step===1 ? 'Crie sua conta' : 'Sua profissão'}
          </h1>
          <p style={{ fontSize:14, color:T.muted, margin:'0 0 24px' }}>
            {editingProfileId ? 'Corrija o que precisar antes de continuar o cadastro.' : step===1 ? 'Preencha seus dados de acesso.' : 'Selecione ou informe sua área de atuação.'}
          </p>

          {error && (
            <div style={{ background:T.redL, border:`1px solid ${T.redB}`, color:T.red, fontSize:13, fontWeight:500, padding:'12px 14px', borderRadius:T.r12, marginBottom:18, display:'flex', flexDirection:'column', gap:8 }}>
              <span><span style={{ fontWeight:700 }}>⚠</span> {error}</span>
              {emailTaken && (
                <Link href="/login" style={{ alignSelf:'flex-start', color:T.dark, fontWeight:700, fontSize:13, textDecoration:'underline' }}>
                  Ir para o login →
                </Link>
              )}
            </div>
          )}

          {/* ── STEP 1 ── */}
          {step===1 && (
            <form onSubmit={handleStep1} noValidate>
              <FI label="Nome completo" value={name} set={setName} placeholder="Ex: Dra. Ana Beatriz Silva" auto="name" err={nameErr} autoFocus/>
              <FI label="E-mail" type="email" value={email} set={setEmail} placeholder="seu@email.com" auto="email" err={emailErr}/>
              <div style={{ marginBottom:20 }}>
                <label style={{ display:'block', fontSize:13, fontWeight:600, color:T.dark, marginBottom:6 }}>Senha</label>
                <div style={{ position:'relative' }}>
                  <input type={showPw?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres" autoComplete="new-password"
                    style={{ width:'100%', padding:'12px 44px 12px 16px', fontSize:14, color:T.dark, background:T.off, border:`2px solid ${pwErr?T.red:T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, transition:'border-color 0.2s' }}
                    onFocus={e=>{ if(!pwErr) e.target.style.borderColor=T.sage }}
                    onBlur={e=>{  if(!pwErr) e.target.style.borderColor=T.nude }}/>
                  <button type="button" onClick={()=>setShowPw(!showPw)} style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', background:'none', border:'none', cursor:'pointer', color:T.muted, fontSize:18, lineHeight:1 }}>
                    {showPw?'🙈':'👁️'}
                  </button>
                </div>
                {pwErr  && <p style={{ fontSize:11, color:T.red,   marginTop:5 }}>⚠ {pwErr}</p>}
                {!pwErr && <p style={{ fontSize:11, color:T.muted, marginTop:5 }}>Mínimo 6 caracteres</p>}
              </div>
              <button type="submit" disabled={!name||!email||!password}
                style={{ width:'100%', padding:'14px', fontSize:15, fontWeight:700, color:T.cream, background:T.dark, border:'none', borderRadius:T.r12, cursor:(!name||!email||!password)?'not-allowed':'pointer', fontFamily:T.fontSans, transition:'background 0.2s', opacity:(!name||!email||!password)?0.45:1 }}
                onMouseEnter={e=>{ if(name&&email&&password) e.currentTarget.style.background=T.sage }}
                onMouseLeave={e=>{ if(name&&email&&password) e.currentTarget.style.background=T.dark }}>
                Continuar →
              </button>
            </form>
          )}

          {/* ── STEP 2 ── */}
          {step===2 && (
            <form onSubmit={handleSubmit}>
              {editingProfileId && (
                <FI label="Nome completo *" value={name} set={setName} placeholder="Ex: Dra. Ana Beatriz Silva" autoFocus/>
              )}
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8, marginBottom:profession==='Outro'?12:18 }}>
                {PROFESSIONS.map(p=>(
                  <button key={p} type="button" onClick={()=>{setProfession(p);setCustomProf('');setError('')}}
                    style={{ padding:'10px 12px', borderRadius:T.r10, border:`2px solid ${profession===p?T.sage:T.nude}`, background:profession===p?T.sageG:T.off, color:profession===p?T.sage:T.mid, fontSize:13, fontWeight:600, cursor:'pointer', textAlign:'left', fontFamily:T.fontSans, transition:'all 0.15s' }}>
                    {p}
                  </button>
                ))}
              </div>

              {profession==='Outro' && (
                <FI label="Qual é a sua profissão? *" value={customProf} set={setCustomProf}
                  placeholder="Ex: Biomédico, Advogado, Fonoaudiólogo..." autoFocus/>
              )}

              <label style={{ display:'flex', alignItems:'flex-start', gap:9, marginBottom:18, marginTop:6, cursor:'pointer' }}>
                <input type="checkbox" checked={acceptedTerms} onChange={e=>setAcceptedTerms(e.target.checked)}
                  style={{ marginTop:2, width:16, height:16, accentColor:T.sage, cursor:'pointer', flexShrink:0 }}/>
                <span style={{ fontSize:12.5, color:T.muted, lineHeight:1.5 }}>
                  Li e aceito os{' '}
                  <a href="/termos" target="_blank" style={{ color:T.sage, fontWeight:600, textDecoration:'underline' }}>Termos de Uso</a>
                  {' '}e a{' '}
                  <a href="/privacidade" target="_blank" style={{ color:T.sage, fontWeight:600, textDecoration:'underline' }}>Política de Privacidade</a>
                  {' '}do Organiza+.
                </span>
              </label>

              <div style={{ display:'flex', gap:10, marginTop:4 }}>
                {!editingProfileId && (
                  <button type="button" onClick={()=>{setStep(1);setError('')}}
                    style={{ padding:'14px 20px', border:`2px solid ${T.nude}`, background:'transparent', color:T.dark, borderRadius:T.r12, fontSize:14, fontWeight:600, cursor:'pointer', fontFamily:T.fontSans, flexShrink:0, transition:'border-color 0.15s' }}
                    onMouseEnter={e=>e.currentTarget.style.borderColor=T.sage} onMouseLeave={e=>e.currentTarget.style.borderColor=T.nude}>
                    ←
                  </button>
                )}
                <button type="submit" disabled={loading||!profession||(profession==='Outro'&&!customProf.trim())||!acceptedTerms||(!!editingProfileId&&!name.trim())}
                  style={{ flex:1, padding:'14px', fontSize:15, fontWeight:700, color:T.cream, background:T.dark, border:'none', borderRadius:T.r12, cursor:(loading||!profession||(profession==='Outro'&&!customProf.trim())||!acceptedTerms||(!!editingProfileId&&!name.trim()))?'not-allowed':'pointer', fontFamily:T.fontSans, transition:'background 0.2s', opacity:(loading||!profession||(profession==='Outro'&&!customProf.trim())||!acceptedTerms||(!!editingProfileId&&!name.trim()))?0.45:1, display:'flex', alignItems:'center', justifyContent:'center', gap:8 }}
                  onMouseEnter={e=>{ if(!loading&&profession&&acceptedTerms) e.currentTarget.style.background=T.sage }}
                  onMouseLeave={e=>{ if(!loading&&profession&&acceptedTerms) e.currentTarget.style.background=T.dark }}>
                  {loading && <span style={{ width:16, height:16, border:`2px solid ${T.cream}`, borderTopColor:'transparent', borderRadius:'50%', animation:'spin 0.7s linear infinite', display:'inline-block', flexShrink:0 }}/>}
                  {loading ? 'Salvando...' : editingProfileId ? 'Continuar →' : 'Criar minha conta →'}
                </button>
              </div>
            </form>
          )}

          <div style={{ textAlign:'center', marginTop:24, paddingTop:24, borderTop:`1px solid ${T.nude}` }}>
            <p style={{ fontSize:14, color:T.muted, margin:0 }}>
              {editingProfileId ? (
                <>Quer entrar com outra conta?{' '}
                  <button type="button" onClick={async()=>{ await supabase.auth.signOut(); router.push('/login') }}
                    style={{ color:T.sage, fontWeight:700, background:'none', border:'none', padding:0, font:'inherit', cursor:'pointer', textDecoration:'none' }}>
                    Entrar
                  </button>
                </>
              ) : (
                <>Já tem conta?{' '}
                  <Link href="/login" style={{ color:T.sage, fontWeight:700, textDecoration:'none' }}>Entrar</Link>
                </>
              )}
            </p>
          </div>
        </div>
        <p style={{ textAlign:'center', fontSize:12, color:T.muted, marginTop:16 }}>🔒 Conexão segura · Dados protegidos</p>
      </div>
    </div>
  )
}

export default function Cadastro() {
  return (
    <Suspense fallback={
      <div style={{ minHeight:'100vh', background:'#F7F5F0', display:'flex', alignItems:'center', justifyContent:'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-square-dark.png" alt="Organiza+" style={{ height:44, width:'auto' }}/>
      </div>
    }>
      <CadastroForm/>
    </Suspense>
  )
}
