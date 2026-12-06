import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import Feather from '@expo/vector-icons/Feather'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { usePageAction } from '../../context/ChromeContext'
import BlocksService from '../../services/blocks.service'
import useLoad from '../../hooks/useLoad'
import { open, useRouteParams } from '../../navigation/params'
import { useStyles, useTheme } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { NAV_SPACE, radius } from '../../theme/layout'
import { featuresToPolygons } from '../../utils/geo'
import BlockSheet from '../../components/BlockSheet'
import CitySearch from '../../components/CitySearch'
import CongregationPicker from '../../components/CongregationPicker'
import EmptyState from '../../components/EmptyState'
import ErrorState from '../../components/ErrorState'
import GeoMap from '../../components/map/GeoMap'
import MapLegend from '../../components/map/MapLegend'
import PageCard from '../../components/PageCard'
import Spinner from '../../components/Spinner'

/**
 * Mapa general POR MANZANAS (GET /blocks/map?congregation_id=): cada manzana real con el contorno y un relleno suave de
 * su estado (verde reciente, amarillo hace tiempo o parcial, rojo pendiente, gris libre) y una etiqueta con el número de
 * cada territorio en el centro de su grupo de manzanas. Arriba se escoge la congregación (global: "Todas" o una; usuario
 * con varias: una de las suyas); el parámetro de ruta `congregation_id` la preselecciona. Tocar una manzana abre una hoja
 * con su territorio y "Ver territorio". Arranca con zoom de calle sobre los territorios; "Mi ubicación" dice en qué
 * manzana estás. Si hay demasiadas manzanas para traerlas de una vez, al acercarse se piden solo las del área visible (bbox).
 */
const OPEN_DELTA = 0.03 // al abrir: varios barrios a la vista (~3 km)
const FULL_LIMIT = 1500 // con menos manzanas se trae todo de una vez
const BBOX_MAX_DELTA = 0.02 // en modo por área, solo se piden manzanas con este zoom o más cerca

const makeStyles = (t) => ({
  screen: { flex: 1 },
  top: { paddingHorizontal: 12, paddingBottom: 8, gap: 6 },
  countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  count: { flex: 1, fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  refresh: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 8, borderRadius: radius.chip, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border },
  refreshText: { fontFamily: font.interSemi, fontSize: 12, color: t.blue },
  map: { flex: 1, borderRadius: 0, borderWidth: 0, borderTopWidth: 1 },
  legend: { position: 'absolute', left: 8, right: 8, bottom: NAV_SPACE + 24 },
  hint: { fontFamily: font.inter, fontSize: 12, color: t.blue },
  empty: { paddingHorizontal: 12 },
})

const centerOf = (features) => {
  const assigned = features.filter((f) => f.properties?.territory_id && f.properties?.center?.[0] != null)
  const pool = assigned.length ? assigned : features.filter((f) => f.properties?.center?.[0] != null)
  if (!pool.length) return null
  // Mediana (no promedio): si la congregación tiene barrios lejanos (p. ej. Cúcuta y Puerto Santander), el mapa abre
  // donde están la mayoría de sus manzanas y no en el campo vacío entre ambos
  const median = (values) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)]
  return {
    latitude: median(pool.map((f) => Number(f.properties.center[0]))),
    longitude: median(pool.map((f) => Number(f.properties.center[1]))),
  }
}

const bboxOf = (region, pad = 0.5) => {
  const dLat = region.latitudeDelta * (0.5 + pad)
  const dLng = region.longitudeDelta * (0.5 + pad)
  return [region.latitude - dLat, region.longitude - dLng, region.latitude + dLat, region.longitude + dLng].map((v) => v.toFixed(5)).join(',')
}

