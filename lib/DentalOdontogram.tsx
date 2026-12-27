'use client'
import { T } from './ds'
import {
  Denticao, teethByArch, STATUS_STYLE, ABSENT_STYLE, STATUS_LABELS,
  isAbsentCondition, ToothRecordStatus,
} from './dentalChart'
import { DentalToothRecord } from './supabase'

// Componente só de apresentação: recebe o histórico completo e calcula,
// aqui mesmo, o estado atual de cada dente (registro mais recente por
// dente, ignorando a face — a cor do botão representa o pior/último estado
// do dente como um todo; o detalhe por face aparece no painel lateral, que
// vive na página do paciente, não aqui). Nunca edita nem apaga histórico:
// é puro cálculo de leitura sobre os registros recebidos via prop.
function latestByTooth(records: DentalToothRecord[]): Record<string, DentalToothRecord> {
  const byTooth: Record<string, DentalToothRecord> = {}
  for (const r of records) {
    const prev = byTooth[r.tooth_code]
    if (!prev || new Date(r.record_date) >= new Date(prev.record_date)) byTooth[r.tooth_code] = r
  }
  return byTooth
}

function ToothButton({ code, record, selected, onClick }: { code: string; record?: DentalToothRecord; selected: boolean; onClick: () => void }) {
  const absent = record ? isAbsentCondition(record.condition_type) : false
  const style = absent ? ABSENT_STYLE : record ? STATUS_STYLE[record.status as ToothRecordStatus] : null
  return (
    <button
      type="button"
      onClick={onClick}
      title={record ? `${code} — ${record.condition_type} (${STATUS_LABELS[record.status as ToothRecordStatus] || record.status})` : `${code} — sem registros`}
      style={{
        width: 44, height: 44, borderRadius: T.r10,
        border: selected ? `2px solid ${T.dark}` : `1px solid ${T.nude}`,
        background: style ? style.bg : T.off,
        color: style ? style.color : T.muted,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        fontFamily: T.fontSans, cursor: 'pointer', fontWeight: 700, fontSize: 11, lineHeight: 1.1, gap: 1,
        boxShadow: selected ? '0 2px 8px rgba(44,53,48,0.18)' : 'none',
      }}>
      <span>{code}</span>
      {style && <span style={{ fontSize: 13 }}>{style.symbol}</span>}
    </button>
  )
}

export default function DentalChart({ records, denticao, selectedTooth, onSelectTooth }: {
  records: DentalToothRecord[]
  denticao: Denticao
  selectedTooth: string | null
  onSelectTooth: (code: string) => void
}) {
  const { upper, lower } = teethByArch(denticao)
  const current = latestByTooth(records)

  return (
    <div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center', padding: '16px 8px', background: T.off, borderRadius: T.r14 }}>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
          {upper.map(code => (
            <ToothButton key={code} code={code} record={current[code]} selected={selectedTooth === code} onClick={() => onSelectTooth(code)} />
          ))}
        </div>
        <div style={{ width: '100%', maxWidth: 420, borderTop: `1px dashed ${T.nude}` }} />
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center' }}>
          {lower.map(code => (
            <ToothButton key={code} code={code} record={current[code]} selected={selectedTooth === code} onClick={() => onSelectTooth(code)} />
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 14, fontSize: 12, color: T.dark }}>
        {(Object.keys(STATUS_STYLE) as ToothRecordStatus[]).map(s => (
          <span key={s} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 20, height: 20, borderRadius: 6, background: STATUS_STYLE[s].bg, color: STATUS_STYLE[s].color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 11 }}>{STATUS_STYLE[s].symbol}</span>
            {STATUS_LABELS[s]}
          </span>
        ))}
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 20, height: 20, borderRadius: 6, background: ABSENT_STYLE.bg, color: ABSENT_STYLE.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 11 }}>{ABSENT_STYLE.symbol}</span>
          Ausente/extraído
        </span>
      </div>
    </div>
  )
}
