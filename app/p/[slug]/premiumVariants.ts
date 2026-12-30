// Textos e escolhas que mudam de uma profissão para outra na página premium.
// O layout base é o mesmo (Premium.tsx); cada profissão ganha a sua seção
// interativa, os seus selos e o seu acabamento (classe .pp.<variante>).
import { panelForProfession } from '@/lib/panels'

export type PremiumVariant = 'mente' | 'nutri'

/**
 * Quem usa a página premium e com qual acabamento.
 * - mente: toda a área de saúde mental (Psicologia, psicoterapia, psicanálise,
 *   psiquiatria e terapeutas). Terapia Ocupacional fica de fora: tem área própria.
 * - nutri: Nutrição (nutricionistas e nutrólogos, o mesmo painel de Nutrição).
 * null: a profissão continua na página clássica.
 */
export function premiumVariant(profession: string | null | undefined, templateKey: string): PremiumVariant | null {
  const panel = panelForProfession(profession)
  if (panel === 'psicologia') return 'mente'
  if (panel === 'nutricao') return 'nutri'
  if (panel === 'terapia_ocupacional') return null
  if (templateKey === 'nutritionist') return 'nutri'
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
}

/** As cores do prato da seção interativa de Nutrição (cores dos alimentos, não do tema). */
export const PLATE = [
  { k: 'verde', t: 'Verdes', c: '#5FA83A', txt: 'Folhas e legumes verdes, como couve e brócolis, trazem fibras, folato e ferro.' },
  { k: 'laranja', t: 'Laranjas', c: '#F0972B', txt: 'Cenoura, abóbora e manga têm betacaroteno, que o corpo transforma em vitamina A.' },
  { k: 'vermelho', t: 'Vermelhos', c: '#E0483C', txt: 'Tomate, melancia e goiaba vermelha têm licopeno, um antioxidante.' },
  { k: 'roxo', t: 'Roxos', c: '#7A3E8E', txt: 'Uva, açaí e repolho roxo têm antocianinas, pigmentos antioxidantes.' },
  { k: 'graos', t: 'Grãos', c: '#B98A5A', txt: 'Arroz e feijão juntos se completam e formam uma boa fonte de proteína vegetal.' },
] as const
