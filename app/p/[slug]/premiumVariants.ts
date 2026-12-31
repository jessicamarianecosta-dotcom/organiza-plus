// Textos e escolhas que mudam de uma profissão para outra na página premium.
// O layout base é o mesmo (Premium.tsx); cada profissão ganha a sua seção
// interativa, os seus selos e o seu acabamento (classe .pp.<variante>).
import { panelForProfession, isNursing } from '@/lib/panels'

export type PremiumVariant = 'mente' | 'nutri' | 'treino' | 'fisio' | 'fala' | 'zen' | 'ocupa' | 'clinica' | 'sorriso' | 'pet' | 'pele'

/**
 * Quem usa a página premium e com qual acabamento.
 * - mente: toda a área de saúde mental (Psicologia, psicoterapia, psicanálise,
 *   psicopedagogia e psiquiatria). Terapia Ocupacional tem área própria (ocupa). Terapeutas de reiki, acupuntura e afins ficam em zen.
 * - nutri: Nutrição (nutricionistas e nutrólogos, o mesmo painel de Nutrição).
 * - treino: Personal Trainer e Educação Física (o mesmo painel de Personal).
 * - fisio: Fisioterapia, com quiropraxia e osteopatia junto (mesmo ramo: coluna,
 *   articulações e reabilitação), e Pilates, RPG e massoterapia.
 * - fala: Fonoaudiologia (o mesmo painel de Fonoaudiologia).
 * - ocupa: Terapia Ocupacional (o mesmo painel de Terapia Ocupacional).
 * - clinica: Medicina (o mesmo painel de Medicina). Enfermagem, que usa o painel
 *   de Medicina, fica na página clássica por enquanto: os textos aqui falam de médico.
 * - sorriso: Odontologia (o mesmo painel de Odontologia).
 * - pet: Veterinária (o mesmo painel de Veterinária).
 * - pele: Estética (esteticistas e cosmetólogas; ainda no painel genérico).
 * - zen: Terapias Integrativas (reiki, acupuntura, aromaterapia, meditação e afins).
 * null: a profissão continua na página clássica.
 */
