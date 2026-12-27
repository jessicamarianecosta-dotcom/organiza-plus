import { Patient, Profile, DentalBudget, DentalBudgetItem } from './supabase'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

export type DocTemplateId = 'declaracao' | 'contrato' | 'autorizacao'
  | 'atestado_medico' | 'relatorio_medico' | 'encaminhamento_medico' | 'orientacao_medica' | 'orientacao_pos_procedimento'

// Rótulos adaptados por painel: Odontologia reaproveita os mesmos 4
// templates clínicos de Medicina (mesma tabela medical_documents), só com
// rótulo de UI sem a palavra "médico" — ver lib/panels.ts. Nenhum
// DocTemplateId novo para isso, só o adicional de orientação pós-
// procedimento (seção 13 da spec de Odontologia).
export const DOC_TEMPLATES: Record<DocTemplateId, { label: string }> = {
  declaracao: { label: 'Declaração de comparecimento' },
  contrato: { label: 'Contrato de atendimento' },
  autorizacao: { label: 'Autorização dos responsáveis' },
  atestado_medico: { label: 'Atestado médico' },
  relatorio_medico: { label: 'Relatório médico' },
  encaminhamento_medico: { label: 'Encaminhamento' },
  orientacao_medica: { label: 'Orientações ao paciente' },
  orientacao_pos_procedimento: { label: 'Orientações pós-procedimento' },
}

export const DOC_TEMPLATES_ODONTO: Partial<Record<DocTemplateId, { label: string }>> = {
  atestado_medico: { label: 'Atestado' },
  relatorio_medico: { label: 'Relatório' },
  encaminhamento_medico: { label: 'Encaminhamento' },
  orientacao_medica: { label: 'Orientações ao paciente' },
  orientacao_pos_procedimento: { label: 'Orientações pós-procedimento' },
}

// Registro profissional: CRO (Odontologia) tem prioridade sobre CRM
// (Medicina) quando ambos existirem no perfil — nunca devem coexistir na
// prática, já que o painel é exclusivo por profissão.
function registration(profile: Profile): { reg: string; rqeLabel: string } {
  const uf = profile.dental_cro_uf || profile.medical_crm_uf
  const rqe = profile.dental_rqe || profile.medical_rqe
  const regLabel = profile.crm_cro_crp ? `${profile.crm_cro_crp}${uf ? '-' + uf : ''}` : null
  return { reg: regLabel ? ` — ${regLabel}` : '', rqeLabel: rqe ? ` (RQE ${rqe})` : '' }
}

// Rodapé comum aos documentos clínicos: deixa explícito que a validade legal
// depende da assinatura (física ou digital, por ferramenta própria do
// profissional) aplicada por ele — nenhuma assinatura é simulada dentro do
// app.
function medicalSignatureFooter(profName: string, reg: string): string {
  return [
    '_______________________________________',
    `${profName}${reg}`,
    '',
    '(Documento sem validade legal sem a assinatura do profissional — física ou digital, aplicada por ferramenta própria dele.)',
  ].join('\n')
}

function todayLabel(): string {
  return format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
}

function cpfLabel(cpf: string | null): string {
  return cpf ? cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : '_______________'
}

