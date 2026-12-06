import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Text, View } from 'react-native'
import { useConfirm } from '../../../context/ConfirmContext'
import { useToast } from '../../../context/ToastContext'
import { usePageAction } from '../../../context/ChromeContext'
import NeighborhoodsService from '../../../services/neighborhoods.service'
import { useRouteParams } from '../../../navigation/params'
import { useStyles } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { NAV_SPACE, cardShadow, radius } from '../../../theme/layout'
import { errorMessage } from '../../../utils/errors'
import { featuresToPolygons } from '../../../utils/geo'
import Button from '../../../components/Button'
import CitySearch from '../../../components/CitySearch'
import GeoMap from '../../../components/map/GeoMap'
import Spinner from '../../../components/Spinner'

/**
 * Traer manzanas del mapa (OpenStreetMap) a un barrio:
 * 1. Se ubica el área en el mapa (o se busca la ciudad) y se toca "Buscar manzanas": se toma el área visible
 *    (getMapBoundaries) y se pide una vista previa (POST /neighborhoods/osm_blocks/{id} con preview: true).
 * 2. Las encontradas se ven en gris oscuro; tocar una la quita (queda tenue) y otro toque la vuelve a incluir.
 *    Las que ya están guardadas en el barrio se ven en verde azulado (o con el color de su territorio) y no se pueden tocar.
 * 3. "Guardar N manzanas" envía las `refs` elegidas; quedan libres en el barrio con código MZ-NNN.
 */
const CANDIDATE = '#475569'
const SAVED = '#0f766e' // manzanas ya guardadas que no están en ningún territorio

const makeStyles = (t) => ({
  screen: { flex: 1 },
  top: { paddingHorizontal: 12, paddingBottom: 8 },
  map: { flex: 1, borderRadius: 0, borderWidth: 0, borderTopWidth: 1 },
  panel: { backgroundColor: t.surface, paddingHorizontal: 12, paddingTop: 10, paddingBottom: NAV_SPACE + 8, gap: 8, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, ...cardShadow },
  stats: { fontFamily: font.interSemi, fontSize: 13, color: t.text },
  hint: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  attribution: { fontFamily: font.inter, fontSize: 10, color: t.textMuted },
  row: { flexDirection: 'row', gap: 8 },
})

const toBbox = (boundaries) => {
  if (!boundaries?.northEast || !boundaries?.southWest) return null
  return [boundaries.southWest.latitude, boundaries.southWest.longitude, boundaries.northEast.latitude, boundaries.northEast.longitude].map((v) => Number(v.toFixed(6)))
}