export function premiumVariant(profession: string | null | undefined, templateKey: string): PremiumVariant | null {
  const panel = panelForProfession(profession)
  if (panel === 'psicologia') return 'mente'
  if (panel === 'nutricao') return 'nutri'
  if (panel === 'personal') return 'treino'
  if (panel === 'fisioterapia') return 'fisio'
  if (panel === 'fonoaudiologia') return 'fala'
  if (panel === 'integrativas') return 'zen'
  const p = (profession || '').toLowerCase()
  if (p.includes('quiropra') || p.includes('osteopat')) return 'fisio'
  if (panel === 'terapia_ocupacional') return 'ocupa'
  // Biomédico(a) bate em "médico" no painel, mas não é médico: fica na página clássica.
  if (panel === 'odontologia') return 'sorriso'
  if (panel === 'veterinaria') return 'pet'
  if (panel === 'medicina') return isNursing(profession) || p.includes('biomédic') || p.includes('biomedic') ? null : 'clinica'
  if (templateKey === 'nutritionist') return 'nutri'
  if (templateKey === 'fitness') return 'treino'
  if (templateKey === 'physiotherapist') return 'fisio'
  if (templateKey === 'speech') return 'fala'
  if (templateKey === 'occupational') return 'ocupa'
  // só sem painel próprio: "Médico(a) Veterinário(a)" também bate no modelo de médico
  if (templateKey === 'medical' && panel === 'generic' && !p.includes('biomédic') && !p.includes('biomedic')) return 'clinica'
  if (templateKey === 'dentist' && panel === 'generic') return 'sorriso'
  if (templateKey === 'vet' && panel === 'generic') return 'pet'
  // o modelo de estética também pega "beleza" (salão, cabelo): só esteticista e cosmetóloga
  if (templateKey === 'aesthetic' && panel === 'generic' && /est[eé]tic|cosmet/.test(p)) return 'pele'
  if (templateKey === 'therapist') return 'zen'
  if (templateKey === 'psychologist' || templateKey === 'psychiatrist') return 'mente'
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
    quote?: string
    headline?: string
    heroSub?: string
    aboutValues?: string[]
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
  fisio: {
    badge: { t: 'Avaliação primeiro', s: 'antes de qualquer técnica' },
    unit: 'minutos por sessão',
    galleryTitle: ['Um espaço feito para ', 'você voltar a se mexer.'],
    depTitle: ['O que dizem ', 'depois das sessões'],
    ctaLine: 'Dor não precisa ser parte da rotina. O primeiro passo é uma avaliação.',
    specTxt: {
      'Coluna e Quiropraxia': 'coluna, pescoço e postura', 'Quiropraxia': 'ajustes com avaliação antes', 'Osteopatia': 'o corpo como um conjunto',
      'Coluna': 'lombar, costas e pescoço', 'Ortopedia': 'articulações, músculos e tendões', 'Dor Crônica': 'quando a dor não vai embora',
      'Pós-operatório': 'recuperar com segurança', 'RPG': 'postura e alongamento global', 'Esportiva': 'voltar ao esporte', 'Pilates': 'força e controle do corpo',
      'Geriatria': 'equilíbrio e autonomia', 'Neurológica': 'movimento depois de AVC e outras condições', 'Respiratória': 'fôlego e respiração',
      'Pediatria': 'desenvolvimento motor', 'Reabilitação': 'de volta às atividades', 'Prevenção de Lesões': 'cuidar antes de doer',
      'Equilíbrio Postural': 'postura no dia a dia', 'Estética': 'cuidado com a pele e o contorno',
    },
    // O modelo de Fisioterapia promete "resultados rápidos" e "equipe
    // multidisciplinar"; na página premium fica o que a profissional entrega.
    tmplPatch: {
      specSub: 'Da coluna ao pós-operatório, cada queixa tem um plano.',
      bookingSub: 'O primeiro passo é uma avaliação para entender de onde vem a dor.',
      diffSub: 'Avaliação com calma, plano claro e exercícios que cabem na sua rotina.',
      diffItems: [
        { icon: '📋', title: 'Avaliação completa', desc: 'Entendo a sua queixa, o seu histórico e como você se movimenta antes de tratar.' },
        { icon: '🦴', title: 'Coluna e quiropraxia', desc: 'Ajustes e técnicas manuais só depois da avaliação, sempre explicados antes.' },
        { icon: '🎯', title: 'Plano para a sua queixa', desc: 'Cada sessão com um objetivo, ajustado conforme você evolui.' },
        { icon: '🏠', title: 'Exercícios para casa', desc: 'Um plano simples para você continuar o cuidado entre as sessões.' },
        { icon: '💻', title: 'Online e presencial', desc: 'Acompanhamento e orientação por vídeo quando você não puder vir.' },
        { icon: '📈', title: 'Evolução acompanhada', desc: 'Dor, movimento e força registrados para a gente ver o progresso.' },
      ],
      quote: 'O corpo tem capacidade de se recuperar. Meu trabalho é mostrar o caminho, no seu ritmo.',
    },
  },
  fala: {
    badge: { t: 'Fala, voz e linguagem', s: 'da infância à vida adulta' },
    unit: 'minutos por sessão',
    galleryTitle: ['Um espaço feito para ', 'brincar, falar e aprender.'],
    depTitle: ['O que dizem ', 'as famílias e os pacientes'],
    ctaLine: 'Se comunicar bem muda o dia a dia. O primeiro passo é uma avaliação.',
    specTxt: {
      'Linguagem Infantil': 'das primeiras palavras às frases', 'Atraso de Fala': 'quando a fala demora a chegar',
      'Gagueira/Fluência': 'falar com mais tranquilidade', 'Voz': 'voz saudável para o dia a dia e o trabalho',
      'Motricidade Orofacial': 'mastigação, respiração e deglutição', 'Disfagia': 'engolir com segurança',
      'Audiologia': 'como a pessoa ouve', 'Alfabetização': 'sons, letras e leitura',
      'Transtornos de Aprendizagem': 'apoio na leitura e na escrita', 'TEA/Comunicação Alternativa': 'outros jeitos de se comunicar',
      'Terceira Idade': 'comunicação e deglutição com o passar dos anos',
    },
  },
  zen: {
    badge: { t: 'Práticas integrativas', s: 'junto com o seu tratamento, nunca no lugar' },
    unit: 'minutos por sessão',
    galleryTitle: ['Um lugar para ', 'desacelerar e respirar.'],
    depTitle: ['O que dizem ', 'depois das sessões'],
    ctaLine: 'Uma pausa por semana já muda o resto dela. Que tal começar pela primeira?',
    specTxt: {
      'Reiki': 'imposição de mãos para relaxar', 'Acupuntura': 'agulhas finas em pontos do corpo',
      'Auriculoterapia': 'pontos da orelha', 'Aromaterapia': 'óleos essenciais escolhidos com você',
      'Meditação': 'atenção e respiração guiadas', 'Constelação Familiar': 'relações e história da família',
      'Hipnoterapia': 'relaxamento e atenção concentrada', 'Florais': 'essências escolhidas na conversa',
      'Reflexologia': 'pressão nos pontos dos pés', 'Barras de Access': 'toque leve na cabeça',
      'Thetahealing': 'conversa e meditação guiada', 'Terapia Holística': 'várias práticas combinadas',
    },
    tmplPatch: {
      specSub: 'Cada prática tem o seu jeito. A gente escolhe junto o que faz sentido para você.',
      bookingSub: 'Na primeira sessão a gente conversa sobre você, sua saúde e o que você procura.',
      diffSub: 'Cuidado de verdade, com os pés no chão.',
      diffItems: [
        { icon: '🗒️', title: 'Conversa antes de tudo', desc: 'Pergunto sobre a sua saúde e os tratamentos que você já faz.' },
        { icon: '🤝', title: 'Junto do seu tratamento', desc: 'As práticas complementam o cuidado médico e psicológico, nunca substituem.' },
        { icon: '🌿', title: 'Prática escolhida com você', desc: 'Explico como é cada uma antes, e você decide.' },
        { icon: '🏡', title: 'Um pouco para casa', desc: 'Respiração, meditação ou o que combinarmos para os outros dias.' },
        { icon: '💻', title: 'Online e presencial', desc: 'Meditação e orientação também por vídeo.' },
        { icon: '📈', title: 'Como você está', desc: 'Anoto o seu bem-estar antes e depois de cada sessão.' },
      ],
      quote: 'Cuidar de você também é parar. Eu cuido do espaço; você só precisa chegar.',
    },
  },
  ocupa: {
    badge: { t: 'Autonomia no dia a dia', s: 'para crianças, adultos e idosos' },
    unit: 'minutos por sessão',
    galleryTitle: ['Um espaço feito para ', 'brincar, treinar e conquistar.'],
    depTitle: ['O que dizem ', 'as famílias e os pacientes'],
    ctaLine: 'Cada tarefa conquistada muda o resto do dia. O primeiro passo é uma avaliação.',
    specTxt: {
      'Integração Sensorial': 'como o corpo lida com sons, toques e movimento', 'Reabilitação Física': 'voltar a fazer as tarefas depois de uma lesão',
      'Saúde Mental': 'rotina e atividades que fazem sentido', 'Neurologia Infantil': 'desenvolvimento com apoio desde cedo',
      'Geriatria': 'mais segurança e independência em casa', 'AVDs e Autonomia': 'vestir, comer, tomar banho, se organizar',
      'Órteses e Adaptações': 'peças e ajustes que facilitam a tarefa', 'Inclusão Escolar': 'participar das aulas e das brincadeiras',
      'TEA': 'rotina, brincar e autonomia no espectro', 'Reabilitação de Mão': 'força, movimento e destreza das mãos',
    },
  },
  clinica: {
    badge: { t: 'Consulta sem pressa', s: 'tempo para ouvir você' },
    unit: 'minutos por consulta',
    galleryTitle: ['Um consultório claro, ', 'para você ficar à vontade.'],
    depTitle: ['O que dizem ', 'depois das consultas'],
    ctaLine: 'Cuidar da saúde começa com uma boa conversa. Escolha o seu horário.',
    specTxt: {
      'Clínica Geral': 'o primeiro olhar para a sua saúde', 'Saúde Preventiva': 'cuidar antes que apareça', 'Check-up': 'exames de rotina em dia',
      'Doenças Crônicas': 'acompanhamento de perto', 'Hipertensão e Diabetes': 'pressão e glicose sob controle', 'Saúde da Mulher': 'cuidado em cada fase da vida',
      'Geriatria': 'mais qualidade de vida com a idade', 'Cardiologia': 'coração e pressão', 'Dermatologia': 'pele, cabelo e unhas',
      'Endocrinologia': 'hormônios e metabolismo', 'Pediatria': 'a saúde da criança', 'Ginecologia': 'saúde da mulher', 'Teleconsulta': 'retorno e orientação por vídeo',
      'Acompanhamento Clínico': 'retornos combinados com você', 'Bem-estar': 'sono, energia e rotina',
    },
    tmplPatch: {
      headline: 'Uma consulta sem pressa, para cuidar de você por inteiro.',
      specSub: 'Do check-up ao acompanhamento de quem convive com uma condição crônica.',
      bookingSub: 'Escolha o dia e o horário. Na primeira consulta a gente conversa com calma sobre a sua história.',
      diffSub: 'Atenção de verdade, do primeiro contato ao retorno.',
      diffItems: [
        { icon: '🩺', title: 'Consulta sem pressa', desc: 'Tempo para ouvir, examinar e explicar com calma.' },
        { icon: '🗣️', title: 'Explicação clara', desc: 'Você sai sabendo o que tem, o que fazer e por quê.' },
        { icon: '🧪', title: 'Exames com critério', desc: 'Peço só o que faz diferença para cuidar de você.' },
        { icon: '📋', title: 'Histórico organizado', desc: 'Sua história e seus exames à mão em cada consulta.' },
        { icon: '💻', title: 'Teleconsulta', desc: 'Retornos e orientações também por vídeo.' },
        { icon: '🔁', title: 'Acompanhamento contínuo', desc: 'Retorno combinado para ver como você está.' },
      ],
      quote: 'Uma boa consulta começa quando a gente para e escuta.',
    },
  },
  sorriso: {
    badge: { t: 'Conforto em cada etapa', s: 'tratamento explicado antes' },
    unit: 'minutos por consulta',
    galleryTitle: ['Um consultório leve, ', 'para você chegar tranquilo.'],
    depTitle: ['O que dizem ', 'depois das consultas'],
    ctaLine: 'Cuidar do sorriso começa com uma avaliação. Escolha o seu horário.',
    specTxt: {
      'Clínica Geral': 'limpeza, restauração e revisão', 'Prevenção': 'evitar a cárie antes que apareça', 'Estética': 'cor e forma dos dentes',
      'Clareamento': 'dentes mais claros, com acompanhamento', 'Ortodontia': 'aparelho e alinhadores', 'Implante': 'repor o dente que falta',
      'Endodontia': 'tratamento de canal', 'Periodontia': 'saúde da gengiva', 'Odontopediatria': 'o dentista das crianças',
      'Prótese': 'coroas e próteses', 'Harmonização Facial': 'equilíbrio do rosto', 'Bruxismo': 'dentes rangendo à noite',
      'Saúde Bucal': 'boca saudável no dia a dia', 'Estética Dental': 'cor e forma dos dentes',
    },
    tmplPatch: {
      headline: 'Seu sorriso cuidado com calma, e tudo explicado antes.',
      specSub: 'Da limpeza ao implante, sempre começando pela avaliação.',
      bookingSub: 'Escolha o dia e o horário. Na primeira consulta eu faço a avaliação e te explico o plano.',
      diffSub: 'Conforto e clareza em cada etapa.',
      diffItems: [
        { icon: '🦷', title: 'Avaliação completa', desc: 'Olho o sorriso inteiro antes de propor qualquer tratamento.' },
        { icon: '📋', title: 'Plano explicado', desc: 'Você vê as etapas e o orçamento antes de começar.' },
        { icon: '😌', title: 'Conforto na cadeira', desc: 'A gente pode parar sempre que você precisar.' },
        { icon: '🛡️', title: 'Prevenção primeiro', desc: 'Limpeza e revisão para evitar tratamentos maiores.' },
        { icon: '📸', title: 'Evolução registrada', desc: 'Fotos e radiografias para acompanhar cada etapa.' },
        { icon: '👨‍👩‍👧', title: 'Para a família toda', desc: 'Atendo crianças, adultos e idosos.' },
      ],
      quote: 'Um sorriso cuidado começa com uma boa conversa e uma escova na mão.',
    },
  },
  pet: {
    badge: { t: 'Manejo gentil', s: 'cada pet no seu tempo' },
    unit: 'minutos por consulta',
    galleryTitle: ['Um espaço tranquilo, ', 'para o pet e para você.'],
    depTitle: ['O que dizem ', 'os tutores'],
    ctaLine: 'Seu pet merece um check-up com calma. Escolha o seu horário.',
    specTxt: {
      'Clínica Geral': 'consulta, vacina e check-up', 'Vacinação': 'calendário em dia', 'Check-up': 'exames de rotina',
      'Dermatologia': 'pele, pelo e coceira', 'Cardiologia': 'coração do seu pet', 'Ortopedia': 'ossos e articulações',
      'Oncologia': 'acompanhamento de tumores', 'Oftalmologia': 'cuidado com os olhos', 'Exóticos/Silvestres': 'aves, coelhos e outros',
      'Cirurgia': 'procedimentos com segurança', 'Nutrição Animal': 'alimentação para cada fase', 'Comportamento Animal': 'medo, ansiedade e convivência',
      'Felinos': 'atendimento pensado para gatos', 'Geriatria': 'cuidado na fase idosa',
    },
  },
  pele: {
    badge: { t: 'Protocolo sob medida', s: 'feito para a sua pele' },
    unit: 'minutos por sessão',
    galleryTitle: ['Um espaço calmo, ', 'feito para você relaxar.'],
    depTitle: ['O que dizem ', 'depois das sessões'],
    ctaLine: 'Toda pele começa com uma boa avaliação. Escolha o seu horário.',
    specTxt: {
      'Limpeza de Pele': 'limpeza profunda e extração', 'Facial': 'cuidado e hidratação do rosto', 'Corporal': 'cuidado com a pele do corpo',
      'Drenagem': 'massagem leve e relaxante', 'Massagem': 'soltar a tensão do dia', 'Microagulhamento': 'só depois da avaliação',
      'Peeling': 'renovação da pele', 'Revitalização Facial': 'viço e hidratação', 'Acne': 'cuidado com espinhas e marcas',
      'Manchas': 'cuidado com manchas, com protetor diário', 'Design de Sobrancelhas': 'no formato do seu rosto', 'Depilação': 'com cuidado e higiene',
      'Skincare': 'rotina para usar em casa', 'Hidratação': 'pele confortável e macia',
    },
    // O modelo de estética promete "resultados visíveis e duradouros"; aqui o texto
    // fica no que a esteticista faz: avaliação, ficha, higiene e rotina para casa.
    tmplPatch: {
      headline: 'Sua pele cuidada com calma, do jeito que ela precisa.',
      heroSub: 'Avaliação da pele, protocolo pensado para você e uma rotina simples para continuar em casa.',
      aboutValues: [
        'Avaliação da pele antes de qualquer tratamento',
        'Ficha com alergias e o que você já usa',
        'Material descartável ou esterilizado',
        'Rotina para casa explicada passo a passo',
      ],
      specSub: 'Cada tratamento começa por uma avaliação da sua pele.',
      bookingSub: 'Na primeira sessão eu avalio a sua pele e monto o seu protocolo.',
      diffSub: 'Técnica, higiene e atenção em cada detalhe.',
      diffItems: [
        { icon: '🔍', title: 'Avaliação da pele', desc: 'Olho a sua pele de perto antes de indicar qualquer tratamento.' },
        { icon: '📋', title: 'Ficha completa', desc: 'Anamnese, alergias e os produtos que você já usa, tudo registrado.' },
        { icon: '🧤', title: 'Higiene rigorosa', desc: 'Material descartável ou esterilizado em cada atendimento.' },
        { icon: '📸', title: 'Antes e depois', desc: 'Fotos só com a sua autorização, para acompanhar a evolução.' },
        { icon: '🌿', title: 'Rotina para casa', desc: 'Você sai sabendo o que usar entre uma sessão e outra.' },
        { icon: '🤍', title: 'Sem pressa', desc: 'Tempo para explicar cada etapa e tirar as suas dúvidas.' },
      ],
      quote: 'Pele bem cuidada é constância: um pouco todo dia e a sessão no tempo certo.',
    },
  },
}

