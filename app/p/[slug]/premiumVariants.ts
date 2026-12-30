// Textos e escolhas que mudam de uma profissão para outra na página premium.
// O layout base é o mesmo (Premium.tsx); cada profissão ganha a sua seção
// interativa, os seus selos e o seu acabamento (classe .pp.<variante>).
import { panelForProfession } from '@/lib/panels'

export type PremiumVariant = 'mente' | 'nutri' | 'treino'

/**
 * Quem usa a página premium e com qual acabamento.
 * - mente: toda a área de saúde mental (Psicologia, psicoterapia, psicanálise,
 *   psiquiatria e terapeutas). Terapia Ocupacional fica de fora: tem área própria.
 * - nutri: Nutrição (nutricionistas e nutrólogos, o mesmo painel de Nutrição).
 * - treino: Personal Trainer e Educação Física (o mesmo painel de Personal).
 * null: a profissão continua na página clássica.
 */
export function premiumVariant(profession: string | null | undefined, templateKey: string): PremiumVariant | null {
  const panel = panelForProfession(profession)
  if (panel === 'psicologia') return 'mente'
  if (panel === 'nutricao') return 'nutri'
  if (panel === 'personal') return 'treino'
  if (panel === 'terapia_ocupacional') return null
  if (templateKey === 'nutritionist') return 'nutri'
  if (templateKey === 'fitness') return 'treino'
  if (templateKey === 'psychologist' || templateKey === 'psychiatrist' || templateKey === 'therapist') return 'mente'
  return null
}

type VariantCopy = {
  /** selo flutuante do topo */
  badge: { t: string; s: string }
  /** unidade do atendimento nos números do "Sobre" */
  unit: string
  galleryTitle: [string, string]
  depTitle: [string, string]
  ctaLine: string
  /** frase curta por área de atuação */
  specTxt: Record<string, string>
  /** textos do modelo da profissão trocados só na página premium */
  tmplPatch?: {
    specSub?: string
    bookingSub?: string
    diffSub?: string
    diffItems?: { icon: string; title: string; desc: string }[]
  }
}

