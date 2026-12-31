// Roteamento de painel por especialidade. Cada profissão contratada vê
// apenas o painel feito pra ela — Psicologia/Psicoterapia/Psicanálise e
// Nutrição/Nutrologia têm painel próprio; todo o resto cai no painel
// genérico atual. Adicionar um novo painel no futuro é só adicionar uma
// chave aqui, sem reconstruir o dashboard central.

export type PanelKey = 'psicologia' | 'nutricao' | 'personal' | 'fisioterapia' | 'fonoaudiologia' | 'terapia_ocupacional' | 'medicina' | 'odontologia' | 'veterinaria' | 'integrativas' | 'generic'

const PSICOLOGIA_PROFESSIONS = [
  'psicologia', 'psicólogo', 'psicologa', 'psicóloga',
  'psicoterapia', 'psicoterapeuta',
  'psicanálise', 'psicanalise', 'psicanalista',
  // Psicopedagogia e neuropsicopedagogia usam o mesmo painel (anamnese,
  // sessões, objetivos, atividades entre sessões e Jornada).
  'psicopedagog',
]

// Nutricionista e Médico(a) Nutrólogo(a) caem no mesmo painel de
// aplicação: usam os mesmos recursos (anamnese, antropometria,
// bioimpedância, plano alimentar, Jornada). A diferença de competência
// entre as duas categorias (conduta médica/prescrição, exclusiva de quem
// é médico) é tratada com isNutrologist(), não com um painel separado.
const NUTRICAO_PROFESSIONS = [
  'nutrição', 'nutricao', 'nutricionista',
  'nutrólogo', 'nutrologo', 'nutróloga', 'nutrologa', 'nutrologia',
]

const NUTROLOGIST_MARKERS = ['nutrólog', 'nutrolog']

// Personal Trainer e Educador(a) Físico(a) caem no mesmo painel de
// aplicação: PAR-Q, avaliação física, treinos, biblioteca de exercícios e
// Jornada são os mesmos recursos para as duas categorias.
const PERSONAL_PROFESSIONS = [
  'educador físico', 'educador fisico', 'educadora física', 'educadora fisica',
  'personal trainer', 'personal',
  // Educação física escolar ou de grupo usa o mesmo painel.
  'educação física', 'educacao fisica',
]

// Fisioterapeuta(a) tem painel próprio: avaliação funcional, mapa
// corporal/escala de dor, testes de amplitude/força, plano terapêutico e
// exercícios domiciliares (reaproveitando a infra de exercises/
// workout_plans já criada para Personal Trainer). Quiropraxia e Osteopatia
// são do mesmo ramo e usam o mesmo painel, que ganhou avaliação postural,
// registro de técnicas por sessão e cuidados antes de técnica manual
// (lib/FisioManualPanel.tsx).
// Pilates, RPG e massoterapia também ficam aqui: avaliação postural,
// exercícios para casa e técnicas por sessão servem a elas.
const FISIOTERAPIA_PROFESSIONS = ['fisioterapia', 'fisioterapeuta', 'quiropra', 'osteopat', 'pilates', 'rpg', 'reeducação postural', 'reeducacao postural', 'massoterap']

// Fonoaudiólogo(a) tem painel próprio: avaliação por área de atuação,
// metas por habilidade, registro de acertos e erros, biblioteca de
// atividades, plano terapêutico (reaproveitando treatment_plans já criada
// para Fisioterapia) e evolução por sessão. Critério principal é
// "fonoaudi" para não colidir com outras palavras.
const FONOAUDIOLOGIA_PROFESSIONS = ['fonoaudi', 'fono']

// Terapeuta Ocupacional tem painel próprio: avaliação funcional (desempenho
// ocupacional), matriz de habilidades, AVDs, processamento sensorial,
// adaptações/acessibilidade, plano terapêutico (reaproveitando
// treatment_plans já criada para Fisio/Fono) e evolução por sessão
// (reaproveitando clinical_records).
const TERAPIA_OCUPACIONAL_PROFESSIONS = ['terapia ocupacional', 'terapeuta ocupacional']

// Médico(a) tem painel próprio: prontuário eletrônico, anamnese por
// especialidade, sinais vitais, diagnósticos, medicamentos/alergias,
// prescrições, exames, documentos, encaminhamentos e evolução por consulta.
// Checado depois de NUTRICAO_PROFESSIONS para que "Médico(a) Nutrólogo(a)"
// continue caindo no painel de nutrição (mesmo critério/ordem já usados para
// as demais profissões de saúde). Não inclui "Psiquiatra" nesta rodada —
// decisão de escopo registrada no relatório de entrega.
// Enfermagem (enfermeiro(a), técnico(a) de enfermagem) usa o painel de
// Medicina, mas sem prescrição nem atestado médico, que não são atribuição
// de enfermagem — ver isNursing().
const MEDICINA_PROFESSIONS = ['médico(a)', 'médico', 'medico', 'enfermeir', 'enfermag']

