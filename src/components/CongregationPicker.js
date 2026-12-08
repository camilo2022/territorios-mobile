import { useEffect } from 'react'
import { View } from 'react-native'
import { useAuth } from '../context/AuthContext'
import useRemoteOptions from '../hooks/useRemoteOptions'
import FilterChips from './FilterChips'

const ALL = { url: '/congregations/all', listKey: 'congregations', params: { per_page: 200, column: 'name', dir: 'asc' }, label: (c) => c.name }

/**
 * Selector de la congregación activa (mapa general, crear territorios y salidas).
 * - Usuario con una sola congregación: no se muestra (siempre es la suya).
 * - Usuario con varias: escoge entre las suyas.
 * - Administración global: escoge entre todas (y "Todas" si `allowAll`).
 * Guarda la elección en AuthContext (activeCongregationId), así todas las pantallas usan la misma.
 *
 * @param {boolean} [allowAll] - la administración global puede ver "Todas"
 * @param {(id) => void} [onChange]
 */
const CongregationPicker = ({ allowAll = false, onChange, style }) => {
  const { congregations, isGlobal, activeCongregationId, chooseCongregation } = useAuth()
  const { options: all } = useRemoteOptions(isGlobal ? ALL : null)
  const list = isGlobal ? all.map((o) => ({ id: o.value, name: o.label })) : congregations

  // La administración global sin "Todas" necesita una escogida: la primera
  useEffect(() => {
    if (isGlobal && !allowAll && !activeCongregationId && list.length) chooseCongregation(list[0].id)
  }, [isGlobal, allowAll, activeCongregationId, list, chooseCongregation])

  if (!isGlobal && congregations.length <= 1) return null
  const options = [
    ...(isGlobal && allowAll ? [{ value: null, label: 'Todas', icon: 'globe' }] : []),
    ...list.map((c) => ({ value: c.id, label: c.name, icon: 'flag' })),
  ]
  return (
    <View style={style}>
      <FilterChips
        value={activeCongregationId}
        onChange={(id) => {
          chooseCongregation(id)
          onChange?.(id)
        }}
        options={options}
      />
    </View>
  )
}

export default CongregationPicker