export const VARIANT_COPY: Record<PremiumVariant, VariantCopy> = {
  mente: {
    badge: { t: 'Sigilo total', s: 'ambiente seguro' },
    unit: 'minutos por sessão',
    galleryTitle: ['Um lugar pensado para ', 'você ficar à vontade.'],
    depTitle: ['O que dizem ', 'depois das sessões'],
    ctaLine: 'Dar o primeiro passo já é um jeito de cuidar de você.',
    specTxt: {
      'Ansiedade': 'quando a cabeça não desliga', 'Depressão': 'quando tudo pesa demais', 'TCC': 'ferramentas para o dia a dia',
      'Relacionamentos': 'vínculos mais leves', 'Autoconhecimento': 'entender o que você sente', 'Burnout': 'cansaço que não passa',
      'Autoestima': 'voltar a confiar em si', 'Luto': 'atravessar a perda', 'Trauma': 'cuidar do que ficou', 'TDAH': 'foco e organização',
    },
  },
  nutri: {
    badge: { t: 'Plano sob medida', s: 'feito para a sua rotina' },
    unit: 'minutos por consulta',
    galleryTitle: ['Um espaço leve e acolhedor, ', 'sem julgamentos.'],
    depTitle: ['O que dizem ', 'depois das consultas'],
    ctaLine: 'Comer bem pode ser leve. O primeiro passo é uma conversa.',
    specTxt: {
      'Reeducação Alimentar': 'hábitos que ficam', 'Saúde Intestinal': 'intestino em dia', 'Nutrição Funcional': 'o corpo como um todo',
      'Alimentação Esportiva': 'energia para treinar e recuperar', 'Vegetariano/Vegano': 'equilíbrio sem carne', 'Vegano/Vegetariano': 'equilíbrio sem carne',
      'Diabetes': 'glicemia em dia com comida de verdade', 'Gestação': 'cuidado na gravidez e no pós-parto', 'Infantil': 'boas escolhas desde cedo',
      'Longevidade': 'comer bem para viver bem', 'Bem-estar': 'mais disposição na rotina', 'Hipertrofia': 'alimentação para ganhar força',
      'Emagrecimento': 'no seu ritmo, sem dietas da moda', 'Oncológica': 'apoio durante o tratamento',
    },
  },
  treino: {
    badge: { t: 'Treino sob medida', s: 'no seu nível e no seu ritmo' },
    unit: 'minutos por treino',
    galleryTitle: ['Onde a gente treina, ', 'sem pressa e sem julgamento.'],
    depTitle: ['O que dizem ', 'depois dos treinos'],
    ctaLine: 'O melhor treino é o que cabe na sua rotina. Bora começar?',
    specTxt: {
      'Musculação': 'força com técnica', 'Funcional': 'movimentos do dia a dia', 'Condicionamento Físico': 'mais fôlego na rotina',
      'Mobilidade': 'movimento sem travar', 'Corrida': 'do primeiro quilômetro ao objetivo', 'Performance': 'treino para competir',
      'Saúde e Bem-estar': 'treinar para se sentir bem', 'Longevidade': 'força e equilíbrio com o passar dos anos',
      'Cardio': 'coração e fôlego em dia', 'Hipertrofia': 'ganho de força progressivo', 'Emagrecimento': 'no seu ritmo, com constância',
      'CrossFit': 'intensidade com técnica', 'Esportes': 'preparo para o seu esporte',
    },
    // O modelo de Personal fala em "orientação nutricional" e "resultado garantido";
    // na página premium o texto fica no que é do personal: treino, técnica e constância.
    tmplPatch: {
      specSub: 'Do primeiro treino à performance, cada objetivo tem um plano.',
      bookingSub: 'O primeiro passo é uma avaliação sem pressa, no seu ritmo.',
      diffSub: 'Treino com método, segurança e acompanhamento de perto.',
      diffItems: [
        { icon: '📋', title: 'Avaliação antes de começar', desc: 'Entendo sua rotina, seu histórico e seus limites antes de montar o treino.' },
        { icon: '🗓️', title: 'Treino que cabe na agenda', desc: 'Sessões planejadas para os dias e horários que você realmente tem.' },
        { icon: '🛡️', title: 'Técnica e segurança', desc: 'Cada exercício explicado e corrigido para você treinar com mais segurança.' },
        { icon: '📈', title: 'Evolução acompanhada', desc: 'Carga e volume ajustados conforme você progride.' },
        { icon: '💻', title: 'Online e presencial', desc: 'Treine no estúdio ou em casa, com acompanhamento por vídeo.' },
        { icon: '🤝', title: 'Constância de perto', desc: 'Alguém do seu lado para manter o ritmo nos dias difíceis.' },
      ],
    },
  },
}

/** Recomendação da OMS (2020) para adultos: 150 a 300 minutos de atividade moderada por semana. */
export const WEEK_GOAL = 150
export const WEEK_DAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
export const WEEK_MINS = [20, 30, 45, 60]

/** As cores do prato da seção interativa de Nutrição (cores dos alimentos, não do tema). */
export const PLATE = [
  { k: 'verde', t: 'Verdes', c: '#5FA83A', txt: 'Folhas e legumes verdes, como couve e brócolis, trazem fibras, folato e ferro.' },
  { k: 'laranja', t: 'Laranjas', c: '#F0972B', txt: 'Cenoura, abóbora e manga têm betacaroteno, que o corpo transforma em vitamina A.' },
  { k: 'vermelho', t: 'Vermelhos', c: '#E0483C', txt: 'Tomate, melancia e goiaba vermelha têm licopeno, um antioxidante.' },
  { k: 'roxo', t: 'Roxos', c: '#7A3E8E', txt: 'Uva, açaí e repolho roxo têm antocianinas, pigmentos antioxidantes.' },
  { k: 'graos', t: 'Grãos', c: '#B98A5A', txt: 'Arroz e feijão juntos se completam e formam uma boa fonte de proteína vegetal.' },
] as const
