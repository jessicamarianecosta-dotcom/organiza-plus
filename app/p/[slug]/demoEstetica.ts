// Página de exemplo (dados fictícios) para ver a página premium de Estética.
// Só abre nas prévias da Vercel e no computador local, nunca no site no ar
// (mesma regra de demoAllowed() em demoPsicologia.ts). As fotos são
// ilustrativas, de uma personagem inventada.
import type { Profile, Availability, ScheduleBreak } from '@/lib/supabase'
import type { Palette } from '@/lib/palettes'

export const DEMO_EST_SLUG = 'exemplo-estetica'

// Rosé antigo com dourado champanhe. Na página real a cor vem do theme_color.
export const DEMO_EST_THEME: Palette = { id: 'demo-est', name: 'Rosé Estética', primary: '#A65F6B', dark: '#4A2B31', glow: '#FBF4F1', pale: '#F2DCD8', light: '#D8BC8C', mid: '#8D6B3F' }

const img = (f: string) => `/demo/estetica/${f}`

export const DEMO_EST_PROFILE = {
  id: 'demo', name: 'Juliana Prado', slug: DEMO_EST_SLUG, profession: 'Esteticista',
  bio: 'Sou esteticista e cuido da pele do rosto com calma e sem exagero. Começo sempre pela avaliação: olho a sua pele, pergunto sobre alergias e o que você já usa, e só depois monto o protocolo. Trabalho com limpeza de pele, peeling, cuidado com acne e manchas, e você sai de cada sessão sabendo o que fazer em casa.',
  photo_url: img('retrato.jpg'), whatsapp: null, city: 'Curitiba', state: 'PR',
  specialties: ['Limpeza de Pele', 'Facial', 'Revitalização Facial', 'Acne', 'Manchas', 'Peeling', 'Drenagem', 'Design de Sobrancelhas'],
  online: false, in_person: true, crm_cro_crp: null, instagram: '@ju.prado.estetica (exemplo)',
  online_platform: null, online_price: null, presential_price: 160,
  clinic_name: 'Studio Juliana Prado', clinic_address: 'Batel, Curitiba', clinic_maps_link: null,
  theme_color: null, gallery_urls: [img('de-pe.jpg'), img('sala.jpg'), img('maos.jpg'), img('conversa.jpg')],
  intro_video_url: null, font_style: null, hidden_sections: [],
  testimonials: [
    { name: 'Exemplo 1', text: 'Ela explicou cada passo da limpeza e me mandou a rotina de casa por escrito.' },
    { name: 'Exemplo 2', text: 'Minha pele é sensível e ela foi testando com cuidado. Me senti segura o tempo todo.' },
    { name: 'Exemplo 3', text: 'O espaço é lindo e tranquilo. Saio de lá relaxada.' },
  ],
} as unknown as Profile

export const DEMO_EST_AVAIL: Availability[] = [1, 2, 3, 4, 5, 6].map(d => ({ id: 'demo-' + d, professional_id: 'demo', day_of_week: d, start_time: '09:00', end_time: '19:00', slot_minutes: 60, active: true }))
export const DEMO_EST_BREAKS: ScheduleBreak[] = [1, 2, 3, 4, 5, 6].map(d => ({ id: 'demo-b' + d, professional_id: 'demo', weekday: d, start_time: '12:00', end_time: '13:00', description: null, created_at: '' }))
