// Define quais tipos de atividade a Organiza+ Jornada oferece por
// profissão. Cada profissão tem seu próprio conjunto — nunca o mesmo
// formulário para todas (requisito do produto).

export type JourneyActivityKey =
  | 'meal_log' | 'water_log' | 'mood_log' | 'exercise_log' | 'homework'
  | 'reflection' | 'practice_log' | 'task_log' | 'photo_log' | 'weight_log'
  | 'pain_checkin' | 'performance_checkin' | 'audio_log' | 'video_log'
  | 'file_log' | 'symptom_log' | 'question_log' | 'health_checkin' | 'behavior_log'
  | 'post_session_checkin' | 'wellbeing_checkin' | 'home_practice'

export type JourneyActivityDef = {
  key: JourneyActivityKey
  label: string
  icon: string
  /** Campos do formulário de registro desse tipo de atividade. */
  fields: Array<{ key: string; label: string; type: 'text'|'textarea'|'number'|'boolean'|'photo'|'audio'|'video'|'file'; unit?: string }>
}

export const ACTIVITY_DEFS: Record<JourneyActivityKey, JourneyActivityDef> = {
  meal_log: {
    key: 'meal_log', label: 'Refeição', icon: '🍽️',
    fields: [
      { key: 'meal_type', label: 'Refeição (café da manhã, almoço, jantar, lanche...)', type: 'text' },
      { key: 'description', label: 'O que você comeu? Quantidades?', type: 'textarea' },
      { key: 'photo', label: 'Foto da refeição (opcional)', type: 'photo' },
      { key: 'difficulty', label: 'Teve alguma dificuldade? (opcional)', type: 'textarea' },
      { key: 'felt', label: 'Como você se sentiu durante ou depois? (opcional)', type: 'textarea' },
    ],
  },
  water_log: {
    key: 'water_log', label: 'Água', icon: '💧',
    fields: [{ key: 'ml', label: 'Quantidade (ml)', type: 'number', unit: 'ml' }],
  },
  weight_log: {
    key: 'weight_log', label: 'Peso', icon: '⚖️',
    fields: [{ key: 'kg', label: 'Peso de hoje (kg)', type: 'number', unit: 'kg' }],
  },
  mood_log: {
    key: 'mood_log', label: 'Humor', icon: '🙂',
    fields: [
      { key: 'score', label: 'Como você está se sentindo? (1 a 5)', type: 'number' },
      { key: 'note', label: 'Quer contar mais alguma coisa?', type: 'textarea' },
    ],
  },
  exercise_log: {
    key: 'exercise_log', label: 'Atividade avulsa', icon: '💪',
    fields: [
      { key: 'done', label: 'Fez alguma atividade física hoje?', type: 'boolean' },
      { key: 'description', label: 'O que você fez? (opcional)', type: 'textarea' },
      { key: 'difficulty', label: 'Dificuldade encontrada (opcional)', type: 'textarea' },
      { key: 'photo', label: 'Foto (opcional)', type: 'photo' },
    ],
  },
  homework: {
    key: 'homework', label: 'Tarefa proposta', icon: '📝',
    fields: [
      { key: 'done', label: 'Concluiu a tarefa?', type: 'boolean' },
      { key: 'note', label: 'Observações', type: 'textarea' },
    ],
  },
  reflection: {
    key: 'reflection', label: 'Reflexão / diário', icon: '📔',
    fields: [{ key: 'text', label: 'Escreva livremente', type: 'textarea' }],
  },
  practice_log: {
    key: 'practice_log', label: 'Prática diária', icon: '🎯',
    fields: [
      { key: 'done', label: 'Realizou a prática hoje?', type: 'boolean' },
      { key: 'note', label: 'Como foi?', type: 'textarea' },
    ],
  },
  task_log: {
    key: 'task_log', label: 'Atividade', icon: '✅',
    fields: [
      { key: 'done', label: 'Concluiu a atividade?', type: 'boolean' },
      { key: 'note', label: 'Observações', type: 'textarea' },
    ],
  },
  photo_log: {
    key: 'photo_log', label: 'Registro fotográfico', icon: '📷',
    fields: [{ key: 'photo', label: 'Foto', type: 'photo' }, { key: 'caption', label: 'Legenda (opcional)', type: 'text' }],
  },
  pain_checkin: {
    key: 'pain_checkin', label: 'Desconforto', icon: '⚠️',
    fields: [
      { key: 'region', label: 'Onde você sentiu desconforto?', type: 'text' },
      { key: 'side', label: 'Lado (opcional)', type: 'text' },
      { key: 'intensity', label: 'Intensidade (0 a 10)', type: 'number' },
      { key: 'note', label: 'Descreva o desconforto', type: 'textarea' },
      { key: 'photo', label: 'Foto (opcional)', type: 'photo' },
    ],
  },
  post_session_checkin: {
    key: 'post_session_checkin', label: 'Depois da sessão', icon: '🌀',
    fields: [
      { key: 'pain', label: 'Como está a dor agora? (0 a 10)', type: 'number' },
      { key: 'stiffness', label: 'Sentiu o corpo rígido ou dolorido depois? Onde?', type: 'textarea' },
      { key: 'movement', label: 'O movimento ficou melhor, igual ou pior?', type: 'text' },
      { key: 'note', label: 'Mais alguma coisa que você notou? (opcional)', type: 'textarea' },
    ],
  },
  wellbeing_checkin: {
    key: 'wellbeing_checkin', label: 'Como estou hoje', icon: '🌙',
    fields: [
      { key: 'wellbeing', label: 'Como está o seu bem-estar hoje? (0 a 10)', type: 'number' },
      { key: 'sleep', label: 'Como foi o seu sono?', type: 'text' },
      { key: 'tension', label: 'Sentiu tensão ou cansaço em algum lugar? (opcional)', type: 'textarea' },
      { key: 'note', label: 'Quer contar mais alguma coisa? (opcional)', type: 'textarea' },
    ],
  },
  home_practice: {
    key: 'home_practice', label: 'Prática em casa', icon: '🕯️',
    fields: [
      { key: 'done', label: 'Fez a prática combinada?', type: 'boolean' },
      { key: 'practice', label: 'Qual prática? (respiração, meditação, óleo, chá...)', type: 'text' },
      { key: 'minutes', label: 'Quanto tempo?', type: 'number', unit: 'min' },
      { key: 'felt', label: 'Como você se sentiu depois?', type: 'textarea' },
    ],
  },
  performance_checkin: {
    key: 'performance_checkin', label: 'Desempenho em atividade', icon: '🎯',
    fields: [
      { key: 'activity', label: 'Qual atividade você praticou?', type: 'text' },
      { key: 'attempts', label: 'Quantas tentativas?', type: 'number' },
      { key: 'correct', label: 'Quantos acertos?', type: 'number' },
      { key: 'support_level', label: 'Precisou de ajuda? (nenhuma, pouca, bastante)', type: 'text' },
      { key: 'note', label: 'Observações (opcional)', type: 'textarea' },
    ],
  },
  audio_log: {
    key: 'audio_log', label: 'Registro de áudio', icon: '🎙️',
    fields: [
      { key: 'audio', label: 'Áudio', type: 'audio' },
      { key: 'caption', label: 'Legenda (opcional)', type: 'text' },
    ],
  },
  video_log: {
    key: 'video_log', label: 'Registro em vídeo', icon: '🎥',
    fields: [
      { key: 'video', label: 'Vídeo', type: 'video' },
      { key: 'caption', label: 'Legenda (opcional)', type: 'text' },
    ],
  },
  file_log: {
    key: 'file_log', label: 'Exame ou documento', icon: '📄',
    fields: [
      { key: 'file', label: 'Arquivo (PDF ou foto do exame/documento)', type: 'file' },
      { key: 'caption', label: 'Legenda (opcional)', type: 'text' },
    ],
  },
  symptom_log: {
    key: 'symptom_log', label: 'Sintoma', icon: '🤒',
    fields: [
      { key: 'description', label: 'Quais sintomas ou alterações você percebeu?', type: 'textarea' },
      { key: 'since', label: 'Desde quando? (opcional)', type: 'text' },
    ],
  },
  question_log: {
    key: 'question_log', label: 'Dúvida', icon: '❓',
    fields: [{ key: 'question', label: 'Sua dúvida', type: 'textarea' }],
  },
  health_checkin: {
    key: 'health_checkin', label: 'Check-in de bem-estar', icon: '🩺',
    fields: [
      { key: 'status', label: 'Como você está se sentindo hoje?', type: 'text' },
      { key: 'note', label: 'Observações (opcional)', type: 'textarea' },
    ],
  },
  behavior_log: {
    key: 'behavior_log', label: 'Alteração de comportamento', icon: '🐾',
    fields: [
      { key: 'description', label: 'Que alteração de comportamento você percebeu?', type: 'textarea' },
      { key: 'since', label: 'Desde quando? (opcional)', type: 'text' },
      { key: 'photo', label: 'Foto (opcional)', type: 'photo' },
    ],
  },
}

