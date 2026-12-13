import type { MetadataRoute } from 'next'
import { isChristmasTheme } from '@/lib/seasonal-icon-theme'

// Força reavaliação a cada request: o tema depende da data atual, e o
// Next cacheia rotas de metadata no build por padrão se não detectar
// uma "Dynamic API" — Date() sozinho não conta como uma.
export const dynamic = 'force-dynamic'

export default function manifest(): MetadataRoute.Manifest {
  const xmas = isChristmasTheme()
  const suf = xmas ? '-christmas' : ''

  return {
    name: 'Organiza+',
    short_name: 'Organiza+',
    description: 'Tenha sua página profissional e receba agendamentos online de forma simples.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FAFAF7',
    theme_color: '#2C3530',
    icons: [
      { src: `/icon-192${suf}.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: `/icon-512${suf}.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: `/icon-maskable-192${suf}.png`, sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: `/icon-maskable-512${suf}.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
