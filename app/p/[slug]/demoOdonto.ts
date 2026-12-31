// Página de exemplo (dados fictícios) para ver a página premium de Odontologia.
// Só abre nas prévias da Vercel e no computador local, nunca no site no ar
// (mesma regra de demoAllowed() em demoPsicologia.ts). As fotos são
// ilustrativas, de um personagem inventado. Com ?infantil=1 abre a versão infantil.
import type { Profile, Availability, ScheduleBreak } from '@/lib/supabase'
import type { Palette } from '@/lib/palettes'

export const DEMO_ODONTO_SLUG = 'exemplo-odontologia'

// Coral com grafite. Na página real a cor vem do theme_color.
export const DEMO_ODONTO_THEME: Palette = { id: 'demo-odonto', name: 'Coral Odontologia', primary: '#D4553C', dark: '#2B2E33', glow: '#FFF4F0', pale: '#FBD9CF', light: '#F59A85', mid: '#44484F' }

const img = (f: string) => `/demo/odonto/${f}`

export const DEMO_ODONTO_PROFILE = {
  id: 'demo', name: 'Dr. Lucas Ferreira', slug: DEMO_ODONTO_SLUG, profession: 'Dentista',
  bio: 'Sou cirurgião-dentista e atendo crianças, adultos e idosos. Começo sempre por uma avaliação completa e só depois proponho o tratamento, com as etapas e o orçamento explicados antes. Faço desde limpeza e restauração até clareamento, ortodontia e implante, e gosto de manter o paciente em dia com as revisões para evitar tratamentos maiores.',
  photo_url: img('retrato.jpg'), whatsapp: null, city: 'Recife', state: 'PE',
  specialties: ['Clínica Geral', 'Prevenção', 'Estética', 'Clareamento', 'Ortodontia', 'Implante', 'Endodontia', 'Odontopediatria'],
  online: false, in_person: true, crm_cro_crp: 'CRO-PE 00000 (exemplo)', instagram: '@dr.lucas (exemplo)',
  online_platform: null, online_price: null, presential_price: 200,
  clinic_name: 'Ferreira Odontologia', clinic_address: 'Boa Viagem, Recife', clinic_maps_link: null,
  theme_color: null, gallery_urls: [img('de-pe.jpg'), img('sala.jpg'), img('maos.jpg'), img('conversa.jpg')],
  intro_video_url: null, font_style: null, hidden_sections: [],
  testimonials: [
    { name: 'Exemplo 1', text: 'Eu tinha pavor de dentista. Ele explicou cada passo e parou toda vez que eu pedi.' },
    { name: 'Exemplo 2', text: 'Recebi o plano com as etapas e o valor antes de começar. Nada de surpresa no meio do caminho.' },
    { name: 'Exemplo 3', text: 'Meu filho sai da consulta pedindo para voltar. Virou passeio.' },
  ],
} as unknown as Profile

export const DEMO_ODONTO_AVAIL: Availability[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-' + d, professional_id: 'demo', day_of_week: d, start_time: '08:00', end_time: '18:00', slot_minutes: 45, active: true }))
export const DEMO_ODONTO_BREAKS: ScheduleBreak[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-b' + d, professional_id: 'demo', weekday: d, start_time: '12:00', end_time: '13:30', description: null, created_at: '' }))