const NURSING_MARKERS = ['enfermeir', 'enfermag']

// Dentista/cirurgião-dentista tem painel próprio: cadastro com CRO/UF/RQE,
// anamnese odontológica, odontograma interativo (FDI) com histórico por
// dente, plano de tratamento, catálogo de procedimentos, orçamentos,
// fotografias/radiografias, evolução por consulta e Jornada integrada.
// Reaproveita integralmente as tabelas genéricas já criadas para Medicina
// (alergias, medicamentos, prescrições, encaminhamentos, documentos) — ver
// decisão de escopo no relatório de entrega.
const ODONTOLOGIA_PROFESSIONS = ['dentista', 'odontolog', 'cirurgião-dentista', 'cirurgiã-dentista']

// Médico(a) Veterinário(a) tem painel próprio: cadastro com CRMV/UF,
// cadastro de tutores e animais (um tutor pode ter vários animais, cada um
// com prontuário independente), prontuário veterinário por consulta,
// avaliação clínica com histórico de peso/temperatura, vacinação e
// preventivos (vermífugo/antiparasitário) com alertas de vencimento,
// exames, tratamentos/medicamentos, procedimentos/cirurgias, documentos e
// Jornada integrada. Reaproveita integralmente as tabelas genéricas já
// criadas para Medicina (exames, medicamentos, alergias, prescrições,
// encaminhamentos, documentos) — ver decisão de escopo no relatório de
// entrega.
const VETERINARIA_PROFESSIONS = ['veterinár', 'veterinar']

// Terapias Integrativas (reiki, acupuntura, auriculoterapia, aromaterapia,
// constelação, hipnoterapia, meditação, florais, terapeuta holístico) têm
// painel próprio: anamnese integrativa (com o tratamento médico em
// andamento), cuidados antes da prática, registro de prática por sessão
// (pontos/locais, duração, bem-estar antes e depois) e plano de sessões
// (lib/IntegrativePanel.tsx). "terapeuta" sozinho também cai aqui; é
// checado depois de Psicologia (psicoterapeuta) e Terapia Ocupacional.
const INTEGRATIVAS_PROFESSIONS = [
  'integrativ', 'holístic', 'holistic', 'reiki', 'acupunt', 'auriculoterap',
  'aromaterap', 'constelação', 'constelacao', 'consteladora', 'constelador',
  'hipnoterap', 'hipnólog', 'hipnolog', 'meditação', 'meditacao', 'florais', 'floralterap',
  'ayurved', 'reflexolog', 'terapeuta',
]

export function panelForProfession(profession: string | null | undefined): PanelKey {
  const p = (profession || '').toLowerCase().trim()
  if (!p) return 'generic'
  if (PSICOLOGIA_PROFESSIONS.some(k => p.includes(k))) return 'psicologia'
  if (NUTRICAO_PROFESSIONS.some(k => p.includes(k))) return 'nutricao'
  if (PERSONAL_PROFESSIONS.some(k => p.includes(k))) return 'personal'
  if (FISIOTERAPIA_PROFESSIONS.some(k => p.includes(k))) return 'fisioterapia'
  if (FONOAUDIOLOGIA_PROFESSIONS.some(k => p.includes(k))) return 'fonoaudiologia'
  if (TERAPIA_OCUPACIONAL_PROFESSIONS.some(k => p.includes(k))) return 'terapia_ocupacional'
  // Checado antes de MEDICINA_PROFESSIONS: "Médico(a) Veterinário(a)" contém
  // a substring "médico(a)", então precisa ser identificado como
  // veterinária primeiro, senão cairia incorretamente no painel de Medicina.
  if (VETERINARIA_PROFESSIONS.some(k => p.includes(k))) return 'veterinaria'
  if (MEDICINA_PROFESSIONS.some(k => p.includes(k))) return 'medicina'
  if (ODONTOLOGIA_PROFESSIONS.some(k => p.includes(k))) return 'odontologia'
  // Depois de Medicina: "Médico(a) acupunturista" continua no painel médico.
  if (INTEGRATIVAS_PROFESSIONS.some(k => p.includes(k))) return 'integrativas'
  return 'generic'
}

/**
 * true apenas para Médico(a) Nutrólogo(a) — nunca para Nutricionista.
 * Usado para liberar a seção de conduta médica/prescrição, que é
 * atribuição exclusiva de quem é médico, preservando a separação de
 * competências entre as duas profissões.
 */
/**
 * true para Enfermagem dentro do painel de Medicina. Esconde prescrição e
 * atestado médico (atribuições de quem é médico) e tira "médico" do título
 * dos documentos.
 */
export function isNursing(profession: string | null | undefined): boolean {
  const p = (profession || '').toLowerCase().trim()
  return NURSING_MARKERS.some(k => p.includes(k))
}

export function isNutrologist(profession: string | null | undefined): boolean {
  const p = (profession || '').toLowerCase().trim()
  return NUTROLOGIST_MARKERS.some(k => p.includes(k))
}
