/**
 * Lectura de las respuestas de la API `{ data, message, error }` (mismo contrato que kanri-backend):
 *   registro:  data.<singular>                    → itemOf(response, 'territory')
 *   lista:     data.<plural> + data.meta.pagination → listOf(response, 'territories'), paginationOf(response)
 */
export const itemOf = (response, key) => response?.data?.[key] ?? null

export const listOf = (response, key) => {
  const list = response?.data?.[key]
  return Array.isArray(list) ? list : []
}

export const paginationOf = (response, fallback = {}) => {
  const page = response?.data?.meta?.pagination
  return page ? { ...page } : { total: 0, count: 0, per_page: 15, current_page: 1, total_pages: 1, ...fallback }
}
