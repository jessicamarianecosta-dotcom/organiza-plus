'use client'

import { useState } from 'react'
import { T } from '@/lib/ds'

// Mapa corporal interativo reutilizável (hoje usado pela Fisioterapia,
// desenhado para servir futuros painéis que precisem de localização
// corporal). "region" é uma chave fixa de vocabulário — mantida aqui, não
// no banco, para permitir ajustar regiões sem migration.

export type BodyRegionKey =
  | 'cabeca_pescoco' | 'cervical' | 'ombro_direito' | 'ombro_esquerdo'
  | 'braco_direito' | 'braco_esquerdo' | 'cotovelo_direito' | 'cotovelo_esquerdo'
  | 'antebraco_direito' | 'antebraco_esquerdo' | 'punho_mao_direita' | 'punho_mao_esquerda'
  | 'peito' | 'abdomen' | 'lombar' | 'quadril'
  | 'coxa_direita' | 'coxa_esquerda' | 'joelho_direito' | 'joelho_esquerdo'
  | 'perna_direita' | 'perna_esquerda' | 'tornozelo_pe_direito' | 'tornozelo_pe_esquerdo'
  | 'escapula_direita' | 'escapula_esquerda' | 'gluteo_direito' | 'gluteo_esquerdo'

export const BODY_REGION_LABELS: Record<BodyRegionKey, string> = {
  cabeca_pescoco: 'Cabeça/pescoço', cervical: 'Cervical',
  ombro_direito: 'Ombro direito', ombro_esquerdo: 'Ombro esquerdo',
  braco_direito: 'Braço direito', braco_esquerdo: 'Braço esquerdo',
  cotovelo_direito: 'Cotovelo direito', cotovelo_esquerdo: 'Cotovelo esquerdo',
  antebraco_direito: 'Antebraço direito', antebraco_esquerdo: 'Antebraço esquerdo',
  punho_mao_direita: 'Punho/mão direita', punho_mao_esquerda: 'Punho/mão esquerda',
  peito: 'Peito', abdomen: 'Abdômen', lombar: 'Lombar', quadril: 'Quadril',
  coxa_direita: 'Coxa direita', coxa_esquerda: 'Coxa esquerda',
  joelho_direito: 'Joelho direito', joelho_esquerdo: 'Joelho esquerdo',
  perna_direita: 'Perna direita (canela)', perna_esquerda: 'Perna esquerda (canela)',
  tornozelo_pe_direito: 'Tornozelo/pé direito', tornozelo_pe_esquerdo: 'Tornozelo/pé esquerdo',
  escapula_direita: 'Escápula direita', escapula_esquerda: 'Escápula esquerda',
  gluteo_direito: 'Glúteo direito', gluteo_esquerdo: 'Glúteo esquerdo',
}

// Posições esquemáticas (x,y num viewBox 200x420) por vista.
const ANTERIOR_POINTS: Array<{ key: BodyRegionKey; x: number; y: number }> = [
  { key: 'cabeca_pescoco', x: 100, y: 28 },
  { key: 'ombro_esquerdo', x: 68, y: 66 }, { key: 'ombro_direito', x: 132, y: 66 },
  { key: 'peito', x: 100, y: 90 },
  { key: 'braco_esquerdo', x: 56, y: 110 }, { key: 'braco_direito', x: 144, y: 110 },
  { key: 'cotovelo_esquerdo', x: 50, y: 150 }, { key: 'cotovelo_direito', x: 150, y: 150 },
  { key: 'abdomen', x: 100, y: 140 },
  { key: 'antebraco_esquerdo', x: 44, y: 185 }, { key: 'antebraco_direito', x: 156, y: 185 },
  { key: 'punho_mao_esquerda', x: 40, y: 220 }, { key: 'punho_mao_direita', x: 160, y: 220 },
  { key: 'quadril', x: 100, y: 190 },
  { key: 'coxa_esquerda', x: 82, y: 240 }, { key: 'coxa_direita', x: 118, y: 240 },
  { key: 'joelho_esquerdo', x: 82, y: 295 }, { key: 'joelho_direito', x: 118, y: 295 },
  { key: 'perna_esquerda', x: 82, y: 340 }, { key: 'perna_direita', x: 118, y: 340 },
  { key: 'tornozelo_pe_esquerdo', x: 82, y: 390 }, { key: 'tornozelo_pe_direito', x: 118, y: 390 },
]