const OsmBlocks = () => {
  const { neighborhoodId } = useRouteParams(['neighborhoodId'])
  usePageAction('Traer manzanas')
  const toast = useToast()
  const confirm = useConfirm()
  const styles = useStyles(makeStyles)
  const mapRef = useRef(null)
  const [catalog, setCatalog] = useState(null)
  const [loadingCatalog, setLoadingCatalog] = useState(true)
  const [focus, setFocus] = useState(null)
  const [preview, setPreview] = useState(null) // { blocks, stats, attribution, bbox }
  const [off, setOff] = useState(() => new Set()) // refs que se quitaron de la selección
  const [searching, setSearching] = useState(false)
  const [saving, setSaving] = useState(false)

  const loadCatalog = useCallback(() => {
    return NeighborhoodsService.map(neighborhoodId)
      .then((response) => setCatalog(response.data))
      .catch((e) => toast.error(errorMessage(e, 'No se pudo cargar el barrio')))
      .finally(() => setLoadingCatalog(false))
  }, [neighborhoodId, toast])

  useEffect(() => {
    loadCatalog()
  }, [loadCatalog])

  // Región inicial: el centro del barrio (o de sus manzanas, o de su ciudad) con zoom de barrio
  const initialRegion = useMemo(() => {
    if (!catalog) return null
    const hood = catalog.neighborhood
    let center = hood?.center_lat != null ? { latitude: Number(hood.center_lat), longitude: Number(hood.center_lng) } : null
    if (!center && hood?.city?.latitude != null) center = { latitude: Number(hood.city.latitude), longitude: Number(hood.city.longitude) }
    if (!center) {
      const centers = (catalog.blocks?.features ?? []).map((f) => f.properties?.center).filter((c) => c?.[0] != null)
      if (centers.length) center = { latitude: centers.reduce((s, c) => s + Number(c[0]), 0) / centers.length, longitude: centers.reduce((s, c) => s + Number(c[1]), 0) / centers.length }
    }
    return center ? { ...center, latitudeDelta: 0.006, longitudeDelta: 0.006 } : { latitude: 4.65, longitude: -74.1, latitudeDelta: 8, longitudeDelta: 8 }
  }, [catalog])

  const saved = useMemo(
    () => featuresToPolygons(catalog?.blocks, (f) => f.properties?.code).map((polygon) => ({ ...polygon, key: `s-${polygon.key}`, color: polygon.props.territory_color ?? SAVED, fillAlpha: '24', strokeWidth: 1.5, locked: true, showLabel: false })),
    [catalog],
  )
  const candidates = useMemo(
    () =>
      (preview?.blocks?.features ?? [])
        .filter((f) => !f.properties?.exists)
        .flatMap((f, index) => featuresToPolygons({ features: [{ ...f, properties: { ...f.properties, id: f.properties.ref } }] }).map((polygon) => ({ ...polygon, key: `c-${index}-${polygon.key}`, showLabel: false }))),
    [preview],
  )
  const polygons = useMemo(
    () => [
      ...saved,
      ...candidates.map((polygon) => (off.has(polygon.props.ref) ? { ...polygon, tone: 'free' } : { ...polygon, color: CANDIDATE, fillAlpha: '30', strokeWidth: 2 })),
    ],
    [saved, candidates, off],
  )
  const chosen = candidates.filter((polygon) => !off.has(polygon.props.ref)).map((polygon) => polygon.props.ref)
  const existing = (preview?.blocks?.features ?? []).filter((f) => f.properties?.exists).length

  const search = async () => {
    if (searching) return
    const bbox = toBbox(await mapRef.current?.getMapBoundaries?.().catch(() => null))
    if (!bbox) return toast.error('No se pudo leer el área visible del mapa.')
    setSearching(true)
    try {
      const response = await NeighborhoodsService.osmBlocks(neighborhoodId, { bbox, preview: true })
      setPreview(response.data)
      setOff(new Set())
      const found = (response.data?.blocks?.features ?? []).length
      if (!found) toast.info('No se encontraron manzanas en esta área. Acércate a una zona con calles.')
    } catch (e) {
      toast.error(errorMessage(e, 'No se pudieron buscar las manzanas'))
    } finally {
      setSearching(false)
    }
  }

  const save = async () => {
    if (saving || !chosen.length) return
    const ok = await confirm({ icon: 'question', title: 'Guardar manzanas', message: `Se agregarán ${chosen.length} manzanas libres al barrio (código MZ-…).`, question: '¿Deseas continuar?', confirmText: 'Sí, guardar', cancelText: 'Cancelar' })
    if (!ok) return
    setSaving(true)
    try {
      const response = await NeighborhoodsService.osmBlocks(neighborhoodId, { bbox: preview.bbox, refs: chosen })
      toast.success(response.message ?? `Se crearon ${response.data?.created ?? 0} manzanas.`)
      setPreview(null)
      setOff(new Set())
      await loadCatalog()
    } catch (e) {
      toast.error(errorMessage(e, 'No se pudieron guardar las manzanas'))
    } finally {
      setSaving(false)
    }
  }

  const onPolygonPress = (polygon) => {
    if (polygon.locked) return toast.info(`${polygon.props.code}: ya está guardada en el barrio`)
    const ref = polygon.props.ref
    setOff((current) => {
      const next = new Set(current)
      if (next.has(ref)) next.delete(ref)
      else next.add(ref)
      return next
    })
  }

  if (loadingCatalog) return <Spinner screen />

  const stats = preview?.stats
  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <CitySearch onSelect={setFocus} />
      </View>
      {initialRegion ? (
        <GeoMap mapRef={mapRef} polygons={polygons} onPolygonPress={onPolygonPress} focus={focus} initialRegion={initialRegion} height={null} style={styles.map} showLabels={false} mapTypeToggle attribution />
      ) : null}
      <View style={styles.panel}>
        {searching ? (
          <Text style={styles.hint}>Buscando manzanas en OpenStreetMap… puede tardar hasta un minuto.</Text>
        ) : stats ? (
          <>
            <Text style={styles.stats}>
              {candidates.length} nuevas · {existing} ya guardadas · {chosen.length} elegidas
            </Text>
            <Text style={styles.hint}>
              Toca una manzana gris para quitarla (o volver a incluirla). Descartadas por tamaño o forma: {(stats.too_small ?? 0) + (stats.too_big ?? 0) + (stats.too_thin ?? 0)}.
            </Text>
          </>
        ) : (
          <Text style={styles.hint}>
            Ubica en el mapa el área del barrio (no más de unos pocos kilómetros) y toca “Buscar manzanas”. Con color, las {saved.length} manzanas que ya están en el barrio.
          </Text>
        )}
        <View style={[styles.row, preview && { flexDirection: 'column-reverse' }]}>
          <View style={preview ? null : { flex: 1 }}>
            <Button variant={preview ? 'light' : 'primary'} icon="search" title={preview ? 'Buscar otra vez' : 'Buscar manzanas'} loading={searching} disabled={saving} onPress={search} />
          </View>
          {preview ? (
            <View>
              <Button variant="save" icon="save" title={`Guardar ${chosen.length} ${chosen.length === 1 ? 'manzana' : 'manzanas'}`} loading={saving} disabled={!chosen.length || searching} onPress={save} />
            </View>
          ) : null}
        </View>
        <Text style={styles.attribution}>Datos de calles {preview?.attribution ?? '© OpenStreetMap contributors'} (ODbL). Revisa las manzanas antes de usarlas.</Text>
      </View>
    </View>
  )
}

export default OsmBlocks
