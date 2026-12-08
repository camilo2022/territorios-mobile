import { useCallback, useEffect, useMemo, useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { get } from '../../../api/call'
import { useConfirm } from '../../../context/ConfirmContext'
import { useToast } from '../../../context/ToastContext'
import { usePageAction } from '../../../context/ChromeContext'
import CongregationsService from '../../../services/congregations.service'
import NeighborhoodsService from '../../../services/neighborhoods.service'
import { useRouteParams } from '../../../navigation/params'
import { useStyles } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { NAV_SPACE, cardShadow, radius } from '../../../theme/layout'
import { errorMessage } from '../../../utils/errors'
import { featuresToPolygons } from '../../../utils/geo'
import Button from '../../../components/Button'
import EmptyState from '../../../components/EmptyState'
import FilterChips from '../../../components/FilterChips'
import ListRow from '../../../components/ListRow'
import GeoMap from '../../../components/map/GeoMap'
import PageCard from '../../../components/PageCard'
import SearchInput from '../../../components/SearchInput'
import Spinner from '../../../components/Spinner'
import StatusPill from '../../../components/StatusPill'

/**
 * Asignar un barrio a una congregación:
 * 1. Se busca el barrio (GET /congregations/neighborhood_options/{id}); cada fila dice si ya es de esta congregación o
 *    en qué otras está.
 * 2. Se escoge "Todo el barrio" o "Parte del barrio". En "Parte" se ve el mapa del barrio (GET /neighborhoods/map/{id})
 *    y se tocan las manzanas para marcarlas. Atajo "Seleccionar por área": dos toques en el mapa marcan las esquinas de
 *    un rectángulo y se escogen todas las manzanas cuyo centro cae dentro. Las de otra congregación quedan bloqueadas.
 * 3. Guardar → POST /congregations/assign_neighborhood/{id} { neighborhood_id, mode, block_ids }. Un 422 de manzanas
 *    (otra congregación, manzanas en territorios) llega en errors.block_ids[0].
 */
const MODES = [
  { value: 'all', label: 'Todo el barrio', icon: 'home' },
  { value: 'partial', label: 'Parte del barrio', icon: 'grid' },
]

const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 36 + NAV_SPACE, gap: 12 },
  card: { backgroundColor: t.surface, borderRadius: radius.card, padding: 16, gap: 10, ...cardShadow },
  title: { fontFamily: font.montserratBold, fontSize: 16, color: t.textEmphasis },
  muted: { fontFamily: font.inter, fontSize: 13, color: t.textMuted },
  count: { fontFamily: font.montserratBold, fontSize: 14, color: t.navyText },
  row: { flexDirection: 'row', gap: 10 },
  error: { fontFamily: font.inter, fontSize: 13, color: t.dangerDark, backgroundColor: t.dangerSoft, borderRadius: radius.sm, padding: 10 },
})

const inside = (point, a, b) =>
  point &&
  point.latitude >= Math.min(a.latitude, b.latitude) &&
  point.latitude <= Math.max(a.latitude, b.latitude) &&
  point.longitude >= Math.min(a.longitude, b.longitude) &&
  point.longitude <= Math.max(a.longitude, b.longitude)