// Template por profissão: quais atividades ficam disponíveis por padrão.
// 'generic' é o fallback para qualquer profissão não mapeada.
export const PROFESSION_TEMPLATES: Record<string, { label: string; activities: JourneyActivityKey[] }> = {
  nutricao:            { label: 'Nutrição',            activities: ['meal_log', 'water_log', 'weight_log', 'task_log'] },
  psicologia:          { label: 'Psicologia',          activities: ['reflection', 'homework', 'mood_log'] },
  fisioterapia:        { label: 'Fisioterapia, quiropraxia e osteopatia', activities: ['exercise_log', 'pain_checkin', 'post_session_checkin', 'task_log', 'photo_log'] },
  personal:            { label: 'Educação física / Personal', activities: ['exercise_log', 'photo_log', 'task_log'] },
  fonoaudiologia:      { label: 'Fonoaudiologia',       activities: ['practice_log', 'performance_checkin', 'audio_log', 'photo_log', 'task_log'] },
  psicopedagogia:      { label: 'Psicopedagogia',       activities: ['task_log', 'homework'] },
  terapia_ocupacional: { label: 'Terapia ocupacional',  activities: ['task_log', 'photo_log', 'video_log', 'practice_log', 'performance_checkin'] },
  medicina:            { label: 'Medicina',             activities: ['file_log', 'photo_log', 'symptom_log', 'question_log', 'health_checkin'] },
  integrativas:        { label: 'Terapias integrativas', activities: ['wellbeing_checkin', 'home_practice', 'reflection', 'question_log'] },
  veterinaria:         { label: 'Medicina Veterinária',  activities: ['symptom_log', 'behavior_log', 'meal_log', 'photo_log', 'video_log', 'file_log', 'question_log', 'health_checkin'] },
  generic:             { label: 'Acompanhamento geral',  activities: ['task_log', 'reflection'] },
}