/** A seção interativa de Estética ("Monte a sua rotina de pele"): orientação geral, não substitui a avaliação. */
export const SKINS = [
  { k: 'oleosa', t: 'Oleosa' },
  { k: 'seca', t: 'Seca' },
  { k: 'mista', t: 'Mista' },
  { k: 'sensivel', t: 'Sensível' },
] as const
type SkinK = typeof SKINS[number]['k']
type RoutineStep = { k: string; t: string; tip: Record<SkinK, string> }
const CLEAN: RoutineStep = { k: 'limpar', t: 'Limpar', tip: {
  oleosa: 'Gel de limpeza suave, sem esfregar. Lavar demais deixa a pele mais oleosa.',
  seca: 'Limpeza cremosa e água morna, nunca quente.',
  mista: 'Gel suave no rosto todo, com mais atenção na testa, no nariz e no queixo.',
  sensivel: 'Limpeza bem suave, sem perfume, e seque com toalha limpa, sem esfregar.' } }
const MOIST: RoutineStep = { k: 'hidratar', t: 'Hidratar', tip: {
  oleosa: 'Pele oleosa também precisa de hidratante: escolha um leve, em gel.',
  seca: 'Hidratante mais encorpado, aplicado com a pele ainda um pouco úmida.',
  mista: 'Hidratante leve no rosto todo e um pouco mais nas bochechas.',
  sensivel: 'Fórmula simples, sem perfume. Teste antes numa parte pequena da pele.' } }
