/**
 * Paletas de Territorios (claro y oscuro), con la misma identidad de marca de la web. En oscuro la escala de grises se invierte.
 *
 * Encima de esa base, la app móvil agrega los tokens del rediseño (ver DISENO-MOVIL.md):
 * - `gradients.*`: paradas de los degradados de marca (hero, botones, login, botón flotante).
 * - `tints.*`: parejas fondo/ícono pastel para los íconos de módulos, accesos y filas (como en las apps de referencia).
 * - `onBrand*`: texto y "cristal" translúcido para escribir sobre los degradados.
 * - `tab*`, `focus`, `glass`: barra de pestañas, foco de campos y superficies translúcidas.
 *
 * Si la web cambia un color de marca, cámbialo aquí: nada en los componentes lleva colores fijos.
 */
const brand = {
  red: '#c21111',
  navy: '#24247f',
  white: '#ffffff',
  danger: '#dc2626',
  success: '#16a34a',
  warning: '#f59e0b',
  warningIcon: '#f0dc2b',
  info: '#3085d6',
  // El "primary" (paginación activa, enlaces, menús) es el azul de la marca, no el morado por defecto de CoreUI
  primary: '#1857b6',
  onBrand: '#ffffff',
  onBrandMuted: 'rgba(255,255,255,0.78)',
  onBrandFaint: 'rgba(255,255,255,0.55)',
  onBrandSoft: 'rgba(255,255,255,0.16)', // chips de "cristal" sobre el degradado
  onBrandBorder: 'rgba(255,255,255,0.28)',
}

/** Degradados de marca: siempre de navy a azul (y un toque rojo solo como acento decorativo). */
const gradients = {
  brand: ['#24247f', '#1857b6'], // hero, botón central de la barra, botón flotante
  brandDeep: ['#1a1a63', '#24247f', '#1857b6'], // login y pantallas de carga (más profundo)
  brandLight: ['#1857b6', '#3b82f6'], // botones primarios
  accent: ['#c21111', '#e0484a'], // acciones destructivas destacadas
  success: ['#15803d', '#22c55e'],
}

/** Tintes pastel (fondo + color de ícono). Los módulos van rotando por esta lista (ver theme/tints.js). */
/** Mapa: relleno/borde por estado lógico (recent verde, stale amarillo, pending rojo, free libre) y selección. */
const lightMap = {
  // Rellenos MUY translúcidos (se ven las calles y casas debajo) y trazos definidos, como un contorno a mano sobre el mapa
  recent: { fill: 'rgba(34,197,94,0.14)', stroke: '#16a34a' },
  stale: { fill: 'rgba(234,179,8,0.16)', stroke: '#ca8a04' },
  pending: { fill: 'rgba(239,68,68,0.12)', stroke: '#dc2626' },
  free: { fill: 'rgba(100,116,139,0.06)', stroke: '#64748b' },
  picked: { fill: 'rgba(24,87,182,0.30)', stroke: '#1857b6' },
  selected: '#1857b6',
  halo: 'rgba(24,87,182,0.28)',
  canvas: '#eef2f8',
  outline: '#24247f',
  label: '#0f172a',
}
const darkMap = {
  recent: { fill: 'rgba(74,222,128,0.14)', stroke: '#4ade80' },
  stale: { fill: 'rgba(250,204,21,0.16)', stroke: '#facc15' },
  pending: { fill: 'rgba(248,113,113,0.14)', stroke: '#f87171' },
  free: { fill: 'rgba(148,163,184,0.07)', stroke: '#94a3b8' },
  picked: { fill: 'rgba(107,156,240,0.32)', stroke: '#8fb5f5' },
  selected: '#8fb5f5',
  halo: 'rgba(143,181,245,0.30)',
  canvas: '#1a2030',
  outline: '#a5b4fc',
  label: '#ffffff',
}

const lightTints = {
  blue: { bg: '#e8f0fe', fg: '#1857b6' },
  navy: { bg: '#e9e9f8', fg: '#24247f' },
  red: { bg: '#fdecec', fg: '#c21111' },
  green: { bg: '#e6f7ee', fg: '#15803d' },
  orange: { bg: '#fff1e6', fg: '#ea580c' },
  purple: { bg: '#f1eafe', fg: '#7c3aed' },
  teal: { bg: '#e2f6f5', fg: '#0f766e' },
  pink: { bg: '#fde8f1', fg: '#db2777' },
  amber: { bg: '#fff6df', fg: '#b45309' },
  gray: { bg: '#f1f5f9', fg: '#475569' },
}

const darkTints = {
  blue: { bg: 'rgba(107,156,240,0.18)', fg: '#8fb5f5' },
  navy: { bg: 'rgba(165,180,252,0.18)', fg: '#b4bdfc' },
  red: { bg: 'rgba(248,113,113,0.18)', fg: '#f87171' },
  green: { bg: 'rgba(74,222,128,0.16)', fg: '#6ee7a0' },
  orange: { bg: 'rgba(251,146,60,0.18)', fg: '#fdba74' },
  purple: { bg: 'rgba(167,139,250,0.18)', fg: '#c4b5fd' },
  teal: { bg: 'rgba(45,212,191,0.16)', fg: '#5eead4' },
  pink: { bg: 'rgba(244,114,182,0.18)', fg: '#f9a8d4' },
  amber: { bg: 'rgba(251,191,36,0.16)', fg: '#fcd34d' },
  gray: { bg: 'rgba(255,255,255,0.08)', fg: 'rgba(255,255,255,0.7)' },
}

