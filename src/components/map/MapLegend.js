import { Text, View } from 'react-native'
import { useStyles, useTheme } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { radius } from '../../theme/layout'
import { OSM_ATTRIBUTION } from '../../utils/geo'

/**
 * Leyenda del mapa: cada manzana lleva el contorno y un relleno suave de su estado (verde reciente · amarillo hace
 * tiempo o parcial · rojo pendiente · gris libre, sin territorio). `compact` la achica para ir encima del mapa y
 * `attribution` agrega la atribución de OpenStreetMap (obligatoria cuando las manzanas salen de OSM).
 */
const makeStyles = (t) => ({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  rowCompact: { gap: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: t.surface, borderRadius: radius.chip, paddingVertical: 5, paddingHorizontal: 10, borderWidth: 1, borderColor: t.border },
  itemCompact: { paddingVertical: 3, paddingHorizontal: 7, gap: 5 },
  swatch: { width: 12, height: 12, borderRadius: 3, borderWidth: 2 },
  text: { fontFamily: font.interSemi, fontSize: 12, color: t.text },
  textCompact: { fontSize: 11 },
  attributionBox: { width: '100%', alignItems: 'flex-start' },
  attribution: { fontFamily: font.inter, fontSize: 10, color: t.textMuted, backgroundColor: t.glass, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, overflow: 'hidden' },
})

const ITEMS = [
  { status: 'recent', label: 'Reciente' },
  { status: 'stale', label: 'Hace tiempo / parcial' },
  { status: 'pending', label: 'Pendiente' },
  { status: 'free', label: 'Libre' },
]

const MapLegend = ({ style, compact = false, attribution = false, hideFree = false }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  return (
    <View style={[styles.row, compact && styles.rowCompact, style]}>
      {ITEMS.filter((item) => !(hideFree && item.status === 'free')).map((item) => (
        <View key={item.status} style={[styles.item, compact && styles.itemCompact]}>
          <View style={[styles.swatch, { backgroundColor: theme.map[item.status].fill, borderColor: theme.map[item.status].stroke, borderWidth: item.status === 'free' ? 1 : 2 }]} />
          <Text style={[styles.text, compact && styles.textCompact]}>{item.label}</Text>
        </View>
      ))}
      {attribution ? (
        <View style={styles.attributionBox}>
          <Text style={styles.attribution}>{OSM_ATTRIBUTION}</Text>
        </View>
      ) : null}
    </View>
  )
}

export default MapLegend
