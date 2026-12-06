/**
 * Tintes pastel para íconos (fondo suave + color del ícono), el detalle que da vida a las apps de referencia:
 * cada módulo o acceso lleva un color distinto, pero siempre de la misma familia.
 *
 * - `tintFor(theme, index)`: tinte estable por posición (los accesos del inicio rotan por la lista).
 * - `tintByKey(theme, key)`: tinte por nombre ('blue', 'green', 'red'…), con 'blue' si el nombre no existe.
 *
 * Los colores viven en `palette.js` (`tints`), con su versión clara y oscura.
 */
export const TINT_ORDER = ['blue', 'orange', 'green', 'purple', 'red', 'teal', 'pink', 'amber', 'navy']

export const tintFor = (theme, index = 0) => {
  const key = TINT_ORDER[Math.abs(index) % TINT_ORDER.length]
  return theme.tints[key]
}

export const tintByKey = (theme, key = 'blue') => theme.tints[key] ?? theme.tints.blue

/** Tinte por tono de estado (los mismos nombres que StatusPill). */
export const tintByTone = (theme, tone = 'info') => {
  const map = { success: 'green', danger: 'red', warning: 'amber', info: 'blue', gray: 'gray', purple: 'purple' }
  return tintByKey(theme, map[tone] ?? 'blue')
}