/** Colores que se pueden elegir para un territorio (se guardan como #rrggbb en `territories.color`). */
export const territoryColors = ['#1857b6', '#24247f', '#c21111', '#15803d', '#ea580c', '#7c3aed', '#0f766e', '#db2777', '#b45309', '#475569']

export const light = {
  ...brand,
  isDark: false,
  gradients,
  tints: lightTints,
  map: lightMap,
  blue: '#1857b6',
  blueDark: '#1b3761',
  blueAccent: '#0934a8',
  navyText: '#24247f',

  gray900: '#0f172a',
  gray800: '#1e293b',
  gray700: '#334155',
  gray600: '#475569',
  gray500: '#64748b',
  gray400: '#94a3b8',
  gray300: '#cbd5e1',
  gray200: '#e2e8f0',
  gray100: '#f1f5f9',
  gray50: '#f8fafc',

  // Superficies
  bg: '#f4f6fb', // fondo de página (blanco con un leve tinte azul, como las apps de referencia)
  surface: '#ffffff', // tarjetas, header, paneles
  surfaceAlt: '#f7f9fd', // relleno de campos y filas secundarias
  secondaryBg: '#e7eaee',
  tertiaryBg: '#f3f4f7',
  border: '#e3e8f0',
  borderStrong: '#cfd6e2',
  text: '#252b36',
  textMuted: 'rgba(37,43,54,0.62)',
  textEmphasis: '#0b1020',
  rowHover: 'rgba(8,10,12,0.075)',
  focus: '#1857b6',
  focusRing: 'rgba(24,87,182,0.14)',
  glass: 'rgba(255,255,255,0.72)',
  shadowColor: '#1b2559',

  // Barra de pestañas
  tabBar: '#ffffff',
  tabActive: '#1857b6',
  tabInactive: '#8a94a6',
  tabActiveBg: '#e8f0fe',
  tabActiveBgOff: 'rgba(24,87,182,0)',
  neuLight: '#ffffff',
  neuLightOpacity: 1,
  neuDark: '#8a97b5',
  neuDarkOpacity: 0.35,

  dangerDark: '#991b1b',
  dangerSoft: '#fef2f2',
  successDark: '#166534',
  successSoft: '#f0fdf4',
  warningSoft: '#fef3c7',
  warningDark: '#856404',
  infoSoft: '#e8f0fe',
  editFg: '#2563eb',
  showBg: '#ede4fb',
  showFg: '#640dd6',
  permBg: '#fffbeb',
  permFg: '#d97706',
  overlay: 'rgba(10,14,40,0.45)',
}

export const dark = {
  ...brand,
  isDark: true,
  gradients,
  tints: darkTints,
  map: darkMap,
  blue: '#6b9cf0',
  blueDark: '#9db8e6',
  blueAccent: '#8aa8ff',
  navyText: '#a5b4fc',
  primary: '#6b9cf0',

  gray900: 'rgba(255,255,255,0.92)',
  gray800: 'rgba(255,255,255,0.87)',
  gray700: 'rgba(255,255,255,0.80)',
  gray600: 'rgba(255,255,255,0.70)',
  gray500: 'rgba(255,255,255,0.60)',
  gray400: 'rgba(255,255,255,0.45)',
  gray300: '#4a5468',
  gray200: '#323a49',
  gray100: '#2a303d',
  gray50: '#262b37',

  bg: '#151a24',
  surface: '#1e2430',
  surfaceAlt: '#262d3b',
  secondaryBg: '#323a49',
  tertiaryBg: '#2a303d',
  border: '#2d3545',
  borderStrong: '#3b4457',
  text: 'rgba(255,255,255,0.87)',
  textMuted: 'rgba(255,255,255,0.6)',
  textEmphasis: '#ffffff',
  rowHover: 'rgba(255,255,255,0.075)',
  focus: '#6b9cf0',
  focusRing: 'rgba(107,156,240,0.18)',
  glass: 'rgba(30,36,48,0.78)',
  shadowColor: '#000000',

  tabBar: '#1e2430',
  tabActive: '#8fb5f5',
  tabInactive: 'rgba(255,255,255,0.45)',
  tabActiveBg: 'rgba(107,156,240,0.16)',
  tabActiveBgOff: 'rgba(107,156,240,0)',
  neuLight: '#ffffff',
  neuLightOpacity: 0.07,
  neuDark: '#000000',
  neuDarkOpacity: 0.55,

  dangerDark: '#fca5a5',
  dangerSoft: 'rgba(220,38,38,0.16)',
  successDark: '#86efac',
  successSoft: 'rgba(22,163,74,0.16)',
  warningSoft: 'rgba(245,158,11,0.16)',
  warningDark: '#f5d77a',
  infoSoft: 'rgba(99,132,255,0.16)',
  editFg: '#93c5fd',
  showBg: 'rgba(124,58,237,0.2)',
  showFg: '#c4b5fd',
  permBg: 'rgba(245,158,11,0.16)',
  permFg: '#fbbf24',
  overlay: 'rgba(0,0,10,0.6)',
}

// El menú lateral es oscuro en los dos modos (como el sidebar de la web)
export const sidebar = {
  bg: '#212631',
  text: 'rgba(255,255,255,0.87)',
  icon: 'rgba(255,255,255,0.38)',
  border: '#323a49',
  active: '#2a303d',
}
