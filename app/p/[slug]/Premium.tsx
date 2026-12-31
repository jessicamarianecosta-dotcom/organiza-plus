'use client'
/**
 * Página premium do profissional (/p/[slug]).
 * Mesmos dados que a página clássica (o que o profissional preenche em Meu perfil),
 * com movimentos de entrada, rolagem e interação, sons curtos nos toques e
 * todas as cores vindas da paleta do tema escolhido no painel.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase, Profile, Availability, ScheduleBreak } from '@/lib/supabase'
import type { AgendaBlock } from '@/lib/ScheduleConfig'
import type { Palette } from '@/lib/palettes'
import { getFont } from '@/lib/fonts'
import { getTemplate } from '@/lib/templates'
import { GlobalStyles } from '@/lib/ds'
import { PREMIUM_CSS } from './premiumStyles'
import { premiumVariant, VARIANT_COPY, PLATE, WEEK_GOAL, WEEK_DAYS, WEEK_MINS, PAIN_SPOTS, PAIN_LEVELS, SPEECH_AGES, pickPractices, TASKS, VISITS, BRUSH_TOTAL, BRUSH_PARTS, TEETH, PETS, humanYears, petStage, SKINS, ROUTINE, type PremiumVariant } from './premiumVariants'

type Template = ReturnType<typeof getTemplate>

/** Quem usa a página premium: veja premiumVariant() em premiumVariants.ts. */
export function usesPremiumPage(profession: string | null | undefined, templateKey: string): boolean {
  return premiumVariant(profession, templateKey) !== null
}

type Props = {
  profile: Profile
  avail: Availability[]
  agendaBlocks: AgendaBlock[]
  schedBreaks: ScheduleBreak[]
  th: Palette
  tmpl: Template
  specIcons: Record<string, string>
  /** Acabamento da profissão (saúde mental ou nutrição) */
  variant: PremiumVariant
  /** Página de exemplo: não lê nem grava nada no banco. */
  demo?: boolean
  /** Versão infantil da página (interruptor "Página infantil" em Meu perfil). */
  kids?: boolean
}

// ── utilidades ─────────────────────────────────────────────────────────────
const pad = (n: number) => String(n).padStart(2, '0')
const brl = (v: number) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })
const isoLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }

function genSlots(start: string, end: string, mins: number) {
  const out: string[] = []
  let [h, m] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  while (h < eh || (h === eh && m < em)) {
    out.push(`${pad(h)}:${pad(m)}`)
    m += mins; if (m >= 60) { h += Math.floor(m / 60); m = m % 60 }
  }
  return out
}

// ── sons (efeitos curtos, só depois do primeiro toque) ─────────────────────
const SFX: Record<string, number> = { clique: .35, cartao: .32, item: .22, mensagem: .3, resposta: .35, passagem: .22, pouso: .3, certo: .4, liga: .3 }

// ── ícones ─────────────────────────────────────────────────────────────────
const IcPin = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>
const IcMon = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>
const IcHeart = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/></svg>
const IcLeaf = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>
const IcSpine = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="2.5" width="8" height="4" rx="2"/><rect x="7.5" y="10" width="9" height="4" rx="2"/><rect x="8" y="17.5" width="8" height="4" rx="2"/><path d="M12 6.5V10M12 14v3.5"/></svg>
const IcMoon = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>
const IcClock = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
const IcPuzzle = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 4a2 2 0 1 0-4 0v1H6a1 1 0 0 0-1 1v4h1a2 2 0 1 1 0 4H5v4a1 1 0 0 0 1 1h4v-1a2 2 0 1 1 4 0v1h4a1 1 0 0 0 1-1v-4h-1a2 2 0 1 1 0-4h1V6a1 1 0 0 0-1-1h-4z"/></svg>
const IcPulse = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12h4l2-5 4 10 2-5h6"/></svg>
const IcTooth = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7.5 3C5 3 3.5 5 3.5 7.5c0 2 .8 3.4 1.4 5 .6 1.8.8 3.6 1.3 5.4.4 1.5 1 3.1 2.1 3.1 1.6 0 1.4-5.5 3.7-5.5s2.1 5.5 3.7 5.5c1.1 0 1.7-1.6 2.1-3.1.5-1.8.7-3.6 1.3-5.4.6-1.6 1.4-3 1.4-5C20.5 5 19 3 16.5 3c-2 0-2.8 1.2-4.5 1.2S9.5 3 7.5 3z"/></svg>
const IcPaw = () => <svg viewBox="0 0 24 24" fill="currentColor"><ellipse cx="7" cy="9" rx="2" ry="2.6"/><ellipse cx="12" cy="6.5" rx="2" ry="2.6"/><ellipse cx="17" cy="9" rx="2" ry="2.6"/><path d="M12 11.5c-3 0-6 3.6-6 6.2 0 1.7 1.4 2.3 3 2.3 1.2 0 2-.6 3-.6s1.8.6 3 .6c1.6 0 3-.6 3-2.3 0-2.6-3-6.2-6-6.2z"/></svg>
const IcTalk = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.3 9 9 0 0 1-3.8-.8L3 20.5l1.6-4.4A8 8 0 0 1 3 11.5 8.4 8.4 0 0 1 12 3.2a8.4 8.4 0 0 1 9 8.3z"/><path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/></svg>

// Página infantil: fonte arredondada e desenhos próprios (nada de personagem com dono).
const KIDS_FONT = { serif: "'Baloo 2', 'Nunito', system-ui, sans-serif", sans: "'Nunito', system-ui, -apple-system, sans-serif" }
const KidsStar = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.4l-5.6 3.1 1.3-6.2L3 9l6.3-.7z" fill="#FFD36E" stroke="#E9AE2C" strokeWidth="1.2" strokeLinejoin="round"/></svg>
)
const KidsCloud = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 80 44" aria-hidden="true"><path d="M20 40h42a14 14 0 0 0 1-28 18 18 0 0 0-34-3A13 13 0 0 0 20 40z" fill="#fff" stroke="var(--pale)" strokeWidth="2"/></svg>
)
const KidsBalloon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 30 56" aria-hidden="true"><ellipse cx="15" cy="15" rx="12" ry="14" fill="var(--lt)"/><path d="M13 28.5h4l-2 3z" fill="var(--lt)"/><path d="M15 31q-4 8 1 14t-1 10" fill="none" stroke="var(--md)" strokeWidth="1.2"/><ellipse cx="10.5" cy="10" rx="3" ry="4.5" fill="#fff" opacity=".45"/></svg>
)

// Bichinhos da página infantil (cartela original gerada para o Organiza+, sem personagem conhecido).
const Pet = ({ n, className }: { n: string; className?: string }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img className={'kp ' + (className || '')} src={'/kids/' + n + '.webp'} alt="" aria-hidden="true" loading="lazy" decoding="async"/>
)
const PARADE = ['urso','coelho','raposa','elefante','girafa','coruja','baleia','tartaruga','leao','gato','cachorro','passarinho']

const IcBolt = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/></svg>
const IcShield = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
const IcArrow = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
const IcDrop = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/></svg>
const IcSun = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>
const IcCheck = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>
const IcPrev = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="m15 18-6-6 6-6"/></svg>
const IcNext = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="m9 18 6-6-6-6"/></svg>
const IcWpp = () => <svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.18-1.41-.08-.12-.28-.2-.57-.35Zm-5.42 7.4a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88a9.88 9.88 0 0 1 9.88 9.89c0 5.45-4.44 9.88-9.89 9.88Z"/></svg>
const Check = () => <svg className="chk" viewBox="0 0 28 28"><circle cx="14" cy="14" r="13"/><path d="M8.5 14.5l3.6 3.6 7.4-7.6"/></svg>

function Monogram({ initials, ring }: { initials: string; ring: 'draw' | 'static' }) {
  return (
    <svg viewBox="0 0 112 112">
      {ring === 'draw'
        ? <circle className="ring" cx="56" cy="56" r="52"/>
        : <circle cx="56" cy="56" r="52" fill="none" stroke="currentColor" strokeOpacity=".55" strokeWidth="3"/>}
      <path className={ring === 'draw' ? 'leaf' : undefined} d="M56 30c8-10 20-12 24-11-1 5-5 16-17 20-4 1-7 0-7-9z" style={ring === 'static' ? { fill: 'var(--lt)' } : undefined}/>
      <text className={ring === 'draw' ? 'ini' : undefined} x="56" y="70" textAnchor="middle"
        style={ring === 'static' ? { fontFamily: 'var(--serif)', fontSize: 38, fill: 'currentColor' } : { fontFamily: 'var(--serif)' }}>{initials}</text>
    </svg>
  )
}