export const ROUTINE: Record<'manha' | 'noite', RoutineStep[]> = {
  manha: [CLEAN, MOIST,
    { k: 'proteger', t: 'Proteger', tip: {
      oleosa: 'Protetor solar todo dia, de toque seco, mesmo nublado.',
      seca: 'Protetor solar todo dia, mesmo nublado ou dentro de casa perto da janela.',
      mista: 'Protetor solar todo dia, e reaplique se passar muito tempo no sol.',
      sensivel: 'Protetor solar todo dia, de preferência um indicado para pele sensível.' } },
  ],
  noite: [
    { k: 'remover', t: 'Remover', tip: {
      oleosa: 'Tire a maquiagem e o protetor antes de lavar o rosto.',
      seca: 'Tire a maquiagem com um demaquilante suave, sem puxar a pele.',
      mista: 'Tire a maquiagem e o protetor antes de lavar o rosto.',
      sensivel: 'Demaquilante suave e algodão sem esfregar, principalmente nos olhos.' } },
    CLEAN,
    { k: 'tratar', t: 'Tratar', tip: {
      oleosa: 'Use só o ativo que a esteticista indicar na avaliação, na quantidade certa.',
      seca: 'Use só o ativo que a esteticista indicar na avaliação, sem misturar vários.',
      mista: 'Use só o ativo que a esteticista indicar na avaliação, onde ela indicar.',
      sensivel: 'Na pele sensível, ativo novo só com indicação e um de cada vez.' } },
    MOIST,
  ],
}

