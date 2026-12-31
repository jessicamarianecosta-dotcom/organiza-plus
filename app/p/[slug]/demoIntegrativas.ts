// Página de exemplo (dados fictícios) para ver a página premium de Terapias Integrativas.
// Só abre nas prévias da Vercel e no computador local, nunca no site no ar
// (mesma regra de demoAllowed() em demoPsicologia.ts). As fotos são
// ilustrativas, de uma personagem inventada.
import type { Profile, Availability, ScheduleBreak } from '@/lib/supabase'
import type { Palette } from '@/lib/palettes'

export const DEMO_INTEG_SLUG = 'exemplo-terapias-integrativas'

// Lavanda. Na página real a cor vem do theme_color.
export const DEMO_INTEG_THEME: Palette = { id: 'demo-integ', name: 'Lavanda Integrativa', primary: '#7A5FA3', dark: '#2E2340', glow: '#F6F2FA', pale: '#E3D9EF', light: '#B9A4D6', mid: '#5E4783' }

const img = (f: string) => `/demo/integrativas/${f}`

export const DEMO_INTEG_PROFILE = {
  id: 'demo', name: 'Helena Rocha', slug: DEMO_INTEG_SLUG, profession: 'Terapeuta Integrativo(a)',
  bio: 'Sou terapeuta integrativa e atendo adultos que querem dormir melhor, lidar com a ansiedade do dia a dia ou simplesmente desacelerar. Trabalho com reiki, auriculoterapia, aromaterapia e meditação guiada. Na primeira sessão eu pergunto sobre a sua saúde e sobre qualquer tratamento que você já faz, porque estas práticas caminham junto com ele, nunca no lugar.',
  photo_url: img('retrato.jpg'), whatsapp: null, city: 'Belo Horizonte', state: 'MG',
  specialties: ['Reiki', 'Auriculoterapia', 'Aromaterapia', 'Meditação', 'Florais', 'Reflexologia'],
  online: true, in_person: true, crm_cro_crp: null, instagram: '@helena.integrativa (exemplo)',
  online_platform: 'Google Meet', online_price: 120, presential_price: 160,
  clinic_name: 'Espaço Respiro', clinic_address: 'Savassi, Belo Horizonte', clinic_maps_link: null,
  theme_color: null, gallery_urls: [img('de-pe.jpg'), img('espaco.jpg'), img('maos.jpg'), img('online.jpg')],
  intro_video_url: null, font_style: null, hidden_sections: [],
  testimonials: [
    { name: 'Exemplo 1', text: 'Eu chegava nas sessões com o ombro lá em cima. Saio mais leve e, nas semanas de reiki, durmo bem melhor.' },
    { name: 'Exemplo 2', text: 'Ela perguntou do meu remédio antes de tudo e combinou comigo o que fazer em casa. Me senti cuidada de verdade.' },
    { name: 'Exemplo 3', text: 'A meditação guiada virou parte da minha noite. Cinco minutos e eu já desligo do dia.' },
  ],
} as unknown as Profile

export const DEMO_INTEG_AVAIL: Availability[] = [1, 2, 3, 4, 5, 6].map(d => ({ id: 'demo-' + d, professional_id: 'demo', day_of_week: d, start_time: d === 6 ? '09:00' : '09:00', end_time: d === 6 ? '13:00' : '19:00', slot_minutes: 60, active: true }))
export const DEMO_INTEG_BREAKS: ScheduleBreak[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-b' + d, professional_id: 'demo', weekday: d, start_time: '12:30', end_time: '14:00', description: null, created_at: '' }))
