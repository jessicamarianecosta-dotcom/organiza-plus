import { Patient, Profile } from './supabase'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

export type DocTemplateId = 'declaracao' | 'contrato' | 'autorizacao'

export const DOC_TEMPLATES: Record<DocTemplateId, { label: string }> = {
  declaracao: { label: 'Declaração de comparecimento' },
  contrato: { label: 'Contrato de atendimento' },
  autorizacao: { label: 'Autorização dos responsáveis' },
}

function todayLabel(): string {
  return format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
}

function cpfLabel(cpf: string | null): string {
  return cpf ? cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : '_______________'
}

export function buildDocument(id: DocTemplateId, patient: Patient, profile: Profile, lastApptDate: string | null): string {
  const profName = profile.name
  const reg = profile.crm_cro_crp ? ` — ${profile.crm_cro_crp}` : ''
  const city = profile.city ? `${profile.city}${profile.state ? '/' + profile.state : ''}` : '_______________'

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