/** A seção interativa de Veterinária ("Quantos anos ele tem em anos de gente?"): conta aproximada. */
export const PETS = [
  { k: 'cao-p', t: 'Cão pequeno', step: 4 },
  { k: 'cao-m', t: 'Cão médio', step: 5 },
  { k: 'cao-g', t: 'Cão grande', step: 6 },
  { k: 'gato', t: 'Gato', step: 4 },
] as const
export function humanYears(step: number, age: number) {
  if (age <= 1) return 15
  if (age === 2) return 24
  return 24 + (age - 2) * step
}
export function petStage(human: number) {
  if (human < 20) return { t: 'Fase jovem', tip: 'Fase de aprender: vacinas, vermífugo e convivência, no ritmo que o veterinário indicar.' }
  if (human < 56) return { t: 'Fase adulta', tip: 'Uma consulta de rotina por ano ajuda a manter tudo em dia.' }
  return { t: 'Fase idosa', tip: 'Na fase idosa, check-ups mais frequentes ajudam a perceber mudanças cedo.' }
}

/** A seção interativa de Odontologia ("Escove junto comigo"): 2 minutos, 30 segundos em cada parte da boca. */
export const BRUSH_TOTAL = 120
export const BRUSH_PARTS = [
  { t: 'Em cima, lado esquerdo', tip: 'Escova inclinada na direção da gengiva, com movimentos curtinhos.' },
  { t: 'Em cima, lado direito', tip: 'Agora o outro lado de cima. Não esqueça a parte de dentro dos dentes.' },
  { t: 'Embaixo, lado direito', tip: 'Embaixo a parte de mastigar também conta, bem devagar.' },
  { t: 'Embaixo, lado esquerdo', tip: 'Último lado. Depois, escove a língua de leve.' },
] as const

