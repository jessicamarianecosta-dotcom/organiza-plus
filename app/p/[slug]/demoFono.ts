// Página de exemplo (dados fictícios) para ver a página premium de Fonoaudiologia.
// Só abre nas prévias da Vercel e no computador local, nunca no site no ar
// (mesma regra de demoAllowed() em demoPsicologia.ts). As fotos são
// ilustrativas, de um personagem inventado. Com ?infantil=1 abre a versão infantil.
import type { Profile, Availability, ScheduleBreak } from '@/lib/supabase'
import type { Palette } from '@/lib/palettes'

export const DEMO_FONO_SLUG = 'exemplo-fonoaudiologia'

// Azul-petróleo. Na página real a cor vem do theme_color.
export const DEMO_FONO_THEME: Palette = { id: 'demo-fono', name: 'Petróleo Fono', primary: '#1F6F78', dark: '#0F2E33', glow: '#EEF7F7', pale: '#CDE6E7', light: '#7FC3C8', mid: '#175259' }

const img = (f: string) => `/demo/fono/${f}`

export const DEMO_FONO_PROFILE = {
  id: 'demo', name: 'Tiago Nascimento', slug: DEMO_FONO_SLUG, profession: 'Fonoaudiólogo(a)',
  bio: 'Sou fonoaudiólogo e atendo crianças e adultos. Trabalho com atraso de fala, linguagem, gagueira, voz e alfabetização. Antes de qualquer plano eu faço uma avaliação com calma, converso com a família e, quando faz sentido, com a escola. As sessões têm jogos e histórias, sempre com um objetivo claro.',
  photo_url: img('retrato.jpg'), whatsapp: null, city: 'Florianópolis', state: 'SC',
  specialties: ['Linguagem Infantil', 'Atraso de Fala', 'Gagueira/Fluência', 'Voz', 'Alfabetização', 'Motricidade Orofacial', 'TEA/Comunicação Alternativa', 'Audiologia'],
  online: true, in_person: true, crm_cro_crp: 'CRFa 0-00000 (exemplo)', instagram: '@tiago.fono (exemplo)',
  online_platform: 'Google Meet', online_price: 160, presential_price: 200,
  clinic_name: 'Espaço Falar', clinic_address: 'Trindade, Florianópolis', clinic_maps_link: null,
  theme_color: null, gallery_urls: [img('de-pe.jpg'), img('consultorio.jpg'), img('cartoes.jpg'), img('online.jpg')],
  intro_video_url: null, font_style: null, hidden_sections: [],
  testimonials: [
    { name: 'Exemplo 1', text: 'Meu filho falava poucas palavras aos dois anos e meio. Hoje ele conta como foi o dia na escola, do jeito dele.' },
    { name: 'Exemplo 2', text: 'Sou professora e vivia rouca. Aprendi a usar a voz sem forçar e passo o dia todo dando aula tranquila.' },
    { name: 'Exemplo 3', text: 'As sessões parecem brincadeira, mas ele sempre explica para a gente o que está trabalhando e como ajudar em casa.' },
  ],
} as unknown as Profile

export const DEMO_FONO_AVAIL: Availability[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-' + d, professional_id: 'demo', day_of_week: d, start_time: '08:00', end_time: '18:00', slot_minutes: 45, active: true }))
export const DEMO_FONO_BREAKS: ScheduleBreak[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-b' + d, professional_id: 'demo', weekday: d, start_time: '12:00', end_time: '13:30', description: null, created_at: '' }))
