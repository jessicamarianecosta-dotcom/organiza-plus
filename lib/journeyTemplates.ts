// Define quais tipos de atividade a Organiza+ Jornada oferece por
// profissão. Cada profissão tem seu próprio conjunto — nunca o mesmo
// formulário para todas (requisito do produto).

export type JourneyActivityKey =
  | 'meal_log' | 'water_log' | 'mood_log' | 'exercise_log' | 'homework'
  | 'reflection' | 'practice_log' | 'task_log' | 'photo_log'

export type JourneyActivityDef = {
  key: JourneyActivityKey
  label: string
  icon: string
  /** Campos do formulário de registro desse tipo de atividade. */
  fields: Array<{ key: string; label: string; type: 'text'|'textarea'|'number'|'boolean'|'photo'; unit?: string }>
}

export const ACTIVITY_DEFS: Record<JourneyActivityKey, JourneyActivityDef> = {
  meal_log: {
    key: 'meal_log', label: 'Refeição', icon: '🍽️',
    fields: [
      { key: 'description', label: 'O que você comeu?', type: 'textarea' },
      { key: 'photo', label: 'Foto da refeição (opcional)', type: 'photo' },
    ],
  },
  water_log: {
    key: 'water_log', label: 'Água', icon: '💧',
    fields: [{ key: 'ml', label: 'Quantidade (ml)', type: 'number', unit: 'ml' }],
  },
  mood_log: {
    key: 'mood_log', label: 'Humor', icon: '🙂',
    fields: [
      { key: 'score', label: 'Como você está se sentindo? (1 a 5)', type: 'number' },
      { key: 'note', label: 'Quer contar mais alguma coisa?', type: 'textarea' },
    ],
  },
  exercise_log: {
    key: 'exercise_log', label: 'Exercício', icon: '💪',
    fields: [
      { key: 'done', label: 'Executou o exercício prescrito?', type: 'boolean' },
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
}

// Template por profissão: quais atividades ficam disponíveis por padrão.
// 'generic' é o fallback para qualquer profissão não mapeada.
export const PROFESSION_TEMPLATES: Record<string, { label: string; activities: JourneyActivityKey[] }> = {
  nutricao:            { label: 'Nutrição',            activities: ['meal_log', 'water_log', 'task_log'] },
  psicologia:          { label: 'Psicologia',          activities: ['reflection', 'homework', 'mood_log'] },
  fisioterapia:        { label: 'Fisioterapia',        activities: ['exercise_log', 'task_log'] },
  personal:            { label: 'Educação física / Personal', activities: ['exercise_log', 'photo_log', 'task_log'] },
  fonoaudiologia:      { label: 'Fonoaudiologia',       activities: ['practice_log', 'task_log'] },
  psicopedagogia:      { label: 'Psicopedagogia',       activities: ['task_log', 'homework'] },
  terapia_ocupacional: { label: 'Terapia ocupacional',  activities: ['task_log', 'exercise_log'] },
  generic:             { label: 'Acompanhamento geral',  activities: ['task_log', 'reflection'] },
}

// Mapeia o texto livre de profissão (lib/DynamicSpecialties.tsx) para a
// chave de template. Profissões não mapeadas caem no template 'generic'.
export function professionToTemplateKey(profession: string | null | undefined): string {
  const p = (profession || '').toLowerCase()
  if (p.includes('nutri')) return 'nutricao'
  if (p.includes('psicólog') || p.includes('psicolog')) return 'psicologia'
  if (p.includes('fisioterap')) return 'fisioterapia'
  if (p.includes('educador físico') || p.includes('personal') || p.includes('educador fisico')) return 'personal'
  if (p.includes('fono')) return 'fonoaudiologia'
  if (p.includes('psicopedagog')) return 'psicopedagogia'
  if (p.includes('terapia ocupacional') || p.includes('terapeuta ocupacional')) return 'terapia_ocupacional'
  return 'generic'
}

export function getTemplate(key: string) {
  return PROFESSION_TEMPLATES[key] || PROFESSION_TEMPLATES.generic
}