/** A seção interativa de Medicina ("Prepare a sua consulta"): o que separar para cada tipo de consulta. */
export const VISITS = [
  { k: 'primeira', t: 'Primeira consulta', items: ['Exames e laudos que você já tem', 'Lista dos remédios que usa, com a dose', 'O que você sente e desde quando', 'Documento e carteirinha do convênio'],
    tip: 'Anotar antes ajuda muito: na hora é fácil esquecer um detalhe que faz diferença.' },
  { k: 'retorno', t: 'Retorno', items: ['Os exames pedidos na última consulta', 'Como você ficou com o tratamento', 'Dúvidas que surgiram desde então', 'Remédios que mudaram ou pararam'],
    tip: 'No retorno a gente vê junto os resultados e ajusta o que for preciso.' },
  { k: 'checkup', t: 'Check-up', items: ['Data dos últimos exames de rotina', 'Carteira de vacinação', 'Doenças que existem na família', 'Como andam o sono e a rotina'],
    tip: 'O check-up é o momento de olhar a saúde com calma, mesmo quando está tudo bem.' },
  { k: 'tele', t: 'Teleconsulta', items: ['Um lugar calmo, com boa internet', 'Câmera e fone testados antes', 'Exames por perto, em foto ou PDF', 'Suas perguntas anotadas'],
    tip: 'Na teleconsulta eu envio as orientações por escrito depois da chamada.' },
] as const

/** As tarefas da seção interativa de Terapia Ocupacional ("Cada tarefa tem pequenos passos"). */
export const TASKS = [
  { k: 'vestir', t: 'Vestir-se', steps: ['Separar as roupas na ordem de vestir', 'Achar a frente e o lado de dentro', 'Abotoar ou fechar o zíper'],
    look: 'Na sessão eu olho a força e a coordenação das mãos, o equilíbrio e como a pessoa planeja a sequência.' },
  { k: 'comer', t: 'Comer', steps: ['Sentar com os pés apoiados', 'Segurar a colher ou o garfo', 'Levar até a boca sem derrubar'],
    look: 'Na sessão eu olho a postura, o jeito de segurar e como a pessoa reage a cheiros, texturas e sons.' },
  { k: 'escrever', t: 'Escrever', steps: ['Segurar o lápis com conforto', 'Controlar a força no papel', 'Recortar seguindo a linha'],
    look: 'Na sessão eu olho a coordenação fina, a postura na mesa e a atenção.' },
  { k: 'dentes', t: 'Escovar os dentes', steps: ['Colocar a pasta na escova', 'Escovar cada lado da boca', 'Enxaguar e guardar tudo'],
    look: 'Na sessão eu olho a sequência da tarefa, a sensibilidade na boca e quanto de ajuda ainda é preciso.' },
  { k: 'dormir', t: 'Hora de dormir', steps: ['Repetir a mesma rotina toda noite', 'Baixar a luz e o barulho', 'Ter algo que ajude a acalmar'],
    look: 'Na sessão eu olho como o corpo reage aos estímulos e o que ajuda a desacelerar.' },
] as const

