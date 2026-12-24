// Roteamento de painel por especialidade. Cada profissão contratada vê
// apenas o painel feito pra ela — por ora só Psicologia/Psicoterapia/
// Psicanálise tem painel próprio; todo o resto cai no painel genérico atual.
// Adicionar um novo painel no futuro é só adicionar uma chave aqui, sem
// reconstruir o dashboard central.

export type PanelKey = 'psicologia' | 'generic'

const PSICOLOGIA_PROFESSIONS = [
  'psicologia', 'psicólogo', 'psicologa', 'psicóloga',
  'psicoterapia', 'psicoterapeuta',
  'psicanálise', 'psicanalise', 'psicanalista',
]

export function panelForProfession(profession: string | null | undefined): PanelKey {
  const p = (profession || '').toLowerCase().trim()
  if (!p) return 'generic'
  return PSICOLOGIA_PROFESSIONS.some(k => p.includes(k)) ? 'psicologia' : 'generic'
}
