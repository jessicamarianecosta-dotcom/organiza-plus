// Página de exemplo (dados fictícios) para ver a página premium de Fisioterapia
// (que também atende quiropraxia). Só abre nas prévias da Vercel e no
// computador local, nunca no site no ar (mesma regra de demoAllowed() em
// demoPsicologia.ts). As fotos são ilustrativas, de uma personagem inventada.
import type { Profile, Availability, ScheduleBreak } from '@/lib/supabase'
import type { Palette } from '@/lib/palettes'

export const DEMO_FISIO_SLUG = 'exemplo-fisioterapia'

// Vinho, para o exemplo sair do verde e do laranja. Na página real a cor vem do theme_color.
export const DEMO_FISIO_THEME: Palette = { id: 'demo-fisio', name: 'Vinho Fisio', primary: '#8B2E47', dark: '#2A1219', glow: '#FBF1F3', pale: '#EFD3DA', light: '#C97A8E', mid: '#6A1F35' }

const img = (f: string) => `/demo/fisio/${f}`

export const DEMO_FISIO_PROFILE = {
  id: 'demo', name: 'Larissa Moura', slug: DEMO_FISIO_SLUG, profession: 'Fisioterapeuta',
  bio: 'Sou fisioterapeuta e trabalho com quiropraxia. Atendo adultos com dor na coluna, no pescoço e nas articulações, e quem está se recuperando de lesão ou cirurgia. Antes de qualquer técnica eu faço uma avaliação com calma, para entender o que causa a dor, e monto com você um plano com sessões e exercícios para fazer em casa.',
  photo_url: img('retrato.jpg'), whatsapp: null, city: 'Porto Alegre', state: 'RS',
  specialties: ['Coluna e Quiropraxia', 'Ortopedia', 'Dor Crônica', 'Pós-operatório', 'RPG', 'Esportiva', 'Pilates', 'Geriatria'],
  online: true, in_person: true, crm_cro_crp: 'CREFITO 0-000000-F (exemplo)', instagram: '@larissamoura.fisio (exemplo)',
  online_platform: 'Google Meet', online_price: 150, presential_price: 190,
  clinic_name: 'Clínica Eixo', clinic_address: 'Moinhos de Vento, Porto Alegre', clinic_maps_link: null,
  theme_color: null, gallery_urls: [img('de-pe.jpg'), img('sala.jpg'), img('detalhe.jpg'), img('online.jpg')],
  intro_video_url: null, font_style: null, hidden_sections: [],
  testimonials: [
    { name: 'Exemplo 1', text: 'Cheguei com a lombar travada e com medo de me mexer. Hoje entendo o que piora a dor e faço os exercícios em casa sem receio.' },
    { name: 'Exemplo 2', text: 'Depois da cirurgia no joelho, cada sessão tinha um objetivo claro. Voltei a subir escada sem segurar no corrimão.' },
    { name: 'Exemplo 3', text: 'Ela explica tudo antes de fazer qualquer ajuste. Me senti segura do começo ao fim.' },
  ],
} as unknown as Profile

export const DEMO_FISIO_AVAIL: Availability[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-' + d, professional_id: 'demo', day_of_week: d, start_time: '08:00', end_time: d === 5 ? '17:00' : '19:00', slot_minutes: 50, active: true }))
export const DEMO_FISIO_BREAKS: ScheduleBreak[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-b' + d, professional_id: 'demo', weekday: d, start_time: '12:00', end_time: '13:30', description: null, created_at: '' }))
