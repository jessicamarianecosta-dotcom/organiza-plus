'use client'
import { useState, useEffect, use, useRef } from 'react'
import { supabase, Profile, Availability, ScheduleBreak, Testimonial } from '@/lib/supabase'
import type { AgendaBlock } from '@/lib/ScheduleConfig'
import { T, GlobalStyles } from '@/lib/ds'
import { getTemplate } from '@/lib/templates'
import { THEMES } from '@/lib/palettes'
import { getFont } from '@/lib/fonts'
import { MapPin, Clock, Monitor, Heart, ArrowRight, Check, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { format, addDays, startOfDay } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import PremiumProfile from './Premium'
import { premiumVariant } from './premiumVariants'
import { DEMO_SLUG, demoAllowed, DEMO_PROFILE, DEMO_THEME, DEMO_AVAIL, DEMO_BREAKS } from './demoPsicologia'
import { DEMO_NUTRI_SLUG, DEMO_NUTRI_PROFILE, DEMO_NUTRI_THEME, DEMO_NUTRI_AVAIL, DEMO_NUTRI_BREAKS } from './demoNutricao'
import { DEMO_PERSONAL_SLUG, DEMO_PERSONAL_PROFILE, DEMO_PERSONAL_THEME, DEMO_PERSONAL_AVAIL, DEMO_PERSONAL_BREAKS } from './demoPersonal'
import { DEMO_FISIO_SLUG, DEMO_FISIO_PROFILE, DEMO_FISIO_THEME, DEMO_FISIO_AVAIL, DEMO_FISIO_BREAKS } from './demoFisio'
import { DEMO_FONO_SLUG, DEMO_FONO_PROFILE, DEMO_FONO_THEME, DEMO_FONO_AVAIL, DEMO_FONO_BREAKS } from './demoFono'
import { DEMO_INTEG_SLUG, DEMO_INTEG_PROFILE, DEMO_INTEG_THEME, DEMO_INTEG_AVAIL, DEMO_INTEG_BREAKS } from './demoIntegrativas'
import { DEMO_TO_SLUG, DEMO_TO_PROFILE, DEMO_TO_THEME, DEMO_TO_AVAIL, DEMO_TO_BREAKS } from './demoTO'
import { DEMO_VET_SLUG, DEMO_VET_PROFILE, DEMO_VET_THEME, DEMO_VET_AVAIL, DEMO_VET_BREAKS } from './demoVet'
import { DEMO_ODONTO_SLUG, DEMO_ODONTO_PROFILE, DEMO_ODONTO_THEME, DEMO_ODONTO_AVAIL, DEMO_ODONTO_BREAKS } from './demoOdonto'
import { DEMO_MED_SLUG, DEMO_MED_PROFILE, DEMO_MED_THEME, DEMO_MED_AVAIL, DEMO_MED_BREAKS } from './demoMedicina'
import { DEMO_EST_SLUG, DEMO_EST_PROFILE, DEMO_EST_THEME, DEMO_EST_AVAIL, DEMO_EST_BREAKS } from './demoEstetica'

// Páginas de exemplo (só nas prévias): dados fictícios, sem banco.
const DEMOS: Record<string, { profile: typeof DEMO_PROFILE; theme: typeof DEMO_THEME; avail: typeof DEMO_AVAIL; breaks: typeof DEMO_BREAKS }> = {
  [DEMO_SLUG]: { profile: DEMO_PROFILE, theme: DEMO_THEME, avail: DEMO_AVAIL, breaks: DEMO_BREAKS },
  [DEMO_NUTRI_SLUG]: { profile: DEMO_NUTRI_PROFILE, theme: DEMO_NUTRI_THEME, avail: DEMO_NUTRI_AVAIL, breaks: DEMO_NUTRI_BREAKS },
  [DEMO_PERSONAL_SLUG]: { profile: DEMO_PERSONAL_PROFILE, theme: DEMO_PERSONAL_THEME, avail: DEMO_PERSONAL_AVAIL, breaks: DEMO_PERSONAL_BREAKS },
  [DEMO_FISIO_SLUG]: { profile: DEMO_FISIO_PROFILE, theme: DEMO_FISIO_THEME, avail: DEMO_FISIO_AVAIL, breaks: DEMO_FISIO_BREAKS },
  [DEMO_FONO_SLUG]: { profile: DEMO_FONO_PROFILE, theme: DEMO_FONO_THEME, avail: DEMO_FONO_AVAIL, breaks: DEMO_FONO_BREAKS },
  [DEMO_INTEG_SLUG]: { profile: DEMO_INTEG_PROFILE, theme: DEMO_INTEG_THEME, avail: DEMO_INTEG_AVAIL, breaks: DEMO_INTEG_BREAKS },
  [DEMO_TO_SLUG]: { profile: DEMO_TO_PROFILE, theme: DEMO_TO_THEME, avail: DEMO_TO_AVAIL, breaks: DEMO_TO_BREAKS },
  [DEMO_VET_SLUG]: { profile: DEMO_VET_PROFILE, theme: DEMO_VET_THEME, avail: DEMO_VET_AVAIL, breaks: DEMO_VET_BREAKS },
  [DEMO_ODONTO_SLUG]: { profile: DEMO_ODONTO_PROFILE, theme: DEMO_ODONTO_THEME, avail: DEMO_ODONTO_AVAIL, breaks: DEMO_ODONTO_BREAKS },
  [DEMO_MED_SLUG]: { profile: DEMO_MED_PROFILE, theme: DEMO_MED_THEME, avail: DEMO_MED_AVAIL, breaks: DEMO_MED_BREAKS },
  [DEMO_EST_SLUG]: { profile: DEMO_EST_PROFILE, theme: DEMO_EST_THEME, avail: DEMO_EST_AVAIL, breaks: DEMO_EST_BREAKS },
}

// ── WhatsApp SVG icon ──────────────────────────────────────────────────────
function WppIcon({ size=20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={{ flexShrink:0 }}>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
    </svg>
  )
}

// ── Scroll-reveal wrapper: fades/slides a section in once it enters view ──
function Reveal({ children, delay=0 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect() } }, { threshold: 0.15 })
    obs.observe(el)
    return () => obs.disconnect()
  }, [])
  return (
    <div ref={ref} style={{ opacity: visible?1:0, transform: visible?'translateY(0)':'translateY(28px)', transition: `opacity 0.7s ease ${delay}ms, transform 0.7s ease ${delay}ms` }}>
      {children}
    </div>
  )
}