export function buildDocument(id: DocTemplateId, patient: Patient, profile: Profile, lastApptDate: string | null, isOdonto = false): string {
  const profName = profile.name
  const { reg } = registration(profile)
  const city = profile.city ? `${profile.city}${profile.state ? '/' + profile.state : ''}` : '_______________'

  if (id === 'atestado_medico') {
    return [
      isOdonto ? 'ATESTADO' : 'ATESTADO MÉDICO',
      '',
      `Atesto, para os devidos fins, que ${patient.name}, CPF ${cpfLabel(patient.cpf)}, foi atendido(a) nesta data, necessitando de afastamento de suas atividades por _______ dia(s), a partir de ___/___/____.`,
      '',
      'CID (quando aplicável): _______________',
      '',
      `${city}, ${todayLabel()}.`,
      '',
      medicalSignatureFooter(profName, reg),
    ].join('\n')
  }

  if (id === 'relatorio_medico') {
    return [
      isOdonto ? 'RELATÓRIO' : 'RELATÓRIO MÉDICO',
      '',
      `Paciente: ${patient.name} — CPF ${cpfLabel(patient.cpf)}`,
      '',
      'Relato clínico:',
      '_______________________________________________________________',
      '_______________________________________________________________',
      '_______________________________________________________________',
      '',
      `${city}, ${todayLabel()}.`,
      '',
      medicalSignatureFooter(profName, reg),
    ].join('\n')
  }

  if (id === 'orientacao_pos_procedimento') {
    return [
      'ORIENTAÇÕES PÓS-PROCEDIMENTO',
      '',
      `Paciente: ${patient.name}`,
      '',
      'Procedimento realizado: _______________________________________',
      '',
      'Orientações:',
      '_______________________________________________________________',
      '_______________________________________________________________',
      '',
      `${city}, ${todayLabel()}.`,
      '',
      medicalSignatureFooter(profName, reg),
    ].join('\n')
  }

  if (id === 'encaminhamento_medico') {
    return [
      'ENCAMINHAMENTO',
      '',
      `Encaminho o(a) paciente ${patient.name}, CPF ${cpfLabel(patient.cpf)}, para avaliação com: _______________ (profissional/especialidade).`,
      '',
      'Motivo do encaminhamento:',
      '_______________________________________________________________',
      '',
      'Resumo clínico relevante:',
      '_______________________________________________________________',
      '',
      `${city}, ${todayLabel()}.`,
      '',
      medicalSignatureFooter(profName, reg),
    ].join('\n')
  }

  if (id === 'orientacao_medica') {
    return [
      'ORIENTAÇÕES AO PACIENTE',
      '',
      `Paciente: ${patient.name}`,
      '',
      'Orientações:',
      '_______________________________________________________________',
      '_______________________________________________________________',
      '',
      `${city}, ${todayLabel()}.`,
      '',
      medicalSignatureFooter(profName, reg),
    ].join('\n')
  }

  if (id === 'declaracao') {
    const apptLabel = lastApptDate ? format(new Date(lastApptDate + 'T12:00'), "dd/MM/yyyy") : '___/___/____'
    return [
      'DECLARAÇÃO DE COMPARECIMENTO',
      '',
      `Declaro, para os devidos fins, que ${patient.name}, CPF ${cpfLabel(patient.cpf)}, compareceu à sessão de atendimento no dia ${apptLabel}.`,
      '',
      `${city}, ${todayLabel()}.`,
      '',
      '_______________________________________',
      `${profName}${reg}`,
    ].join('\n')
  }

  if (id === 'contrato') {
    return [
      'CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE ATENDIMENTO',
      '',
      `CONTRATADO(A): ${profName}${reg}`,
      `CONTRATANTE: ${patient.name}, CPF ${cpfLabel(patient.cpf)}`,
      '',
      'As partes acima identificadas firmam o presente contrato de prestação de serviços, mediante as seguintes condições:',
      '',
      '1. O(A) CONTRATADO(A) prestará atendimento ao CONTRATANTE, conforme modalidade, frequência e valores combinados verbalmente entre as partes.',
      '2. O cancelamento ou remarcação de sessões deve ser comunicado com antecedência mínima combinada entre as partes.',
      '3. As informações compartilhadas durante o atendimento são protegidas por sigilo profissional, nos termos da legislação e do código de ética aplicável.',
      '4. O presente contrato pode ser rescindido por qualquer das partes, mediante comunicação prévia.',
      '',
      `${city}, ${todayLabel()}.`,
      '',
      '_______________________________________',
      `${profName}${reg}`,
      '',
      '_______________________________________',
      patient.name,
    ].join('\n')
  }

  return [
    'AUTORIZAÇÃO DOS RESPONSÁVEIS',
    '',
    `Eu, ${patient.emergency_contact_name || '_______________'}, responsável por ${patient.name}, autorizo o acompanhamento/atendimento do(a) mesmo(a) com ${profName}${reg}.`,
    '',
    `Telefone de contato do responsável: ${patient.emergency_contact_phone || '_______________'}`,
    '',
    `${city}, ${todayLabel()}.`,
    '',
    '_______________________________________',
    patient.emergency_contact_name || 'Responsável',
  ].join('\n')
}

