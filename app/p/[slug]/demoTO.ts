// Página de exemplo (dados fictícios) para ver a página premium de Terapia Ocupacional.
// Só abre nas prévias da Vercel e no computador local, nunca no site no ar
// (mesma regra de demoAllowed() em demoPsicologia.ts). As fotos são
// ilustrativas, de um personagem inventado. Com ?infantil=1 abre a versão infantil.
import type { Profile, Availability, ScheduleBreak } from '@/lib/supabase'
import type { Palette } from '@/lib/palettes'

export const DEMO_TO_SLUG = 'exemplo-terapia-ocupacional'

// Amarelo-mostarda com azul-marinho. Na página real a cor vem do theme_color.
export const DEMO_TO_THEME: Palette = { id: 'demo-to', name: 'Mostarda TO', primary: '#A8740F', dark: '#1B2A47', glow: '#FBF6EA', pale: '#F1E2BE', light: '#E2B451', mid: '#2C3E66' }

const img = (f: string) => `/demo/to/${f}`

export const DEMO_TO_PROFILE = {
  id: 'demo', name: 'Rafael Lima', slug: DEMO_TO_SLUG, profession: 'Terapeuta Ocupacional',
  bio: 'Sou terapeuta ocupacional e atendo crianças, adultos e idosos. Trabalho com integração sensorial, autonomia nas tarefas do dia a dia, inclusão escolar e reabilitação da mão. Começo entendendo a rotina de quem eu atendo e o que hoje fica difícil, e a partir daí montamos juntos os próximos passos, com a família e, quando faz sentido, com a escola.',
  photo_url: img('retrato.jpg'), whatsapp: null, city: 'Porto Alegre', state: 'RS',
  specialties: ['Integração Sensorial', 'AVDs e Autonomia', 'Inclusão Escolar', 'TEA', 'Neurologia Infantil', 'Reabilitação de Mão', 'Geriatria', 'Órteses e Adaptações'],
  online: true, in_person: true, crm_cro_crp: 'CREFITO 0-00000-TO (exemplo)', instagram: '@rafael.to (exemplo)',
  online_platform: 'Google Meet', online_price: 150, presential_price: 190,
  clinic_name: 'Espaço Passo a Passo', clinic_address: 'Moinhos de Vento, Porto Alegre', clinic_maps_link: null,
  theme_color: null, gallery_urls: [img('de-pe.jpg'), img('sala.jpg'), img('maos.jpg'), img('online.jpg')],
  intro_video_url: null, font_style: null, hidden_sections: [],
  testimonials: [
    { name: 'Exemplo 1', text: 'Meu filho não suportava o barulho do refeitório. Hoje ele almoça com a turma e ainda conta como foi.' },
    { name: 'Exemplo 2', text: 'Depois da cirurgia na mão eu não conseguia nem abotoar a camisa. Voltei a trabalhar e a cozinhar.' },
    { name: 'Exemplo 3', text: 'Ele montou com a gente uma rotina com figuras, e a hora de se arrumar para a escola virou outra coisa.' },
  ],
} as unknown as Profile

export const DEMO_TO_AVAIL: Availability[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-' + d, professional_id: 'demo', day_of_week: d, start_time: '08:00', end_time: '18:00', slot_minutes: 50, active: true }))
export const DEMO_TO_BREAKS: ScheduleBreak[] = [1, 2, 3, 4, 5].map(d => ({ id: 'demo-b' + d, professional_id: 'demo', weekday: d, start_time: '12:00', end_time: '13:30', description: null, created_at: '' }))
