import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import GeoService from '../services/geo.service'
import { useStyles } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { radius } from '../theme/layout'
import PressableScale from './PressableScale'
import SearchInput from './SearchInput'

/**
 * Buscador de ciudades sobre el mapa ("quiero ver Cúcuta"): GET /geo/cities?search= y, al elegir una con coordenadas,
 * llama a `onSelect({ latitude, longitude, name })` para que el mapa se centre ahí (prop `focus` de GeoMap).
 * `onPick(city)` (opcional) entrega la ciudad completa, aunque no tenga coordenadas (formularios que guardan city_id).
 */
const makeStyles = (t) => ({
  list: { backgroundColor: t.surface, borderRadius: radius.input, borderWidth: 1, borderColor: t.border, overflow: 'hidden' },
  item: { paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: t.border },
  first: { borderTopWidth: 0 },
  name: { fontFamily: font.interSemi, fontSize: 14, color: t.textEmphasis },
  sub: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  note: { fontFamily: font.inter, fontSize: 12, color: t.textMuted, padding: 12 },
})

const CitySearch = ({ onSelect, onPick, placeholder = 'Buscar ciudad en el mapa...' }) => {
  const styles = useStyles(makeStyles)
  const [text, setText] = useState('')
  const [results, setResults] = useState(null)

  useEffect(() => {
    let active = true
    if (text.trim().length < 2) {
      Promise.resolve().then(() => active && setResults(null))
      return () => {
        active = false
      }
    }
    GeoService.cities({ search: text.trim() })
      .then((response) => active && setResults(response.data ?? []))
      .catch(() => active && setResults([]))
    return () => {
      active = false
    }
  }, [text])

  const pick = (city) => {
    onPick?.(city)
    if (city.latitude == null || city.longitude == null) return
    onSelect?.({ latitude: Number(city.latitude), longitude: Number(city.longitude), name: city.name, delta: 0.06 })
    setResults(null)
  }

  return (
    <View style={{ gap: 6 }}>
      <SearchInput placeholder={placeholder} onSearch={setText} delay={300} />
      {results ? (
        <View style={styles.list}>
          {results.length === 0 ? <Text style={styles.note}>No se encontró esa ciudad.</Text> : null}
          {results.slice(0, 8).map((city, index) => {
            const known = city.latitude != null && city.longitude != null
            return (
              <PressableScale key={city.id} scaleTo={0.99} style={[styles.item, index === 0 && styles.first]} onPress={() => pick(city)} disabled={!known && !onPick} accessibilityRole="button">
                <Text style={styles.name}>{city.name}</Text>
                <Text style={styles.sub}>
                  {[city.department?.name, city.department?.country?.name].filter(Boolean).join(' · ')}
                  {known || onPick ? '' : ' · sin ubicación en el mapa'}
                </Text>
              </PressableScale>
            )
          })}
        </View>
      ) : null}
    </View>
  )
}

export default CitySearch
