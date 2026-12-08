import { useEffect, useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import GeoService from '../services/geo.service'
import { useStyles } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { radius } from '../theme/layout'
import CitySearch from './CitySearch'
import FilterChips from './FilterChips'
import PressableScale from './PressableScale'
import SearchInput from './SearchInput'
import { FieldLabel } from './forms'

/**
 * Lugar de nacimiento o residencia de una persona: el backend lo guarda como (tipo, id) y el tipo puede ser país,
 * departamento o ciudad. Se escoge primero el tipo (fichas) y luego el lugar (búsqueda). El valor es
 * { type: 'country' | 'department' | 'city', id, name, subtitle? } o null. Cambiar la ficha del tipo no borra el lugar
 * guardado (así editar una persona no pierde su país o departamento): solo se reemplaza al escoger otro o con "Quitar lugar".
 */
export const PLACE_TYPES = [
  { value: 'city', label: 'Ciudad', icon: 'map-pin' },
  { value: 'department', label: 'Departamento', icon: 'map' },
  { value: 'country', label: 'País', icon: 'globe' },
]

const makeStyles = (t) => ({
  group: { marginBottom: 16, gap: 8 },
  chosen: { fontFamily: font.interSemi, fontSize: 14, color: t.textEmphasis },
  list: { backgroundColor: t.surface, borderRadius: radius.input, borderWidth: 1, borderColor: t.border, overflow: 'hidden' },
  item: { paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: t.border },
  first: { borderTopWidth: 0 },
  name: { fontFamily: font.interSemi, fontSize: 14, color: t.textEmphasis },
  sub: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  note: { fontFamily: font.inter, fontSize: 12, color: t.textMuted, padding: 12 },
  error: { fontFamily: font.inter, fontSize: 12, color: t.danger },
  clear: { fontFamily: font.interSemi, fontSize: 12, color: t.danger },
})

const normalize = (text) => String(text ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Búsqueda de departamentos (servidor) o países (lista completa con caché, filtrada aquí)
const SimpleSearch = ({ type, onPick, styles }) => {
  const [text, setText] = useState('')
  const [state, setState] = useState({ key: null, items: [] })
  const key = `${type}:${type === 'department' ? text.trim() : ''}`

  useEffect(() => {
    let active = true
    const request = type === 'country' ? GeoService.countries() : text.trim().length >= 2 ? GeoService.departments({ search: text.trim() }) : null
    if (!request) return undefined
    request.then((response) => active && setState({ key, items: response.data ?? [] })).catch(() => active && setState({ key, items: [] }))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const items = useMemo(() => {
    if (state.key !== key) return null
    if (type !== 'country') return state.items
    const needle = normalize(text.trim())
    return needle.length < 2 ? [] : state.items.filter((item) => normalize(item.name).includes(needle))
  }, [state, key, type, text])

  return (
    <View style={{ gap: 6 }}>
      <SearchInput placeholder={type === 'country' ? 'Buscar país...' : 'Buscar departamento...'} onSearch={setText} delay={300} />
      {items && text.trim().length >= 2 ? (
        <View style={styles.list}>
          {items.length === 0 ? <Text style={styles.note}>No se encontró ese lugar.</Text> : null}
          {items.slice(0, 8).map((item, index) => (
            <PressableScale key={item.id} scaleTo={0.99} style={[styles.item, index === 0 && styles.first]} onPress={() => onPick({ type, id: item.id, name: item.name, subtitle: item.country?.name ?? null })} accessibilityRole="button">
              <Text style={styles.name}>{item.name}</Text>
              {item.country?.name ? <Text style={styles.sub}>{item.country.name}</Text> : null}
            </PressableScale>
          ))}
        </View>
      ) : null}
    </View>
  )
}

const PlaceField = ({ icon = 'map-pin', label, required, value, onChange, errors, defaultType = 'city' }) => {
  const styles = useStyles(makeStyles)
  const [type, setType] = useState(value?.type ?? defaultType)
  // Las fichas solo escogen dónde buscar: el lugar guardado se conserva hasta que se escoja otro o se quite
  const current = type
  const typeLabel = PLACE_TYPES.find((item) => item.value === value?.type)?.label

  return (
    <View style={styles.group}>
      <FieldLabel icon={icon} label={label} required={required} />
      {value ? (
        <Text style={styles.chosen}>
          {typeLabel ? `${typeLabel}: ` : ''}
          {value.name ?? `#${value.id}`}
          {value.subtitle ? ` · ${value.subtitle}` : ''}
        </Text>
      ) : null}
      <FilterChips
        options={PLACE_TYPES}
        value={current}
        onChange={setType}
      />
      {current === 'city' ? (
        <CitySearch
          placeholder={value?.type === 'city' ? 'Cambiar ciudad...' : 'Buscar ciudad...'}
          onPick={(city) => onChange({ type: 'city', id: city.id, name: city.name, subtitle: [city.department?.name, city.department?.country?.name].filter(Boolean).join(' · ') || null })}
        />
      ) : (
        <SimpleSearch key={current} type={current} onPick={onChange} styles={styles} />
      )}
      {value ? (
        <PressableScale scaleTo={0.97} onPress={() => onChange(null)} accessibilityRole="button">
          <Text style={styles.clear}>Quitar lugar</Text>
        </PressableScale>
      ) : null}
      {errors?.length ? <Text style={styles.error}>{errors[0]}</Text> : null}
    </View>
  )
}

export default PlaceField
