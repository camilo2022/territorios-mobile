/** Mensaje legible de un error de la API (validación 422, error del servidor o de red). */
export const errorMessage = (e, fallback = 'No se pudo guardar') => {
  if (e?.errors) return Object.values(e.errors).flat()[0] ?? e.message ?? fallback
  return e?.message ?? e?.error?.message ?? fallback
}