// ── Horizontal carousel with arrow navigation ──────────────────────────────
function Carousel({ children, itemWidth, primary }: { children: React.ReactNode; itemWidth: string; primary: string }) {
  const trackRef = useRef<HTMLDivElement>(null)
  function scrollBy(dir: 1|-1) {
    const el = trackRef.current; if (!el) return
    const card = el.querySelector<HTMLElement>(':scope > *')
    const step = card ? card.getBoundingClientRect().width + 18 : 300
    el.scrollBy({ left: dir * step, behavior: 'smooth' })
  }
  return (
    <div style={{ position:'relative' }}>
      <div ref={trackRef} style={{ display:'flex', gap:18, overflowX:'auto', paddingBottom:8, scrollSnapType:'x mandatory', scrollbarWidth:'none' }}>
        {Array.isArray(children) ? children.map((c, i) => (
          <div key={i} style={{ scrollSnapAlign:'start', flex:`0 0 ${itemWidth}` }}>{c}</div>
        )) : children}
      </div>
      {Array.isArray(children) && children.length > 1 && (
        <div style={{ display:'flex', justifyContent:'center', gap:10, marginTop:16 }}>
          <button type="button" onClick={()=>scrollBy(-1)} aria-label="Anterior"
            style={{ width:36, height:36, borderRadius:'50%', border:`1.5px solid ${primary}40`, background:'#fff', color:primary, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <ChevronLeft size={16}/>
          </button>
          <button type="button" onClick={()=>scrollBy(1)} aria-label="Próximo"
            style={{ width:36, height:36, borderRadius:'50%', border:`1.5px solid ${primary}40`, background:'#fff', color:primary, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <ChevronRight size={16}/>
          </button>
        </div>
      )}
    </div>
  )
}

// ── Single-slide testimonial quote slider (no boxed cards) ─────────────────
function TestimonialSlider({ items, th }: { items: Testimonial[]; th: any }) {
  const [i, setI] = useState(0)
  const n = items.length
  const t = items[i]
  const go = (d: 1|-1) => setI((p) => (p + d + n) % n)
  const initial = t.name.trim().charAt(0).toUpperCase() || '•'
  return (
    <div style={{ maxWidth:820, margin:'0 auto', position:'relative', background:th.glow, border:`1px solid ${th.pale}`, borderRadius:T.r24, padding:'clamp(36px,6vw,56px) clamp(24px,6vw,64px)', textAlign:'center', overflow:'hidden' }}>
      <div style={{ position:'absolute', top:-50, left:-50, width:160, height:160, borderRadius:'50%', background:`${th.primary}12`, pointerEvents:'none' }}/>
      <div style={{ position:'absolute', bottom:-60, right:-60, width:200, height:200, borderRadius:'50%', background:`${th.primary}10`, pointerEvents:'none' }}/>
      <div style={{ width:52, height:52, borderRadius:'50%', background:th.primary, color:'#fff', display:'flex', alignItems:'center', justifyContent:'center', fontFamily:T.fontSerif, fontSize:20, fontWeight:700, margin:'0 auto 18px', position:'relative', zIndex:1, boxShadow:`0 6px 18px ${th.primary}45` }}>
        {initial}
      </div>
      <p key={i} style={{ fontFamily:T.fontSerif, fontSize:'clamp(19px,3vw,27px)', lineHeight:1.5, color:T.dark, margin:'0 0 20px', fontStyle:'italic', position:'relative', zIndex:1, animation:'fadeIn 0.5s ease' }}>
        &ldquo;{t.text}&rdquo;
      </p>
      <div style={{ width:36, height:2, background:th.primary, margin:'0 auto 14px', opacity:0.6, position:'relative', zIndex:1 }}/>
      <p style={{ fontSize:14, color:th.primary, fontWeight:700, letterSpacing:0.3, margin:0, position:'relative', zIndex:1 }}>{t.name}</p>
      {n > 1 && (
        <div style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:18, marginTop:28, position:'relative', zIndex:1 }}>
          <button type="button" onClick={()=>go(-1)} aria-label="Depoimento anterior"
            style={{ width:38, height:38, borderRadius:'50%', border:`1.5px solid ${th.primary}40`, background:'transparent', color:th.primary, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <ChevronLeft size={16}/>
          </button>
          <div style={{ display:'flex', gap:7 }}>
            {items.map((_, idx) => (
              <button key={idx} type="button" aria-label={`Ir para depoimento ${idx+1}`} onClick={()=>setI(idx)}
                style={{ width:idx===i?18:7, height:7, borderRadius:4, border:'none', background:idx===i?th.primary:`${th.primary}30`, cursor:'pointer', transition:'all 0.25s ease', padding:0 }}/>
            ))}
          </div>
          <button type="button" onClick={()=>go(1)} aria-label="Próximo depoimento"
            style={{ width:38, height:38, borderRadius:'50%', border:`1.5px solid ${th.primary}40`, background:'transparent', color:th.primary, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <ChevronRight size={16}/>
          </button>
        </div>
      )}
    </div>
  )
}

// ── Lightbox overlay for enlarged gallery photos ────────────────────────────
function Lightbox({ src, onClose }: { src: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div onClick={onClose} style={{ position:'fixed', inset:0, background:'rgba(20,18,16,0.92)', zIndex:1000, display:'flex', alignItems:'center', justifyContent:'center', padding:24, cursor:'zoom-out', animation:'fadeIn 0.2s ease' }}>
      <button type="button" onClick={onClose} aria-label="Fechar"
        style={{ position:'absolute', top:20, right:20, width:40, height:40, borderRadius:'50%', border:'1.5px solid rgba(255,255,255,0.3)', background:'rgba(255,255,255,0.08)', color:'#fff', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center' }}>
        <X size={18}/>
      </button>
      <img src={src} alt="" onClick={(e)=>e.stopPropagation()} style={{ maxWidth:'92vw', maxHeight:'88vh', objectFit:'contain', borderRadius:8, boxShadow:'0 20px 60px rgba(0,0,0,0.5)' }}/>
    </div>
  )
}

// ── Slot generator ─────────────────────────────────────────────────────────
function genSlots(start:string, end:string, mins:number) {
  const slots: string[] = []
  let [h,m] = start.split(':').map(Number)
  const [eh,em] = end.split(':').map(Number)
  while (h < eh || (h===eh && m < em)) {
    slots.push(`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`)
    m += mins; if (m>=60) { h+=Math.floor(m/60); m=m%60 }
  }
  return slots
}

async function track(pid:string, type:string) {
  supabase.from('analytics_events').insert({ professional_id:pid, event_type:type, metadata:{} }).then(()=>{})
}

// ── Specialty icons ────────────────────────────────────────────────────────
const SPEC_ICONS: Record<string,string> = {
  'Clareamento':'✨','Bruxismo':'🌙',
  'Revitalização Facial':'💧','Acne':'🫧','Manchas':'☀️','Design de Sobrancelhas':'🪞','Skincare':'🧴','Hidratação':'💧',
  'Vacinação':'💉','Felinos':'🐱','Comportamento Animal':'🐕','Cirurgia':'🩹','Exóticos/Silvestres':'🦜','Nutrição Animal':'🥣', 'Oncologia':'🎗️','Oftalmologia':'👁️',
  'Hipertensão e Diabetes':'🩸','Saúde da Mulher':'🌷','Teleconsulta':'💻','Acompanhamento Clínico':'🩺',
  'Integração Sensorial':'🌈','Reabilitação Física':'🦾','Neurologia Infantil':'🧠','AVDs e Autonomia':'👕','Órteses e Adaptações':'🛠️','Inclusão Escolar':'🏫','TEA':'🧩','Reabilitação de Mão':'🖐️',
  'Auriculoterapia':'👂','Florais':'🌼','Reflexologia':'🦶','Acupuntura Sistêmica':'📍','Eletroacupuntura':'⚡','Ventosaterapia':'🫙','Moxabustão':'🔥','Acupuntura Estética':'✨',
  'Ansiedade':'🌿','Depressão':'💙','TCC':'🧠','Psicanálise':'📖',
  'Relacionamentos':'💑','Autoconhecimento':'🔍','TDAH':'✨','Trauma':'🌱',
  'Psicologia Infantil':'🌟','TOC':'🔄','Luto':'🕊️','Fobia':'🛡️','Fobias':'🛡️',
  'Síndrome do Pânico':'🌬️','Burnout':'🔋','Insônia':'🌙',
  'Autoestima':'💛','Bem-estar':'🌸','Inteligência Emocional':'💡',
  'Desenvolvimento Pessoal':'🌱','Equilíbrio Emocional':'⚖️','Motivação':'🔥',
  'Saúde Mental':'🧠','Prevenção':'🛡️','Qualidade de Vida':'🌟','Longevidade':'⏳',
  'Transtorno Bipolar':'🔵','Esquizofrenia':'🌀','Dependência Química':'🧪',
  'Transtorno de Personalidade':'🧬','Avaliação Diagnóstica':'📋',
  'Emagrecimento':'⚖️','Hipertrofia':'💪','Diabetes':'🩸','Vegano/Vegetariano':'🥗','Vegetariano/Vegano':'🥗',
  'Alimentação Esportiva':'🏃','Nutrição Funcional':'🥦','Saúde Intestinal':'🫁',
  'Gestação':'🤱','Oncológica':'🎗️','Infantil':'👶','Reeducação Alimentar':'🍽️',
  'Ortopedia':'🦴','Neurológica':'🧠','Pós-operatório':'🏥','Pilates':'🤸',
  'RPG':'🧘','Estética':'✨','Respiratória':'🫁','Pediatria':'👶',
  'Geriatria':'👴','Dor Crônica':'💊','Reabilitação':'🔄',
  'Coluna e Quiropraxia':'🦴',
  'Linguagem Infantil':'🧸','Atraso de Fala':'💬','Gagueira/Fluência':'🌊','Voz':'🎤','Motricidade Orofacial':'👄','Disfagia':'🥄','Audiologia':'👂','Alfabetização':'🔤','Transtornos de Aprendizagem':'📚','TEA/Comunicação Alternativa':'🧩','Terceira Idade':'🌼','Quiropraxia':'🦴','Osteopatia':'🤲','Esportiva':'🏃','Coluna':'🦴',
  'Prevenção de Lesões':'🛡️','Equilíbrio Postural':'⚖️',
  'Clínica Geral':'⚕️','Cardiologia':'❤️','Dermatologia':'🌸','Endocrinologia':'🧬',
  'Ginecologia':'🌺','Saúde Preventiva':'🛡️','Check-up':'📋','Doenças Crônicas':'💊',
  'Ortodontia':'🦷','Implante':'🔩','Endodontia':'🔬','Periodontia':'🌿',
  'Odontopediatria':'👶','Harmonização Facial':'✨','Prótese':'🦷',
  'Estética Dental':'💎','Saúde Bucal':'🦷','Sorriso Harmonioso':'😊',
  'Limpeza de Pele':'🫧','Facial':'🌸','Corporal':'💆','Drenagem':'🌊',
  'Massagem':'🤲','Microagulhamento':'💉','Depilação':'✨','Laser':'⚡',
  'Peeling':'🌟','Radiofrequência':'📡','Rejuvenescimento':'✨','Relaxamento':'😌',
  'Reiki':'✋','Acupuntura':'🪡','Constelação Familiar':'👨‍👩‍👧',
  'Hipnoterapia':'🌀','Aromaterapia':'🌺','Meditação':'🧘',
  'Barras de Access':'🤲','Thetahealing':'🌟','Terapia Holística':'🌿',
  'Equilíbrio Energético':'⚡','Espiritualidade':'🌙',
  'Life Coaching':'🎯','Executive Coaching':'💼','Carreira':'📈',
  'Financeiro':'💰','Liderança':'👑','Alta Performance':'⚡',
  'Propósito':'🌟','Mindset':'🧠','Propósito de Vida':'🌟','Tomada de Decisão':'🎲',
  'Personal Trainer':'💪','Musculação':'🏋️','Funcional':'⚡',
  'Cardio':'🏃','CrossFit':'🔥','Esportes':'⚽','Natação':'🏊',
  'Performance':'🏆','Condicionamento Físico':'🏅','Mobilidade':'🤸','Corrida':'👟','Saúde e Bem-estar':'💚',
  'Consultoria':'💼','Atendimento Personalizado':'🤝','Excelência':'⭐',
}

// ── Main component ─────────────────────────────────────────────────────────
export default function PublicProfile({ params }: { params: Promise<{slug:string}> }) {
  const { slug } = use(params)
  const bookRef  = useRef<HTMLDivElement>(null)

  const [profile, setProfile]   = useState<Profile|null>(null)
  const [avail, setAvail]       = useState<Availability[]>([])
  const [loading, setLoading]   = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [th, setTh]             = useState(THEMES.sage)
  const [tmpl, setTmpl]         = useState<ReturnType<typeof getTemplate>|null>(null)

  const [selDate, setSelDate]   = useState<string|null>(null)
  const [selTime, setSelTime]   = useState<string|null>(null)
  const [taken, setTaken]       = useState<string[]>([])
  const [agendaBlocks, setAgendaBlocks] = useState<AgendaBlock[]>([])
  const [schedBreaks, setSchedBreaks]   = useState<ScheduleBreak[]>([])
  const [step, setStep]         = useState<'pick'|'form'|'done'>('pick')
  const [selModality, setSelModality] = useState<'online'|'presencial'|null>(null)
  const [clientName, setCN]     = useState('')
  const [clientPhone, setCP]    = useState('')
  const [clientEmail, setCE]    = useState('')
  const [notes, setNotes]       = useState('')
  const [submitting, setSub]    = useState(false)
  const [bookError, setBookError] = useState('')
  const [scrolled, setScrolled] = useState(false)
  const [lightbox, setLightbox] = useState<string|null>(null)
  const [calView, setCalView]   = useState(() => {
    const n = new Date()
    return { year: n.getFullYear(), month: n.getMonth() }
  })

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 60)
    window.addEventListener('scroll', fn)
    return () => window.removeEventListener('scroll', fn)
  }, [])

  const [isDemo, setIsDemo] = useState(false)
  // Versão infantil da página: profiles.page_kids (Meu perfil) ou ?infantil=1 nas páginas de exemplo.
  const [kids, setKids] = useState(false)

  useEffect(() => {
    // Página de exemplo (só nas prévias): dados fictícios, sem banco.
    const demo = DEMOS[slug]
    if (demo && demoAllowed()) {
      const sp = new URLSearchParams(window.location.search)
      const q = sp.get('tema')
      setIsDemo(true); setProfile(demo.profile); setKids(sp.get('infantil') === '1')
      setTh(q && THEMES[q] ? THEMES[q] : demo.theme)
      setTmpl(getTemplate(demo.profile.profession)); setAvail(demo.avail); setSchedBreaks(demo.breaks)
      setLoading(false); return
    }
    // Public, unauthenticated page: read from the `public_profiles` view, which
    // only exposes non-sensitive columns at the database level (RLS on the base
    // `profiles` table now restricts SELECT to the owning row only, so a direct
    // anon query against `profiles` itself would return nothing).
    supabase.from('public_profiles').select(
      'id, name, slug, profession, bio, photo_url, whatsapp, city, state, specialties, online, in_person, crm_cro_crp, instagram, online_platform, online_price, presential_price, clinic_name, clinic_address, clinic_maps_link, theme_color, gallery_urls, intro_video_url, testimonials, font_style, hidden_sections'
    ).eq('slug', slug).single().then(({ data: p }) => {
      if (!p) { setNotFound(true); setLoading(false); return }
      // `p` only has the public columns selected above, not every Profile
      // field (email, plan, Stripe ids, ...) — this page never needs those.
      setProfile(p as Profile)
      const tc = p.theme_color
      if (tc && THEMES[tc]) setTh(THEMES[tc])
      setTmpl(getTemplate(p.profession || ''))
      // Lido à parte: se a coluna ainda não existir no banco, a página segue normal.
      supabase.from('public_profiles').select('page_kids').eq('slug', slug).maybeSingle()
        .then(({ data: k, error }) => { if (!error && k && (k as { page_kids?: boolean }).page_kids) setKids(true) })
      supabase.from('availability').select('*').eq('professional_id', p.id).eq('active', true).then(({ data }) => setAvail(data||[]))
      supabase.from('agenda_blocks').select('*').eq('professional_id', p.id).then(({ data }) => setAgendaBlocks((data||[]) as AgendaBlock[]))
      supabase.from('schedule_breaks').select('*').eq('professional_id', p.id).then(({ data }) => setSchedBreaks((data||[]) as ScheduleBreak[]))
      setLoading(false)
      track(p.id, 'page_view')
    })
  }, [slug])

  // Auto-set modality for single-modality profiles
  useEffect(() => {
    if (!profile) return
    if (profile.online && !profile.in_person) setSelModality('online')
    else if (!profile.online && profile.in_person) setSelModality('presencial')
  }, [profile])

  useEffect(() => {
    if (!profile || !selDate || isDemo) return
    supabase.from('appointments').select('appt_time')
      .eq('professional_id', profile.id).eq('appt_date', selDate)
      .in('status', ['pending','confirmed'])
      .then(({ data }) => setTaken((data||[]).map(a=>a.appt_time.slice(0,5))))
  }, [profile, selDate])

  function scrollToBook() {
    bookRef.current?.scrollIntoView({ behavior:'smooth', block:'start' })
  }

  const dayAvail = selDate ? avail.find(a=>a.day_of_week===new Date(selDate+'T12:00').getDay()) : null
  const rawSlots = dayAvail ? genSlots(dayAvail.start_time, dayAvail.end_time, dayAvail.slot_minutes) : []
  const selDow = selDate ? new Date(selDate+'T12:00').getDay() : -1
  const daySchedBreaks = schedBreaks.filter(b => b.weekday === selDow)
  // Remove slots inside agenda_blocks (one-off date blocks) and schedule_breaks (weekly recurring)
  const slots = selDate ? rawSlots.filter(s => {
    const [sh,sm] = s.split(':').map(Number)
    const slotMins = sh*60+sm
    if (agendaBlocks.some(b => {
      if (b.tipo !== 'horario' || b.data_inicial !== selDate) return false
      const [bh,bm] = (b.hora_inicio||'00:00').split(':').map(Number)
      const [eh,em] = (b.hora_fim||'23:59').split(':').map(Number)
      return slotMins >= bh*60+bm && slotMins < eh*60+em
    })) return false
    return !daySchedBreaks.some(b => {
      const [bh,bm] = b.start_time.split(':').map(Number)
      const [eh,em] = b.end_time.split(':').map(Number)
      return slotMins >= bh*60+bm && slotMins < eh*60+em
    })
  }) : rawSlots

  // Calendar month navigation — no upper limit, cannot go before current month
  const _now = new Date()
  const _curY = _now.getFullYear(), _curM = _now.getMonth()
  const canGoPrev = calView.year > _curY || calView.month > _curM
  const canGoNext = true
  function prevMonth() {
    if (!canGoPrev) return
    setCalView(v => v.month === 0 ? { year: v.year-1, month: 11 } : { year: v.year, month: v.month-1 })
  }
  function nextMonth() {
    setCalView(v => v.month === 11 ? { year: v.year+1, month: 0 } : { year: v.year, month: v.month+1 })
  }

  async function handleBook(e: React.FormEvent) {
    e.preventDefault()
    if (!profile||!selDate||!selTime) return
    setSub(true)
    setBookError('')

    const apptPrice = selModality === 'online' ? profile.online_price
      : selModality === 'presencial' ? profile.presential_price
      : null
    const fmtPrice = apptPrice ? `R$ ${apptPrice.toLocaleString('pt-BR',{minimumFractionDigits:2})}` : undefined
    const modalityLabel = selModality === 'online' ? 'Online' : selModality === 'presencial' ? 'Presencial' : undefined

    const { data: apptId, error } = await supabase.rpc('book_appointment', {
      p_professional_id: profile.id, p_client_name: clientName, p_client_phone: clientPhone,
      p_client_email: clientEmail || null, p_notes: notes || null,
      p_appt_date: selDate, p_appt_time: selTime + ':00',
      p_appointment_type: selModality,
      p_appointment_price: apptPrice,
    })
    if (error?.code === '23505') {
      // Someone else booked this exact slot first (DB-level conflict guard)
      setTaken(prev => [...prev, selTime])
      setSelTime(null)
      setBookError('Esse horário acabou de ser reservado por outra pessoa. Escolha outro horário.')
      setStep('pick')
      setSub(false)
      return
    }
    if (!error) {
      track(profile.id, 'booking_completed')

      // Notify professional + client about the new booking. The recipient
      // address is resolved server-side from appointment_id/professional_id
      // (never trusted from this request) — see app/api/email/route.ts.
      if (apptId) {
        // Liga o novo agendamento ao cadastro de paciente (cria se for a
        // primeira vez). Fire-and-forget: não bloqueia a confirmação da
        // reserva se falhar.
        fetch('/api/patients/link-appointment', { method:'POST', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({ appointment_id:apptId }) }).catch(()=>{})

        fetch('/api/email', { method:'POST', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({ type:'new_booking', appointment_id:apptId, professional_id:profile.id, client:clientName, phone:clientPhone, date:selDate, time:selTime, notes:notes||undefined, modality:modalityLabel, price:fmtPrice }) })

        if (clientEmail) {
          fetch('/api/email', { method:'POST', headers:{'Content-Type':'application/json'},
            body:JSON.stringify({ type:'booking_received', appointment_id:apptId, professional_id:profile.id, client:clientName, professional:profile.name, date:selDate, time:selTime, modality:modalityLabel, price:fmtPrice }) })
        }
      }

      setStep('done')
    } else if (error.message?.includes('LIMITE_BASIC_200')) {
      setBookError('Esse profissional atingiu o limite de agendamentos deste mês. Entre em contato diretamente pelo WhatsApp para verificar disponibilidade.')
    } else {
      setBookError('Não foi possível confirmar o agendamento. Tente novamente ou entre em contato pelo WhatsApp.')
    }
    setSub(false)
  }

  // ── Loading ──────────────────────────────────────────────────────────────
  if (loading) return (
    <div style={{ minHeight:'100vh', background:T.cream, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:T.fontSans }}>
      <GlobalStyles/>
      <div style={{ textAlign:'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-square-dark.png" alt="Organiza+" style={{ height:52, width:'auto', marginBottom:14 }}/>
        <div style={{ width:28, height:28, border:`3px solid ${T.sageP}`, borderTopColor:T.sage, borderRadius:'50%', animation:'spin 0.7s linear infinite', margin:'0 auto' }}/>
      </div>
    </div>
  )

  if (notFound) return (
    <div style={{ minHeight:'100vh', background:T.cream, display:'flex', alignItems:'center', justifyContent:'center', fontFamily:T.fontSans, textAlign:'center', padding:24 }}>
      <GlobalStyles/>
      <div>
        <div style={{ fontSize:60, marginBottom:16 }}>🔍</div>
        <h1 style={{ fontFamily:T.fontSerif, fontSize:32, color:T.dark, marginBottom:8 }}>Página não encontrada</h1>
        <p style={{ color:T.muted, fontSize:16 }}>Este profissional não existe ou o link está incorreto.</p>
      </div>
    </div>
  )

  if (!profile) return null

  // Página premium: saúde mental (psicólogos, psicoterapeutas, psicanalistas,
  // psiquiatras e terapeutas), Nutrição (nutricionistas e nutrólogos) e
  // Personal (personal trainers e educadores físicos) e Fisioterapia
  // (fisioterapeutas, quiropraxistas e osteopatas).
  // As outras profissões continuam na página clássica por enquanto.
  const pv = tmpl ? premiumVariant(profile.profession, tmpl.key) : null
  if (tmpl && pv) return (
    <PremiumProfile profile={profile} avail={avail} agendaBlocks={agendaBlocks} schedBreaks={schedBreaks}
      th={th} variant={pv} specIcons={SPEC_ICONS} demo={isDemo} kids={kids}
      tmpl={pv === 'nutri' ? (tmpl.key === 'nutritionist' ? tmpl : getTemplate('Nutricionista'))
        : pv === 'treino' ? (tmpl.key === 'fitness' ? tmpl : getTemplate('Personal Trainer'))
        : pv === 'fisio' ? (tmpl.key === 'physiotherapist' ? tmpl : getTemplate('Fisioterapeuta'))
        : pv === 'fala' ? (tmpl.key === 'speech' ? tmpl : getTemplate('Fonoaudiólogo(a)'))
        : pv === 'zen' ? (tmpl.key === 'therapist' ? tmpl : getTemplate('Terapeuta'))
        : pv === 'ocupa' ? (tmpl.key === 'occupational' ? tmpl : getTemplate('Terapeuta Ocupacional'))
        : pv === 'pet' ? (tmpl.key === 'vet' ? tmpl : getTemplate('Médico(a) Veterinário(a)'))
        : pv === 'pele' ? (tmpl.key === 'aesthetic' ? tmpl : getTemplate('Esteticista'))
        : pv === 'sorriso' ? (tmpl.key === 'dentist' ? tmpl : getTemplate('Dentista'))
        : pv === 'clinica' ? (tmpl.key === 'medical' ? tmpl : getTemplate('Médico(a)'))
        : tmpl.key === 'generic' ? getTemplate('Psicólogo(a)') : tmpl}/>
  )

  const wppLink = profile.whatsapp ? `https://wa.me/55${profile.whatsapp.replace(/\D/g,'')}` : null
  // Gallery photo distinct from the hero portrait, used in "Sobre mim" so
  // the same image isn't shown twice right below it; the mosaic below
  // excludes whichever photo ends up here.
  const aboutPhoto = (profile.gallery_urls || []).find(u => u !== profile.photo_url) || profile.photo_url

  const font = getFont(profile.font_style)
  const sectionOn = (id:string) => !(profile.hidden_sections||[]).includes(id)
  return (
    <div style={{ minHeight:'100vh', background:T.cream, fontFamily:T.fontSans, color:T.dark, ['--font-sans' as any]:font.sans, ['--font-serif' as any]:font.serif }}>
      <GlobalStyles/>
      <style>{`
        @keyframes spin  { to { transform: rotate(360deg); } }
        @keyframes fadeUp{ from { opacity:0; transform:translateY(18px); } to { opacity:1; transform:translateY(0); } }
        @keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
        .fade-up { animation: fadeUp 0.6s ease both; }
        .fade-up-2 { animation: fadeUp 0.6s 0.15s ease both; }
        .fade-up-3 { animation: fadeUp 0.6s 0.3s ease both; }
        input::placeholder, textarea::placeholder { color: #8A9690; }
        * { box-sizing: border-box; }

        /* Nav CTA — smaller on mobile */
        .nav-cta { padding: 9px 20px; font-size: 13px; }
        @media (max-width: 480px) { .nav-cta { padding: 7px 14px; font-size: 11px; } }

        /* Specs grid */
        .specs-grid { grid-template-columns: repeat(3, 1fr); }
        @media (max-width: 600px) { .specs-grid { grid-template-columns: repeat(2, 1fr) !important; gap: 10px !important; } }
        @media (max-width: 380px) { .specs-grid { grid-template-columns: 1fr 1fr !important; } }

        /* Section grids */
        @media (max-width: 768px) {
          .about-grid  { grid-template-columns: 1fr !important; gap: 28px !important; }
          .diff-grid   { grid-template-columns: 1fr !important; }
          .footer-grid { grid-template-columns: 1fr !important; gap: 20px !important; }
        }
        @media (max-width: 560px) {
          .form-grid { grid-template-columns: 1fr !important; }
        }

        /* No horizontal overflow */
        body, html { overflow-x: hidden; max-width: 100vw; }
        img { max-width: 100%; }
      `}</style>

      {/* ── STICKY NAV ───────────────────────────────────────────────────── */}
      <nav style={{
        position:'fixed', top:0, left:0, right:0, zIndex:100,
        padding:'0 clamp(16px,4vw,24px)', height:60,
        display:'flex', alignItems:'center', justifyContent:'space-between',
        background: scrolled ? 'rgba(250,250,247,0.96)' : 'transparent',
        backdropFilter: scrolled ? 'blur(20px)' : 'none',
        borderBottom: scrolled ? `1px solid ${T.nude}` : 'none',
        boxShadow: scrolled ? T.shadowSm : 'none',
        transition:'all 0.3s ease',
      }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={scrolled ? '/brand/logo-wide-dark.png' : '/brand/logo-wide-light.png'} alt="Organiza+" style={{ width:'clamp(100px,26vw,160px)', height:'auto', transition:'opacity 0.3s' }}/>
        <button onClick={scrollToBook} className="nav-cta"
          style={{ background:th.primary, color:'#FAFAF7', borderRadius:T.r100, fontWeight:700, border:'none', cursor:'pointer', fontFamily:T.fontSans, boxShadow:`0 4px 14px ${th.primary}44`, transition:'all 0.2s', whiteSpace:'nowrap' }}
          onMouseEnter={e=>{e.currentTarget.style.background=th.mid;e.currentTarget.style.transform='translateY(-1px)'}}
          onMouseLeave={e=>{e.currentTarget.style.background=th.primary;e.currentTarget.style.transform='translateY(0)'}}>
          {tmpl?.hero.cta || 'Agendar consulta'}
        </button>
      </nav>

      {/* ── HERO: editorial, foto grande lado a lado com o texto ───────────── */}
      <section style={{ background:th.dark, position:'relative', overflow:'hidden' }}>
        <style>{`
          .hero-grid { display:grid; grid-template-columns: 1fr; }
          @media (min-width:900px) { .hero-grid { grid-template-columns: 1fr 1fr; align-items:stretch; } }
        `}</style>
        <div className="hero-grid fade-up">
          {/* Large portrait photo */}
          <div style={{ position:'relative', minHeight:'min(70vh,520px)', background:`linear-gradient(160deg, ${th.dark}, ${th.mid})` }}>
            {profile.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.photo_url} alt={profile.name} loading="eager" decoding="async"
                style={{ position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'cover' }}/>
            ) : (
              <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', fontSize:96 }}>👩‍⚕️</div>
            )}
            <div style={{ position:'absolute', inset:0, background:`linear-gradient(0deg, ${th.dark}cc 0%, transparent 35%, transparent 100%)` }}/>
          </div>

          {/* Content */}
          <div style={{ display:'flex', flexDirection:'column', justifyContent:'center', position:'relative', zIndex:2, padding:'clamp(40px,6vw,72px) clamp(20px,5vw,56px)' }}>
            <div style={{ display:'flex', flexWrap:'wrap', gap:8, marginBottom:20 }}>
              {profile.city && (
                <span style={{ display:'inline-flex', alignItems:'center', gap:5, background:'rgba(255,255,255,0.1)', color:'rgba(255,255,255,0.75)', fontSize:12, fontWeight:500, padding:'5px 12px', borderRadius:T.r100, border:'1px solid rgba(255,255,255,0.15)' }}>
                  <MapPin size={11}/> {profile.city}{profile.state?`, ${profile.state}`:''}
                </span>
              )}
              {profile.online && (
                <span style={{ display:'inline-flex', alignItems:'center', gap:5, background:'rgba(255,255,255,0.1)', color:'rgba(255,255,255,0.75)', fontSize:12, fontWeight:500, padding:'5px 12px', borderRadius:T.r100, border:'1px solid rgba(255,255,255,0.15)' }}>
                  <Monitor size={11}/> Online
                </span>
              )}
              {profile.in_person && (
                <span style={{ display:'inline-flex', alignItems:'center', gap:5, background:'rgba(255,255,255,0.1)', color:'rgba(255,255,255,0.75)', fontSize:12, fontWeight:500, padding:'5px 12px', borderRadius:T.r100, border:'1px solid rgba(255,255,255,0.15)' }}>
                  <Heart size={11}/> Presencial
                </span>
              )}
            </div>

            <p style={{ fontSize:'clamp(13px,2vw,15px)', color:th.light, fontWeight:700, letterSpacing:'0.02em', margin:'0 0 10px' }}>
              {profile.profession}{profile.crm_cro_crp?` · ${profile.crm_cro_crp}`:''}
            </p>

            <h1 style={{ fontFamily:T.fontSerif, fontSize:'clamp(32px,5.5vw,56px)', color:'#FAFAF7', lineHeight:1.08, margin:'0 0 8px', letterSpacing:'-0.02em' }}>
              {profile.name}
            </h1>

            <h2 style={{ fontFamily:T.fontSerif, fontSize:'clamp(18px,2.6vw,26px)', fontWeight:400, fontStyle:'italic', color:th.light, lineHeight:1.3, margin:'4px 0 20px' }}>
              {tmpl?.hero.headline || 'Um atendimento profissional pensado para você.'}
            </h2>

            <p style={{ fontSize:'clamp(14px,1.8vw,16px)', color:'rgba(255,255,255,0.6)', lineHeight:1.7, margin:'0 0 32px', maxWidth:460 }}>
              {tmpl?.hero.sub || 'Conecte-se com seus clientes de forma moderna, profissional e acolhedora.'}
            </p>

            <div style={{ display:'flex', flexWrap:'wrap', gap:12 }}>
              <button onClick={scrollToBook} style={{
                display:'flex', alignItems:'center', gap:10,
                background:th.primary, color:'#FAFAF7',
                padding:'clamp(13px,2.5vw,16px) clamp(24px,5vw,32px)',
                borderRadius:T.r14, fontSize:'clamp(14px,2.5vw,16px)', fontWeight:700,
                border:'none', cursor:'pointer', fontFamily:T.fontSans,
                boxShadow:`0 8px 24px ${th.primary}55`, transition:'all 0.2s',
              }}
                onMouseEnter={e=>{e.currentTarget.style.transform='translateY(-2px)';e.currentTarget.style.boxShadow=`0 12px 32px ${th.primary}66`}}
                onMouseLeave={e=>{e.currentTarget.style.transform='translateY(0)';e.currentTarget.style.boxShadow=`0 8px 24px ${th.primary}55`}}>
                {tmpl?.hero.cta || 'Agendar consulta'} <ArrowRight size={17}/>
              </button>
              {wppLink && (
                <a href={wppLink} target="_blank" rel="noopener" onClick={()=>track(profile!.id,'whatsapp_click')} style={{
                  display:'flex', alignItems:'center', gap:10,
                  background:'#25D366', color:'#fff',
                  padding:'clamp(13px,2.5vw,16px) clamp(18px,4vw,28px)',
                  borderRadius:T.r14, fontSize:'clamp(14px,2.5vw,16px)', fontWeight:700,
                  textDecoration:'none', fontFamily:T.fontSans, transition:'all 0.2s',
                  boxShadow:'0 8px 24px rgba(37,211,102,0.35)',
                }}
                  onMouseEnter={e=>{e.currentTarget.style.background='#1ebe5d';e.currentTarget.style.transform='translateY(-2px)';e.currentTarget.style.boxShadow='0 12px 32px rgba(37,211,102,0.5)'}}
                  onMouseLeave={e=>{e.currentTarget.style.background='#25D366';e.currentTarget.style.transform='translateY(0)';e.currentTarget.style.boxShadow='0 8px 24px rgba(37,211,102,0.35)'}}>
                  <WppIcon size={18}/> WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ── EMOTIONAL QUOTE ────────────────────────────────────────────────── */}
      <section style={{ padding:'48px 24px', background:th.glow, borderTop:`1px solid ${th.pale}`, borderBottom:`1px solid ${th.pale}`, textAlign:'center' }}>
        <p style={{ fontFamily:T.fontSerif, fontSize:'clamp(18px,3vw,26px)', color:th.dark, fontStyle:'italic', maxWidth:640, margin:'0 auto' }}>
          "{tmpl?.quote || 'Cuidar de si mesmo é o primeiro passo para uma vida plena.'}"
        </p>
      </section>

      {/* ── SOBRE MIM ──────────────────────────────────────────────────────── */}
      {profile.bio && sectionOn('about') && (
        <section style={{ padding:'clamp(48px,8vw,96px) clamp(16px,5vw,24px)', background:T.cream }}>
          <div className="about-grid" style={{ maxWidth:1080, margin:'0 auto', display:'grid', gridTemplateColumns:'1fr 1fr', gap:72, alignItems:'center' }}>
            <div>
              <div style={{ display:'inline-flex', alignItems:'center', gap:8, background:th.glow, border:`1px solid ${th.pale}`, borderRadius:T.r100, padding:'5px 14px', fontSize:12, fontWeight:700, color:th.primary, marginBottom:20 }}>
                <Heart size={12}/> Sobre mim
              </div>
              <h2 style={{ fontFamily:T.fontSerif, fontSize:'clamp(26px,4vw,40px)', color:T.dark, margin:'0 0 20px', lineHeight:1.15 }}>
                {tmpl?.about.title || 'Sobre mim'}
              </h2>
              <p style={{ fontSize:16, color:T.mid, lineHeight:1.85, marginBottom:28 }}>{profile.bio}</p>
              <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
                {(tmpl?.about.values || [
                  'Atendimento personalizado e cuidadoso',
                  'Foco nos seus objetivos',
                  'Experiência e qualificação',
                  'Acompanhamento contínuo',
                ]).map(v => (
                  <div key={v} style={{ display:'flex', alignItems:'center', gap:12, fontSize:14, color:T.mid, fontWeight:500 }}>
                    <div style={{ width:22, height:22, borderRadius:'50%', background:th.glow, border:`1px solid ${th.pale}`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                      <Check size={11} color={th.primary} strokeWidth={3}/>
                    </div>
                    {v}
                  </div>
                ))}
              </div>
            </div>
            <div style={{ position:'relative' }}>
              {aboutPhoto ? (
                <div style={{ borderRadius:T.r24, overflow:'hidden', boxShadow:T.shadowXl, aspectRatio:'4/5' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={aboutPhoto} alt={profile.name} loading="lazy" decoding="async"
                    style={{ width:'100%', height:'100%', objectFit:'cover', display:'block' }}/>
                </div>
              ) : (
                <div style={{ background:`linear-gradient(135deg, ${th.dark} 0%, ${th.dark}e0 100%)`, borderRadius:T.r24, padding:'36px', boxShadow:T.shadowXl, position:'relative', overflow:'hidden', aspectRatio:'4/5', display:'flex', flexDirection:'column', justifyContent:'center' }}>
                  <div style={{ position:'absolute', top:-40, right:-40, width:180, height:180, borderRadius:'50%', background:`${th.primary}18` }}/>
                  <div style={{ position:'relative', zIndex:1 }}>
                    <div style={{ width:56, height:56, borderRadius:T.r16, background:`${th.primary}30`, border:`1px solid ${th.primary}50`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:26, marginBottom:20 }}>{tmpl?.icons.about || '💚'}</div>
                    <h3 style={{ fontFamily:T.fontSerif, fontSize:20, color:T.cream, margin:'0 0 12px' }}>{profile.profession}</h3>
                    {profile.crm_cro_crp && <p style={{ fontSize:14, color:'rgba(255,255,255,0.55)', lineHeight:1.7, margin:0 }}>{profile.crm_cro_crp}</p>}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ── ESPECIALIDADES ─────────────────────────────────────────────────── */}
      {((profile.specialties && profile.specialties.length > 0) || (tmpl?.defaultSpecs && tmpl.defaultSpecs.length > 0)) && sectionOn('specialties') && (
        <section style={{ padding:'clamp(48px,8vw,96px) clamp(16px,5vw,24px)', background:T.off }}>
          <div style={{ maxWidth:920, margin:'0 auto' }}>
            <div style={{ textAlign:'center', marginBottom:40 }}>
              <div style={{ display:'inline-flex', alignItems:'center', gap:8, background:th.glow, border:`1px solid ${th.pale}`, borderRadius:T.r100, padding:'5px 14px', fontSize:12, fontWeight:700, color:th.primary, marginBottom:16 }}>
                🧠 Áreas de atuação
              </div>
              <h2 style={{ fontFamily:T.fontSerif, fontSize:'clamp(26px,4vw,40px)', color:T.dark, margin:'0 0 12px' }}>
                {tmpl?.specialties.title || 'Áreas de atuação'}
              </h2>
              <p style={{ fontSize:16, color:T.muted, maxWidth:500, margin:'0 auto' }}>
                {tmpl?.specialties.sub || 'Conheça as áreas em que ofereço atendimento especializado.'}
              </p>
            </div>
            {(() => {
              const list = (profile.specialties && profile.specialties.length > 0) ? profile.specialties : (tmpl?.defaultSpecs || [])
              return (
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))', columnGap:40, rowGap:2 }}>
                  {list.map((s,i) => (
                    <div key={s} style={{ display:'flex', alignItems:'baseline', gap:14, padding:'13px 0', borderBottom:`1px solid ${th.pale}` }}>
                      <span style={{ fontFamily:T.fontSerif, fontSize:14, color:th.primary, flexShrink:0, width:24 }}>{String(i+1).padStart(2,'0')}</span>
                      <span style={{ fontSize:16, fontWeight:500, color:T.dark, letterSpacing:'-0.01em' }}>{s}</span>
                    </div>
                  ))}
                </div>
              )
            })()}
          </div>
        </section>
      )}

      {/* ── DIFERENCIAIS ───────────────────────────────────────────────────── */}
      {sectionOn('differentials') && (
      <section style={{ padding:'clamp(44px,7vw,80px) clamp(20px,5vw,24px)', background:th.dark, position:'relative', overflow:'hidden' }}>
        <div style={{ position:'absolute', top:-100, right:-100, width:320, height:320, borderRadius:'50%', background:`${th.primary}12`, pointerEvents:'none' }}/>
        <Reveal>
        <div style={{ maxWidth:1080, margin:'0 auto', position:'relative' }}>
          <div style={{ marginBottom:32 }}>
            <div style={{ display:'inline-flex', alignItems:'center', gap:8, color:th.light, fontSize:12, fontWeight:700, letterSpacing:'0.06em', textTransform:'uppercase', marginBottom:14 }}>
              {tmpl?.icons.diff || '✨'} Diferenciais
            </div>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:'clamp(26px,4vw,40px)', color:'#FAFAF7', margin:'0 0 10px', maxWidth:560 }}>
              {tmpl?.differentials.title || 'Por que me escolher'}
            </h2>
            <p style={{ fontSize:16, color:'rgba(255,255,255,0.55)', maxWidth:500 }}>
              {tmpl?.differentials.sub || 'Um espaço seguro para a sua evolução.'}
            </p>
          </div>
          <div className="diff-grid" style={{ display:'grid', gridTemplateColumns:'1fr 1fr', columnGap:40 }}>
            {(tmpl?.differentials.items || [
              { icon:'🫶', title:'Atendimento acolhedor', desc:'Um espaço de escuta genuína, sem julgamentos, onde você pode ser você mesmo.' },
              { icon:'🔬', title:'Baseado em ciência', desc:'Técnicas validadas cientificamente para promover seu bem-estar e saúde mental.' },
              { icon:'💻', title:'Online e presencial', desc:'Flexibilidade para você escolher o formato que funciona melhor para sua rotina.' },
              { icon:'🔒', title:'Ambiente sigiloso', desc:'Total confidencialidade. Tudo que você compartilha fica entre nós.' },
              { icon:'📈', title:'Evolução contínua', desc:'Acompanhamento personalizado com foco no seu crescimento e desenvolvimento.' },
              { icon:'⏰', title:'Pontualidade e respeito', desc:'Seu tempo é valioso. Sessões pontuais e totalmente dedicadas a você.' },
            ]).map((d,i) => (
              <div key={d.title} style={{ display:'flex', gap:16, padding:'17px 0', borderBottom:'1px solid rgba(255,255,255,0.1)' }}>
                <span style={{ fontSize:26, flexShrink:0 }}>{d.icon}</span>
                <div>
                  <h3 style={{ fontWeight:700, fontSize:16, color:'#FAFAF7', margin:'0 0 6px' }}>{d.title}</h3>
                  <p style={{ fontSize:14, color:'rgba(255,255,255,0.5)', lineHeight:1.6, margin:0 }}>{d.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        </Reveal>
      </section>
      )}

      {/* ── GALERIA E VÍDEO ──────────────────────────────────────────────── */}
      {((profile.gallery_urls && profile.gallery_urls.length > 0) || profile.intro_video_url) && sectionOn('gallery') && (
        <section style={{ padding:'clamp(48px,8vw,96px) clamp(16px,5vw,24px)', background:T.off }}>
          <Reveal>
          <div style={{ maxWidth:1080, margin:'0 auto' }}>
            <div style={{ textAlign:'center', marginBottom:40 }}>
              <div style={{ display:'inline-flex', alignItems:'center', gap:8, background:th.glow, border:`1px solid ${th.pale}`, borderRadius:T.r100, padding:'5px 14px', fontSize:12, fontWeight:700, color:th.primary, marginBottom:16 }}>
                🖼️ Conheça o espaço
              </div>
              <h2 style={{ fontFamily:T.fontSerif, fontSize:'clamp(24px,4vw,36px)', color:T.dark, margin:0 }}>
                Um pouco mais sobre <em style={{ color:th.primary, fontStyle:'italic' }}>meu trabalho</em>
              </h2>
            </div>

            {profile.intro_video_url && (
              <div style={{ display:'flex', flexWrap:'wrap', gap:32, alignItems:'center', justifyContent:'center', marginBottom:40 }}>
                <div style={{ flex:'0 0 260px', maxWidth:260 }}>
                  <video src={profile.intro_video_url} autoPlay muted loop playsInline preload="auto"
                    style={{ width:'100%', aspectRatio:'9/16', objectFit:'cover', borderRadius:T.r20, boxShadow:T.shadowCard, display:'block', background:'#000' }}/>
                </div>
                <div style={{ flex:'1 1 320px', maxWidth:420 }}>
                  <div style={{ fontSize:32, color:th.light, fontFamily:T.fontSerif, lineHeight:0.6, marginBottom:8 }}>&ldquo;</div>
                  <p style={{ fontFamily:T.fontSerif, fontSize:'clamp(18px,2.4vw,24px)', color:T.dark, lineHeight:1.5, fontStyle:'italic', margin:0 }}>
                    {(profile.bio ? profile.bio.slice(0,220) : tmpl?.about.intro) || 'Um espaço pensado para o seu bem-estar, com atenção aos detalhes em cada atendimento.'}
                  </p>
                  {profile.city && (
                    <p style={{ fontSize:13, color:T.muted, marginTop:16, display:'flex', alignItems:'center', gap:6 }}>
                      <MapPin size={14}/> {profile.city}{profile.state?`, ${profile.state}`:''}
                    </p>
                  )}
                </div>
              </div>
            )}

            {(() => {
              // aboutPhoto is already shown in "Sobre mim"; skip it here
              // so the same image isn't shown twice.
              const all = profile.gallery_urls || []
              const rest = all.length > 1 ? all.filter(u => u !== aboutPhoto) : all
              if (rest.length === 0) return null
              return (
                <div style={{ maxWidth:920, margin:'0 auto', display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(170px,1fr))', gridAutoRows:'clamp(130px,16vw,170px)', gap:16 }}>
                  {rest.map((url, i) => {
                    const wide = i === 0 || (i > 0 && i % 4 === 0)
                    return (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={url} src={url} alt={`Foto de ${profile.name}`} loading="lazy" decoding="async"
                        onClick={()=>setLightbox(url)}
                        style={{
                          width:'100%', height:'100%', objectFit:'cover', display:'block',
                          borderRadius:T.r16, boxShadow:T.shadowCard, cursor:'zoom-in',
                          gridColumn: wide ? 'span 2' : 'span 1',
                          gridRow: wide ? 'span 2' : 'span 1',
                        }}/>
                    )
                  })}
                </div>
              )
            })()}
          </div>
          </Reveal>
        </section>
      )}

      {/* ── DEPOIMENTOS ──────────────────────────────────────────────────── */}
      {profile.testimonials && profile.testimonials.length > 0 && sectionOn('testimonials') && (
        <section style={{ padding:'clamp(48px,8vw,96px) clamp(16px,5vw,24px)', background:T.cream }}>
          <Reveal>
          <div style={{ maxWidth:1080, margin:'0 auto' }}>
            <div style={{ textAlign:'center', marginBottom:40 }}>
              <div style={{ display:'inline-flex', alignItems:'center', gap:8, background:th.glow, border:`1px solid ${th.pale}`, borderRadius:T.r100, padding:'5px 14px', fontSize:12, fontWeight:700, color:th.primary, marginBottom:16 }}>
                💬 Quem já passou por aqui
              </div>
              <h2 style={{ fontFamily:T.fontSerif, fontSize:'clamp(24px,4vw,36px)', color:T.dark, margin:0 }}>
                O que dizem sobre <em style={{ color:th.primary, fontStyle:'italic' }}>meu atendimento</em>
              </h2>
            </div>
            <TestimonialSlider items={profile.testimonials} th={th}/>
          </div>
          </Reveal>
        </section>
      )}

      {/* ── EMOTIONAL QUOTE 2 ──────────────────────────────────────────────── */}
      <section style={{ padding:'clamp(48px,7vw,80px) 24px', background:`linear-gradient(135deg, ${th.dark} 0%, ${th.dark}f5 100%)`, textAlign:'center', position:'relative', overflow:'hidden' }}>
        <div style={{ position:'absolute', top:-60, right:-60, width:240, height:240, borderRadius:'50%', background:`${th.primary}15` }}/>
        <div style={{ position:'absolute', bottom:-40, left:-40, width:160, height:160, borderRadius:'50%', background:`${th.primary}10` }}/>
        <div style={{ maxWidth:680, margin:'0 auto', position:'relative', zIndex:1 }}>
          <div style={{ fontSize:36, marginBottom:16, animation:'float 3s ease-in-out infinite' }}>🌿</div>
          <p style={{ fontFamily:T.fontSerif, fontSize:'clamp(20px,3vw,32px)', color:T.cream, lineHeight:1.4, margin:'0 0 24px', fontStyle:'italic' }}>
            "{tmpl?.quote || 'Excelência é um compromisso com o cuidado genuíno.'}"
          </p>
          <button onClick={scrollToBook} style={{
            background:th.primary, color:'#FAFAF7', padding:'14px 32px',
            borderRadius:T.r100, fontSize:15, fontWeight:700, border:'none', cursor:'pointer',
            fontFamily:T.fontSans, boxShadow:`0 8px 24px ${th.primary}55`, transition:'all 0.2s',
          }}
            onMouseEnter={e=>e.currentTarget.style.transform='translateY(-2px)'}
            onMouseLeave={e=>e.currentTarget.style.transform='translateY(0)'}>
            {tmpl?.hero.cta || 'Agendar minha consulta'} →
          </button>
        </div>
      </section>

      {/* ── AGENDAMENTO ────────────────────────────────────────────────────── */}
      <section id="agendar" ref={bookRef} style={{ padding:'clamp(48px,8vw,96px) clamp(16px,5vw,24px)', background:T.off, scrollMarginTop:60 }}>
        <div style={{ maxWidth:800, margin:'0 auto' }}>
          <div style={{ textAlign:'center', marginBottom:48 }}>
            <div style={{ display:'inline-flex', alignItems:'center', gap:8, background:th.glow, border:`1px solid ${th.pale}`, borderRadius:T.r100, padding:'5px 14px', fontSize:12, fontWeight:700, color:th.primary, marginBottom:16 }}>
              <Clock size={12}/> Agendamento online
            </div>
            <h2 style={{ fontFamily:T.fontSerif, fontSize:'clamp(26px,4vw,40px)', color:T.dark, margin:'0 0 10px' }}>
              Agende sua <em style={{ color:th.primary, fontStyle:'italic' }}>consulta</em>
            </h2>
            <p style={{ fontSize:15, color:T.muted }}>Simples, rápido e sem burocracia. Em menos de 2 minutos.</p>
          </div>

          <div style={{ background:T.white, borderRadius:T.r24, boxShadow:T.shadowXl, overflow:'hidden', border:`1px solid ${T.nude}` }}>
            {/* Steps indicator */}
            <div style={{ display:'flex', borderBottom:`1px solid ${T.nude}` }}>
              {[{n:1,label:'Data & Hora'},{n:2,label:'Seus dados'},{n:3,label:'Confirmado'}].map((s,i) => {
                const curr = step==='pick'?1 : step==='form'?2 : 3
                const done = curr > s.n
                const active = curr === s.n
                return (
                  <div key={s.n} style={{ flex:1, padding:'16px 12px', textAlign:'center', borderRight: i<2?`1px solid ${T.nude}`:'none', background:active?th.glow:'transparent', transition:'background 0.2s' }}>
                    <div style={{ width:28, height:28, borderRadius:'50%', background:done?th.primary:active?th.primary:'#EDE8E0', color:done||active?'#fff':T.muted, fontSize:12, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 6px', transition:'all 0.2s' }}>
                      {done ? '✓' : s.n}
                    </div>
                    <p style={{ fontSize:11, fontWeight:600, color:active?th.primary:T.muted, margin:0 }}>{s.label}</p>
                  </div>
                )
              })}
            </div>

            {/* DONE */}
            {step==='done' && (
              <div style={{ padding:'60px 32px', textAlign:'center' }}>
                <div style={{ width:80, height:80, borderRadius:'50%', background:th.glow, border:`2px solid ${th.pale}`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:38, margin:'0 auto 20px', animation:'float 2s ease-in-out infinite' }}>✅</div>
                <h3 style={{ fontFamily:T.fontSerif, fontSize:28, color:T.dark, margin:'0 0 10px' }}>Agendamento confirmado!</h3>
                <p style={{ fontSize:15, color:T.muted, marginBottom:6 }}>📅 <strong>{selDate}</strong> às <strong>{selTime}</strong></p>
                {selModality && (
                  <p style={{ fontSize:14, color:T.muted, marginBottom:6 }}>
                    {selModality==='online'?'💻 Consulta Online':'📍 Consulta Presencial'}
                    {(() => { const p = selModality==='online'?profile?.online_price:profile?.presential_price; return p ? ` · R$ ${p.toLocaleString('pt-BR',{minimumFractionDigits:2})}` : '' })()}
                  </p>
                )}
                {clientEmail && <p style={{ fontSize:14, color:T.muted, marginBottom:28 }}>Confirmação enviada para <strong>{clientEmail}</strong></p>}
                <div style={{ background:th.glow, border:`1px solid ${th.pale}`, borderRadius:T.r16, padding:'16px 20px', maxWidth:360, margin:'0 auto 28px', fontSize:14, color:th.mid, lineHeight:1.6 }}>
                  {tmpl?.booking.confirmMsg || 'Em breve você receberá uma confirmação. Qualquer dúvida, fale pelo WhatsApp.'}
                </div>
                {wppLink && (
                  <a href={wppLink} target="_blank" rel="noopener" style={{ display:'inline-flex', alignItems:'center', gap:8, background:'#25D366', color:'white', padding:'13px 24px', borderRadius:T.r14, fontSize:14, fontWeight:700, textDecoration:'none' }}>
                    <WppIcon size={16}/> Falar no WhatsApp
                  </a>
                )}
                <br/>
                <button onClick={()=>{
                  setStep('pick');setSelDate(null);setSelTime(null);setCN('');setCP('');setCE('');setNotes('')
                  if (profile?.online && !profile?.in_person) setSelModality('online')
                  else if (!profile?.online && profile?.in_person) setSelModality('presencial')
                  else setSelModality(null)
                }}
                  style={{ marginTop:16, color:th.primary, fontSize:13, fontWeight:600, background:'none', border:'none', cursor:'pointer', fontFamily:T.fontSans }}>
                  Fazer outro agendamento →
                </button>
              </div>
            )}

            {/* FORM */}
            {step==='form' && (
              <form onSubmit={handleBook} style={{ padding:'32px' }}>
                <div style={{ background:th.glow, border:`1px solid ${th.pale}`, borderRadius:T.r14, padding:'13px 18px', marginBottom:24, display:'flex', alignItems:'center', gap:10, fontSize:14, fontWeight:600, color:th.primary }}>
                  <Clock size={15}/> {selDate && format(new Date(selDate+'T12:00'),"EEEE, dd 'de' MMMM",{locale:ptBR})} às {selTime}
                </div>
                <div className="form-grid" style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginBottom:16 }}>
                  <BookInput label="Seu nome completo *" value={clientName} set={setCN} placeholder="Ana Carolina" required th={th}/>
                  <BookInput label="WhatsApp *" value={clientPhone} set={setCP} placeholder="(11) 99999-9999" required th={th}/>
                </div>
                <BookInput label="E-mail (para confirmação)" value={clientEmail} set={setCE} placeholder="seu@email.com" type="email" th={th}/>
                <BookInput label="Observações (opcional)" value={notes} set={setNotes} placeholder="Alguma informação importante que devo saber?" th={th} rows={3}/>
                {bookError && (
                  <div style={{ marginTop:12, padding:'12px 16px', background:'#FEF2F2', border:'1px solid #FECACA', borderRadius:T.r12, fontSize:13, color:'#DC2626', lineHeight:1.5 }}>
                    ⚠ {bookError}
                    {wppLink && <><br/><a href={wppLink} target="_blank" rel="noopener" style={{ color:'#25D366', fontWeight:600, textDecoration:'none' }}>Falar no WhatsApp →</a></>}
                  </div>
                )}
                <div style={{ display:'flex', gap:12, marginTop:8 }}>
                  <button type="button" onClick={()=>{setStep('pick');setBookError('')}}
                    style={{ padding:'14px 18px', border:`2px solid ${T.nude}`, background:'transparent', color:T.dark, borderRadius:T.r12, fontSize:14, fontWeight:600, cursor:'pointer', fontFamily:T.fontSans, transition:'border-color 0.15s' }}
                    onMouseEnter={e=>e.currentTarget.style.borderColor=th.primary} onMouseLeave={e=>e.currentTarget.style.borderColor=T.nude}>
                    ← Voltar
                  </button>
                  <button type="submit" disabled={submitting}
                    style={{ flex:1, padding:'14px', background:submitting?T.muted:th.dark, color:'#FAFAF7', border:'none', borderRadius:T.r12, fontSize:15, fontWeight:700, cursor:submitting?'not-allowed':'pointer', fontFamily:T.fontSans, transition:'background 0.2s', boxShadow:`0 6px 20px ${th.dark}30` }}
                    onMouseEnter={e=>{if(!submitting)e.currentTarget.style.background=th.primary}}
                    onMouseLeave={e=>{if(!submitting)e.currentTarget.style.background=th.dark}}>
                    {submitting ? '⏳ Confirmando...' : '✓ Confirmar agendamento'}
                  </button>
                </div>
              </form>
            )}

            {/* PICK */}
            {step==='pick' && (
              <div style={{ padding:'clamp(20px,4vw,32px)' }}>
                {avail.length === 0 ? (
                  <div style={{ padding:'48px', textAlign:'center' }}>
                    <div style={{ fontSize:48, marginBottom:16 }}>📅</div>
                    <h3 style={{ fontFamily:T.fontSerif, fontSize:22, color:T.dark, marginBottom:8 }}>Sem horários disponíveis</h3>
                    <p style={{ color:T.muted }}>Entre em contato pelo WhatsApp para agendar.</p>
                    {wppLink && <a href={wppLink} target="_blank" rel="noopener" style={{ display:'inline-block', marginTop:16, background:'#25D366', color:'white', padding:'12px 24px', borderRadius:T.r12, fontWeight:700, textDecoration:'none' }}>Falar no WhatsApp</a>}
                  </div>
                ) : (
                  <>
                    {/* ── Modality selector (shown when both modes active) ── */}
                    {profile.online && profile.in_person && (
                      <div style={{ marginBottom:24 }}>
                        <p style={{ fontSize:12, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:14 }}>
                          Como deseja ser atendido?
                        </p>
                        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                          <button type="button" onClick={()=>{setSelModality('presencial');setSelDate(null);setSelTime(null)}}
                            style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'16px 20px', borderRadius:T.r14, border:`2px solid ${selModality==='presencial'?th.primary:T.nude}`, background:selModality==='presencial'?th.glow:'transparent', cursor:'pointer', fontFamily:T.fontSans, transition:'all 0.15s', width:'100%' }}>
                            <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                              <span style={{ fontSize:24 }}>📍</span>
                              <div style={{ textAlign:'left' }}>
                                <p style={{ fontWeight:700, fontSize:15, color:T.dark, margin:0 }}>Presencial</p>
                                {profile.clinic_address && <p style={{ fontSize:12, color:T.muted, margin:0 }}>{profile.clinic_address}</p>}
                              </div>
                            </div>
                            {profile.presential_price && profile.presential_price > 0 && (
                              <span style={{ fontSize:15, fontWeight:700, color:th.primary, flexShrink:0 }}>R$ {profile.presential_price.toLocaleString('pt-BR',{minimumFractionDigits:2})}</span>
                            )}
                          </button>
                          <button type="button" onClick={()=>{setSelModality('online');setSelDate(null);setSelTime(null)}}
                            style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'16px 20px', borderRadius:T.r14, border:`2px solid ${selModality==='online'?th.primary:T.nude}`, background:selModality==='online'?th.glow:'transparent', cursor:'pointer', fontFamily:T.fontSans, transition:'all 0.15s', width:'100%' }}>
                            <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                              <span style={{ fontSize:24 }}>💻</span>
                              <div style={{ textAlign:'left' }}>
                                <p style={{ fontWeight:700, fontSize:15, color:T.dark, margin:0 }}>Online</p>
                                {profile.online_platform && <p style={{ fontSize:12, color:T.muted, margin:0 }}>via {profile.online_platform}</p>}
                              </div>
                            </div>
                            {profile.online_price && profile.online_price > 0 && (
                              <span style={{ fontSize:15, fontWeight:700, color:th.primary, flexShrink:0 }}>R$ {profile.online_price.toLocaleString('pt-BR',{minimumFractionDigits:2})}</span>
                            )}
                          </button>
                        </div>
                        {selModality && <div style={{ marginTop:20, borderTop:`1px solid ${T.nude}` }}/>}
                      </div>
                    )}

                    {/* ── Monthly calendar ───────────────────────────────── */}
                    {(!profile.online || !profile.in_person || selModality) && <CalPicker
                      avail={avail}
                      agendaBlocks={agendaBlocks}
                      selDate={selDate}
                      calView={calView}
                      canPrev={canGoPrev}
                      canNext={canGoNext}
                      onSelect={(ds)=>{setSelDate(ds);setSelTime(null)}}
                      onPrev={prevMonth}
                      onNext={nextMonth}
                      th={th}
                    />}

                    {/* ── Time slots ─────────────────────────────────────── */}
                    {selDate && (
                      <div style={{ animation:'fadeUp 0.35s ease', marginTop:28, paddingTop:24, borderTop:`1px solid ${T.nude}` }}>
                        <p style={{ fontSize:12, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:14 }}>
                          Horários disponíveis — {format(new Date(selDate+'T12:00'),'EEEE, dd/MM',{locale:ptBR})}
                        </p>
                        {slots.length === 0 ? (
                          <p style={{ fontSize:14, color:T.muted, marginBottom:20 }}>Nenhum horário configurado para esse dia.</p>
                        ) : (
                          <div style={{ display:'flex', flexWrap:'wrap', gap:10, marginBottom:24 }}>
                            {slots.map(s => {
                              const isTaken = taken.includes(s)
                              const isSel   = selTime===s
                              return (
                                <button key={s} type="button" disabled={isTaken} onClick={()=>setSelTime(s)}
                                  style={{ padding:'11px 18px', borderRadius:T.r12, border:`2px solid ${isTaken?T.nude:isSel?th.primary:T.nude}`, background:isTaken?T.off:isSel?th.primary:T.white, color:isTaken?T.muted:isSel?'#fff':T.dark, fontSize:14, fontWeight:600, cursor:isTaken?'not-allowed':'pointer', fontFamily:T.fontSans, transition:'all 0.15s', opacity:isTaken?0.4:1, boxShadow:isSel?`0 4px 14px ${th.primary}44`:T.shadowSm }}>
                                  {s}{isTaken&&' ✗'}
                                </button>
                              )
                            })}
                          </div>
                        )}
                        {selTime && (
                          <button type="button" onClick={()=>{track(profile!.id,'booking_started');setStep('form')}}
                            style={{ width:'100%', padding:'16px', background:th.dark, color:'#FAFAF7', border:'none', borderRadius:T.r14, fontSize:16, fontWeight:700, cursor:'pointer', fontFamily:T.fontSans, display:'flex', alignItems:'center', justifyContent:'center', gap:8, transition:'background 0.2s', boxShadow:`0 6px 20px ${th.dark}30` }}
                            onMouseEnter={e=>e.currentTarget.style.background=th.primary}
                            onMouseLeave={e=>e.currentTarget.style.background=th.dark}>
                            Continuar com {selTime} <ArrowRight size={18}/>
                          </button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── FOOTER ─────────────────────────────────────────────────────────── */}
      <footer style={{ background:th.dark, padding:'48px 24px 32px' }}>
        <div style={{ maxWidth:1080, margin:'0 auto' }}>
          <div className="footer-grid" style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))', gap:24, marginBottom:32 }}>
            <div>
              <p style={{ fontFamily:T.fontSerif, fontSize:20, color:T.cream, margin:'0 0 8px' }}>{profile.name}</p>
              <p style={{ fontSize:13, color:'rgba(255,255,255,0.45)', margin:'0 0 16px' }}>{profile.profession}{profile.crm_cro_crp?` · ${profile.crm_cro_crp}`:''}</p>
              {profile.city && <p style={{ fontSize:13, color:'rgba(255,255,255,0.35)', display:'flex', alignItems:'center', gap:6 }}><MapPin size={12}/> {profile.city}{profile.state?`, ${profile.state}`:''}</p>}
            </div>
            <div>
              <p style={{ fontSize:12, fontWeight:700, color:'rgba(255,255,255,0.3)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:14 }}>Atendimento</p>
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                {profile.online && (
                  <p style={{ fontSize:13, color:'rgba(255,255,255,0.5)', margin:0, display:'flex', alignItems:'center', gap:6 }}>
                    <Monitor size={12}/> Online{profile.online_platform?` (via ${profile.online_platform})`:''}{profile.online_price&&profile.online_price>0?` · R$ ${profile.online_price.toLocaleString('pt-BR',{minimumFractionDigits:2})}`:''}</p>
                )}
                {profile.in_person && (
                  <p style={{ fontSize:13, color:'rgba(255,255,255,0.5)', margin:0, display:'flex', alignItems:'center', gap:6 }}>
                    <Heart size={12}/> Presencial{profile.presential_price&&profile.presential_price>0?` · R$ ${profile.presential_price.toLocaleString('pt-BR',{minimumFractionDigits:2})}`:''}</p>
                )}
              </div>
            </div>
            <div>
              <p style={{ fontSize:12, fontWeight:700, color:'rgba(255,255,255,0.3)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:14 }}>Contato</p>
              <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
                {wppLink && (
                  <a href={wppLink} target="_blank" rel="noopener" style={{ display:'flex', alignItems:'center', gap:8, background:'#25D366', color:'white', padding:'10px 16px', borderRadius:T.r12, fontSize:13, fontWeight:600, textDecoration:'none', width:'fit-content' }}
                    onClick={()=>track(profile!.id,'whatsapp_click')}>
                    <WppIcon size={14}/> WhatsApp
                  </a>
                )}
                {profile.instagram && (
                  <a href={`https://instagram.com/${profile.instagram.replace('@','')}`} target="_blank" rel="noopener" style={{ display:'flex', alignItems:'center', gap:8, color:'rgba(255,255,255,0.45)', fontSize:13, textDecoration:'none' }}>
                    📷 {profile.instagram}
                  </a>
                )}
              </div>
            </div>
          </div>
          <div style={{ borderTop:'1px solid rgba(255,255,255,0.08)', paddingTop:24, display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
            <p style={{ fontSize:12, color:'rgba(255,255,255,0.2)', margin:0 }}>© 2025 {profile.name}. Todos os direitos reservados.</p>
            <p style={{ fontSize:12, color:'rgba(255,255,255,0.2)', margin:0, display:'flex', alignItems:'center', gap:6 }}>
              Powered by
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/logo-square-light.png" alt="Organiza+" style={{ height:16, width:'auto', verticalAlign:'middle' }}/>
            </p>
          </div>
        </div>
      </footer>

      {/* ── WHATSAPP FLUTUANTE ─────────────────────────────────────────────── */}
      {wppLink && (
        <a href={wppLink} target="_blank" rel="noopener"
          onClick={()=>track(profile!.id,'whatsapp_click')}
          style={{ position:'fixed', bottom:28, right:28, zIndex:200, width:58, height:58, borderRadius:'50%', background:'#25D366', color:'white', display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 8px 24px rgba(37,211,102,0.45)', textDecoration:'none', transition:'transform 0.2s, box-shadow 0.2s', animation:'float 3s ease-in-out infinite' }}
          onMouseEnter={e=>{e.currentTarget.style.transform='scale(1.1)';e.currentTarget.style.boxShadow='0 12px 32px rgba(37,211,102,0.6)'}}
          onMouseLeave={e=>{e.currentTarget.style.transform='scale(1)';e.currentTarget.style.boxShadow='0 8px 24px rgba(37,211,102,0.45)'}}>
          <WppIcon size={28}/>
        </a>
      )}

      {lightbox && <Lightbox src={lightbox} onClose={()=>setLightbox(null)}/>}
    </div>
  )
}

// ── Sub-components ─────────────────────────────────────────────────────────


function BookInput({ label, value, set, placeholder, required=false, type='text', rows, th }: { label:string, value:string, set:(v:string)=>void, placeholder?:string, required?:boolean, type?:string, rows?:number, th:any }) {
  const [f,setF] = useState(false)
  const style0 = { width:'100%', padding:'13px 16px', fontSize:14, color:T.dark, background:T.off, border:`2px solid ${f?th.primary:T.nude}`, borderRadius:T.r12, outline:'none', fontFamily:T.fontSans, transition:'border-color 0.2s', resize:(rows?'vertical':'none') as any }
  return (
    <div style={{ marginBottom:rows?0:0 }}>
      <label style={{ display:'block', fontSize:13, fontWeight:600, color:T.dark, marginBottom:6 }}>{label}</label>
      {rows
        ? <textarea rows={rows} value={value} onChange={e=>set(e.target.value)} placeholder={placeholder} style={style0} onFocus={()=>setF(true)} onBlur={()=>setF(false)}/>
        : <input type={type} value={value} onChange={e=>set(e.target.value)} placeholder={placeholder} required={required} style={style0} onFocus={()=>setF(true)} onBlur={()=>setF(false)}/>
      }
    </div>
  )
}

// ── Monthly calendar picker ────────────────────────────────────────────────
const DOW_PT = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb']

function CalPicker({ avail, agendaBlocks, selDate, calView, canPrev, canNext, onSelect, onPrev, onNext, th }: {
  avail: Availability[]
  agendaBlocks: AgendaBlock[]
  selDate: string | null
  calView: { year: number; month: number }
  canPrev: boolean
  canNext: boolean
  onSelect: (ds: string) => void
  onPrev: () => void
  onNext: () => void
  th: any
}) {
  const today = startOfDay(new Date())

  // Build grid: null = padding cell, Date = real day
  const firstOfMonth = new Date(calView.year, calView.month, 1)
  const daysInMonth  = new Date(calView.year, calView.month + 1, 0).getDate()
  const startDow     = firstOfMonth.getDay() // 0=Sun

  const cells: (Date | null)[] = []
  for (let i = 0; i < startDow; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(calView.year, calView.month, d))
  while (cells.length % 7 !== 0) cells.push(null)

  const monthLabel = format(firstOfMonth, 'MMMM yyyy', { locale: ptBR })
    .replace(/^\w/, c => c.toUpperCase())

  function isDayBlocked(ds: string): boolean {
    return agendaBlocks.some(b => {
      if (b.tipo === 'dia_inteiro') return b.data_inicial === ds
      if (b.tipo === 'ferias') return ds >= b.data_inicial && ds <= (b.data_final || b.data_inicial)
      return false
    })
  }

  const navBtn = (disabled: boolean, onClick: ()=>void, children: React.ReactNode) => (
    <button type="button" onClick={onClick} disabled={disabled}
      style={{
        width:36, height:36, borderRadius:T.r10,
        border:`1.5px solid ${disabled ? 'transparent' : T.nude}`,
        background: disabled ? 'transparent' : T.white,
        display:'flex', alignItems:'center', justifyContent:'center',
        cursor: disabled ? 'default' : 'pointer',
        color: disabled ? '#D0C8BC' : T.dark,
        transition:'all 0.15s', flexShrink:0,
      }}
      onMouseEnter={e=>{if(!disabled){e.currentTarget.style.background=th.glow;e.currentTarget.style.borderColor=th.pale}}}
      onMouseLeave={e=>{if(!disabled){e.currentTarget.style.background=T.white;e.currentTarget.style.borderColor=T.nude}}}>
      {children}
    </button>
  )

  return (
    <div style={{ userSelect:'none' }}>
      <p style={{ fontSize:12, fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:16 }}>
        Escolha uma data disponível
      </p>

      {/* Month header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
        {navBtn(!canPrev, onPrev, <ChevronLeft size={16}/>)}
        <span style={{ fontFamily:T.fontSerif, fontSize:'clamp(15px,3.5vw,18px)', color:T.dark, fontWeight:600 }}>
          {monthLabel}
        </span>
        {navBtn(!canNext, onNext, <ChevronRight size={16}/>)}
      </div>

      {/* Day-of-week header */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', marginBottom:4 }}>
        {DOW_PT.map(d => (
          <div key={d} style={{ textAlign:'center', fontSize:'clamp(10px,2vw,11px)', fontWeight:700, color:T.muted, textTransform:'uppercase', letterSpacing:'0.05em', padding:'6px 2px' }}>
            {d}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:'clamp(2px,1vw,4px)' }}>
        {cells.map((d, i) => {
          if (!d) return <div key={`e${i}`} style={{ aspectRatio:'1' }}/>

          const ds         = format(d, 'yyyy-MM-dd')
          const isPast     = d < today
          const isBlocked  = !isPast && isDayBlocked(ds)
          const isAvail    = !isPast && !isBlocked && avail.some(a => a.day_of_week === d.getDay())
          const isSel      = selDate === ds
          const isToday    = d.getTime() === today.getTime()

          let bg      = 'transparent'
          let color   = '#C0B8AE'
          let border  = '2px solid transparent'
          let cursor  = 'default'
          let fw      = 400
          let opacity = 1

          if (isPast) {
            color = '#C0B8AE'; opacity = 0.45
          } else if (isSel) {
            bg = th.primary; color = '#fff'; border = `2px solid ${th.primary}`; cursor = 'pointer'; fw = 700
          } else if (isBlocked) {
            bg = '#FEF2F2'; color = '#FECACA'; border = '2px solid #FECACA'; opacity = 0.7
          } else if (isAvail) {
            bg = th.glow; color = th.primary; border = `2px solid ${th.pale}`; cursor = 'pointer'; fw = 600
          } else {
            color = '#C0B8AE'
          }

          if (isToday && !isSel && !isBlocked) border = `2px solid ${th.primary}70`

          return (
            <button key={ds} type="button" disabled={!isAvail} onClick={() => isAvail && onSelect(ds)}
              style={{
                aspectRatio:'1', display:'flex', flexDirection:'column',
                alignItems:'center', justifyContent:'center',
                borderRadius:'clamp(6px,1.5vw,10px)',
                background:bg, color, border, cursor, fontWeight:fw,
                fontSize:'clamp(12px,2.8vw,14px)', fontFamily:T.fontSans,
                transition:'all 0.15s', opacity, position:'relative',
                boxShadow: isSel ? `0 4px 12px ${th.primary}40` : 'none',
              }}
              onMouseEnter={e=>{if(isAvail&&!isSel){e.currentTarget.style.background=th.pale;e.currentTarget.style.transform='scale(1.07)';e.currentTarget.style.boxShadow=`0 2px 8px ${th.primary}25`}}}
              onMouseLeave={e=>{if(isAvail&&!isSel){e.currentTarget.style.background=th.glow;e.currentTarget.style.transform='scale(1)';e.currentTarget.style.boxShadow='none'}}}>
              {d.getDate()}
              {isBlocked && (
                <span style={{ position:'absolute', bottom:'8%', fontSize:'clamp(6px,1.5vw,8px)' }}>🚫</span>
              )}
              {isToday && !isBlocked && (
                <span style={{ position:'absolute', bottom:'12%', width:4, height:4, borderRadius:'50%', background:isSel?'rgba(255,255,255,0.8)':th.primary }}/>
              )}
            </button>
          )
        })}
      </div>

      {/* Legend */}
      <div style={{ display:'flex', gap:'10px 20px', justifyContent:'center', flexWrap:'wrap', marginTop:16 }}>
        {[
          { bg: th.primary,  bd: th.primary,  label: 'Selecionado',  textCol: '#fff' },
          { bg: th.glow,     bd: th.pale,     label: 'Disponível',    textCol: th.primary },
          { bg: '#FEF2F2',   bd: '#FECACA',   label: 'Bloqueado',     textCol: '#FCA5A5' },
          { bg: 'transparent', bd: 'transparent', label: 'Indisponível', textCol: '#C0B8AE' },
        ].map(({ bg, bd, label, textCol }) => (
          <div key={label} style={{ display:'flex', alignItems:'center', gap:6, fontSize:11, color:T.muted }}>
            <div style={{ width:14, height:14, borderRadius:4, background:bg, border:`1.5px solid ${bd}`, display:'flex', alignItems:'center', justifyContent:'center' }}>
              {label==='Selecionado' && <span style={{ width:5, height:5, borderRadius:'50%', background:'#fff', display:'block' }}/>}
            </div>
            <span style={{ color:textCol, fontWeight:500 }}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
