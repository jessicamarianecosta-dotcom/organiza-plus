// Página de exemplo (dados fictícios) para ver a página premium de Veterinária.
// Só abre nas prévias da Vercel e no computador local, nunca no site no ar
// (mesma regra de demoAllowed() em demoPsicologia.ts). As fotos são
// ilustrativas, de uma personagem inventada. Com ?infantil=1 abre a versão infantil.
import type { Profile, Availability, ScheduleBreak } from '@/lib/supabase'
import type { Palette } from '@/lib/palettes'

export const DEMO_VET_SLUG = 'exemplo-veterinaria'

// Laranja-tangerina com verde-musgo. Na página real a cor vem do theme_color.
export const DEMO_VET_THEME: Palette = { id: 'demo-vet', name: 'Tangerina Veterinária', primary: '#C9650F', dark: '#2F3A24', glow: '#FFF6EC', pale: '#FADDBF', light: '#F4A35A', mid: '#5C6B45' }

const img = (f: string) => `/demo/vet/${f}`

export const DEMO_VET_PROFILE = {
  id: 'demo', name: 'Dra. Camila Rocha', slug: DEMO_VET_SLUG, profession: 'Médico(a) Veterinário(a)',
  bio: 'Sou médica veterinária e atendo cães e gatos, do filhote ao pet idoso. Gosto de consulta com calma: deixo o pet se acostumar, examino com cuidado e explico para o tutor o que vi e o que vamos fazer. Cuido de vacinação, check-up, pele e comportamento, e acompanho de perto os pets na fase idosa.',
  photo_url: img('retrato.jpg'), whatsapp: null, city: 'Florianópolis', state: 'SC',
  specialties: ['Clínica Geral', 'Vacinação', 'Check-up', 'Dermatologia', 'Felinos', 'Comportamento Animal', 'Geriatria', 'Cirurgia'],
  online: false, in_person: true, crm_cro_crp: 'CRMV-SC 00000 (exemplo)', instagram: '@dra.camila.vet (exemplo)',
  online_platform: null, online_price: null, presential_price: 180,
  clinic_name: 'Clínica Patas & Cia', clinic_address: 'Trindade, Florianópolis', clinic_maps_link: null,
  theme_color: null, gallery_urls: [img('de-pe.jpg'), img('sala.jpg'), img('maos.jpg'), img('tutora.jpg')],
  intro_video_url: null, font_style: null, hidden_sections: [],
  testimonials: [
    { name: 'Exemplo 1', text: 'Minha gata odeia sair de casa, e mesmo assim a consulta foi tranquila. Ela teve toda a paciência do mundo.' },
    { name: 'Exemplo 2', text: 'Explicou cada exame do nosso cachorro idoso e mandou tudo por escrito depois.' },
    { name: 'Exemplo 3', text: 'Recebo o lembrete das vacinas e não perco mais nenhuma data.' },
  ],
} as unknown as Profile

export const DEMO_VET_AVAIL: Availability[] = [1, 2, 3, 4, 5, 6].map(d => ({ id: 'demo-' + d, professional_id: 'demo', day_of_week: d, start_time: '09:00', end_time: '18:00', slot_minutes: 40, active: true }))
export const DEMO_VET_BREAKS: ScheduleBreak[] = [1, 2, 3, 4, 5, 6].map(d => ({ id: 'demo-b' + d, professional_id: 'demo', weekday: d, start_time: '12:00', end_time: '13:30', description: null, created_at: '' }))
