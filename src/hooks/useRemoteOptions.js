import { useEffect, useState } from 'react'
import { get } from '../api/call'
import { useGateTask } from '../components/FormGate'

/**
 * Opciones de un select cargadas del backend. `source`: { url, params, listKey, label: (item) => texto, value = 'id', filter, paged }
 * (por defecto la respuesta es una lista paginada en `data.<listKey>`; con `paged: false` es una lista simple en `data`).
 * Si `source` es null (por ejemplo, un select que depende de otro campo vacío) no carga y devuelve [].
 * @returns {{ options: Array<{label: string, value: any, item: any}>, loading: boolean }}
 */
const useRemoteOptions = (source) => {
  const key = source ? JSON.stringify([source.url, source.params, source.listKey]) : null
  const [state, setState] = useState({ key: null, options: [] })

  useEffect(() => {
    if (!source) return
    let active = true
    get(source.url, source.params)
      .then((response) => {
        if (!active) return
        let items = source.paged === false ? (response.data ?? []) : (response.data?.[source.listKey] ?? [])
        if (source.filter) items = items.filter(source.filter)
        const label = source.label ?? ((item) => item.name)
        setState({ key, options: items.map((item) => ({ label: String(label(item)), value: item[source.value ?? 'id'], item })) })
      })
      .catch(() => active && setState({ key, options: [] }))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const loading = !!source && state.key !== key
  useGateTask(loading)
  return { options: state.key === key ? state.options : [], loading }
}

export default useRemoteOptions
