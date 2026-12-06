/**
 * Utilidades de color sin dependencias. Sirven para armar gradientes por franjas (`Gradient`) y tintes translúcidos
 * (`withAlpha`) a partir de los colores de la marca, así los componentes nunca escriben un color fijo.
 */

/** '#rgb' | '#rrggbb' | 'rgb(a)' → [r, g, b, a] */
export const parseColor = (color) => {
  if (!color) return [0, 0, 0, 1]
  const text = String(color).trim()
  if (text.startsWith('#')) {
    let hex = text.slice(1)
    if (hex.length === 3 || hex.length === 4) hex = hex.split('').map((c) => c + c).join('')
    const n = parseInt(hex.slice(0, 6), 16)
    const alpha = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, alpha]
  }
  const match = text.match(/rgba?\(([^)]+)\)/)
  if (match) {
    const [r, g, b, a = 1] = match[1].split(',').map((v) => parseFloat(v))
    return [r, g, b, a]
  }
  return [0, 0, 0, 1]
}

const toCss = ([r, g, b, a]) => (a >= 1 ? `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})` : `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${+a.toFixed(3)})`)

/** Mismo color con otra opacidad: withAlpha('#24247f', 0.12) */
export const withAlpha = (color, alpha) => {
  const [r, g, b] = parseColor(color)
  return `rgba(${r},${g},${b},${alpha})`
}

/** Color intermedio entre `from` y `to` (t de 0 a 1). */
export const mix = (from, to, t) => {
  const a = parseColor(from)
  const b = parseColor(to)
  return toCss(a.map((v, i) => v + (b[i] - v) * t))
}

/**
 * Lista de `steps` colores que recorren las paradas del gradiente (2 o más colores). Se usa para pintar franjas
 * una al lado de la otra y simular un degradado sin librerías nativas.
 */
export const gradientStops = (colors, steps = 24) => {
  if (!colors || colors.length === 0) return []
  if (colors.length === 1) return Array.from({ length: steps }, () => colors[0])
  const segments = colors.length - 1
  return Array.from({ length: steps }, (_, index) => {
    const position = (index / Math.max(1, steps - 1)) * segments
    const segment = Math.min(segments - 1, Math.floor(position))
    return mix(colors[segment], colors[segment + 1], position - segment)
  })
}
