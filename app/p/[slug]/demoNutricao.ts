// Página de exemplo (dados fictícios) para ver a página premium de Nutrição.
// Só abre nas prévias da Vercel e no computador local, nunca no site no ar
// (mesma regra de demoAllowed() em demoPsicologia.ts). As fotos são
// ilustrativas, de uma personagem inventada.
import type { Profile, Availability, ScheduleBreak } from '@/lib/supabase'
import type { Palette } from '@/lib/palettes'

export const DEMO_NUTRI_SLUG = 'exemplo-nutricao'

// Verde-limão usado nos vídeos de Nutrição. Na página real a cor vem do theme_color.
export const DEMO_NUTRI_THEME: Palette = { id: 'demo-nutricao', name: 'Verde-limão Nutrição', primary: '#6B9A2C', dark: '#22300F', glow: '#F3F8E6', pale: '#DDEBBF', light: '#B3D36A', mid: '#4C7220' }

const img = (f: string) => `/demo/nutricao/${f}`

export const DEMO_NUTRI_PROFILE = {
  id: 'demo', name: 'Helena Duarte', slug: DEMO_NUTRI_SLUG, profession: 'Nutricionista',
  bio: 'Sou nutricionista e acredito que comer bem tem que caber na vida real. Atendo adultos que querem mais disposição, um intestino em dia e uma relação tranquila com a comida, sem dietas da moda nem cardápio impossível. A gente parte da sua rotina e ajusta junto, consulta a consulta.',
  photo_url: img('retrato.jpg'), whatsapp: null, city: 'Curitiba', state: 'PR',
  specialties: ['Reeducação Alimentar', 'Saúde Intestinal', 'Nutrição Funcional', 'Alimentação Esportiva', 'Vegetariano/Vegano', 'Diabetes', 'Gestação', 'Bem-estar'],
  online: true, in_person: true, crm_cro_crp: 'CRN 0/00000 (exemplo)', instagram: '@helenaduarte.nutri (exemplo)',
  online_platform: 'Google Meet', online_price: 200, presential_price: 240,
  clinic_name: 'Espaço Raiz', clinic_address: 'Água Verde, Curitiba', clinic_maps_link: null,
  theme_color: null, gallery_urls: [img('de-pe.jpg'), img('consultorio.jpg'), img('detalhe.jpg'), img('online.jpg')],
  intro_video_url: null, font_style: null, hidden_sections: [],
  testimonials: [
    { name: 'Exemplo 1', text: 'Eu achava que comer bem era viver de salada. Hoje eu como de tudo e tenho muito mais disposição no dia a dia.' },
    { name: 'Exemplo 2', text: 'O plano foi montado em cima da minha rotina corrida. Pela primeira vez consegui manter por mais de um mês.' },
    { name: 'Exemplo 3', text: 'As consultas online são práticas e sempre saio com ideias de refeições simples para a semana.' },
  ],
} as unknown as Profile

export const DEMO_NUTRI_AVAIL: Availability[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-' + d, professional_id: 'demo', day_of_week: d, start_time: '08:00', end_time: '18:00', slot_minutes: 60, active: true }))
export const DEMO_NUTRI_BREAKS: ScheduleBreak[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-b' + d, professional_id: 'demo', weekday: d, start_time: '12:00', end_time: '13:00', description: null, created_at: '' }))