const AssignNeighborhood = () => {
  const { id, name } = useRouteParams(['id'])
  usePageAction('Asignar barrio')
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()
  const styles = useStyles(makeStyles)
  const congregationId = Number(id)

  const [search, setSearch] = useState('')
  const [options, setOptions] = useState([])
  const [loadingOptions, setLoadingOptions] = useState(true)
  const [hood, setHood] = useState(null) // opción escogida
  const [mode, setMode] = useState('all')
  const [map, setMap] = useState(null) // { neighborhood, blocks }
  const [owners, setOwners] = useState({}) // block_id → congregation_id
  const [loadingMap, setLoadingMap] = useState(false)
  const [selected, setSelected] = useState(() => new Set())
  const [area, setArea] = useState(null) // null | [] | [esquina A]
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true
    CongregationsService.neighborhoodOptions(id, search ? { search } : undefined)
      .then((response) => active && setOptions(response.data ?? []))
      .catch((e) => active && toast.error(errorMessage(e, 'No se pudieron cargar los barrios')))
      .finally(() => active && setLoadingOptions(false))
    return () => {
      active = false
    }
  }, [id, search, toast])

  // Al escoger un barrio: su mapa y de quién es cada manzana (para marcar las de esta congregación y bloquear las de otras)
  const pick = useCallback(
    async (option) => {
      setHood(option)
      setError(null)
      setArea(null)
      setMap(null)
      setLoadingMap(true)
      try {
        const [mapResponse, blocksResponse] = await Promise.all([
          NeighborhoodsService.map(option.id),
          get('/blocks/all', { neighborhood_id: option.id, per_page: 5000, column: 'code', dir: 'asc' }).catch(() => null),
        ])
        const byBlock = {}
        ;(blocksResponse?.data?.blocks ?? []).forEach((block) => {
          byBlock[block.id] = block.congregation_id ?? null
        })
        const mine = Object.keys(byBlock).filter((blockId) => byBlock[blockId] === congregationId).map(Number)
        const others = Object.values(byBlock).some((owner) => owner && owner !== congregationId)
        setMap(mapResponse.data)
        setOwners(byBlock)
        setSelected(new Set(mine))
        // Si ya tenía una parte del barrio (o hay manzanas de otra congregación), arranca en "Parte del barrio"
        setMode(others || (option.assigned && mine.length && mine.length < Object.keys(byBlock).length) ? 'partial' : 'all')
      } catch (e) {
        toast.error(errorMessage(e, 'No se pudo cargar el mapa del barrio'))
      } finally {
        setLoadingMap(false)
      }
    },
    [congregationId, toast],
  )

  const lockedId = useCallback((blockId) => {
    const owner = owners[blockId]
    return !!owner && owner !== congregationId
  }, [owners, congregationId])

  const polygons = useMemo(
    () =>
      featuresToPolygons(map?.blocks, (feature) => feature.properties?.code).map((polygon) => {
        if (lockedId(polygon.id)) return { ...polygon, locked: true, color: '#94a3b8', fillAlpha: '55', strokeWidth: 1 }
        if (selected.has(polygon.id)) return { ...polygon, tone: 'picked' }
        return { ...polygon, tone: 'free' }
      }),
    [map, selected, lockedId],
  )
  const selectable = polygons.filter((polygon) => !polygon.locked)
  const selectableIds = Array.from(new Set(selectable.map((polygon) => polygon.id)))
  const lockedCount = new Set(polygons.filter((polygon) => polygon.locked).map((polygon) => polygon.id)).size

  const toggleBlock = (polygon) => {
    if (polygon.locked) return toast.info(`${polygon.props.code}: pertenece a otra congregación`)
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(polygon.id)) next.delete(polygon.id)
      else next.add(polygon.id)
      return next
    })
  }

  // Modo área: cada toque (en el fondo o sobre una manzana) es una esquina; con la segunda se escogen las de dentro
  const areaPoint = (point) => {
    if (!point) return
    if (!area?.length) {
      setArea([point])
      toast.info('Ahora toca la esquina opuesta del área')
      return
    }
    const [a] = area
    const ids = selectable.filter((polygon) => inside(polygon.center, a, point)).map((polygon) => polygon.id)
    setSelected((current) => new Set([...current, ...ids]))
    setArea(null)
    toast.success(ids.length ? `Se marcaron ${new Set(ids).size} manzanas del área` : 'No hay manzanas libres en esa área')
  }

  const save = async () => {
    if (!hood || saving) return
    setError(null)
    const blockIds = Array.from(selected).filter((blockId) => !lockedId(blockId))
    if (mode === 'partial' && !blockIds.length) return setError('Escoge al menos una manzana del barrio.')
    const ok = await confirm({
      icon: 'question',
      title: 'Asignar barrio',
      message: mode === 'all' ? `Se asignará a ${name ?? 'la congregación'} todo el barrio` : `Se asignarán ${blockIds.length} ${blockIds.length === 1 ? 'manzana' : 'manzanas'} del barrio`,
      emphasis: hood.name,
      question: '¿Deseas continuar?',
      confirmText: 'Sí, asignar',
      cancelText: 'Cancelar',
    })
    if (!ok) return toast.info('Acción cancelada')
    setSaving(true)
    try {
      const response = await CongregationsService.assignNeighborhood(id, { neighborhood_id: hood.id, mode, ...(mode === 'partial' ? { block_ids: blockIds } : {}) })
      toast.success(response.message ?? 'Barrio asignado')
      router.back()
    } catch (e) {
      const message = [].concat(e?.errors?.block_ids ?? [])[0] ?? errorMessage(e, 'No se pudo asignar el barrio')
      setError(message)
      toast.error(message)
      setSaving(false)
    }
  }

  if (!hood) {
    return (
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {name ? <Text style={styles.muted}>Congregación: {name}</Text> : null}
        <SearchInput
          placeholder="Buscar barrio..."
          onSearch={(text) => {
            if (text === search) return
            setLoadingOptions(true)
            setSearch(text)
          }}
        />
        {loadingOptions ? (
          <Spinner screen />
        ) : options.length === 0 ? (
          <EmptyState icon="home" title="Sin barrios" text={search ? 'No hay barrios con ese nombre.' : 'No hay barrios para asignar. Créalos primero en Administración › Barrios.'} />
        ) : (
          <View style={{ gap: 10 }}>
            {options.map((option) => {
              const others = (option.congregations ?? []).filter((congregation) => !(option.assigned && congregation === name))
              return (
                <ListRow
                  key={option.id}
                  icon="home"
                  index={option.id}
                  title={option.name}
                  subtitle={[option.city, `${option.blocks_count ?? 0} manzanas`, others.length ? `En: ${others.join(', ')}` : null].filter(Boolean).join(' · ')}
                  right={option.assigned ? <StatusPill label="Ya asignado" tone="success" /> : others.length ? <StatusPill label="Compartido" tone="warning" /> : <StatusPill label="Libre" tone="gray" />}
                  onPress={() => pick(option)}
                />
              )
            })}
          </View>
        )}
      </ScrollView>
    )
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <View style={styles.card}>
        <Text style={styles.title}>{hood.name}</Text>
        <Text style={styles.muted}>{[hood.city, `${hood.blocks_count ?? 0} manzanas`, (hood.congregations ?? []).length ? `En: ${hood.congregations.join(', ')}` : 'Sin congregación'].filter(Boolean).join(' · ')}</Text>
        <Button variant="ghost" size="sm" icon="arrow-left" title="Escoger otro barrio" onPress={() => setHood(null)} />
      </View>

      <FilterChips options={MODES} value={mode} onChange={(value) => { setMode(value); setError(null) }} />

      {loadingMap ? (
        <Spinner screen />
      ) : mode === 'all' ? (
        <View style={styles.card}>
          <Text style={styles.muted}>
            Todas las manzanas libres del barrio pasan a esta congregación{lockedCount ? ` (las ${lockedCount} de otra congregación se respetan)` : ''}. Las manzanas nuevas del barrio también quedarán asignadas.
          </Text>
        </View>
      ) : (
        <PageCard title="Escoge las manzanas" aside={<Text style={styles.count}>{selected.size} {selected.size === 1 ? 'manzana escogida' : 'manzanas escogidas'}</Text>}>
          <View style={{ gap: 10 }}>
            {polygons.length === 0 ? (
              <Text style={styles.muted}>Este barrio todavía no tiene manzanas con mapa. Tráelas desde el detalle del barrio o asigna todo el barrio.</Text>
            ) : (
              <>
                <Text style={styles.muted}>
                  {area ? (area.length ? 'Toca la esquina opuesta del área.' : 'Toca una esquina del área en el mapa.') : 'Toca una manzana para marcarla o desmarcarla.'}
                  {lockedCount ? ` En gris, ${lockedCount} de otra congregación.` : ''}
                </Text>
                <GeoMap
                  polygons={polygons}
                  selectedIds={Array.from(selected)}
                  onPolygonPress={(polygon) => (area ? areaPoint(polygon.center) : toggleBlock(polygon))}
                  onMapPress={area ? areaPoint : undefined}
                  markers={area?.length ? [{ id: 'corner', latitude: area[0].latitude, longitude: area[0].longitude }] : []}
                  height={400}
                  mapTypeToggle
                />
                <Button variant={area ? 'primary' : 'light'} icon="crop" title={area ? 'Cancelar selección por área' : 'Seleccionar por área'} onPress={() => setArea(area ? null : [])} />
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Button variant="light" size="sm" icon="check-square" title="Todas" onPress={() => setSelected(new Set(selectableIds))} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button variant="light" size="sm" icon="square" title="Ninguna" onPress={() => setSelected(new Set())} />
                  </View>
                </View>
              </>
            )}
          </View>
        </PageCard>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button variant="save" icon="save" title="Guardar asignación" loading={saving} disabled={loadingMap} onPress={save} />
    </ScrollView>
  )
}

export default AssignNeighborhood