export type PrescriptionItemInput = {
  medication_name: string
  active_ingredient?: string | null
  presentation?: string | null
  dosage?: string | null
  route?: string | null
  frequency?: string | null
  duration?: string | null
  notes?: string | null
}

// Gera o texto da prescrição para impressão/assinatura. Nenhuma assinatura
// digital é simulada: a validade legal depende da assinatura do profissional
// (física ou digital, aplicada por ferramenta própria dele).
export function buildPrescriptionDocument(items: PrescriptionItemInput[], guidance: string | null, patient: Patient, profile: Profile): string {
  const profName = profile.name
  const { reg, rqeLabel: rqe } = registration(profile)
  const city = profile.city ? `${profile.city}${profile.state ? '/' + profile.state : ''}` : '_______________'

  const lines = [
    'PRESCRIÇÃO',
    '',
    `Paciente: ${patient.name} — CPF ${cpfLabel(patient.cpf)}`,
    '',
    ...items.flatMap((it, idx) => [
      `${idx + 1}. ${it.medication_name}${it.active_ingredient ? ` (${it.active_ingredient})` : ''}`,
      [it.presentation, it.dosage, it.route, it.frequency, it.duration].filter(Boolean).join(' · ') || '—',
      it.notes ? `   Obs: ${it.notes}` : null,
      '',
    ].filter((l): l is string => l !== null)),
  ]

  if (guidance) lines.push('Orientações gerais:', guidance, '')

  lines.push(`${city}, ${todayLabel()}.`, '', medicalSignatureFooter(profName, reg + rqe))

  return lines.join('\n')
}

function money(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

// Gera o texto do orçamento odontológico para impressão/compartilhamento.
// Aprovar este documento não altera, por si só, o status de nenhum
// procedimento — a decisão do orçamento e a execução dos itens são campos
// independentes (spec de Odontologia, seção 10).
export function buildBudgetDocument(budget: DentalBudget, items: DentalBudgetItem[], patient: Patient, profile: Profile): string {
  const profName = profile.name
  const { reg } = registration(profile)
  const city = profile.city ? `${profile.city}${profile.state ? '/' + profile.state : ''}` : '_______________'

  const subtotal = items.reduce((s, it) => s + it.quantity * it.unit_value, 0)
  const discount = budget.discount_value + (subtotal * budget.discount_percent) / 100
  const total = Math.max(0, subtotal - discount)

  const lines = [
    'ORÇAMENTO ODONTOLÓGICO',
    budget.title ? budget.title : null,
    '',
    `Paciente: ${patient.name} — CPF ${cpfLabel(patient.cpf)}`,
    '',
    'Itens:',
    ...items.flatMap(it => [
      `${it.quantity}x ${it.procedure_name}${it.tooth_code ? ` — dente ${it.tooth_code}` : ''}${it.face ? ` (${it.face})` : ''} — ${money(it.quantity * it.unit_value)}`,
      it.notes ? `   Obs: ${it.notes}` : null,
    ].filter((l): l is string => l !== null)),
    '',
    `Subtotal: ${money(subtotal)}`,
    discount > 0 ? `Desconto: ${money(discount)}` : null,
    `Total: ${money(total)}`,
    '',
    budget.payment_terms ? `Condições de pagamento: ${budget.payment_terms}` : null,
    budget.valid_until ? `Válido até: ${format(new Date(budget.valid_until + 'T12:00'), 'dd/MM/yyyy')}` : null,
    '',
    `${city}, ${todayLabel()}.`,
    '',
    medicalSignatureFooter(profName, reg),
  ].filter((l): l is string => l !== null)

  return lines.join('\n')
}
