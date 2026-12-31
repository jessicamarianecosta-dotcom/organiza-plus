// Página de exemplo (dados fictícios) para ver a página premium de Medicina.
// Só abre nas prévias da Vercel e no computador local, nunca no site no ar
// (mesma regra de demoAllowed() em demoPsicologia.ts). As fotos são
// ilustrativas, de uma personagem inventada. Com ?infantil=1 abre a versão infantil.
import type { Profile, Availability, ScheduleBreak } from '@/lib/supabase'
import type { Palette } from '@/lib/palettes'

export const DEMO_MED_SLUG = 'exemplo-medicina'

// Azul-cobalto com branco. Na página real a cor vem do theme_color.
export const DEMO_MED_THEME: Palette = { id: 'demo-med', name: 'Cobalto Medicina', primary: '#2148C8', dark: '#0F2465', glow: '#F2F5FD', pale: '#DCE4FA', light: '#7E9CEB', mid: '#3459D6' }

const img = (f: string) => `/demo/medicina/${f}`

export const DEMO_MED_PROFILE = {
  id: 'demo', name: 'Dra. Beatriz Andrade', slug: DEMO_MED_SLUG, profession: 'Médico(a)',
  bio: 'Sou médica de clínica geral e acompanho adultos e idosos. Gosto de consulta sem pressa: ouvir a história inteira, examinar com cuidado e explicar com clareza o que está acontecendo e o que vamos fazer. Atendo check-up, prevenção e quem convive com pressão alta, diabetes e outras condições que pedem acompanhamento de perto.',
  photo_url: img('retrato.jpg'), whatsapp: null, city: 'Belo Horizonte', state: 'MG',
  specialties: ['Clínica Geral', 'Saúde Preventiva', 'Check-up', 'Doenças Crônicas', 'Hipertensão e Diabetes', 'Saúde da Mulher', 'Geriatria', 'Teleconsulta'],
  online: true, in_person: true, crm_cro_crp: 'CRM-MG 00000 (exemplo)', instagram: '@dra.beatriz (exemplo)',
  online_platform: 'Google Meet', online_price: 220, presential_price: 280,
  clinic_name: 'Consultório Andrade', clinic_address: 'Savassi, Belo Horizonte', clinic_maps_link: null,
  theme_color: null, gallery_urls: [img('de-pe.jpg'), img('sala.jpg'), img('maos.jpg'), img('online.jpg')],
  intro_video_url: null, font_style: null, hidden_sections: [],
  testimonials: [
    { name: 'Exemplo 1', text: 'Foi a primeira vez que um médico me explicou os exames com calma. Saí sabendo o que fazer.' },
    { name: 'Exemplo 2', text: 'Ela acompanha a pressão da minha mãe de perto e sempre responde as nossas dúvidas.' },
    { name: 'Exemplo 3', text: 'Fiz o retorno por vídeo e recebi tudo por escrito logo depois. Muito prático.' },
  ],
} as unknown as Profile

export const DEMO_MED_AVAIL: Availability[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-' + d, professional_id: 'demo', day_of_week: d, start_time: '08:00', end_time: '18:00', slot_minutes: 40, active: true }))
export const DEMO_MED_BREAKS: ScheduleBreak[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-b' + d, professional_id: 'demo', weekday: d, start_time: '12:00', end_time: '13:30', description: null, created_at: '' }))
