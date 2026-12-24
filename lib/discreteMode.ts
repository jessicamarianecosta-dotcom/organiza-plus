'use client'
import { useEffect, useState, useCallback } from 'react'

// Modo discreto: esconde nomes de pacientes (mostra só iniciais) quando
// há alguém do lado da tela. Fica salvo no navegador, não no perfil —
// é uma preferência de uso, não um dado do profissional.
const KEY = 'organiza_discreet_mode'
const EVENT = 'organiza:discreet-mode-change'

export function useDiscreteMode(): [boolean, (v: boolean) => void] {
  const [on, setOn] = useState(false)

  useEffect(() => {
    setOn(localStorage.getItem(KEY) === '1')
    const onChange = () => setOn(localStorage.getItem(KEY) === '1')
    window.addEventListener(EVENT, onChange)
    window.addEventListener('storage', onChange)
    return () => { window.removeEventListener(EVENT, onChange); window.removeEventListener('storage', onChange) }
  }, [])

  const set = useCallback((v: boolean) => {
    localStorage.setItem(KEY, v ? '1' : '0')
    window.dispatchEvent(new Event(EVENT))
  }, [])

  return [on, set]
}

// "Lucas Andrade" -> "L. A." — mantém o visual de nome, esconde a
// identificação de quem é.
export function maskName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return name
  return parts.map(p => p.charAt(0).toUpperCase() + '.').join(' ')
}
