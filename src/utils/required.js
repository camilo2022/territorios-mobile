/**
 * Validación local de obligatorios ANTES de pedir la confirmación de guardar (K-17 / M-05): si falta algo, se marca bajo
 * cada campo con el mismo texto del backend y no se pregunta "¿Deseas continuar?". El resto de reglas (formato,
 * duplicados, longitudes) las sigue validando el backend y llegan como 422 bajo cada campo.
 */
export const REQUIRED_MESSAGE = 'Este campo es obligatorio.'

export const isBlank = (value) =>
  value === null || value === undefined || (typeof value === 'string' && value.trim() === '') || (Array.isArray(value) && value.length === 0)

/**
 * @param {Object} values
 * @param {string[]} keys - campos obligatorios (admite rutas 'settings.code' con `get`)
 * @param {Function} [get] - (values, key) => valor
 * @returns {Object} { campo: ['Este campo es obligatorio.'] } solo con los que faltan
 */
export const requiredErrors = (values, keys, get = (source, key) => source?.[key]) =>
  Object.fromEntries(keys.filter((key) => isBlank(get(values, key))).map((key) => [key, [REQUIRED_MESSAGE]]))
