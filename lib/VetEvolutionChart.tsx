'use client'
import { T } from '@/lib/ds'

// Gráfico de evolução simples (peso/temperatura) a partir dos registros já
// salvos em vet_clinical_evaluations. Sem lib externa, sem geração de dados
// e sem qualquer tipo de diagnóstico automático — só desenha os pontos que
// já existem.

export type EvolutionPoint = { date: string; value: number }

type Props = {
  points: EvolutionPoint[]
  unit: string
  color?: string
  height?: number
}

export default function VetEvolutionChart({ points, unit, color, height = 140 }: Props) {
  const c = color || T.sage
  const valid = points.filter(p => typeof p.value === 'number' && !isNaN(p.value))

  if (valid.length === 0) {
    return (
      <div style={{ height, display:'flex', alignItems:'center', justifyContent:'center', color:T.muted, fontSize:12, background:T.off, borderRadius:T.r12 }}>
        Sem registros suficientes para o gráfico
      </div>
    )
  }

  const width = 560
  const padX = 36
  const padY = 18
  const values = valid.map(p => p.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1

  const x = (i: number) => valid.length === 1 ? width / 2 : padX + (i * (width - padX * 2)) / (valid.length - 1)
  const y = (v: number) => height - padY - ((v - min) / range) * (height - padY * 2)

  const linePath = valid.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(p.value)}`).join(' ')

  return (
    <div style={{ overflowX:'auto' }}>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" height={height} style={{ display:'block', minWidth: Math.max(280, valid.length * 48) }}>
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke={T.nude} strokeWidth={1}/>
        <path d={linePath} fill="none" stroke={c} strokeWidth={2.5}/>
        {valid.map((p, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(p.value)} r={4} fill={c}/>
            <text x={x(i)} y={y(p.value) - 10} textAnchor="middle" fontSize={11} fontWeight={700} fill={T.dark}>
              {p.value}{unit}
            </text>
            <text x={x(i)} y={height - 4} textAnchor="middle" fontSize={10} fill={T.muted}>
              {new Date(p.date + 'T00:00:00').toLocaleDateString('pt-BR', { day:'2-digit', month:'2-digit' })}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}