const POSTERIOR_POINTS: Array<{ key: BodyRegionKey; x: number; y: number }> = [
  { key: 'cabeca_pescoco', x: 100, y: 28 },
  { key: 'cervical', x: 100, y: 48 },
  { key: 'escapula_esquerda', x: 75, y: 80 }, { key: 'escapula_direita', x: 125, y: 80 },
  { key: 'braco_esquerdo', x: 56, y: 110 }, { key: 'braco_direito', x: 144, y: 110 },
  { key: 'cotovelo_esquerdo', x: 50, y: 150 }, { key: 'cotovelo_direito', x: 150, y: 150 },
  { key: 'lombar', x: 100, y: 155 },
  { key: 'antebraco_esquerdo', x: 44, y: 185 }, { key: 'antebraco_direito', x: 156, y: 185 },
  { key: 'punho_mao_esquerda', x: 40, y: 220 }, { key: 'punho_mao_direita', x: 160, y: 220 },
  { key: 'gluteo_esquerdo', x: 85, y: 200 }, { key: 'gluteo_direito', x: 115, y: 200 },
  { key: 'coxa_esquerda', x: 82, y: 245 }, { key: 'coxa_direita', x: 118, y: 245 },
  { key: 'joelho_esquerdo', x: 82, y: 295 }, { key: 'joelho_direito', x: 118, y: 295 },
  { key: 'perna_esquerda', x: 82, y: 340 }, { key: 'perna_direita', x: 118, y: 340 },
  { key: 'tornozelo_pe_esquerdo', x: 82, y: 390 }, { key: 'tornozelo_pe_direito', x: 118, y: 390 },
]

function intensityColor(intensity: number) {
  if (intensity >= 7) return '#dc2626'
  if (intensity >= 4) return '#f59e0b'
  return '#65a30d'
}

export function BodyMap({
  latestByRegion, onSelectRegion,
}: {
  /** Última intensidade conhecida por região (para colorir o marcador). */
  latestByRegion: Partial<Record<BodyRegionKey, number>>
  onSelectRegion: (view: 'anterior' | 'posterior', region: BodyRegionKey) => void
}) {
  const [view, setView] = useState<'anterior' | 'posterior'>('anterior')
  const points = view === 'anterior' ? ANTERIOR_POINTS : POSTERIOR_POINTS

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <button type="button" onClick={() => setView('anterior')}
          style={{ padding: '6px 14px', borderRadius: 999, border: `1.5px solid ${view === 'anterior' ? T.sage : T.nude}`, background: view === 'anterior' ? T.sageG : T.white, color: view === 'anterior' ? T.sage : T.muted, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: T.fontSans }}>
          Vista anterior
        </button>
        <button type="button" onClick={() => setView('posterior')}
          style={{ padding: '6px 14px', borderRadius: 999, border: `1.5px solid ${view === 'posterior' ? T.sage : T.nude}`, background: view === 'posterior' ? T.sageG : T.white, color: view === 'posterior' ? T.sage : T.muted, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: T.fontSans }}>
          Vista posterior
        </button>
      </div>
      <svg viewBox="0 0 200 420" style={{ width: '100%', maxWidth: 260, display: 'block', margin: '0 auto' }}>
        {/* Silhueta esquemática simples */}
        <circle cx="100" cy="30" r="18" fill="#f1ede6" stroke={T.nude} strokeWidth="1.5" />
        <path d="M70 55 Q100 45 130 55 L140 195 Q130 240 115 245 L118 390 L108 390 L105 250 L100 250 L95 250 L92 390 L82 390 L85 245 Q70 240 60 195 Z"
          fill="#f1ede6" stroke={T.nude} strokeWidth="1.5" />
        <path d="M68 60 L40 100 L35 150 L44 185 L40 220" fill="none" stroke={T.nude} strokeWidth="14" strokeLinecap="round" opacity="0.5" />
        <path d="M132 60 L160 100 L165 150 L156 185 L160 220" fill="none" stroke={T.nude} strokeWidth="14" strokeLinecap="round" opacity="0.5" />

        {points.map(pt => {
          const intensity = latestByRegion[pt.key]
          return (
            <g key={pt.key} onClick={() => onSelectRegion(view, pt.key)} style={{ cursor: 'pointer' }}>
              <circle cx={pt.x} cy={pt.y} r={intensity != null ? 9 : 7}
                fill={intensity != null ? intensityColor(intensity) : '#fff'}
                stroke={T.sage} strokeWidth="1.5" opacity={intensity != null ? 0.9 : 0.55} />
              {intensity != null && (
                <text x={pt.x} y={pt.y + 3} textAnchor="middle" fontSize="8" fill="#fff" fontWeight="700">{intensity}</text>
              )}
            </g>
          )
        })}
      </svg>
      <p style={{ fontSize: 11, color: T.muted, textAlign: 'center', marginTop: 6 }}>
        Toque numa região para registrar dor/desconforto. Cores indicam a última intensidade registrada (0–10).
      </p>
    </div>
  )
}
