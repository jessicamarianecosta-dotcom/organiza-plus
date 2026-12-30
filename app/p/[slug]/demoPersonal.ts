// Página de exemplo (dados fictícios) para ver a página premium de Personal Trainer.
// Só abre nas prévias da Vercel e no computador local, nunca no site no ar
// (mesma regra de demoAllowed() em demoPsicologia.ts). As fotos são
// ilustrativas, de um personagem inventado.
import type { Profile, Availability, ScheduleBreak } from '@/lib/supabase'
import type { Palette } from '@/lib/palettes'

export const DEMO_PERSONAL_SLUG = 'exemplo-personal'

// Laranja de energia, para o exemplo não ficar verde. Na página real a cor vem do theme_color.
export const DEMO_PERSONAL_THEME: Palette = { id: 'demo-personal', name: 'Laranja Personal', primary: '#E0642B', dark: '#1A1411', glow: '#FDF1EA', pale: '#F6D7C5', light: '#F4A472', mid: '#A8461C' }

const img = (f: string) => `/demo/personal/${f}`

export const DEMO_PERSONAL_PROFILE = {
  id: 'demo', name: 'Rafael Antunes', slug: DEMO_PERSONAL_SLUG, profession: 'Personal Trainer',
  bio: 'Sou personal trainer e educador físico. Trabalho com adultos que querem ganhar força, fôlego e disposição sem passar horas na academia. Antes do primeiro treino eu entendo a sua rotina, o seu histórico e o que você gosta de fazer, e a gente evolui junto, semana a semana, com técnica e segurança.',
  photo_url: img('retrato.jpg'), whatsapp: null, city: 'Curitiba', state: 'PR',
  specialties: ['Musculação', 'Funcional', 'Condicionamento Físico', 'Mobilidade', 'Corrida', 'Performance', 'Saúde e Bem-estar', 'Longevidade'],
  online: true, in_person: true, crm_cro_crp: 'CREF 000000-G/PR (exemplo)', instagram: '@rafaelantunes.personal (exemplo)',
  online_platform: 'Google Meet', online_price: 120, presential_price: 150,
  clinic_name: 'Estúdio Movimento', clinic_address: 'Rebouças, Curitiba', clinic_maps_link: null,
  theme_color: null, gallery_urls: [img('de-pe.jpg'), img('estudio.jpg'), img('detalhe.jpg'), img('online.jpg')],
  intro_video_url: null, font_style: null, hidden_sections: [],
  testimonials: [
    { name: 'Exemplo 1', text: 'Eu sempre desistia na segunda semana. Com treinos curtos e bem planejados, hoje treino três vezes por semana sem falhar.' },
    { name: 'Exemplo 2', text: 'Os treinos online salvaram as minhas semanas corridas. Em quarenta minutos em casa eu faço tudo.' },
    { name: 'Exemplo 3', text: 'Ele explica cada movimento com calma. Pela primeira vez me sinto segura treinando.' },
  ],
} as unknown as Profile

export const DEMO_PERSONAL_AVAIL: Availability[] = [1, 2, 3, 4, 5, 6].map(d => ({ id: 'demo-' + d, professional_id: 'demo', day_of_week: d, start_time: d === 6 ? '08:00' : '06:00', end_time: d === 6 ? '12:00' : '21:00', slot_minutes: 60, active: true }))
export const DEMO_PERSONAL_BREAKS: ScheduleBreak[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-b' + d, professional_id: 'demo', weekday: d, start_time: '12:00', end_time: '14:00', description: null, created_at: '' }))
