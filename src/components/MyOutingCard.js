import { useMemo, useRef, useState } from 'react'
import { Dimensions, Linking, Share, Text, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { useRouter } from 'expo-router'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import TerritoriesService from '../services/territories.service'
import useLoad from '../hooks/useLoad'
import { open } from '../navigation/params'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { cardShadow, radius } from '../theme/layout'
import { formatTime, parseDate } from '../utils/dates'
import { boundsOf, featuresToPolygons, regionFor } from '../utils/geo'
import Button from './Button'
import GeoMap from './map/GeoMap'
import MapLegend from './map/MapLegend'
import { OUTING_STATUS } from './OutingCard'
import PressableScale from './PressableScale'
import Spinner from './Spinner'
import StatusPill from './StatusPill'

/**
 * Tarjeta expandible de "Mis salidas". Contraída: hora, territorio y dirección del hermano anfitrión. Expandida:
 * mapa con la casa del anfitrión (+ compartir ubicación) y el territorio a predicar con la ubicación del usuario
 * (punto azul, solo como guía: el recorrido NO se guarda), "Reubicar" (centra y amplía al territorio) y "Finalizar"
 * (abre el registro de predicación, disponible en cualquier momento).
 */
const MAP_HEIGHT = 300
const makeStyles = (t) => ({
  card: { backgroundColor: t.surface, borderRadius: radius.card, padding: 14, gap: 10, ...cardShadow },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  time: { minWidth: 62, borderRadius: radius.input, backgroundColor: t.tabActiveBg, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 6 },
  timeText: { fontFamily: font.montserratXBold, fontSize: 14, color: t.blue },
  body: { flex: 1, gap: 3 },
  title: { fontFamily: font.montserratBold, fontSize: 15, color: t.textEmphasis },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lineText: { flex: 1, fontFamily: font.inter, fontSize: 13, color: t.textMuted },
  section: { gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: t.border },
  sectionTitle: { fontFamily: font.poppinsSemi, fontSize: 12, letterSpacing: 0.6, color: t.textMuted, textTransform: 'uppercase' },
  hint: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  actions: { flexDirection: 'row', gap: 8 },
})

const mapsUrl = (host) => `https://www.google.com/maps/search/?api=1&query=${host.latitude},${host.longitude}`

const MyOutingCard = ({ outing, onTouchChange }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const router = useRouter()
  const toast = useToast()
  const { can } = useAuth()
  const [expanded, setExpanded] = useState(false)
  const mapRef = useRef(null)
  const date = parseDate(outing.scheduled_at)
  const host = outing.host
  const hasHost = host?.latitude != null && host?.longitude != null
  const status = OUTING_STATUS[outing.status] ?? OUTING_STATUS.scheduled
  const territory = outing.territory ? `${outing.territory.number} · ${outing.territory.name}` : 'Territorio'
  const canFinish = outing.status === 'scheduled' && can('outings.record')

  // El mapa del territorio se pide solo al expandir (con caché para trabajar sin conexión)
  const map = useLoad(expanded ? () => TerritoriesService.mapOne(outing.territory_id) : null, [expanded, outing.territory_id])
  const polygons = useMemo(() => featuresToPolygons(map.data?.data?.blocks, (feature) => feature.properties?.code), [map.data])
  const hostMarkers = useMemo(() => (hasHost ? [{ id: 'host', latitude: Number(host.latitude), longitude: Number(host.longitude) }] : []), [hasHost, host])

  const share = async () => {
    const lines = [`Salida ${territory}`, host?.full_name ? `Casa de ${host.full_name}` : null, host?.address, hasHost ? mapsUrl(host) : null].filter(Boolean)
    try {
      await Share.share({ message: lines.join('\n') })
    } catch {
      toast.error('No se pudo compartir la ubicación')
    }
  }
  const openMaps = () => Linking.openURL(mapsUrl(host)).catch(() => toast.error('No se pudo abrir el mapa'))

  // Reubicar: centra y amplía el mapa al territorio (setCamera, igual que el encuadre de GeoMap)
  const relocate = () => {
    const bounds = boundsOf(polygons, [])
    if (!bounds || !mapRef.current?.setCamera) return
    const target = regionFor(bounds)
    const width = Math.max(Dimensions.get('window').width - 24 - 28, 200)
    const lngZoom = Math.log2((360 * width) / (256 * target.longitudeDelta))
    const latZoom = Math.log2((180 * MAP_HEIGHT) / (256 * target.latitudeDelta))
    mapRef.current.setCamera({ center: { latitude: target.latitude, longitude: target.longitude }, zoom: Math.min(19, Math.max(2, Math.min(lngZoom, latZoom))) })
  }

  const finish = () => open(router, '/record/form', { outingId: outing.id })

  return (
    <View style={styles.card}>
      <PressableScale scaleTo={0.99} onPress={() => setExpanded((value) => !value)} accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={`Salida ${territory}`}>
        <View style={styles.head}>
          <View style={styles.time}>
            <Text style={styles.timeText}>{date ? formatTime(date).replace(' a. m.', ' am').replace(' p. m.', ' pm') : '—'}</Text>
          </View>
          <View style={styles.body}>
            <Text style={styles.title} numberOfLines={2}>
              {territory}
            </Text>
            <View style={styles.line}>
              <Feather name="home" size={13} color={theme.gray500} />
              <Text style={styles.lineText} numberOfLines={2}>
                {host ? [host.full_name, host.address].filter(Boolean).join(' · ') || 'Sin dirección' : 'Sin casa del hermano asignada'}
              </Text>
            </View>
            {outing.status !== 'scheduled' ? <StatusPill label={status.label} tone={status.tone} /> : null}
          </View>
          <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={theme.gray500} />
        </View>
      </PressableScale>

      {expanded ? (
        <>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Lugar de la salida</Text>
            {hasHost ? (
              <>
                <GeoMap polygons={[]} markers={hostMarkers} height={200} onTouchChange={onTouchChange} />
                <View style={styles.actions}>
                  <View style={{ flex: 1 }}>
                    <Button size="sm" variant="light" icon="share-2" title="Compartir ubicación" onPress={share} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button size="sm" variant="light" icon="navigation" title="Abrir en Maps" onPress={openMaps} />
                  </View>
                </View>
              </>
            ) : (
              <Text style={styles.hint}>{host ? 'La casa del hermano no tiene ubicación en el mapa.' : 'Esta salida no tiene casa del hermano asignada.'}</Text>
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Territorio a predicar</Text>
            {map.loading ? (
              <Spinner />
            ) : map.error && !map.data ? (
              <Text style={styles.hint}>{map.error}</Text>
            ) : polygons.length === 0 ? (
              <Text style={styles.hint}>Este territorio no tiene las manzanas dibujadas.</Text>
            ) : (
              <>
                <GeoMap polygons={polygons} mapRef={mapRef} height={MAP_HEIGHT} locate locationLabel={(polygon) => `Estás en la manzana ${polygon.props?.code} · ${outing.territory?.number}`} onTouchChange={onTouchChange} />
                <MapLegend hideFree attribution={polygons.some((polygon) => polygon.props?.source === 'osm')} />
                <Text style={styles.hint}>El punto azul eres tú: es solo una guía, tu recorrido no se guarda.</Text>
              </>
            )}
            <View style={styles.actions}>
              {polygons.length ? (
                <View style={{ flex: 1 }}>
                  <Button size="sm" variant="light" icon="crosshair" title="Reubicar" onPress={relocate} />
                </View>
              ) : null}
              {canFinish ? (
                <View style={{ flex: 1 }}>
                  <Button size="sm" variant="save" icon="check-circle" title="Finalizar" onPress={finish} />
                </View>
              ) : null}
            </View>
          </View>
        </>
      ) : null}
    </View>
  )
}

export default MyOutingCard
