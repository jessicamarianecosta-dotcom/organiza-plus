// Página de exemplo (dados fictícios) para ver a página premium de Psicologia.
// Só abre nas prévias da Vercel e no computador local, nunca no site no ar:
// veja demoAllowed(). As fotos são ilustrativas, de uma personagem inventada.
import type { Profile, Availability, ScheduleBreak } from '@/lib/supabase'
import type { Palette } from '@/lib/palettes'

export const DEMO_SLUG = 'exemplo-psicologia'

export function demoAllowed(): boolean {
  if (process.env.NEXT_PUBLIC_VERCEL_ENV === 'production') return false
  if (typeof window === 'undefined') return false
  return !window.location.hostname.endsWith('organizaplusapp.com.br')
}

// Verde escuro usado nos vídeos de Psicologia. Na página real a cor vem do theme_color.
export const DEMO_THEME: Palette = { id: 'demo-psicologia', name: 'Verde Psicologia', primary: '#2E7D4F', dark: '#0E2A1B', glow: '#EEF5EA', pale: '#DCEBD2', light: '#8FD6A8', mid: '#1F5C39' }

const img = (f: string) => `/demo/psicologia/${f}`

export const DEMO_PROFILE = {
  id: 'demo', name: 'Clara Moreno', slug: DEMO_SLUG, profession: 'Psicóloga Clínica',
  bio: 'Sou psicóloga clínica e trabalho com Terapia Cognitivo-Comportamental. Atendo adultos que chegam cansados de carregar tudo sozinhos: ansiedade, excesso de cobrança, relações difíceis. Aqui a gente vai no seu ritmo, com escuta de verdade e um plano claro para cada fase.',
  photo_url: img('retrato.jpg'), whatsapp: null, city: 'Curitiba', state: 'PR',
  specialties: ['Ansiedade', 'Depressão', 'TCC', 'Relacionamentos', 'Autoconhecimento', 'Burnout', 'Autoestima', 'Luto'],
  online: true, in_person: true, crm_cro_crp: 'CRP 00/00000 (exemplo)', instagram: '@claramoreno.psi (exemplo)',
  online_platform: 'Google Meet', online_price: 180, presential_price: 220,
  clinic_name: 'Consultório Bem Viver', clinic_address: 'Batel, Curitiba', clinic_maps_link: null,
  theme_color: null, gallery_urls: [img('de-pe.jpg'), img('consultorio.jpg'), img('detalhe.jpg'), img('online.jpg')],
  intro_video_url: null, font_style: null, hidden_sections: [],
  testimonials: [
    { name: 'Exemplo 1', text: 'Cheguei achando que ansiedade era o meu jeito de ser. Hoje eu sei reconhecer o que sinto e sei o que fazer com isso.' },
    { name: 'Exemplo 2', text: 'O que mais me marcou foi não me sentir julgada em nenhum momento. Pela primeira vez consegui falar de tudo.' },
    { name: 'Exemplo 3', text: 'As sessões online cabem na minha rotina e eu saio de cada uma com algo prático para a semana.' },
  ],
} as unknown as Profile

export const DEMO_AVAIL: Availability[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-' + d, professional_id: 'demo', day_of_week: d, start_time: '08:00', end_time: '19:00', slot_minutes: 60, active: true }))
export const DEMO_BREAKS: ScheduleBreak[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-b' + d, professional_id: 'demo', weekday: d, start_time: '12:00', end_time: '13:00', description: null, created_at: '' }))