// ════════════════════════════════════════════════════════════════════════════
export default function PremiumProfile({ profile: P, avail, agendaBlocks, schedBreaks, th, tmpl, specIcons, variant, demo, kids }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const copy = VARIANT_COPY[variant]
  const font = getFont(P.font_style)
  const on = (id: string) => !(P.hidden_sections || []).includes(id)
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const initials = useMemo(() => {
    // ignora títulos como Dr., Dra., Prof. ao montar o monograma
    const w = P.name.trim().split(/\s+/).filter((x, i, all) => !(all.length > 1 && i === 0 && /^(dr|dra|prof|profa|psi)\.?$/i.test(x)))
    return ((w[0]?.[0] || '') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase()
  }, [P.name])
  const wppLink = P.whatsapp ? `https://wa.me/55${P.whatsapp.replace(/\D/g, '')}` : null
  const igLink = P.instagram ? `https://instagram.com/${P.instagram.replace('@', '').trim()}` : null
  const specs = (P.specialties && P.specialties.length > 0) ? P.specialties : (tmpl.defaultSpecs || [])
  const aboutPhoto = (P.gallery_urls || []).find(u => u !== P.photo_url) || P.photo_url
  const gallery = (P.gallery_urls || []).filter(u => u !== aboutPhoto)
  const testimonials = (P.testimonials || []).filter(t => t && t.text)
  const slotMin = avail[0]?.slot_minutes || 50
  const both = P.online && P.in_person
  const sectionVars = {
    '--p': th.primary, '--dk': th.dark, '--md': th.mid, '--lt': th.light, '--pale': th.pale, '--glow': th.glow,
    '--font-serif': kids ? KIDS_FONT.serif : font.serif, '--font-sans': kids ? KIDS_FONT.sans : font.sans,
  } as React.CSSProperties

  // ── som ────────────────────────────────────────────────────────────────
  const somOn = useRef(false)
  const [somUi, setSomUi] = useState(false)
  const pool = useRef<Record<string, HTMLAudioElement>>({})
  const lastPlay = useRef<Record<string, number>>({})
  function play(k: string, gap = 70) {
    if (!somOn.current) return
    const a = pool.current[k]; if (!a) return
    const n = performance.now(); if (lastPlay.current[k] && n - lastPlay.current[k] < gap) return
    lastPlay.current[k] = n
    const c = a.cloneNode() as HTMLAudioElement; c.volume = SFX[k]; c.play().catch(() => {})
  }
  const playRef = useRef(play); playRef.current = play
  function toggleSom(e: React.MouseEvent) {
    e.stopPropagation(); armed.current = true
    somOn.current = !somOn.current; setSomUi(somOn.current)
    if (somOn.current) play('liga')
    toast(somOn.current ? 'Som ligado' : 'Som desligado')
  }
  const armed = useRef(false)

  // ── aviso curto ────────────────────────────────────────────────────────
  const [toastTxt, setToastTxt] = useState(''); const toastT = useRef<ReturnType<typeof setTimeout>>(undefined)
  function toast(t: string) { setToastTxt(t); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToastTxt(''), 2600) }

  function track(type: string) {
    if (demo) return
    supabase.from('analytics_events').insert({ professional_id: P.id, event_type: type, metadata: {} }).then(() => {})
  }
  function openWpp(e: React.MouseEvent) {
    play('mensagem')
    if (demo || !wppLink) { e.preventDefault(); if (demo) toast('Na página real, abre o WhatsApp da profissional'); return }
    track('whatsapp_click')
  }
  function goBook() { play('clique'); document.getElementById('agendar')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }) }

  // ── abertura ───────────────────────────────────────────────────────────
  const [intro, setIntro] = useState<'on' | 'out' | 'gone'>('on')
  const [go, setGo] = useState(false)
  const introDone = useRef(false)
  const [profLine, setProfLine] = useState('')
  const profTxt = P.profession + (P.crm_cro_crp ? ' · ' + P.crm_cro_crp : '')

  function endIntro(fly: boolean) {
    if (introDone.current) return; introDone.current = true
    try { sessionStorage.setItem('pp-intro-' + P.slug, '1') } catch {}
    const r = root.current
    const mono = r?.querySelector<HTMLElement>('#introMono'), nav = r?.querySelector<HTMLElement>('#navMono')
    if (fly && !reduce && mono && nav) {
      const from = mono.getBoundingClientRect(), to = nav.getBoundingClientRect()
      const f = mono.cloneNode(true) as HTMLElement; f.id = 'flyer'
      Object.assign(f.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px' })
      r!.appendChild(f); mono.style.visibility = 'hidden'; nav.style.opacity = '0'
      requestAnimationFrame(() => { f.style.transform = `translate(${to.left - from.left}px,${to.top - from.top}px) scale(${to.width / from.width})` })
      setTimeout(() => { nav.style.transition = 'opacity .2s'; nav.style.opacity = '1'; f.remove(); playRef.current('pouso') }, 880)
    }
    setIntro('out'); setTimeout(() => setIntro('gone'), 900)
    setTimeout(() => setGo(true), fly ? 350 : 50)
  }

  useEffect(() => {
    let seen = false; try { seen = sessionStorage.getItem('pp-intro-' + P.slug) === '1' } catch {}
    const replay = new URLSearchParams(location.search).has('replay')
    if ((seen && !replay) || reduce) { introDone.current = true; setIntro('gone'); setGo(true); return }
    const t = setTimeout(() => endIntro(true), 2300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // rótulo que se "decodifica" quando o topo entra
  useEffect(() => {
    if (!go) return
    if (reduce) { setProfLine(profTxt); return }
    const ch = 'abcdefghijklmnopqrstuvwxyz0123456789'; let f = 0; const tot = 26
    const t = setInterval(() => {
      f++
      setProfLine(profTxt.split('').map((c, i) => c === ' ' || i < profTxt.length * f / tot ? c : ch[Math.random() * 36 | 0]).join(''))
      if (f >= tot) { clearInterval(t); setProfLine(profTxt) }
    }, 34)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go])

  // ── efeitos de rolagem e revelação (um só efeito, ligado ao DOM) ────────
  useEffect(() => {
    const r = root.current; if (!r) return
    for (const k in SFX) { const a = new Audio('/sons/premium/' + k + '.mp3'); a.preload = 'auto'; pool.current[k] = a }
    // o navegador só deixa tocar som depois de um toque: no primeiro toque o som liga sozinho
    const arm = (e: PointerEvent) => {
      if (armed.current || (e.target as HTMLElement).closest('#som')) return
      armed.current = true; somOn.current = true; setSomUi(true)
    }
    document.addEventListener('pointerdown', arm, { capture: true })

    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return
      const t = e.target as HTMLElement; t.classList.add('on'); io.unobserve(t)
      if (t.id === 'vals') Array.from(t.children).forEach((li, i) => setTimeout(() => li.classList.add('on'), 200 + i * 230))
      if (t.id === 'facts') t.querySelectorAll<HTMLElement>('[data-count]').forEach(countUp)
    }), { threshold: .15, rootMargin: '0px 0px -8% 0px' })
    r.querySelectorAll('.rv,#vals,#facts,#giant').forEach(el => io.observe(el))

    function countUp(el: HTMLElement) {
      const end = +(el.dataset.count || 0); if (reduce) { el.textContent = String(end); return }
      const t0 = performance.now(), d = 1100
      const f = (t: number) => { const k = Math.min(1, (t - t0) / d); el.textContent = String(Math.round(end * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(f) }
      requestAnimationFrame(f)
    }

    const nav = r.querySelector<HTMLElement>('.nav')!, prog = r.querySelector<HTMLElement>('#progress')!
    const qWords = Array.from(r.querySelectorAll<HTMLElement>('#quote1 span'))
    const cards = Array.from(r.querySelectorAll<HTMLElement>('.card'))
    const wpp = r.querySelector<HTMLElement>('#wpp')
    const flow = r.querySelector<HTMLElement>('#flow')
    const fio = r.querySelector<SVGSVGElement>('#fio')
    const pBase = fio?.querySelector<SVGPathElement>('.base'), pDraw = fio?.querySelector<SVGPathElement>('.draw'), tip = fio?.querySelector<SVGCircleElement>('.tip')
    let fioLen = 0
    function buildFio() {
      if (!flow || !fio || !pBase || !pDraw) return
      const w = flow.clientWidth, h = flow.clientHeight; fio.setAttribute('viewBox', `0 0 ${w} ${h}`)
      // o fio corre na margem esquerda, fora do texto
      const content = Math.min(1120, w - 40), gut = (w - content) / 2
      const cx = gut > 60 ? gut / 2 : Math.max(6, gut * .35), amp = gut > 60 ? Math.min(36, gut / 2 - 8) : 3
      const n = Math.max(4, Math.round(h / 420)); let d = `M ${cx} 0`
      for (let i = 1; i <= n; i++) { const py = h * (i - 1) / n, y = h * i / n, dir = i % 2 ? 1 : -1; d += ` C ${cx + amp * dir} ${py + (y - py) * .33}, ${cx + amp * dir} ${py + (y - py) * .66}, ${cx} ${y}` }
      pBase.setAttribute('d', d); pDraw.setAttribute('d', d); fioLen = pDraw.getTotalLength()
      pDraw.style.strokeDasharray = String(fioLen); pDraw.style.strokeDashoffset = String(fioLen)
    }
    let lastCover = -1, wppOpened = false
    function onScroll() {
      const y = scrollY, vh = innerHeight, H = document.documentElement.scrollHeight - vh
      prog.style.transform = `scaleX(${H > 0 ? y / H : 0})`
      // fundo sólido assim que a página rola, para o nome do menu não embolar com o texto do topo
      nav.classList.toggle('solid', y > 12)
      const q = r!.querySelector('#quote1')
      if (q) {
        const b = q.getBoundingClientRect(); const qp = Math.min(1, Math.max(0, (vh * .85 - b.top) / (b.height + vh * .35)))
        const lit = Math.round(qp * qWords.length); qWords.forEach((w, i) => w.classList.toggle('lit', i < lit))
      }
      if (fioLen && flow && pDraw && tip) {
        const b = flow.getBoundingClientRect(); const fp = Math.min(1, Math.max(0, (vh * .6 - b.top) / b.height))
        pDraw.style.strokeDashoffset = String(fioLen * (1 - fp))
        const pt = pDraw.getPointAtLength(fioLen * fp); tip.setAttribute('cx', String(pt.x)); tip.setAttribute('cy', String(pt.y))
        tip.style.opacity = fp > 0 && fp < 1 ? '1' : '0'
      }
      // cartões empilhados: o de trás encolhe e escurece quando o próximo cobre
      let cover = -1
      cards.forEach((c, i) => {
        const nx = cards[i + 1]; if (!nx) { c.style.transform = ''; c.style.filter = ''; return }
        const a = c.getBoundingClientRect(), b = nx.getBoundingClientRect()
        const k = Math.min(1, Math.max(0, (a.bottom - b.top) / a.height))
        c.style.transform = `scale(${1 - k * .06})`; c.style.filter = `brightness(${1 - k * .35})`; if (k > .55) cover = i
      })
      if (cover !== lastCover) { if (cover > lastCover) playRef.current('passagem', 400); lastCover = cover }
      const ap = r!.querySelector<HTMLElement>('#aboutPhoto')
      if (ap?.parentElement) { const b = ap.parentElement.getBoundingClientRect(); if (b.bottom > 0 && b.top < vh) ap.style.transform = `translateY(${((b.top + b.height / 2 - vh / 2) / vh) * -40}px)` }
      // WhatsApp flutuante: aparece depois do topo, some em cima do agendamento
      if (wpp) {
        const ag = document.getElementById('agendar')?.getBoundingClientRect()
        const show = y > vh * .9 && !(ag && ag.top < vh * .6 && ag.bottom > vh * .4)
        wpp.classList.toggle('show', show)
        if (show && !wppOpened && y > H * .45) { wppOpened = true; wpp.classList.add('open'); setTimeout(() => wpp.classList.remove('open'), 3200) }
      }
    }
    let ticking = false
    const sc = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false }) } }
    const rs = () => { buildFio(); onScroll() }
    addEventListener('scroll', sc, { passive: true }); addEventListener('resize', rs)
    const t1 = setTimeout(rs, 400); buildFio(); onScroll()

    // especialidades: inclinação leve com o mouse
    const specEls = Array.from(r.querySelectorAll<HTMLElement>('.spec'))
    const offs: Array<() => void> = []
    if (matchMedia('(hover:hover)').matches && !reduce) specEls.forEach(s => {
      const mv = (e: PointerEvent) => { const b = s.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, yy = (e.clientY - b.top) / b.height - .5; s.style.transform = `perspective(600px) rotateY(${x * 10}deg) rotateX(${-yy * 10}deg) translateY(-4px)` }
      const lv = () => { s.style.transform = '' }
      s.addEventListener('pointermove', mv); s.addEventListener('pointerleave', lv)
      offs.push(() => { s.removeEventListener('pointermove', mv); s.removeEventListener('pointerleave', lv) })
    })
    return () => {
      document.removeEventListener('pointerdown', arm, { capture: true }); io.disconnect()
      removeEventListener('scroll', sc); removeEventListener('resize', rs); clearTimeout(t1); offs.forEach(f => f())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── respiração guiada (4 s puxa, 4 s segura, 6 s solta, 4 ciclos) ──────
  const [breath, setBreath] = useState<{ phase: '' | 'in' | 'hold' | 'out' | 'end'; label: string; n: number; cycle: number }>({ phase: '', label: 'Toque', n: 0, cycle: -1 })
  const bTimers = useRef<ReturnType<typeof setTimeout>[]>([])
  function bStop() { bTimers.current.forEach(clearTimeout); bTimers.current = []; setBreath({ phase: '', label: 'Toque', n: 0, cycle: -1 }) }
  function bStep(label: string, phase: 'in' | 'hold' | 'out', secs: number, cycle: number, at: number) {
    for (let s = 0; s < secs; s++) bTimers.current.push(setTimeout(() => setBreath({ phase, label, n: secs - s, cycle }), (at + s) * 1000))
  }
  function bStart() {
    if (breath.phase) { bStop(); return }
    play('clique')
    for (let c = 0; c < 4; c++) { const at = c * 14; bStep('Inspire', 'in', 4, c, at); bStep('Segure', 'hold', 4, c, at + 4); bStep('Solte', 'out', 6, c, at + 8) }
    bTimers.current.push(setTimeout(() => { setBreath({ phase: 'end', label: 'Muito bem', n: 0, cycle: 4 }); playRef.current('resposta') }, 56000))
    bTimers.current.push(setTimeout(bStop, 60000))
  }
  useEffect(() => () => bTimers.current.forEach(clearTimeout), [])

  // ── semana ativa (Personal): dias e minutos somam os minutos da semana ─
  const [week, setWeek] = useState<boolean[]>(() => WEEK_DAYS.map(() => false))
  const [wkMin, setWkMin] = useState(30)
  const wkTotal = week.filter(Boolean).length * wkMin
  const wkHit = useRef(false)
  useEffect(() => {
    if (wkTotal >= WEEK_GOAL && !wkHit.current) { wkHit.current = true; playRef.current('certo') }
    if (wkTotal < WEEK_GOAL) wkHit.current = false
  }, [wkTotal])
  function toggleDay(i: number) { play('item'); setWeek(w => w.map((v, j) => j === i ? !v : v)) }
  const wkMsg = wkTotal === 0 ? 'Toque nos dias em que dá para você se mexer.'
    : wkTotal < WEEK_GOAL ? `Faltam ${WEEK_GOAL - wkTotal} minutos para os ${WEEK_GOAL} por semana que a OMS recomenda para adultos. Dá para chegar lá aos poucos.`
    : 'Isso já fica dentro da recomendação da OMS, de 150 a 300 minutos de atividade moderada por semana. No treino a gente organiza isso no seu ritmo.'

  // ── onde você sente? (Fisioterapia): regiões do corpo e intensidade ──
  const [pain, setPain] = useState<string[]>([])
  const [painLast, setPainLast] = useState('')
  const [painLvl, setPainLvl] = useState('')
  const [painSent, setPainSent] = useState(false)
  function togglePain(k: string) {
    play('item'); setPainSent(false)
    setPain(a => a.includes(k) ? a.filter(x => x !== k) : [...a, k])
    setPainLast(l => (pain.includes(k) && l === k) ? '' : k)
  }
  function pickLvl(k: string) { play('clique'); setPainSent(false); setPainLvl(k) }
  const painNames = PAIN_SPOTS.filter(x => pain.includes(x.k)).map(x => x.t)
  const painJoin = painNames.length < 2 ? (painNames[0] || '') : painNames.slice(0, -1).join(', ') + ' e ' + painNames[painNames.length - 1]
  const painSpot = PAIN_SPOTS.find(x => x.k === painLast && pain.includes(x.k))
  const painLevel = PAIN_LEVELS.find(x => x.k === painLvl)
  const painMsg = !pain.length ? 'Toque no corpo, ou nos nomes abaixo, onde você sente dor ou desconforto.'
    : [painSpot?.txt, painLevel ? painLevel.txt : 'Agora marque como está a dor.'].filter(Boolean).join(' ')
  function painToBooking() {
    if (!pain.length) return
    const lvlTxt = painLvl === 'leve' ? 'leve' : painLvl === 'media' ? 'atrapalha a rotina' : painLvl === 'forte' ? 'forte' : ''
    setNotes('Sinto dor em: ' + painJoin.toLowerCase() + '.' + (lvlTxt ? ' Intensidade: ' + lvlTxt + '.' : ''))
    setPainSent(true); playRef.current('certo'); goBook()
  }

  // ── a fala em cada idade (Fonoaudiologia): referência geral, não avaliação ──
  const [speechAge, setSpeechAge] = useState<string>('2')
  const speech = SPEECH_AGES.find(a => a.k === speechAge) || SPEECH_AGES[1]
  function pickAge(k: string) { if (k !== speechAge) { play('item'); setSpeechAge(k) } }
  const practices = pickPractices(P.specialties)
  const [practiceK, setPracticeK] = useState<string>(practices[0]?.k || 'reiki')
  const practice = practices.find(x => x.k === practiceK) || practices[0]
  function pickPractice(k: string) { if (k !== practiceK) { play('item'); setPracticeK(k) } }
  const [taskK, setTaskK] = useState<string>(TASKS[0].k)
  const [taskStep, setTaskStep] = useState(0)
  const task = TASKS.find(x => x.k === taskK) || TASKS[0]
  function pickTask(k: string) { if (k !== taskK) { play('item'); setTaskK(k); setTaskStep(0) } }
  function nextStep() { play('item'); setTaskStep(n => (n + 1) % (task.steps.length + 1)) }
  const [visitK, setVisitK] = useState<string>(VISITS[0].k)
  const [visitDone, setVisitDone] = useState<number[]>([])
  const visit = VISITS.find(x => x.k === visitK) || VISITS[0]
  function pickVisit(k: string) { if (k !== visitK) { play('item'); setVisitK(k); setVisitDone([]) } }
  const [petK, setPetK] = useState<string>(PETS[0].k)
  const [petAge, setPetAge] = useState(5)
  const pet = PETS.find(x => x.k === petK) || PETS[0]
  const petHuman = humanYears(pet.step, petAge)
  const stage = petStage(petHuman)
  function pickPet(k: string) { if (k !== petK) { play('item'); setPetK(k) } }
  function petStep(d: number) { const n = Math.max(1, Math.min(20, petAge + d)); if (n !== petAge) { play('item'); setPetAge(n) } }
  const [brushT, setBrushT] = useState(0)
  const [brushOn, setBrushOn] = useState(false)
  const brushDone = brushT >= BRUSH_TOTAL
  const brushQ = Math.min(BRUSH_PARTS.length - 1, Math.floor(brushT / (BRUSH_TOTAL / BRUSH_PARTS.length)))
  useEffect(() => {
    if (!brushOn) return
    let last = performance.now()
    const id = setInterval(() => {
      const now = performance.now(); const dt = (now - last) / 1000; last = now
      setBrushT(t => Math.min(BRUSH_TOTAL, t + dt))
    }, 200)
    return () => clearInterval(id)
  }, [brushOn])
  useEffect(() => { if (brushOn && brushDone) setBrushOn(false) }, [brushOn, brushDone])
  useEffect(() => { if (brushT > 0) playRef.current('item') }, [brushQ, brushDone]) // eslint-disable-line react-hooks/exhaustive-deps
  function brushToggle() { if (brushDone) { setBrushT(0); setBrushOn(true) } else setBrushOn(o => !o) }
  const brushLeft = Math.ceil(BRUSH_TOTAL - brushT)
  function toggleVisit(i: number) { play('item'); setVisitDone(d => d.includes(i) ? d.filter(x => x !== i) : [...d, i]) }

  // ── rotina de pele (Estética): tipo de pele, manhã ou noite, e cada passo marcado ──
  const [skinK, setSkinK] = useState<typeof SKINS[number]['k']>('mista')
  const [skinT, setSkinT] = useState<'manha' | 'noite'>('manha')
  const [skinDone, setSkinDone] = useState<number[]>([])
  const skinSteps = ROUTINE[skinT]
  const skinAll = skinDone.length === skinSteps.length
  function pickSkin(k: typeof SKINS[number]['k']) { if (k !== skinK) { play('item'); setSkinK(k); setSkinDone([]) } }
  function pickSkinT(t: 'manha' | 'noite') { if (t !== skinT) { play('clique'); setSkinT(t); setSkinDone([]) } }
  function toggleSkin(i: number) {
    const next = skinDone.includes(i) ? skinDone.filter(x => x !== i) : [...skinDone, i]
    play(next.length === skinSteps.length ? 'certo' : 'item')
    setSkinDone(next)
  }

  // ── prato colorido (Nutrição): cada toque coloca uma cor no prato ─────
  const [plate, setPlate] = useState<string[]>([])
  const [plateTxt, setPlateTxt] = useState('')
  const plateT = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => plateT.current.forEach(clearTimeout), [])
  function addColor(k: string) {
    const c = PLATE.find(x => x.k === k)!
    setPlateTxt(c.txt)
    if (plate.includes(k)) { play('item'); return }
    const next = [...plate, k]; setPlate(next)
    if (next.length === PLATE.length) {
      plateT.current.push(setTimeout(() => playRef.current('certo'), 450))
      plateT.current.push(setTimeout(() => setPlateTxt('Prato colorido! Na consulta a gente monta o seu, do seu jeito e com o que você gosta.'), 2600))
    }
    else play('item')
  }
  function resetPlate() { play('clique'); plateT.current.forEach(clearTimeout); plateT.current = []; setPlate([]); setPlateTxt('') }
  const wedge = (i: number) => {
    const n = PLATE.length, a0 = (-90 + i * 360 / n + 1.5) * Math.PI / 180, a1 = (-90 + (i + 1) * 360 / n - 1.5) * Math.PI / 180, r = 70
    const x0 = 100 + r * Math.cos(a0), y0 = 100 + r * Math.sin(a0), x1 = 100 + r * Math.cos(a1), y1 = 100 + r * Math.sin(a1)
    return `M100 100 L${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`
  }

  // ── galeria arrastável ─────────────────────────────────────────────────
  const track_ = useRef<HTMLDivElement>(null)
  const [gi, setGi] = useState(0)
  const [lightbox, setLightbox] = useState<string | null>(null)
  const drag = useRef<{ x: number | null; sl: number; moved: boolean }>({ x: null, sl: 0, moved: false })
  function gUpdate() {
    const el = track_.current; if (!el) return
    const shots = Array.from(el.children) as HTMLElement[]; const c = el.scrollLeft + el.clientWidth / 2
    let best = 0, bd = 1e9
    shots.forEach((s, i) => {
      const scx = s.offsetLeft + s.offsetWidth / 2, d = Math.abs(scx - c); if (d < bd) { bd = d; best = i }
      const img = s.querySelector('img'); if (img) img.style.transform = `translateX(${((scx - c) / el.clientWidth) * -12}%)`
    })
    setGi(prev => { if (prev !== best) playRef.current('cartao', 150); return best })
  }
  function gGo(i: number) {
    const el = track_.current; if (!el) return
    const n = Math.max(0, Math.min(el.children.length - 1, i)); const s = el.children[n] as HTMLElement
    el.scrollTo({ left: s.offsetLeft - (el.clientWidth - s.offsetWidth) / 2, behavior: 'smooth' })
  }
  useEffect(() => {
    const el = track_.current; if (!el) return
    const mv = (e: PointerEvent) => { const d = drag.current; if (d.x === null) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 4) d.moved = true; el.scrollLeft = d.sl - dx }
    const up = () => { const d = drag.current; if (d.x === null) return; d.x = null; el.classList.remove('drag'); gUpdate() }
    addEventListener('pointermove', mv); addEventListener('pointerup', up)
    const t = setTimeout(gUpdate, 300)
    return () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ── depoimentos estilo stories ─────────────────────────────────────────
  const [si, setSi] = useState(0)
  const [sPaused, setSPaused] = useState(false)
  const [storyVis, setStoryVis] = useState(false)
  const storyRef = useRef<HTMLDivElement>(null)
  const SD = 7000
  useEffect(() => {
    const el = storyRef.current; if (!el) return
    const o = new IntersectionObserver(([e]) => setStoryVis(e.isIntersecting), { threshold: .35 }); o.observe(el)
    return () => o.disconnect()
  }, [])
  function sGo(d: number) { play('clique'); setSi(p => (p + d + testimonials.length) % testimonials.length); setSPaused(false) }
  function penSplit(text: string) {
    // destaca as últimas palavras do depoimento com um traço de caneta
    const w = text.trim().split(/\s+/); if (w.length < 6) return { a: '', b: text }
    const k = Math.min(3, Math.floor(w.length / 3)); return { a: w.slice(0, -k).join(' ') + ' ', b: w.slice(-k).join(' ') }
  }

  // ── agendamento ────────────────────────────────────────────────────────
  const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d }, [])
  const [mod, setMod] = useState<'online' | 'presencial' | null>(P.online && !P.in_person ? 'online' : !P.online && P.in_person ? 'presencial' : null)
  const [calView, setCalView] = useState({ y: today.getFullYear(), m: today.getMonth() })
  const [selDate, setSelDate] = useState<string | null>(null)
  const [selTime, setSelTime] = useState<string | null>(null)
  const [taken, setTaken] = useState<string[]>([])
  const [cn, setCn] = useState(''); const [cp, setCp] = useState(''); const [ce, setCe] = useState(''); const [notes, setNotes] = useState('')
  const [submitting, setSub] = useState(false)
  const [bookError, setBookError] = useState('')
  const [done, setDone] = useState(false)
  const [calShow, setCalShow] = useState(false)
  const bkRef = useRef<HTMLDivElement>(null)
  const [leaves, setLeaves] = useState<React.CSSProperties[]>([])

  useEffect(() => {
    const el = bkRef.current; if (!el) return
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setCalShow(true); o.disconnect() } }, { threshold: .2 }); o.observe(el)
    return () => o.disconnect()
  }, [])
  // os dias entram em cascata quando a seção aparece e a cada troca de mês
  const [calIn, setCalIn] = useState(false)
  useEffect(() => {
    if (!calShow) return
    setCalIn(false)
    let r2 = 0
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setCalIn(true)) })
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2) }
  }, [calView, calShow])

  const availFor = (d: Date) => avail.find(a => a.day_of_week === d.getDay())
  function isDayBlocked(ds: string) {
    return agendaBlocks.some(b => {
      if (b.tipo === 'dia_inteiro') return b.data_inicial === ds
      if (b.tipo === 'ferias') return ds >= b.data_inicial && ds <= (b.data_final || b.data_inicial)
      return false
    })
  }
  function slotsFor(ds: string) {
    const d = new Date(ds + 'T12:00'); const a = availFor(d); if (!a) return []
    const br = schedBreaks.filter(b => b.weekday === d.getDay())
    return genSlots(a.start_time, a.end_time, a.slot_minutes).filter(s => {
      const x = toMin(s)
      if (agendaBlocks.some(b => b.tipo === 'horario' && b.data_inicial === ds && x >= toMin(b.hora_inicio || '00:00') && x < toMin(b.hora_fim || '23:59'))) return false
      return !br.some(b => x >= toMin(b.start_time) && x < toMin(b.end_time))
    })
  }
  const demoTaken = (ds: string) => { const seed = ds.split('-').reduce((a, b) => a * 31 + +b, 7); return slotsFor(ds).filter((_, i) => ((seed >> i) & 3) === 0) }

  useEffect(() => {
    if (!selDate) return
    if (demo) { setTaken(demoTaken(selDate)); return }
    supabase.from('appointments').select('appt_time')
      .eq('professional_id', P.id).eq('appt_date', selDate).in('status', ['pending', 'confirmed'])
      .then(({ data }) => setTaken((data || []).map(a => a.appt_time.slice(0, 5))))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selDate])

  const daySlots = selDate ? slotsFor(selDate) : []
  const nowH = new Date().getHours()
  const isTodaySel = selDate === isoLocal(today)
  const slotDisabled = (s: string) => taken.includes(s) || (isTodaySel && +s.slice(0, 2) <= nowH)

  // primeiro dia com atendimento (selo do topo)
  const nextDay = useMemo(() => {
    for (let i = 0; i < 30; i++) {
      const d = new Date(today); d.setDate(d.getDate() + i); const ds = isoLocal(d)
      if (!availFor(d) || isDayBlocked(ds)) continue
      const free = slotsFor(ds).filter(s => i > 0 || +s.slice(0, 2) > new Date().getHours())
      if (free.length) return (i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : d.toLocaleDateString('pt-BR', { weekday: 'long' }).replace(/^./, c => c.toUpperCase()))
    }
    return null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avail, agendaBlocks, schedBreaks])

  const modDefs = [
    ...(P.in_person ? [{ k: 'presencial' as const, t: 'Presencial', s: P.clinic_address || P.city || '', pr: P.presential_price, ic: <IcHeart/> }] : []),
    ...(P.online ? [{ k: 'online' as const, t: 'Online', s: P.online_platform ? 'via ' + P.online_platform : 'por vídeo', pr: P.online_price, ic: <IcMon/> }] : []),
  ]
  const md = modDefs.find(x => x.k === mod) || modDefs[0]
  const stepsOn = [true, !!selDate, !!selTime, done]

  function pickDay(ds: string) {
    if (both && !mod) { toast('Escolha antes se prefere online ou presencial'); return }
    setSelDate(ds); setSelTime(null); setBookError(''); play('clique')
  }
  function pickTime(s: string) {
    setSelTime(s); play('clique')
    setTimeout(() => document.getElementById('pp-form')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }), 350)
  }
  function fallLeaves() {
    if (reduce) return
    const cs = getComputedStyle(root.current!); const cols = ['--lt', '--p', '--gold', '--pale'].map(v => cs.getPropertyValue(v).trim())
    setLeaves(Array.from({ length: 34 }, (_, i) => ({
      left: Math.random() * 100 + '%', background: cols[i % 4], ['--dx' as string]: (Math.random() * 120 - 60) + 'px',
      ['--r' as string]: (Math.random() * 720 - 360) + 'deg', animationDuration: (1.8 + Math.random() * 1.6) + 's', animationDelay: (Math.random() * .5) + 's',
    } as React.CSSProperties)))
  }

  async function handleBook(e: React.FormEvent) {
    e.preventDefault()
    if (!selDate || !selTime) return
    setSub(true); setBookError(''); play('clique')
    if (demo) {
      setTimeout(() => { setSub(false); setDone(true); playRef.current('certo'); fallLeaves(); showDone() }, 1100)
      return
    }
    const apptPrice = mod === 'online' ? P.online_price : mod === 'presencial' ? P.presential_price : null
    const fmtPrice = apptPrice ? brl(apptPrice) : undefined
    const modalityLabel = mod === 'online' ? 'Online' : mod === 'presencial' ? 'Presencial' : undefined
    const { data: apptId, error } = await supabase.rpc('book_appointment', {
      p_professional_id: P.id, p_client_name: cn, p_client_phone: cp,
      p_client_email: ce || null, p_notes: notes || null,
      p_appt_date: selDate, p_appt_time: selTime + ':00',
      p_appointment_type: mod, p_appointment_price: apptPrice,
    })
    if (error?.code === '23505') {
      setTaken(prev => [...prev, selTime]); setSelTime(null)
      setBookError('Esse horário acabou de ser reservado por outra pessoa. Escolha outro horário.')
      setSub(false); return
    }
    if (!error) {
      track('booking_completed')
      if (apptId) {
        fetch('/api/patients/link-appointment', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ appointment_id: apptId }) }).catch(() => {})
        fetch('/api/email', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'new_booking', appointment_id: apptId, professional_id: P.id, client: cn, phone: cp, date: selDate, time: selTime, notes: notes || undefined, modality: modalityLabel, price: fmtPrice }) })
        if (ce) {
          fetch('/api/email', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type: 'booking_received', appointment_id: apptId, professional_id: P.id, client: cn, professional: P.name, date: selDate, time: selTime, modality: modalityLabel, price: fmtPrice }) })
        }
      }
      setDone(true); play('certo'); fallLeaves(); showDone()
    } else if (error.message?.includes('LIMITE_BASIC_200')) {
      setBookError('Esse profissional atingiu o limite de agendamentos deste mês. Entre em contato diretamente pelo WhatsApp para verificar disponibilidade.')
    } else {
      setBookError('Não foi possível confirmar o agendamento. Tente novamente ou entre em contato pelo WhatsApp.')
    }
    setSub(false)
  }
  function showDone() { setTimeout(() => bkRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }), 60) }
  function again() {
    setDone(false); setSelDate(null); setSelTime(null); setCn(''); setCp(''); setCe(''); setNotes(''); setLeaves([])
    if (both) setMod(null); play('clique')
  }

  // calendário do mês
  const first = new Date(calView.y, calView.m, 1), nDays = new Date(calView.y, calView.m + 1, 0).getDate()
  const canPrev = !(calView.y === today.getFullYear() && calView.m === today.getMonth())
  const monthLabel = first.toLocaleDateString('pt-BR', { month: 'long' }).replace(/^./, c => c.toUpperCase()) + ' de ' + calView.y
  const dayAvail = (dt: Date, ds: string) => {
    if (dt < today || isDayBlocked(ds) || !availFor(dt)) return false
    const sl = slotsFor(ds); if (+dt === +today) return sl.some(s => +s.slice(0, 2) > nowH)
    return sl.length > 0
  }

  const quote = copy.tmplPatch?.quote || tmpl.quote || 'Cuidar de si mesmo é o primeiro passo para uma vida plena.'
  const quoteWords = quote.split(' ')
  const em = new Set([quoteWords.length - 1, Math.max(0, Math.floor(quoteWords.length / 2) - 1)])
  const patch = copy.tmplPatch || {}
  const diffItems = patch.diffItems || tmpl.differentials?.items || []
  const marquee = diffItems.map(d => d.title)
  const nameWords = P.name.trim().split(/\s+/)
  const headline = patch.headline || tmpl.hero.headline || 'Um atendimento profissional pensado para você.'
  const hlWords = headline.replace(/\.$/, '').split(' ')
  const hlMarkFrom = Math.max(0, hlWords.length - 2)

  return (
    <div ref={root} className={'pp v-' + variant + (kids ? ' kids' : '')} style={sectionVars}>
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      {kids && <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;600;700;800&family=Nunito:wght@400;600;700;800&display=swap"/>}
      <GlobalStyles/>
      <style>{PREMIUM_CSS}</style>
      <div id="progress"/>

      {intro !== 'gone' && (
        <div id="intro" className={intro === 'out' ? 'out' : ''} onClick={() => endIntro(false)} aria-hidden="true">
          <div className="mono" id="introMono"><Monogram initials={initials} ring="draw"/></div>
          <div className="nm">
            {P.name.split('').map((c, i) => <span key={i} style={{ animationDelay: `${.7 + i * .035}s` }}>{c === ' ' ? '\u00a0' : c}</span>)}
            <small><span style={{ animationDelay: '1.25s' }}>{P.profession}</span></small>
          </div>
          <div className="skip">toque para pular</div>
        </div>
      )}

      <header className="nav">
        <a className="brand" href="#topo" aria-label="Início">
          <span className="m" id="navMono"><Monogram initials={initials} ring="static"/></span>
          <span><b>{P.name}</b><small>{P.profession}</small></span>
        </a>
        <div className="nav-r">
          <button className="som" id="som" aria-pressed={somUi} aria-label={somUi ? 'Desligar o som da página' : 'Ligar o som da página'} onClick={toggleSom}>
            <svg className="off" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/></svg>
            <svg className="on" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>
          </button>
          <button className="btn btn-p" onClick={goBook}>Agendar</button>
        </div>
      </header>

      <main id="topo">
        {/* TOPO */}
        <section className={'hero' + (go ? ' go' : '')} id="hero">
          {kids && <div className="kd-hero" aria-hidden="true"><KidsCloud className="kd kd-c1"/><KidsStar className="kd kd-s1"/><KidsStar className="kd kd-s2"/><KidsBalloon className="kd kd-b1"/><KidsCloud className="kd kd-c2"/></div>}
          <div className="aurora"><i/><i/><i/></div><div className="grain"/>
          <div className="wrap hero-g">
            <div>
              <div className="chips">
                {[P.city ? [<IcPin key="a"/>, P.city + (P.state ? ', ' + P.state : '')] : null,
                  P.online ? [<IcMon key="b"/>, 'Online'] : null,
                  P.in_person ? [<IcHeart key="c"/>, 'Presencial'] : null].filter(Boolean).map((c, i) => (
                  <span key={i} className="chip" style={{ transitionDelay: `${.15 + i * .09}s` }}>{(c as [React.ReactNode, string])[0]}{(c as [React.ReactNode, string])[1]}</span>
                ))}
              </div>
              <div className="prof">{profLine}</div>
              <h1>{nameWords.map((w, i) => <span key={i}><span className="mask"><span style={{ transitionDelay: `${i * .12}s` }}>{w}</span></span>{i < nameWords.length - 1 ? ' ' : ''}</span>)}</h1>
              <p className="hl">{hlWords.slice(0, hlMarkFrom).join(' ')} <span className="mark">{hlWords.slice(hlMarkFrom).join(' ')}</span>.</p>
              <p className="sub">{patch.heroSub || tmpl.hero.sub}</p>
              <div className="ctas">
                <button className="btn btn-p" onClick={goBook}><span>{tmpl.hero.cta || 'Agendar consulta'}</span><span className="arr"><IcArrow/></span></button>
                {(wppLink || demo) && <a className="btn btn-l" href={wppLink || '#'} target="_blank" rel="noopener" onClick={openWpp}><span style={{ width: 18, height: 18, display: 'inline-flex' }}><IcWpp/></span>WhatsApp</a>}
              </div>
            </div>
            <div className="photo">
              <div className="frame">
              <div className="orbit"/>
              {variant === 'nutri' && <div className="seeds" aria-hidden="true"><i/><i/><i/><i/></div>}
              {variant === 'fisio' && <div className="spine" aria-hidden="true">{[0,1,2,3,4,5,6,7,8].map(i => <i key={i} style={{ transitionDelay: `${.5 + i * .07}s` }}/>)}</div>}
              <div className="arch">
                {P.photo_url
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={P.photo_url} alt={'Foto de ' + P.name} decoding="async"/>
                  : <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: 'var(--lt)', fontFamily: 'var(--serif)', fontSize: 96 }}>{initials}</div>}
              </div>
              </div>
              {/* os selos ficam embaixo da foto, nunca em cima da pessoa */}
              <div className="floats">
              {nextDay && <div className="float f1"><span className="dot"/><div><b>{nextDay}</b><span>próximo dia com horários</span></div></div>}
              <div className="float f2"><span className="ic">{variant === 'nutri' ? <IcLeaf/> : variant === 'treino' ? <IcBolt/> : variant === 'fisio' ? <IcSpine/> : variant === 'fala' ? <IcTalk/> : variant === 'zen' ? <IcMoon/> : variant === 'ocupa' ? <IcPuzzle/> : variant === 'clinica' ? <IcPulse/> : variant === 'sorriso' ? <IcTooth/> : variant === 'pet' ? <IcPaw/> : variant === 'pele' ? <IcDrop/> : <IcShield/>}</span><div><b>{copy.badge.t}</b><span>{copy.badge.s}</span></div></div>
              {kids && <Pet n="urso" className="float f3 kd-bear"/>}
              </div>
            </div>
          </div>
          <div className="cue"><span/></div>
        </section>

        {marquee.length > 0 && (
          <div className="marquee" aria-hidden="true"><div className="t">{[...marquee, ...marquee, ...marquee, ...marquee].map((t, i) => <span key={i}>{t}</span>)}</div></div>
        )}

        {/* PRATO COLORIDO (Nutrição) */}
        {variant === 'nutri' && on('breathing') && (
          <section className="plate-s pad" id="prato">
            <div className="wrap br-g">
              <div className="rv">
                <span className="eyebrow">Um minuto para você{kids && <Pet n="coelho" className="kp-ey"/>}</span>
                <h2 className="title">Quantas cores tem <em>o seu prato?</em></h2>
                <p className="lead">Cada cor de alimento traz nutrientes diferentes. Toque nas cores e monte um prato bem variado.</p>
              </div>
              <div className="rv">
                <div className={'plate' + (plate.length ? ' started' : '') + (plate.length === PLATE.length ? ' full' : '')}>
                  <span className="halo"/>
                  <svg viewBox="0 0 200 200" aria-hidden="true">
                    <circle className="rim" cx="100" cy="100" r="96"/>
                    <circle className="rim2" cx="100" cy="100" r="82"/>
                    <g className="wds">
                      {PLATE.map((c, i) => <path key={'g' + c.k} className="ghost" d={wedge(i)}/>)}
                      {PLATE.map((c, i) => <path key={c.k} className={'wd' + (plate.includes(c.k) ? ' on' : '')} d={wedge(i)} style={{ fill: c.c }}/>)}
                    </g>
                    <circle className="hub" cx="100" cy="100" r="25"/>
                    <text className="hub-n" x="100" y="103" textAnchor="middle">{plate.length}/{PLATE.length}</text>
                    <text className="hub-s" x="100" y="115" textAnchor="middle">cores</text>
                  </svg>
                </div>
                <div className="pl-chips">{PLATE.map(c => (
                  <button key={c.k} type="button" className="pl-chip" aria-pressed={plate.includes(c.k)} style={{ ['--c' as string]: c.c } as React.CSSProperties} onClick={() => addColor(c.k)}>
                    <i/>{c.t}
                  </button>
                ))}</div>
                <p className="pl-msg" key={plateTxt} aria-live="polite">{plateTxt || 'Comece por qualquer cor.'}</p>
                {plate.length > 0 && <button type="button" className="pl-reset" onClick={resetPlate}>Montar de novo</button>}
              </div>
            </div>
          </section>
        )}

        {/* SEMANA ATIVA (Personal) */}
        {variant === 'treino' && on('breathing') && (
          <section className="week-s pad" id="semana">
            <div className="wrap br-g">
              <div className="rv">
                <span className="eyebrow">Um minuto para você{kids && <Pet n="coelho" className="kp-ey"/>}</span>
                <h2 className="title">Quanto você <em>se mexe na semana?</em></h2>
                <p className="lead">Marque os dias em que dá para treinar e quanto tempo você tem. A conta mostra onde você está.</p>
              </div>
              <div className="rv">
                <div className={'wk' + (wkTotal >= WEEK_GOAL ? ' hit' : '')}>
                  <div className="wk-top">
                    <div className="wk-n"><b>{wkTotal}</b><span>min por semana</span></div>
                    <div className="wk-meta">meta da OMS<b>{WEEK_GOAL}+</b></div>
                  </div>
                  <div className="wk-track"><i style={{ transform: `scaleX(${Math.min(1, wkTotal / 300)})` }}/><span className="g" style={{ left: `${WEEK_GOAL / 300 * 100}%` }}/></div>
                  <div className="wk-days">{WEEK_DAYS.map((d, i) => (
                    <button key={d} type="button" className="wk-d" aria-pressed={week[i]} aria-label={d + (week[i] ? ', marcado' : '')} onClick={() => toggleDay(i)}>
                      <span className="bar"><i style={{ transform: `scaleY(${week[i] ? wkMin / 60 : 0})` }}/></span><small>{d}</small>
                    </button>
                  ))}</div>
                  <div className="wk-mins">{WEEK_MINS.map(m => (
                    <button key={m} type="button" className="wk-m" aria-pressed={wkMin === m} onClick={() => { setWkMin(m); play('clique') }}>{m} min</button>
                  ))}</div>
                </div>
                <p className="pl-msg" key={wkMsg} aria-live="polite">{wkMsg}</p>
              </div>
            </div>
          </section>
        )}

        {/* A FALA EM CADA IDADE (Fonoaudiologia) */}
        {variant === 'fala' && on('breathing') && (
          <section className="talk-s pad" id="fala">
            <div className="wrap br-g">
              <div className="rv">
                <span className="eyebrow">Um minuto para você{kids && <Pet n="coelho" className="kp-ey"/>}</span>
                <h2 className="title">Como a fala <em>cresce com a criança</em></h2>
                <p className="lead">Escolha a idade e veja o que costuma aparecer na fala. Cada criança tem o seu ritmo: isto é uma referência, não uma avaliação.</p>
              </div>
              <div className="rv">
                <div className="tk">
                  <div className="tk-ages" role="tablist" aria-label="Idade">{SPEECH_AGES.map(a => (
                    <button key={a.k} type="button" role="tab" className="tk-age" aria-selected={a.k === speechAge} onClick={() => pickAge(a.k)}>{a.t}</button>
                  ))}</div>
                  <div className="tk-stage">
                    <span className="tk-kid" aria-hidden="true"><i/><i/><i/></span>
                    <p className="tk-bubble" key={speech.k}>“{speech.say}”</p>
                  </div>
                  <ul className="tk-list" key={'l' + speech.k}>{speech.items.map((it, i) => (
                    <li key={it} style={{ animationDelay: `${.08 + i * .09}s` }}><span className="tk-ok"><IcCheck/></span>{it}</li>
                  ))}</ul>
                </div>
                <p className="pl-msg">Se algo disso ainda não aparece, ou se você ficou com dúvida, vale conversar com uma fonoaudióloga ou fonoaudiólogo.</p>
              </div>
            </div>
          </section>
        )}

        {/* ANOS DE GENTE (Veterinária) */}
        {variant === 'pet' && on('breathing') && (
          <section className="pet-s pad" id="idade">
            <div className="wrap br-g">
              <div className="rv">
                <span className="eyebrow">Um minuto para você{kids && <Pet n="coelho" className="kp-ey"/>}</span>
                <h2 className="title">Quantos anos ele tem <em>em anos de gente?</em></h2>
                <p className="lead">Escolha o tipo de pet e a idade dele. É uma conta aproximada, feita para brincar.</p>
              </div>
              <div className="rv">
                <div className="pt">
                  <div className="pt-tabs" role="tablist" aria-label="Tipo de pet">{PETS.map(x => (
                    <button key={x.k} type="button" role="tab" className="pt-tab" aria-selected={x.k === pet.k} onClick={() => pickPet(x.k)}>{x.t}</button>
                  ))}</div>
                  <div className="pt-age">
                    <button type="button" className="pt-step" aria-label="Menos um ano" onClick={() => petStep(-1)} disabled={petAge <= 1}>−</button>
                    <div><b>{petAge}</b><span>{petAge === 1 ? 'ano de idade' : 'anos de idade'}</span></div>
                    <button type="button" className="pt-step" aria-label="Mais um ano" onClick={() => petStep(1)} disabled={petAge >= 20}>+</button>
                  </div>
                  <div className="pt-res" key={pet.k + petAge}>
                    <span className="pt-paw" aria-hidden="true"><IcPaw/></span>
                    <b>≈ {petHuman}</b>
                    <span>anos de gente</span>
                  </div>
                  <p className="pt-tip" key={'s' + stage.t}><b>{stage.t}.</b> {stage.tip}</p>
                </div>
                <p className="pl-msg">Se o seu pet parou de comer, está com dificuldade para respirar ou se machucou, procure atendimento na hora.</p>
              </div>
            </div>
          </section>
        )}

        {/* ROTINA DE PELE (Estética) */}
        {variant === 'pele' && on('breathing') && (
          <section className="pele-s pad" id="rotina">
            <div className="wrap br-g">
              <div className="rv">
                <span className="eyebrow">Um minuto para você{kids && <Pet n="coelho" className="kp-ey"/>}</span>
                <h2 className="title">Monte a sua <em>rotina de pele</em></h2>
                <p className="lead">Escolha o seu tipo de pele e a hora do dia. Toque em cada passo quando terminar.</p>
              </div>
              <div className="rv">
                <div className="sk">
                  <div className="sk-tabs" role="tablist" aria-label="Tipo de pele">{SKINS.map(x => (
                    <button key={x.k} type="button" role="tab" className="sk-tab" aria-selected={x.k === skinK} onClick={() => pickSkin(x.k)}>{x.t}</button>
                  ))}</div>
                  <div className={'sk-time' + (skinT === 'noite' ? ' night' : '')} role="group" aria-label="Hora do dia">
                    <i aria-hidden="true"/>
                    <button type="button" aria-pressed={skinT === 'manha'} onClick={() => pickSkinT('manha')}><IcSun/>Manhã</button>
                    <button type="button" aria-pressed={skinT === 'noite'} onClick={() => pickSkinT('noite')}><IcMoon/>Noite</button>
                  </div>
                  <ol className="sk-steps" key={skinK + skinT}>{skinSteps.map((st, i) => (
                    <li key={st.k} style={{ animationDelay: `${.06 + i * .08}s` }}>
                      <button type="button" role="checkbox" aria-checked={skinDone.includes(i)} className={'sk-step' + (skinDone.includes(i) ? ' on' : '')} onClick={() => toggleSkin(i)}>
                        <span className="sk-n">{skinDone.includes(i) ? <IcCheck/> : i + 1}</span>
                        <span className="sk-tx"><b>{st.t}</b><small>{st.tip[skinK]}</small></span>
                      </button>
                    </li>
                  ))}</ol>
                  <div className="sk-bar" aria-hidden="true"><i style={{ transform: `scaleX(${skinDone.length / skinSteps.length})` }}/></div>
                  <p className={'sk-msg' + (skinAll ? ' ok' : '')} key={'m' + skinAll + skinT} aria-live="polite">
                    {skinAll ? (skinT === 'manha' ? 'Rotina da manhã completa. Se ficar no sol, reaplique o protetor.' : 'Rotina da noite completa. Constância vale mais que muitos produtos.') : `${skinDone.length} de ${skinSteps.length} passos feitos`}
                  </p>
                </div>
                <p className="pl-msg">Coceira, ardência que não passa, ferida que não cicatriza ou pinta que mudou de cor pedem avaliação com dermatologista.</p>
              </div>
            </div>
          </section>
        )}

        {/* ESCOVE JUNTO COMIGO (Odontologia) */}
        {variant === 'sorriso' && on('breathing') && (
          <section className="sor-s pad" id="escovar">
            <div className="wrap br-g">
              <div className="rv">
                <span className="eyebrow">Um minuto para você{kids && <Pet n="coelho" className="kp-ey"/>}</span>
                <h2 className="title">Escove junto <em>comigo</em></h2>
                <p className="lead">São 2 minutos, 30 segundos em cada parte da boca. Aperte o botão, pegue a escova e siga o desenho.</p>
              </div>
              <div className="rv">
                <div className="sr">
                  <div className="sr-top">
                    <b className="sr-time" aria-live="off">{Math.floor(brushLeft / 60)}:{String(brushLeft % 60).padStart(2, '0')}</b>
                    <span className="sr-part">{brushDone ? 'Tudo escovado' : brushT > 0 ? BRUSH_PARTS[brushQ].t : 'Pronto para começar'}</span>
                  </div>
                  <div className="sr-bars" aria-hidden="true">{BRUSH_PARTS.map((_, i) => {
                    const seg = BRUSH_TOTAL / BRUSH_PARTS.length
                    const fill = Math.max(0, Math.min(1, (brushT - i * seg) / seg))
                    return <i key={i}><b style={{ transform: `scaleX(${fill})` }}/></i>
                  })}</div>
                  <svg className={'sr-mouth' + (brushDone ? ' done' : '')} viewBox="0 0 200 160" aria-hidden="true">{TEETH.map((d, i) => (
                    <rect key={i} x={d.x - 6.5} y={d.y - 8} width="13" height="16" rx="5"
                      className={'tt' + (brushDone || (brushT > 0 && d.q < brushQ) ? ' ok' : brushT > 0 && d.q === brushQ ? ' on' : '')}/>
                  ))}</svg>
                  <button type="button" className="sr-btn" onClick={brushToggle}>
                    {brushDone ? 'Escovar de novo' : brushOn ? 'Pausar' : brushT > 0 ? 'Continuar' : 'Começar os 2 minutos'}
                  </button>
                  <p className="sr-tip" key={brushDone ? 'ok' : brushT > 0 ? 'q' + brushQ : 'x'}>
                    {brushDone ? 'Pronto, 2 minutos. Agora é a vez do fio dental.' : brushT > 0 ? BRUSH_PARTS[brushQ].tip : 'Use uma escova macia e escove com calma, sem fazer força.'}
                  </p>
                </div>
                <p className="pl-msg">Dor, gengiva sangrando ou um dente quebrado? Não espere a próxima revisão: marque uma avaliação.</p>
              </div>
            </div>
          </section>
        )}

        {/* PREPARE A SUA CONSULTA (Medicina) */}
        {variant === 'clinica' && on('breathing') && (
          <section className="med-s pad" id="consulta">
            <div className="wrap br-g">
              <div className="rv">
                <span className="eyebrow">Um minuto para você{kids && <Pet n="coelho" className="kp-ey"/>}</span>
                <h2 className="title">Prepare a sua <em>consulta</em></h2>
                <p className="lead">Escolha o tipo de consulta e marque o que você já separou. Assim nada fica para trás no dia.</p>
              </div>
              <div className="rv">
                <div className="md">
                  <div className="md-tabs" role="tablist" aria-label="Tipo de consulta">{VISITS.map(x => (
                    <button key={x.k} type="button" role="tab" className="md-tab" aria-selected={x.k === visit.k} onClick={() => pickVisit(x.k)}>{x.t}</button>
                  ))}</div>
                  <div className={'md-pulse' + (visitDone.length === visit.items.length ? ' full' : '')} aria-hidden="true">
                    <svg viewBox="0 0 300 48" preserveAspectRatio="none">
                      <path className="md-bg" d="M0 26H96l10-14 12 30 12-38 10 30 8-8h152" pathLength={100}/>
                      <path className="md-fg" d="M0 26H96l10-14 12 30 12-38 10 30 8-8h152" pathLength={100} style={{ strokeDashoffset: 100 - (100 * visitDone.length) / visit.items.length }}/>
                    </svg>
                  </div>
                  <p className="md-count">{visitDone.length} de {visit.items.length} separados</p>
                  <ul className="md-list" key={visit.k}>{visit.items.map((it, i) => (
                    <li key={it} style={{ animationDelay: `${.06 + i * .08}s` }}>
                      <button type="button" role="checkbox" aria-checked={visitDone.includes(i)} className={visitDone.includes(i) ? 'on' : ''} onClick={() => toggleVisit(i)}>
                        <span className="md-box">{visitDone.includes(i) && <IcCheck/>}</span><span>{it}</span>
                      </button>
                    </li>
                  ))}</ul>
                  <p className="md-look" key={'l' + visit.k + (visitDone.length === visit.items.length ? 'ok' : '')}>
                    {visitDone.length === visit.items.length ? 'Tudo pronto. Deixe a lista no celular e mostre na consulta.' : visit.tip}
                  </p>
                </div>
                <p className="pl-msg">Em caso de urgência, não espere a consulta: procure um pronto-atendimento ou ligue 192.</p>
              </div>
            </div>
          </section>
        )}

        {/* CADA TAREFA TEM PEQUENOS PASSOS (Terapia Ocupacional) */}
        {variant === 'ocupa' && on('breathing') && (
          <section className="ocu-s pad" id="passos">
            <div className="wrap br-g">
              <div className="rv">
                <span className="eyebrow">Um minuto para você{kids && <Pet n="coelho" className="kp-ey"/>}</span>
                <h2 className="title">Cada tarefa tem <em>pequenos passos</em></h2>
                <p className="lead">Escolha uma tarefa do dia a dia e toque para ver como ela pode ser dividida. É assim que a gente vai conquistando, um passo de cada vez.</p>
              </div>
              <div className="rv">
                <div className="oc">
                  <div className="oc-tabs" role="tablist" aria-label="Tarefa">{TASKS.map(x => (
                    <button key={x.k} type="button" role="tab" className="oc-tab" aria-selected={x.k === task.k} onClick={() => pickTask(x.k)}>{x.t}</button>
                  ))}</div>
                  <ol className="oc-steps" key={task.k}>{task.steps.map((st, i) => (
                    <li key={st} className={i < taskStep ? 'done' : i === taskStep ? 'now' : ''} style={{ animationDelay: `${.06 + i * .08}s` }}>
                      <span className="oc-n">{i < taskStep ? <IcCheck/> : i + 1}</span><span>{st}</span>
                    </li>
                  ))}</ol>
                  <button type="button" className="oc-next" onClick={nextStep}>
                    {taskStep < task.steps.length ? (taskStep === task.steps.length - 1 ? 'Concluir a tarefa' : 'Próximo passo') : 'Começar de novo'}
                  </button>
                  <p className="oc-look" key={'l' + task.k + (taskStep >= task.steps.length ? 'ok' : '')}>
                    {taskStep >= task.steps.length ? 'Tarefa concluída. Cada pessoa tem o seu ritmo, e cada passo conta.' : task.look}
                  </p>
                </div>
                <p className="pl-msg">Se alguma dessas tarefas está difícil hoje, vale conversar com uma terapeuta ou um terapeuta ocupacional.</p>
              </div>
            </div>
          </section>
        )}

        {/* COMO É CADA PRÁTICA (Terapias Integrativas) */}
        {variant === 'zen' && on('breathing') && practice && (
          <section className="zen-s pad" id="praticas">
            <div className="wrap br-g">
              <div className="rv">
                <span className="eyebrow">Um minuto para você{kids && <Pet n="coelho" className="kp-ey"/>}</span>
                <h2 className="title">Como é <em>cada prática</em></h2>
                <p className="lead">Toque numa prática e veja como é a sessão, o que você pode sentir e o que é bom me contar antes.</p>
              </div>
              <div className="rv">
                <div className="zn">
                  <div className="zn-tabs" role="tablist" aria-label="Prática">{practices.map(x => (
                    <button key={x.k} type="button" role="tab" className="zn-tab" aria-selected={x.k === practice.k} onClick={() => pickPractice(x.k)}>{x.t}</button>
                  ))}</div>
                  <div className="zn-card" key={practice.k}>
                    <span className="zn-orb" aria-hidden="true"><i/><i/><i/></span>
                    <div className="zn-head"><b>{practice.t}</b><span className="zn-min"><IcClock/>{practice.min}</span></div>
                    <p className="zn-what">{practice.what}</p>
                    <ul className="zn-list">
                      <li style={{ animationDelay: '.1s' }}><span className="zn-k">O que você pode sentir</span>{practice.feel}</li>
                      <li style={{ animationDelay: '.2s' }}><span className="zn-k">Bom me contar antes</span>{practice.care}</li>
                    </ul>
                  </div>
                </div>
                <p className="pl-msg">As práticas integrativas complementam o cuidado e não substituem tratamento médico. Se você usa algum remédio, continue usando como o seu médico orientou.</p>
              </div>
            </div>
          </section>
        )}

        {/* ONDE VOCÊ SENTE? (Fisioterapia e quiropraxia) */}
        {variant === 'fisio' && on('breathing') && (
          <section className="pain-s pad" id="onde-doi">
            <div className="wrap br-g">
              <div className="rv">
                <span className="eyebrow">Um minuto para você{kids && <Pet n="coelho" className="kp-ey"/>}</span>
                <h2 className="title">Onde você <em>sente?</em></h2>
                <p className="lead">Marque onde dói e como está a dor. Isso não é um diagnóstico: serve para você chegar na avaliação sabendo o que contar.</p>
              </div>
              <div className="rv">
                <div className={'pn' + (pain.length ? ' started' : '')}>
                  <svg className="pn-body" viewBox="0 0 200 300" role="img" aria-label="Contorno de um corpo com regiões para tocar">
                    <g className="sil">
                      <circle cx="100" cy="26" r="17"/>
                      <rect x="93" y="40" width="14" height="12" rx="5"/>
                      <path d="M68 58 Q100 48 132 58 L138 112 Q134 150 124 156 L76 156 Q66 150 62 112 Z"/>
                      <path d="M66 60 Q54 64 52 84 L48 146 Q50 154 58 152 L64 96 Z"/>
                      <path d="M134 60 Q146 64 148 84 L152 146 Q150 154 142 152 L136 96 Z"/>
                      <path d="M76 154 L98 154 L96 230 L92 282 Q86 288 80 284 L80 230 Z"/>
                      <path d="M124 154 L102 154 L104 230 L108 282 Q114 288 120 284 L120 230 Z"/>
                    </g>
                    {PAIN_SPOTS.flatMap(sp => {
                      const xs = 'x2' in sp ? [sp.x, sp.x2] : [sp.x]
                      return xs.map((x, j) => (
                        <g key={sp.k + j} className={'spot' + (pain.includes(sp.k) ? ' on' : '')} onClick={() => togglePain(sp.k)}>
                          <circle className="hit" cx={x} cy={sp.y} r="15"/>
                          <circle className="ring" cx={x} cy={sp.y} r="10"/>
                          <circle className="dot" cx={x} cy={sp.y} r="5"/>
                        </g>
                      ))
                    })}
                  </svg>
                  <div className="pn-side">
                    <div className="pn-chips">{PAIN_SPOTS.map(sp => (
                      <button key={sp.k} type="button" className="pn-chip" aria-pressed={pain.includes(sp.k)} onClick={() => togglePain(sp.k)}>{sp.t}</button>
                    ))}</div>
                    <p className="pn-q">Como está a dor?</p>
                    <div className="pn-lv">{PAIN_LEVELS.map(l => (
                      <button key={l.k} type="button" className={'pn-l pn-' + l.k} aria-pressed={painLvl === l.k} onClick={() => pickLvl(l.k)}>{l.t}</button>
                    ))}</div>
                  </div>
                </div>
                <p className="pl-msg" key={painMsg} aria-live="polite">{painMsg}</p>
                {pain.length > 0 && (
                  <button type="button" className="btn btn-p pn-go" onClick={painToBooking}>
                    <span>{painSent ? 'Anotado no agendamento' : 'Levar para o agendamento'}</span><span className="arr"><IcArrow/></span>
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {/* RESPIRE (saúde mental) */}
        {variant === 'mente' && on('breathing') && (
          <section className="breathe pad" id="respire">
            <div className="wrap br-g">
              <div className="rv">
                <span className="eyebrow">Um minuto para você{kids && <Pet n="coelho" className="kp-ey"/>}</span>
                <h2 className="title">Antes de qualquer coisa, <em>respire comigo.</em></h2>
                <p className="lead">Quatro segundos para puxar o ar, quatro para segurar e seis para soltar. Toque no círculo e acompanhe o ritmo.</p>
              </div>
              <div className="rv">
                <button className={'bcircle ' + (breath.phase === 'end' ? '' : breath.phase)} onClick={bStart} aria-label="Começar a respiração guiada">
                  <span className="r"/><span className="r"/><span className="r"/>
                  <span className="halo"/><span className={'core' + (breath.phase ? '' : ' idle')}/>
                  <span className="bword">{breath.label}<small>{breath.phase === 'end' ? 'como você está?' : breath.phase ? breath.n : 'para começar'}</small></span>
                </button>
                <div className="ticks">{[0, 1, 2, 3].map(i => (
                  <i key={i}><b style={{ transform: breath.cycle > i ? 'scaleX(1)' : breath.cycle === i ? 'scaleX(1)' : 'scaleX(0)', transition: breath.cycle === i ? 'transform 14s linear' : 'none' }}/></i>
                ))}</div>
              </div>
            </div>
          </section>
        )}

        {/* FRASE */}
        <section className="quote"><div className="wrap"><p id="quote1">
          {quoteWords.map((w, i) => <span key={i} className={em.has(i) ? 'em' : ''}>{w}{i < quoteWords.length - 1 ? ' ' : ''}</span>)}
        </p></div>{kids && <><Pet n="coruja" className="kp-q kp-q1"/><Pet n="baleia" className="kp-q kp-q2"/></>}</section>

        <div className="flow" id="flow">
          <svg id="fio" aria-hidden="true"><path className="base"/><path className="draw"/><circle className="tip" r="5"/></svg>

          {/* SOBRE */}
          {P.bio && on('about') && (
            <section className="pad" id="sobre">
              <div className="wrap about-g">
                <div className="about-col rv">
                <div className="about-ph">
                  {aboutPhoto
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img id="aboutPhoto" src={aboutPhoto} alt={P.name} loading="lazy" decoding="async"/>
                    : <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(160deg,var(--md),var(--dk))' }}/>}
                </div>
                  <div className="tag"><span className="ic"><IcHeart/></span><div><b>{P.profession}</b>{P.crm_cro_crp && <><br/><small style={{ opacity: .7 }}>{P.crm_cro_crp}</small></>}</div></div>
                </div>
                <div>
                  <span className="eyebrow rv">Sobre mim{kids && <Pet n="tartaruga" className="kp-ey"/>}</span>
                  <h2 className="title rv">{tmpl.about.title || 'Sobre mim'}</h2>
                  <p className="bio rv">{P.bio}</p>
                  <ul className="vals" id="vals">{(patch.aboutValues || tmpl.about.values || []).map(v => <li key={v}><Check/><span>{v}</span></li>)}</ul>
                  <div className="facts rv" id="facts">
                    <div className="fact"><b data-count={specs.length}>0</b><span>áreas de atuação</span></div>
                    <div className="fact"><b data-count={slotMin}>0</b><span>{copy.unit}</span></div>
                    <div className="fact"><b data-count={both ? 2 : 1}>0</b><span>{both ? 'formatos: online e presencial' : P.online ? 'formato: online' : 'formato: presencial'}</span></div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ESPECIALIDADES */}
          {specs.length > 0 && on('specialties') && (
            <section className="pad" id="especialidades" style={{ paddingTop: P.bio && on('about') ? 0 : undefined }}>
              <div className="wrap">
                <span className="eyebrow rv">Áreas de atuação{kids && <Pet n="raposa" className="kp-ey"/>}</span>
                <h2 className="title rv">{tmpl.specialties.title || 'Áreas de atuação'}</h2>
                <p className="lead rv">{patch.specSub || tmpl.specialties.sub}</p>
                <div className="specs">
                  {specs.map((s, i) => (
                    <div key={s} className="spec rv" style={{ transitionDelay: `${(i % 4) * 80}ms` }}
                      onClick={e => { const el = e.currentTarget; root.current?.querySelectorAll('.spec.tap').forEach(x => x !== el && x.classList.remove('tap')); el.classList.toggle('tap'); play('item') }}>
                      <span className="e">{specIcons[s] || tmpl.hero.emoji || '🌱'}</span><b>{s}</b>{copy.specTxt[s] && <small>{copy.specTxt[s]}</small>}
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* DIFERENCIAIS */}
          {diffItems.length > 0 && on('differentials') && (
            <section className="pad diff" id="diferenciais" style={{ paddingTop: 0 }}>
              <div className="wrap">
                <span className="eyebrow rv">Diferenciais{kids && <Pet n="elefante" className="kp-ey"/>}</span>
                <h2 className="title rv">{tmpl.differentials.title || 'Por que me escolher'}</h2>
                <p className="lead rv">{patch.diffSub || tmpl.differentials.sub}</p>
                <div className="stack">
                  {diffItems.map((d, i) => (
                    <article key={d.title} className="card" style={{ ['--i' as string]: i } as React.CSSProperties}>
                      <span className="lum"/><span className="n">{pad(i + 1)} / {pad(diffItems.length)}</span>
                      <div className="e">{d.icon}</div><h3>{d.title}</h3><p>{d.desc}</p><span className="big">{i + 1}</span>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>

        {/* GALERIA E VÍDEO */}
        {(gallery.length > 0 || P.intro_video_url) && on('gallery') && (
          <section className="pad gal" id="galeria">
            <div className="wrap">
              <span className="eyebrow rv">O espaço{kids && <Pet n="girafa" className="kp-ey"/>}</span>
              <h2 className="title rv">{copy.galleryTitle[0]}<em>{copy.galleryTitle[1]}</em></h2>
            </div>
            <div className="track" ref={track_} onScroll={() => requestAnimationFrame(gUpdate)}
              onPointerDown={e => { if (e.pointerType !== 'mouse') return; drag.current = { x: e.clientX, sl: track_.current!.scrollLeft, moved: false }; track_.current!.classList.add('drag') }}>
              {P.intro_video_url && (
                <figure className={'shot video' + (gi === 0 ? ' cur' : '')}>
                  <video src={P.intro_video_url} autoPlay muted loop playsInline preload="metadata" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}/>
                  <figcaption>Vídeo</figcaption>
                </figure>
              )}
              {gallery.map((u, i) => {
                const idx = i + (P.intro_video_url ? 1 : 0)
                return (
                  <figure key={u} className={'shot' + (gi === idx ? ' cur' : '')} onClick={() => { if (drag.current.moved) return; setLightbox(u); play('cartao') }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u} alt={'Foto de ' + P.name} loading="lazy" decoding="async"/>
                  </figure>
                )
              })}
            </div>
            {(gallery.length + (P.intro_video_url ? 1 : 0)) > 1 && (
              <div className="gal-nav">
                <button className="circ" aria-label="Foto anterior" onClick={() => { play('clique'); gGo(gi - 1) }}><IcPrev/></button>
                <span className="count"><b>{pad(gi + 1)}</b> / {pad(gallery.length + (P.intro_video_url ? 1 : 0))}</span>
                <button className="circ" aria-label="Próxima foto" onClick={() => { play('clique'); gGo(gi + 1) }}><IcNext/></button>
              </div>
            )}
          </section>
        )}

        {/* DEPOIMENTOS */}
        {testimonials.length > 0 && on('testimonials') && (
          <section className="pad dep" id="depoimentos">
            <div className="wrap">
              <span className="eyebrow rv">Depoimentos{kids && <Pet n="gato" className="kp-ey"/>}</span>
              <h2 className="title rv">{copy.depTitle[0]}<em>{copy.depTitle[1]}</em></h2>
              <div className="story rv" ref={storyRef}
                onPointerDown={e => { if ((e.target as HTMLElement).closest('button')) return; setSPaused(true) }}
                onPointerUp={() => setSPaused(false)} onPointerLeave={() => setSPaused(false)} onPointerCancel={() => setSPaused(false)}>
                <div className="bars">{testimonials.map((_, i) => (
                  <i key={i} className={i < si ? 'done' : ''}>
                    {i === si
                      ? <b key={'b' + si} style={{ animation: storyVis ? `ppfill ${SD}ms linear forwards` : 'none', animationPlayState: sPaused ? 'paused' : 'running' }}
                          onAnimationEnd={() => setSi(p => (p + 1) % testimonials.length)}/>
                      : <b/>}
                  </i>
                ))}</div>
                <div className="st-body" key={si}>
                  {(() => {
                    const t = testimonials[si]; const { a, b } = penSplit(t.text)
                    return <div style={{ animation: 'fadeIn .5s ease' }}>
                      <p className="st-text">“{a}<span className="pen draw">{b}<svg viewBox="0 0 120 40" preserveAspectRatio="none"><path d="M8 22C10 9 52 4 86 6c22 1 32 8 30 16-3 11-44 15-74 13C18 33 4 28 7 19c2-6 12-10 24-12"/></svg></span>”</p>
                      <div className="who"><i>{(t.name || '•').charAt(0).toUpperCase()}</i>{t.name}</div>
                    </div>
                  })()}
                </div>
                {testimonials.length > 1 && (
                  <div className="st-ctl">
                    <button className="circ" aria-label="Depoimento anterior" onClick={() => sGo(-1)}><IcPrev/></button>
                    <span className="count"><b>{pad(si + 1)}</b> / {pad(testimonials.length)}</span>
                    <button className="circ" aria-label="Próximo depoimento" onClick={() => sGo(1)}><IcNext/></button>
                  </div>
                )}
              </div>
              {demo && <p className="ex-note">Textos de exemplo. Na página real aparecem os depoimentos que a profissional cadastrar em Meu perfil.</p>}
            </div>
          </section>
        )}

        {/* CHAMADA */}
        <section className="pad cta">
          <div className="rings"><i/><i/><i/></div>
          <div className="wrap">
            <p className="q rv">{copy.ctaLine}</p>
            <button className="btn btn-p rv" onClick={goBook}><span>Escolher meu horário</span><span className="arr"><IcArrow/></span></button>
            {kids && <div className="kp-parade" aria-hidden="true">{PARADE.map((n, i) => <Pet key={n} n={n} className="kp-pa" />)}</div>}
          </div>
        </section>

        {/* AGENDAMENTO */}
        <section className="pad book" id="agendar">
          <div className="wrap" style={{ textAlign: 'center' }}>
            <span className="eyebrow rv">Agendamento{kids && <Pet n="cachorro" className="kp-ey"/>}</span>
            <h2 className="title rv">{tmpl.booking.title || 'Agende sua consulta'}</h2>
            <p className="lead rv" style={{ margin: '0 auto' }}>{patch.bookingSub || tmpl.booking.sub}</p>
          </div>
          <div className="wrap">
            <div className="bk rv" ref={bkRef}>
              <div className="steps">{stepsOn.map((s, i) => <i key={i} className={s ? 'on' : ''}/>)}</div>
              {both && (
                <div>
                  <p className="lbl">1. Como você prefere</p>
                  <div className="mods">{modDefs.map(d => (
                    <button key={d.k} type="button" className="mod" aria-pressed={mod === d.k} onClick={() => { setMod(d.k); play('clique') }}>
                      <span className="ic">{d.ic}</span><span><b>{d.t}</b><small>{d.s}</small></span>
                      <span className="pr">{d.pr ? brl(d.pr) : ''}</span>
                    </button>
                  ))}</div>
                </div>
              )}
              <div className="cal">
                <p className="lbl">{both ? '2. ' : '1. '}Escolha o dia</p>
                <div className="cal-h">
                  <button type="button" className="circ" aria-label="Mês anterior" disabled={!canPrev}
                    onClick={() => { if (!canPrev) return; play('clique'); setCalView(v => v.m === 0 ? { y: v.y - 1, m: 11 } : { y: v.y, m: v.m - 1 }) }}><IcPrev/></button>
                  <b>{monthLabel}</b>
                  <button type="button" className="circ" aria-label="Próximo mês"
                    onClick={() => { play('clique'); setCalView(v => v.m === 11 ? { y: v.y + 1, m: 0 } : { y: v.y, m: v.m + 1 }) }}><IcNext/></button>
                </div>
                <div className="dows">{['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}</div>
                <div className={'days' + (calIn ? ' show' : '')}>
                  {Array.from({ length: first.getDay() }, (_, i) => <span key={'e' + i}/>)}
                  {Array.from({ length: nDays }, (_, i) => {
                    const d = i + 1, dt = new Date(calView.y, calView.m, d), ds = isoLocal(dt), av = dayAvail(dt, ds)
                    return <button key={ds} type="button" disabled={!av} onClick={() => pickDay(ds)}
                      className={'day' + (av ? ' av' : '') + (ds === selDate ? ' sel' : '') + (+dt === +today ? ' today' : '')}
                      style={{ transitionDelay: `${(d % 7) * 18 + Math.floor(d / 7) * 30}ms` }}>{d}</button>
                  })}
                </div>
              </div>
              <div className={'reveal-h' + (selDate ? ' open' : '')}><div><div>
                <p className="lbl">{both ? '3. ' : '2. '}Escolha o horário</p>
                {selDate && daySlots.length === 0 && <p className="demo-note" style={{ textAlign: 'left' }}>Sem horários neste dia.</p>}
                <div className="slots" key={selDate || ''}>
                  {daySlots.map((s, i) => (
                    <button key={s} type="button" className={'slot in' + (selTime === s ? ' sel' : '')} disabled={slotDisabled(s)}
                      style={{ animation: `ppslot .4s cubic-bezier(.22,1,.36,1) ${140 + i * 45}ms both` }} onClick={() => pickTime(s)}>{s}</button>
                  ))}
                </div>
              </div></div></div>
              <div className={'reveal-h' + (selTime ? ' open' : '')} id="pp-form"><div><div>
                <p className="lbl">{both ? '4. ' : '3. '}Seus dados</p>
                {selDate && selTime && md && (
                  <div className="sum"><span className="ic">{md.ic}</span><div>
                    <b>{new Date(selDate + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} · {selTime}</b><br/>
                    {md.t}{md.pr ? ' · ' + brl(md.pr) : ''}</div></div>
                )}
                <form onSubmit={handleBook} autoComplete="off">
                  <div className="fld"><input id="pp-fn" placeholder=" " required value={cn} onChange={e => setCn(e.target.value)}/><label htmlFor="pp-fn">Seu nome</label></div>
                  <div className="fld"><input id="pp-fp" placeholder=" " inputMode="tel" required value={cp} onChange={e => setCp(e.target.value)}/><label htmlFor="pp-fp">WhatsApp</label></div>
                  <div className="fld"><input id="pp-fe" placeholder=" " type="email" value={ce} onChange={e => setCe(e.target.value)}/><label htmlFor="pp-fe">E-mail (opcional)</label></div>
                  <div className="fld"><textarea id="pp-fo" placeholder=" " value={notes} onChange={e => setNotes(e.target.value)}/><label htmlFor="pp-fo">Quer contar algo antes? (opcional)</label></div>
                  {bookError && <p className="demo-note" style={{ color: '#b42318', marginBottom: 10 }}>{bookError}</p>}
                  <button className={'btn btn-p confirm' + (submitting ? ' load' : '')} type="submit" disabled={submitting}><span className="t">Confirmar agendamento</span><span className="spin"/></button>
                  {demo && <p className="demo-note">Página de exemplo: nada é enviado e nenhum horário é reservado.</p>}
                </form>
              </div></div></div>
              <div className={'done' + (done ? ' show' : '')}>
                <div className="leafs">{leaves.map((s, i) => <i key={i} style={s}/>)}</div>
                <div>
                  <svg className="ok" viewBox="0 0 100 100"><circle className="c1" cx="50" cy="50" r="45"/><circle className="c2" cx="50" cy="50" r="45"/><path className="ck" d="M31 51l13 13 26-27"/></svg>
                  <h3>Pedido enviado!</h3>
                  {selDate && selTime && <p style={{ color: 'var(--ink)', fontWeight: 700, marginBottom: 6 }}>
                    {new Date(selDate + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} · {selTime}{md ? ' · ' + md.t : ''}</p>}
                  {ce && !demo && <p style={{ marginBottom: 6 }}>Confirmação enviada para {ce}</p>}
                  <p>{tmpl.booking.confirmMsg || 'Em breve você receberá uma confirmação. Qualquer dúvida, fale pelo WhatsApp.'}</p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
                    {wppLink && <a className="btn" href={wppLink} target="_blank" rel="noopener" onClick={openWpp} style={{ background: '#25D366', color: '#fff' }}><span style={{ width: 18, height: 18, display: 'inline-flex' }}><IcWpp/></span>Falar no WhatsApp</a>}
                    <button className="btn btn-p" type="button" onClick={again}>Fazer outro agendamento</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap">
          <div className="giant" id="giant">{P.name.split('').map((c, i) => <span key={i} style={{ transitionDelay: `${i * 45}ms` }}>{c === ' ' ? '\u00a0' : c}</span>)}</div>
          <div className="ft-g">
            <div><h4>Atendimento</h4><p>{P.profession}{P.crm_cro_crp ? ' · ' + P.crm_cro_crp : ''}</p>
              {(P.clinic_name || P.clinic_address || P.city) && <p>{P.clinic_name ? P.clinic_name + ' · ' : ''}{P.clinic_address || [P.city, P.state].filter(Boolean).join(', ')}</p>}
              {P.clinic_maps_link && <a href={P.clinic_maps_link} target="_blank" rel="noopener"><IcPin/>Ver no mapa</a>}
            </div>
            {((P.online && P.online_price) || (P.in_person && P.presential_price)) ? (
              <div><h4>Valores</h4>
                {P.online && P.online_price ? <p>Online{P.online_platform ? ' (' + P.online_platform + ')' : ''} · {brl(P.online_price)}</p> : null}
                {P.in_person && P.presential_price ? <p>Presencial · {brl(P.presential_price)}</p> : null}
              </div>
            ) : null}
            <div><h4>Contato</h4>
              {(wppLink || demo) && <a href={wppLink || '#'} target="_blank" rel="noopener" onClick={openWpp}><IcWpp/>WhatsApp</a>}
              {P.instagram && <a href={demo ? '#' : igLink!} target="_blank" rel="noopener" onClick={e => { if (demo) { e.preventDefault(); toast('Na página real, abre o Instagram da profissional') } }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/></svg>{P.instagram}</a>}
            </div>
          </div>
          <div className="made"><span>© {new Date().getFullYear()} {P.name}</span><span>{demo ? 'Página de exemplo com dados fictícios · ' : ''}Página criada com Organiza+</span></div>
        </div>
      </footer>

      {(wppLink || demo) && <a className="wpp" id="wpp" href={wppLink || '#'} target="_blank" rel="noopener" onClick={openWpp} aria-label="Falar no WhatsApp"><IcWpp/><span>Fale comigo</span></a>}

      <div id="lb" className={lightbox ? 'open' : ''} onClick={() => setLightbox(null)}>
        <button className="x" aria-label="Fechar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {lightbox && <img src={lightbox} alt=""/>}
      </div>
      <div id="toast" className={toastTxt ? 'show' : ''} role="status">{toastTxt}</div>
    </div>
  )
}
