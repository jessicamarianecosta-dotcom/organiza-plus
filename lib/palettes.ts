/**
 * Organiza+ — Color palette system
 * 7 families × 4 tones, each a ready-made harmonious combination
 * (not a single color). Shared between the dashboard picker and the
 * public page so both always render the exact same identity.
 */

export type Palette = {
  id: string
  name: string
  primary: string
  dark: string
  glow: string
  pale: string
  light: string
  mid: string
}

export type PaletteGroup = {
  id: string
  label: string
  swatches: Palette[]
}

export const PALETTE_GROUPS: PaletteGroup[] = [
  {
    id: 'green', label: 'Verdes',
    swatches: [
      { id:'sage',   name:'Sage',    primary:'#7A9E87', dark:'#2C3530', glow:'#EAF3EC', pale:'#D6E8DA', light:'#A8C4AD', mid:'#4A7360' },
      { id:'sage2',  name:'Oliva',   primary:'#8A9A5B', dark:'#343D22', glow:'#F2F4E8', pale:'#DEE3C4', light:'#B4BE8C', mid:'#5E6B38' },
      { id:'sage3',  name:'Floresta',primary:'#4F7A5E', dark:'#1C3326', glow:'#E6F1E9', pale:'#C3DBC9', light:'#84AC90', mid:'#335F42' },
      { id:'sage4',  name:'Verde Claro', primary:'#9CB98A', dark:'#30402B', glow:'#F0F5EA', pale:'#DCE8D0', light:'#BBD1A9', mid:'#6B8A57' },
    ],
  },
  {
    id: 'mint', label: 'Verde-menta',
    swatches: [
      { id:'mint',  name:'Menta',        primary:'#5AA58A', dark:'#1A3D30', glow:'#E8F8F2', pale:'#C5E5D8', light:'#80C4A8', mid:'#3A856A' },
      { id:'mint2', name:'Menta Suave',  primary:'#7FC4AA', dark:'#214A3C', glow:'#EAFBF4', pale:'#CFEEE0', light:'#A6DCC3', mid:'#4A9A7D' },
      { id:'mint3', name:'Esmeralda',    primary:'#3C8F77', dark:'#123D30', glow:'#E2F6EE', pale:'#BEE4D5', light:'#71B59D', mid:'#2A6B57' },
      { id:'mint4', name:'Água-marinha', primary:'#6FB6A9', dark:'#1E463E', glow:'#E9F7F3', pale:'#CDE9E2', light:'#9ED0C2', mid:'#46897A' },
    ],
  },
  {
    id: 'rose', label: 'Rosas',
    swatches: [
      { id:'rose',  name:'Rosa Suave',  primary:'#C4788A', dark:'#4A2430', glow:'#FAF0F2', pale:'#EDD5DB', light:'#D9A0AE', mid:'#9E5265' },
      { id:'rose2', name:'Rosa Antigo', primary:'#B6697A', dark:'#41222A', glow:'#F8EEF0', pale:'#E8CFD5', light:'#CE94A2', mid:'#8C4557' },
      { id:'rose3', name:'Pink Pó',     primary:'#D191A0', dark:'#522E38', glow:'#FCF2F5', pale:'#F0DDE3', light:'#E1B4C1', mid:'#AA6477' },
      { id:'rose4', name:'Framboesa',   primary:'#A14E64', dark:'#3A1A22', glow:'#F6E9ED', pale:'#E3C4CD', light:'#C8869A', mid:'#7A3449' },
    ],
  },
  {
    id: 'ocean', label: 'Azuis',
    swatches: [
      { id:'ocean',  name:'Azul Oceano',  primary:'#4A7FA5', dark:'#1E3A4F', glow:'#E8F4FB', pale:'#C5DEEC', light:'#7AAECA', mid:'#2E5F80' },
      { id:'ocean2', name:'Azul Petróleo',primary:'#3E7482', dark:'#17333A', glow:'#E5F2F4', pale:'#C2DEE3', light:'#71A6B3', mid:'#2A5A66' },
      { id:'ocean3', name:'Azul Céu',     primary:'#6D9FC2', dark:'#273F54', glow:'#EDF5FB', pale:'#D2E6F2', light:'#9EC3DD', mid:'#4C7FA0' },
      { id:'ocean4', name:'Azul Marinho', primary:'#395A80', dark:'#15222F', glow:'#E6EBF2', pale:'#C6D3E2', light:'#6D88AC', mid:'#243F5C' },
    ],
  },
  {
    id: 'lavender', label: 'Lilases',
    swatches: [
      { id:'lavender',  name:'Lavanda',      primary:'#8A7AB5', dark:'#2E2448', glow:'#F2F0FA', pale:'#DAD5EC', light:'#B0A5D0', mid:'#6A5A95' },
      { id:'lavender2', name:'Lilás Suave',  primary:'#9E8BC4', dark:'#352A4F', glow:'#F4F1FB', pale:'#E0D8F0', light:'#BFAEDA', mid:'#7963A6' },
      { id:'lavender3', name:'Ameixa',       primary:'#7A5A96', dark:'#2A1E3C', glow:'#EFEAF6', pale:'#D4C5E5', light:'#A288C0', mid:'#5B4078' },
      { id:'lavender4', name:'Violeta Claro',primary:'#B3A2D6', dark:'#3E3458', glow:'#F6F3FC', pale:'#E6DEF4', light:'#CFC2E8', mid:'#8E7AC0' },
    ],
  },
  {
    id: 'earth', label: 'Bege e tons terrosos',
    swatches: [
      { id:'terracotta',  name:'Terracota',     primary:'#C47A5A', dark:'#4A2818', glow:'#FAF0EB', pale:'#EDD5C5', light:'#D9A080', mid:'#9E5A3A' },
      { id:'terracotta2', name:'Areia',         primary:'#C9A876', dark:'#4A3B20', glow:'#FAF4E8', pale:'#EBDCC0', light:'#DCC199', mid:'#9A7A4A' },
      { id:'terracotta3', name:'Caramelo',      primary:'#B0744A', dark:'#40280F', glow:'#F6EAE0', pale:'#E4CBB0', light:'#CC9C72', mid:'#80522F' },
      { id:'terracotta4', name:'Marrom Suave',  primary:'#9C7A5F', dark:'#382A1E', glow:'#F1E8DF', pale:'#DDCCBA', light:'#BBA088', mid:'#725640' },
    ],
  },
  {
    id: 'slate', label: 'Neutros',
    swatches: [
      { id:'slate',  name:'Ardósia',     primary:'#607B8B', dark:'#1E2E38', glow:'#EBF1F5', pale:'#C8D8E0', light:'#8FA5B3', mid:'#405B6B' },
      { id:'slate2', name:'Grafite',     primary:'#6B6B68', dark:'#262625', glow:'#F0EFED', pale:'#D6D4D0', light:'#9B9B96', mid:'#4A4A47' },
      { id:'slate3', name:'Taupe',       primary:'#8C8070', dark:'#332D24', glow:'#F3F0EB', pale:'#DED6C8', light:'#B0A390', mid:'#645847' },
      { id:'slate4', name:'Preto Suave', primary:'#4A4A4A', dark:'#1A1A1A', glow:'#EDEDED', pale:'#CFCFCF', light:'#7A7A7A', mid:'#333333' },
    ],
  },
]

// Legacy id kept so profiles saved before this system still render correctly.
const LEGACY: Palette[] = [
  { id:'gold', name:'Dourado', primary:'#B8963E', dark:'#3D2E10', glow:'#FBF5E0', pale:'#EDD98C', light:'#D4B468', mid:'#987620' },
]

export const THEMES: Record<string, Palette> = Object.fromEntries(
  [...PALETTE_GROUPS.flatMap(g => g.swatches), ...LEGACY].map(p => [p.id, p])
)

export function getPalette(id: string | null | undefined): Palette {
  return (id && THEMES[id]) || THEMES.sage
}
