// Constantes do odontograma — numeração FDI (ISO 3950), sem nenhuma chamada
// de rede ou banco: só o layout fixo dos dentes e os mapas de exibição
// (cor/símbolo/rótulo) usados pelo componente lib/DentalChart.tsx e pela
// ficha do paciente.

export type Denticao = 'permanente' | 'deciduo'

export type ToothFace = 'mesial' | 'distal' | 'oclusal_incisal' | 'vestibular' | 'lingual_palatina'

export const FACE_LABELS: Record<ToothFace, string> = {
  mesial: 'Mesial',
  distal: 'Distal',
  oclusal_incisal: 'Oclusal/Incisal',
  vestibular: 'Vestibular',
  lingual_palatina: 'Lingual/Palatina',
}

export const FACE_OPTIONS: { value: ToothFace | ''; label: string }[] = [
  { value: '', label: 'Dente inteiro (sem face específica)' },
  { value: 'mesial', label: FACE_LABELS.mesial },
  { value: 'distal', label: FACE_LABELS.distal },
  { value: 'oclusal_incisal', label: FACE_LABELS.oclusal_incisal },
  { value: 'vestibular', label: FACE_LABELS.vestibular },
  { value: 'lingual_palatina', label: FACE_LABELS.lingual_palatina },
]

// Dentição permanente: quadrantes 1-4 (FDI), 8 dentes por quadrante (1-8).
// Quadrante 1 = superior direito, 2 = superior esquerdo, 3 = inferior
// esquerdo, 4 = inferior direito (convenção FDI, vista do profissional).
export const PERMANENT_TEETH: string[] = [
  ...[8, 7, 6, 5, 4, 3, 2, 1].map(n => `1${n}`),
  ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => `2${n}`),
  ...[8, 7, 6, 5, 4, 3, 2, 1].map(n => `4${n}`),
  ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => `3${n}`),
]

// Dentição decídua: quadrantes 5-8 (FDI), 5 dentes por quadrante (1-5).
export const DECIDUOUS_TEETH: string[] = [
  ...[5, 4, 3, 2, 1].map(n => `5${n}`),
  ...[1, 2, 3, 4, 5].map(n => `6${n}`),
  ...[5, 4, 3, 2, 1].map(n => `8${n}`),
  ...[1, 2, 3, 4, 5].map(n => `7${n}`),
]

// Layout em 2 linhas (arcada superior / inferior) x 2 colunas (direita/
// esquerda do paciente), cada uma com metade dos dentes de PERMANENT_TEETH
// ou DECIDUOUS_TEETH, na ordem já correta para desenhar da linha média para
// fora.
export function teethByArch(denticao: Denticao) {
  const teeth = denticao === 'permanente' ? PERMANENT_TEETH : DECIDUOUS_TEETH
  const half = teeth.length / 2
  return {
    upper: teeth.slice(0, half),
    lower: teeth.slice(half),
  }
}

// Condições sugeridas no formulário — texto livre no banco (não travado por
// `check`), para permitir "outras condições configuráveis" (spec seção 6).
export const SUGGESTED_CONDITIONS = [
  'Cárie', 'Restauração', 'Fratura', 'Ausente', 'Tratamento endodôntico',
  'Coroa', 'Implante', 'Prótese', 'Extração', 'Outro',
]

export type ToothRecordStatus = 'identificada' | 'planejada' | 'em_andamento' | 'realizada'

export const STATUS_LABELS: Record<ToothRecordStatus, string> = {
  identificada: 'Condição identificada',
  planejada: 'Tratamento planejado',
  em_andamento: 'Tratamento em andamento',
  realizada: 'Procedimento realizado',
}

// Cor + símbolo de texto por status — nunca só cor (acessibilidade, spec
// seção 6: "não utilizar somente cores: incluir símbolos, rótulos").
export const STATUS_STYLE: Record<ToothRecordStatus, { color: string; bg: string; symbol: string }> = {
  identificada: { color: '#b45309', bg: '#fef3c7', symbol: '!' },
  planejada: { color: '#1d4ed8', bg: '#dbeafe', symbol: 'P' },
  em_andamento: { color: '#7e22ce', bg: '#f3e8ff', symbol: '…' },
  realizada: { color: '#15803d', bg: '#dcfce7', symbol: '✓' },
}

// Dentes marcados como ausentes/extraídos recebem um estilo próprio,
// independente do status, para ficar claro visualmente mesmo sem cor.
export const ABSENT_STYLE = { color: '#57534e', bg: '#e7e5e4', symbol: '✕' }
export const ABSENT_CONDITION_MARKERS = ['ausente', 'extra']

export function isAbsentCondition(conditionType: string): boolean {
  const c = conditionType.toLowerCase()
  return ABSENT_CONDITION_MARKERS.some(m => c.includes(m))
}
