import { useEffect, useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import * as Location from 'expo-location'
import TerritoriesService from '../services/territories.service'
import { useToast } from '../context/ToastContext'
import { useStyles } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { featuresToPolygons } from '../utils/geo'
import Button from './Button'
import GeoMap from './map/GeoMap'
import { FieldLabel } from './forms'

/**
 * Elegir una ubicación tocando el mapa (se guardan `latitude` y `longitude`) o con "Usar mi ubicación" (expo-location,
 * pide permiso solo al tocar el botón; si se niega, se puede seguir eligiendo en el mapa). Muestra de fondo el contorno
 * de los territorios (si el usuario puede verlos) para ubicarse.
 */
const makeStyles = (t) => ({
  group: { marginBottom: 16, gap: 10 },
  coords: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  error: { fontFamily: font.inter, fontSize: 12, color: t.danger },
})

const DEFAULT_CENTER = { latitude: 4.65, longitude: -74.1 }

const LocationField = ({ label = 'Ubicación', latitude, longitude, onChange, errors }) => {
  const styles = useStyles(makeStyles)
  const toast = useToast()
  const [polygons, setPolygons] = useState([])
  const [locating, setLocating] = useState(false)
  const lat = latitude !== '' && latitude != null ? Number(latitude) : null
  const lng = longitude !== '' && longitude != null ? Number(longitude) : null
  const hasPoint = Number.isFinite(lat) && Number.isFinite(lng)

  useEffect(() => {
    let active = true
    TerritoriesService.map()
      .then((response) => active && setPolygons(featuresToPolygons(response.data, (feature) => feature.properties?.number)))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const markers = useMemo(() => (hasPoint ? [{ id: 'point', latitude: lat, longitude: lng }] : []), [hasPoint, lat, lng])
  const first = polygons[0]?.center
  const center = first ?? DEFAULT_CENTER

  const set = (coordinate) => onChange({ latitude: Number(coordinate.latitude.toFixed(6)), longitude: Number(coordinate.longitude.toFixed(6)) })

  const useMyLocation = async () => {
    setLocating(true)
    try {
      const permission = await Location.requestForegroundPermissionsAsync()
      if (permission.status !== 'granted') {
        toast.warning('Sin permiso de ubicación: toca el mapa para elegir el punto.')
        return
      }
      const position = await Location.getCurrentPositionAsync({})
      set(position.coords)
    } catch {
      toast.error('No se pudo obtener tu ubicación. Toca el mapa para elegirla.')
    } finally {
      setLocating(false)
    }
  }

  const errorText = [].concat(errors ?? [])[0]
  return (
    <View style={styles.group}>
      <FieldLabel icon="map-pin" label={label} />
      <GeoMap polygons={polygons} markers={markers} center={center} height={260} showLabels={false} onMapPress={set} />
      <Text style={styles.coords}>{hasPoint ? `Lat ${lat.toFixed(6)} · Lng ${lng.toFixed(6)}` : 'Toca el mapa para marcar el punto de encuentro.'}</Text>
      {errorText ? <Text style={styles.error}>{errorText}</Text> : null}
      <Button variant="light" size="sm" icon="crosshair" title="Usar mi ubicación" loading={locating} onPress={useMyLocation} />
      {hasPoint ? <Button variant="ghost" size="sm" icon="x" title="Quitar ubicación" onPress={() => onChange({ latitude: '', longitude: '' })} /> : null}
    </View>
  )
}

export default LocationField
