import { useMemo } from 'react'
import { Text, View } from 'react-native'
import { useToast } from '../context/ToastContext'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import Button from './Button'
import GeoMap from './map/GeoMap'

/**
 * Dibujar un polígono tocando el mapa: cada toque agrega un vértice (mínimo 3), se puede deshacer o limpiar. El borrador se
 * pinta cerrado en cuanto hay 3 vértices. `context` son polígonos de fondo (manzanas existentes, contorno del territorio)
 * para ubicarse. `value` es la lista de puntos [{ latitude, longitude }]; ver pointsToPolygon() para el GeoJSON.
 */
const makeStyles = (t) => ({
  hint: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  row: { flexDirection: 'row', gap: 10 },
})

const PolygonDrawer = ({ value = [], onChange, context = [], focus, center, height = 360, minPoints = 3 }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const toast = useToast()

  const polygons = useMemo(() => {
    const draft =
      value.length >= minPoints
        ? [{ key: 'draft', id: 'draft', rings: [value], center: null, status: 'stale', color: theme.blue, label: '', showLabel: false, props: {} }]
        : []
    return [...context, ...draft]
  }, [value, context, minPoints, theme])
  const markers = useMemo(() => value.map((point, index) => ({ id: `v${index}`, latitude: point.latitude, longitude: point.longitude })), [value])

  return (
    <View style={{ gap: 10 }}>
      <GeoMap polygons={polygons} markers={markers} onMapPress={(point) => onChange([...value, { latitude: point.latitude, longitude: point.longitude }])} focus={focus} center={center} height={height} showLabels={false} />
      <Text style={styles.hint}>
        {value.length === 0 ? 'Toca el mapa para marcar los vértices de la manzana.' : value.length < minPoints ? `${value.length} vértice(s): faltan ${minPoints - value.length} para cerrar el polígono.` : `${value.length} vértices: el polígono se cierra solo al guardar.`}
      </Text>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Button variant="light" icon="rotate-ccw" title="Deshacer" disabled={!value.length} onPress={() => onChange(value.slice(0, -1))} />
        </View>
        <View style={{ flex: 1 }}>
          <Button variant="light" icon="trash-2" title="Limpiar" disabled={!value.length} onPress={() => { onChange([]); toast.info('Vértices borrados') }} />
        </View>
      </View>
    </View>
  )
}

export default PolygonDrawer