const MapScreen = () => {
  usePageAction('Mapa general')
  const router = useRouter()
  const toast = useToast()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { can, activeCongregationId, chooseCongregation } = useAuth()
  const params = useRouteParams()
  const [focus, setFocus] = useState(null)
  const [block, setBlock] = useState(null)
  const [extra, setExtra] = useState({ key: null, items: {} }) // modo por área: manzanas traídas al moverse, por id

  // Abierto desde el detalle de una congregación: se preselecciona esa
  const [preset, setPreset] = useState(() => (params.congregation_id ? Number(params.congregation_id) : null))
  useEffect(() => {
    if (!preset) return
    Promise.resolve(chooseCongregation(preset)).then(() => setPreset(null))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const congregationId = preset ?? activeCongregationId
  const query = useMemo(() => (congregationId ? { congregation_id: congregationId } : {}), [congregationId])
  const queryKey = String(congregationId ?? 'all')

  const { data, loading, error, reload, refreshing, refresh } = useLoad(async () => ({ key: queryKey, response: await BlocksService.map(query) }), [queryKey])
  const current = data?.key === queryKey
  const base = useMemo(() => (current ? (data?.response?.data?.features ?? []) : []), [data, current])
  const byArea = base.length >= FULL_LIMIT
  const features = useMemo(() => {
    if (!byArea) return base
    const all = new Map(base.map((f) => [f.properties.id, f]))
    if (extra.key === queryKey) Object.values(extra.items).forEach((f) => all.set(f.properties.id, f))
    return [...all.values()]
  }, [base, extra, byArea, queryKey])

  // Región inicial fija (zoom de calle sobre los territorios); se calcula una vez por congregación, con su primera respuesta
  const [start, setStart] = useState({ key: null, region: null })
  useEffect(() => {
    if (start.key === queryKey || !base.length) return
    const center = centerOf(base)
    if (center) Promise.resolve().then(() => setStart({ key: queryKey, region: { ...center, latitudeDelta: OPEN_DELTA, longitudeDelta: OPEN_DELTA } }))
  }, [base, start.key, queryKey])
  const initialRegion = start.key === queryKey ? start.region : null

  const lastBox = useRef('')
  const onRegionChangeComplete = useCallback(
    (region) => {
      if (!byArea || region.latitudeDelta > BBOX_MAX_DELTA) return
      const box = bboxOf(region)
      if (`${queryKey}|${box}` === lastBox.current) return
      lastBox.current = `${queryKey}|${box}`
      const key = queryKey
      BlocksService.map({ ...query, bbox: box })
        .then((response) => setExtra((prev) => {
          const items = prev.key === key ? { ...prev.items } : {}
          ;(response?.data?.features ?? []).forEach((f) => { items[f.properties.id] = f })
          return { key, items }
        }))
        .catch(() => {})
    },
    [byArea, query, queryKey],
  )

  const polygons = useMemo(() => {
    // Una etiqueta por territorio: la lleva su primera manzana, ubicada en el promedio de los centros de todas
    const groups = new Map()
    features.forEach((f) => {
      const p = f.properties ?? {}
      if (!p.territory_id || p.center?.[0] == null) return
      const g = groups.get(p.territory_id) ?? { lat: 0, lng: 0, n: 0, first: p.id }
      g.lat += Number(p.center[0]); g.lng += Number(p.center[1]); g.n += 1
      groups.set(p.territory_id, g)
    })
    return featuresToPolygons({ features }, (feature) => feature.properties?.code).map((polygon) => {
      const p = polygon.props
      const group = p.territory_id ? groups.get(p.territory_id) : null
      const carrier = group && group.first === p.id && polygon.showLabel
      return {
        ...polygon,
        status: p.map_status ?? 'pending',
        showLabel: !!carrier,
        labelAlways: !!carrier,
        label: carrier ? p.territory_number : '',
        shortLabel: undefined,
        labelColor: carrier ? p.territory_color : undefined,
        center: carrier ? { latitude: group.lat / group.n, longitude: group.lng / group.n } : polygon.center,
      }
    })
  }, [features])

  const territories = new Set(features.map((f) => f.properties?.territory_id).filter(Boolean)).size

  const onPress = useCallback((polygon) => setBlock(polygon.props), [])
  const openTerritory = useCallback((props) => {
    setBlock(null)
    if (can('territories.find')) open(router, '/territories/view', { id: props.territory_id })
    else toast.info('No tienes permiso para ver el detalle del territorio.')
  }, [can, router, toast])

  const picker = <CongregationPicker allowAll onChange={() => setFocus(null)} />

  if ((loading || !current) && !error) {
    return (
      <View style={styles.screen}>
        <View style={styles.top}>{picker}</View>
        <Spinner screen />
      </View>
    )
  }
  if (error && !current) {
    return (
      <View style={styles.screen}>
        <View style={styles.top}>{picker}</View>
        <ErrorState error={error} onRetry={reload} />
      </View>
    )
  }

  if (!features.length) {
    return (
      <View style={styles.screen}>
        <View style={styles.top}>{picker}</View>
        <View style={styles.empty}>
          <PageCard>
            <EmptyState
              icon="map"
              tint="amber"
              title="Aún no hay manzanas con mapa"
              text={can('blocks.store') ? 'Abre un barrio de la congregación y trae sus manzanas desde OpenStreetMap, o importa un GeoJSON.' : 'Pídele al encargado que cargue las manzanas de los barrios de la congregación.'}
              actionLabel={can('neighborhoods.all') ? 'Ver barrios' : undefined}
              onAction={() => router.push('/neighborhoods')}
            />
          </PageCard>
        </View>
      </View>
    )
  }

  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        {picker}
        <CitySearch onSelect={setFocus} />
        <View style={styles.countRow}>
          <Text style={styles.count} numberOfLines={1}>
            {features.length} manzanas · {territories} {territories === 1 ? 'territorio' : 'territorios'}
            {data?.response?.fromCache ? ' · datos guardados' : ''}
          </Text>
          <Pressable style={styles.refresh} onPress={refresh} accessibilityRole="button" disabled={refreshing}>
            <Feather name="refresh-cw" size={12} color={theme.blue} />
            <Text style={styles.refreshText}>{refreshing ? 'Actualizando…' : 'Actualizar'}</Text>
          </Pressable>
        </View>
        {focus ? <Text style={styles.hint} onPress={() => setFocus(null)}>Viendo {focus.name}. Toca aquí para dejar de seguir la búsqueda.</Text> : null}
      </View>
      {initialRegion ? (
        <GeoMap
          key={queryKey}
          locate
          polygons={polygons}
          focus={focus}
          initialRegion={initialRegion}
          onPolygonPress={onPress}
          onRegionChangeComplete={onRegionChangeComplete}
          height={null}
          style={styles.map}
          mapTypeToggle
        />
      ) : (
        <Spinner />
      )}
      <MapLegend compact attribution={features.some((f) => f.properties?.source === 'osm')} style={styles.legend} />
      <BlockSheet block={block} onClose={() => setBlock(null)} onOpenTerritory={openTerritory} />
    </View>
  )
}

export default MapScreen