// Mapeia o texto livre de profissão (lib/DynamicSpecialties.tsx) para a
// chave de template. Profissões não mapeadas caem no template 'generic'.
export function professionToTemplateKey(profession: string | null | undefined): string {
  const p = (profession || '').toLowerCase()
  if (p.includes('nutri') || p.includes('nutrólog') || p.includes('nutrolog')) return 'nutricao'
  if (p.includes('psicólog') || p.includes('psicolog') || p.includes('psicoterap') || p.includes('psicanal')) return 'psicologia'
  if (['fisioterap', 'quiropra', 'osteopat', 'pilates', 'rpg', 'reeducação postural', 'massoterap'].some(k => p.includes(k))) return 'fisioterapia'
  if (['educador físico', 'educador fisico', 'educadora física', 'personal', 'educação física', 'educacao fisica'].some(k => p.includes(k))) return 'personal'
  if (p.includes('fono')) return 'fonoaudiologia'
  if (p.includes('psicopedagog')) return 'psicopedagogia'
  if (p.includes('terapia ocupacional') || p.includes('terapeuta ocupacional')) return 'terapia_ocupacional'
  // Checado antes de "médic"/"medic": "Médico(a) Veterinário(a)" contém a
  // substring "médic", então precisa ser identificado como veterinária
  // primeiro, senão cairia incorretamente no template de Medicina.
  if (p.includes('veterinár') || p.includes('veterinar')) return 'veterinaria'
  if (p.includes('médic') || p.includes('medic') || p.includes('enfermeir') || p.includes('enfermag')) return 'medicina'
  if (['integrativ', 'holístic', 'holistic', 'reiki', 'acupunt', 'auriculoterap', 'aromaterap', 'constela', 'hipnoterap', 'hipnólog', 'hipnolog', 'meditação', 'meditacao', 'florais', 'floralterap', 'ayurved', 'reflexolog', 'terapeuta'].some(k => p.includes(k))) return 'integrativas'
  return 'generic'
}

export function getTemplate(key: string) {
  return PROFESSION_TEMPLATES[key] || PROFESSION_TEMPLATES.generic
}
