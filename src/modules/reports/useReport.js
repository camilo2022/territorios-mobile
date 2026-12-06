import { useEffect, useRef, useState } from 'react'
import ReportsService from '../../services/reports.service'
import { buildFilters, defaultColumnKeys, initialFilters, sortColumns, toOptions } from './reportUtils'

/**
 * Estado de un reporte dinámico (sin la parte visual):
 *  - carga la configuración (GET /reports/find/{id}) con sus columnas por defecto y los valores iniciales de los filtros
 *  - carga una vez el catálogo de cada filtro select con `url` (+ `params`); los de `options` fijas se usan tal cual
 *  - genera (POST /reports/{id}/generate) y repite la última consulta al cambiar de página o de tamaño
 *
 * @param {string} reportId
 */
const DEFAULT_PER_PAGE = 50

const useReport = (reportId) => {
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [report, setReport] = useState(null)
  const [columns, setColumnsState] = useState([])
  const [filters, setFilters] = useState({})
  // { [clave del filtro]: [{ value, label }] } (undefined mientras carga)
  const [options, setOptions] = useState({})
  // undefined = todavía no se ha generado; [] = generado sin resultados
  const [rows, setRows] = useState(undefined)
  const [fields, setFields] = useState([])
  const [pagination, setPagination] = useState(null)
  const [perPage, setPerPage] = useState(DEFAULT_PER_PAGE)
  const [generating, setGenerating] = useState(false)
  const lastBody = useRef(null)
  const requestId = useRef(0)
  const [reloadKey, setReloadKey] = useState(0)

  // Configuración del reporte
  useEffect(() => {
    let active = true
    ReportsService.find(reportId)
      .then((body) => {
        if (!active) return
        const info = body.data
        setReport(info)
        setColumnsState(defaultColumnKeys(info))
        setFilters(initialFilters(info))
        setLoadError(null)
      })
      .catch((error) => active && setLoadError(error))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [reportId, reloadKey])

  // Catálogos de los filtros select
  useEffect(() => {
    if (!report) return
    let active = true
    Object.entries(report.filters ?? {}).forEach(([key, filter]) => {
      if (filter.type !== 'select') return
      if (filter.options) {
        setOptions((prev) => ({ ...prev, [key]: filter.options }))
        return
      }
      if (!filter.url) return
      ReportsService.options(filter.url, filter.params ?? {})
        .then((body) => {
          if (active) setOptions((prev) => ({ ...prev, [key]: toOptions(body, filter) }))
        })
        .catch(() => active && setOptions((prev) => ({ ...prev, [key]: [] })))
    })
    return () => {
      active = false
    }
  }, [report])

  const reload = () => {
    setLoading(true)
    setLoadError(null)
    setReloadKey((value) => value + 1)
  }

  const setColumns = (keys) => setColumnsState(sortColumns(report, keys))
  const changeFilter = (key, value) => setFilters((prev) => ({ ...prev, [key]: value }))

  /** Pide una página. Solo vale la última petición; los errores (422, 403, tiempo agotado) se lanzan a la pantalla. */
  const request = async (body) => {
    const id = ++requestId.current
    setGenerating(true)
    try {
      const response = await ReportsService.generate(reportId, body)
      if (id !== requestId.current) return false
      const result = response?.data ?? {}
      setRows(Array.isArray(result.data) ? result.data : Object.values(result.data ?? {}))
      setFields(result.fields ?? [])
      setPagination(result.pagination ?? null)
      lastBody.current = body
      return true
    } finally {
      if (id === requestId.current) setGenerating(false)
    }
  }

  const generate = () => request({ fields: columns, filters: buildFilters(report, filters), page: 1, per_page: perPage })

  const changePage = (page) => (lastBody.current ? request({ ...lastBody.current, page }) : Promise.resolve(false))

  const changePerPage = (value) => {
    setPerPage(value)
    return lastBody.current ? request({ ...lastBody.current, page: 1, per_page: value }) : Promise.resolve(false)
  }

  // Al salir de la pantalla una respuesta tardía ya no cambia nada
  useEffect(
    () => () => {
      requestId.current += 1
    },
    [],
  )

  return {
    loading,
    loadError,
    reload,
    report,
    columns,
    setColumns,
    filters,
    changeFilter,
    options,
    rows,
    fields,
    pagination,
    perPage,
    generating,
    generate,
    changePage,
    changePerPage,
  }
}

export default useReport
