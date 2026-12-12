/**
 * Organiza+ — Font pairing options for the public page.
 * Each option is a ready-made, harmonious pair (heading + body).
 */

export type FontOption = {
  id: string
  name: string
  serif: string
  sans: string
}

export const FONT_OPTIONS: FontOption[] = [
  { id:'default',   name:'Clássico',  serif:"'DM Serif Display', Georgia, serif",     sans:"'DM Sans', system-ui, -apple-system, sans-serif" },
  { id:'modern',    name:'Moderno',   serif:"'Playfair Display', Georgia, serif",     sans:"'Inter', system-ui, -apple-system, sans-serif" },
  { id:'editorial', name:'Editorial', serif:"'Cormorant Garamond', Georgia, serif",   sans:"'Poppins', system-ui, -apple-system, sans-serif" },
]

export function getFont(id: string | null | undefined): FontOption {
  return FONT_OPTIONS.find(f => f.id === id) || FONT_OPTIONS[0]
}
