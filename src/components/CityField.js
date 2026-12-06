import { useState } from 'react'
import { Text, View } from 'react-native'
import { useStyles } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import CitySearch from './CitySearch'
import GeoMap from './map/GeoMap'
import { FieldLabel } from './forms'

/**
 * Escoger la ciudad (GET /geo/cities?search=): se busca por nombre, se elige y el mapa se centra ahí. El valor es
 * { id, name, latitude, longitude, department }.
 */
const makeStyles = (t) => ({
  group: { marginBottom: 16, gap: 8 },
  chosen: { fontFamily: font.interSemi, fontSize: 14, color: t.textEmphasis },
  error: { fontFamily: font.inter, fontSize: 12, color: t.danger },
})

const CityField = ({ icon = 'map-pin', label = 'Ciudad', required, value, onChange, errors }) => {
  const styles = useStyles(makeStyles)
  const [pending, setPending] = useState(null)
  return (
    <View style={styles.group}>
      <FieldLabel icon={icon} label={label} required={required} />
      {value ? (
        <Text style={styles.chosen}>
          {value.name}
          {value.department?.name ? ` · ${value.department.name}` : ''}
        </Text>
      ) : null}
      <CitySearch placeholder={value ? 'Cambiar ciudad...' : 'Buscar ciudad...'} onPick={(city) => { onChange(city); setPending(city) }} />
      {(pending ?? value)?.latitude != null ? <GeoMap polygons={[]} center={{ latitude: Number((pending ?? value).latitude), longitude: Number((pending ?? value).longitude) }} markers={[{ id: 'city', latitude: Number((pending ?? value).latitude), longitude: Number((pending ?? value).longitude) }]} height={160} /> : null}
      {errors?.length ? <Text style={styles.error}>{errors[0]}</Text> : null}
    </View>
  )
}

export default CityField