/** As práticas da seção interativa de Terapias Integrativas ("Como é cada prática"). */
export const PRACTICES = [
  { k: 'reiki', match: ['reiki'], t: 'Reiki', min: '40 a 60 min',
    what: 'Você fica deitado(a), vestido(a), e as mãos passam de leve sobre o corpo ou bem perto dele.',
    feel: 'Muita gente conta que relaxa e dorme melhor depois.',
    care: 'Não substitui tratamento médico nem psicológico.' },
  { k: 'acupuntura', match: ['acupunt'], t: 'Acupuntura', min: '30 a 50 min',
    what: 'Agulhas finas e descartáveis são colocadas em pontos do corpo e ficam alguns minutos enquanto você descansa.',
    feel: 'Uma picada leve, peso ou formigamento no ponto, e depois relaxamento.',
    care: 'Avise se usa anticoagulante, se está grávida ou se tem medo de agulha.' },
  { k: 'auriculo', match: ['auriculo'], t: 'Auriculoterapia', min: '20 a 30 min',
    what: 'Pontos da orelha são estimulados com sementes, cristais ou agulhas bem pequenas.',
    feel: 'Uma pressão leve. Em casa, você aperta as sementes como combinamos.',
    care: 'Avise se a pele da orelha está machucada ou sensível.' },
  { k: 'aroma', match: ['aroma'], t: 'Aromaterapia', min: '30 a 50 min',
    what: 'Óleos essenciais escolhidos com você, para cheirar ou diluídos em óleo para a pele.',
    feel: 'Cheiros que acalmam ou que despertam, de acordo com o que você procura.',
    care: 'Óleo essencial não se engole e não vai puro na pele. Avise se tem alergia, asma ou está grávida.' },
  { k: 'meditacao', match: ['medita'], t: 'Meditação', min: '20 a 40 min',
    what: 'Exercícios de respiração e de atenção, conduzidos pela minha voz, sentado(a) ou deitado(a).',
    feel: 'Mais calma e mais atenção ao que você sente. O efeito cresce com a prática.',
    care: 'Se algo desconfortável aparecer, você pode parar e conversar comigo.' },
  { k: 'florais', match: ['floral', 'florais'], t: 'Florais', min: '40 a 60 min',
    what: 'Depois de uma conversa, eu preparo uma fórmula de essências florais para você tomar em gotas.',
    feel: 'É um acompanhamento de algumas semanas, com retorno para conversar.',
    care: 'A base costuma ter álcool. Avise se você evita álcool.' },
  { k: 'reflexo', match: ['reflexo'], t: 'Reflexologia', min: '40 a 50 min',
    what: 'Pressão com os dedos em pontos dos pés, com você deitado(a) e confortável.',
    feel: 'Relaxamento e pés mais leves.',
    care: 'Avise se tem feridas, micose ou dor forte nos pés.' },
  { k: 'constelacao', match: ['constela'], t: 'Constelação', min: '60 a 120 min',
    what: 'Uma conversa e uma dinâmica sobre as suas relações e a história da sua família, em grupo ou individual.',
    feel: 'Pode mexer com emoções. A gente vai no seu ritmo.',
    care: 'Não substitui psicoterapia.' },
  { k: 'hipno', match: ['hipno'], t: 'Hipnoterapia', min: '50 a 60 min',
    what: 'Um estado de relaxamento e atenção concentrada, conduzido pela minha voz. Você fica consciente o tempo todo.',
    feel: 'Relaxamento profundo e foco no que combinamos trabalhar.',
    care: 'Avise se tem epilepsia ou algum diagnóstico psiquiátrico.' },
] as const

/** Até 4 práticas: as que a profissional atende primeiro; sem nenhuma, as mais procuradas. */
export function pickPractices(specs: string[] | null | undefined) {
  const s = (specs || []).map(x => x.toLowerCase())
  const mine = PRACTICES.filter(p => s.some(x => p.match.some(m => x.includes(m))))
  const list = mine.length >= 2 ? mine : PRACTICES.filter(p => ['reiki', 'acupuntura', 'aroma', 'meditacao'].includes(p.k))
  return list.slice(0, 4)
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

/** As regiões do corpo da seção interativa de Fisioterapia ("Onde você sente?"). */
export const PAIN_SPOTS = [
  { k: 'pescoco', t: 'Pescoço', x: 100, y: 52, txt: 'No pescoço entram postura, tempo de tela e tensão. Na avaliação eu olho a mobilidade e como você se posiciona no dia a dia.' },
  { k: 'ombros', t: 'Ombros', x: 70, y: 70, x2: 130, txt: 'Ombro que dói ao levantar o braço pede um olhar de perto: amplitude, força e como você usa o braço.' },
  { k: 'costas', t: 'Costas', x: 100, y: 92, txt: 'Na parte de cima das costas, contam a postura, a respiração e a rotina de trabalho.' },
  { k: 'lombar', t: 'Lombar', x: 100, y: 128, txt: 'A lombar é uma das queixas mais comuns. Eu avalio o movimento, a força do tronco e o que piora ou alivia a dor.' },
  { k: 'punhos', t: 'Punhos', x: 52, y: 144, x2: 148, txt: 'Punho e mão sentem o uso repetido do celular, do teclado e do trabalho manual.' },
  { k: 'quadril', t: 'Quadril', x: 84, y: 164, x2: 116, txt: 'No quadril, olho como você anda, senta e levanta, e a força das pernas.' },
  { k: 'joelhos', t: 'Joelhos', x: 86, y: 212, x2: 114, txt: 'No joelho, vejo como você agacha, sobe escada e apoia o peso.' },
  { k: 'pes', t: 'Tornozelos', x: 88, y: 266, x2: 112, txt: 'Tornozelo e pé mudam o jeito de pisar, e isso pode subir para o joelho e o quadril.' },
] as const

export const PAIN_LEVELS = [
  { k: 'leve', t: 'Leve', txt: 'Mesmo leve, se ela volta sempre, vale entender a causa.' },
  { k: 'media', t: 'Atrapalha', txt: 'Dor que atrapalha a rotina já é motivo para uma avaliação.' },
  { k: 'forte', t: 'Forte', txt: 'Dor forte pede avaliação logo. Se veio depois de uma queda ou batida, ou com dormência ou perda de força, procure um pronto-atendimento.' },
] as const

/**
 * Seção interativa de Fonoaudiologia: o que costuma aparecer na fala em cada
 * idade. É uma referência geral (cada criança tem o seu ritmo), não uma
 * avaliação: a mensagem final convida a conversar com a fono em caso de dúvida.
 */
export const SPEECH_AGES = [
  { k: '1', t: '1 ano', say: 'mamã!', items: ['Balbucia e brinca com sons', 'Fala as primeiras palavras, como mamã ou papá', 'Atende quando chamam pelo nome'] },
  { k: '2', t: '2 anos', say: 'mais água', items: ['Junta duas palavras, como mais água', 'Aprende palavras novas quase todo dia', 'Aponta e nomeia coisas do dia a dia'] },
  { k: '3', t: '3 anos', say: 'eu quero suco', items: ['Fala frases de três palavras ou mais', 'A família entende a maior parte do que ela diz', 'Faz muitas perguntas'] },
  { k: '4', t: '4 anos', say: 'ontem eu fui no parque', items: ['Conta o que aconteceu', 'Pessoas de fora entendem quase tudo', 'Usa frases mais longas'] },
  { k: '5', t: '5 anos', say: 'quando eu crescer eu vou ser…', items: ['Conversa com frases completas', 'Conta histórias com começo, meio e fim', 'Ainda pode trocar alguns sons, como o R'] },
] as const

/** Dentes do desenho da escovação: posição e a parte da boca (0 a 3, na ordem de BRUSH_PARTS). */
export const TEETH: { x: number; y: number; q: number }[] = [
  { x: 22.7, y: 72.5, q: 0 },
  { x: 28.4, y: 61.2, q: 0 },
  { x: 37.0, y: 51.0, q: 0 },
  { x: 48.2, y: 42.3, q: 0 },
  { x: 61.4, y: 35.4, q: 0 },
  { x: 76.2, y: 30.7, q: 0 },
  { x: 92.0, y: 28.3, q: 0 },
  { x: 108.0, y: 28.3, q: 1 },
  { x: 123.8, y: 30.7, q: 1 },
  { x: 138.6, y: 35.4, q: 1 },
  { x: 151.8, y: 42.3, q: 1 },
  { x: 163.0, y: 51.0, q: 1 },
  { x: 171.6, y: 61.2, q: 1 },
  { x: 177.3, y: 72.5, q: 1 },
  { x: 177.3, y: 87.5, q: 2 },
  { x: 171.6, y: 98.8, q: 2 },
  { x: 163.0, y: 109.0, q: 2 },
  { x: 151.8, y: 117.7, q: 2 },
  { x: 138.6, y: 124.6, q: 2 },
  { x: 123.8, y: 129.3, q: 2 },
  { x: 108.0, y: 131.7, q: 2 },
  { x: 92.0, y: 131.7, q: 3 },
  { x: 76.2, y: 129.3, q: 3 },
  { x: 61.4, y: 124.6, q: 3 },
  { x: 48.2, y: 117.7, q: 3 },
  { x: 37.0, y: 109.0, q: 3 },
  { x: 28.4, y: 98.8, q: 3 },
  { x: 22.7, y: 87.5, q: 3 },
]
