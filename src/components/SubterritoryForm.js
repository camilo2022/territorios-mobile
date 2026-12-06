import { useEffect, useMemo, useState } from 'react'
import { Text, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import { useAuth } from '../context/AuthContext'
import { useConfirm } from '../context/ConfirmContext'
import { useToast } from '../context/ToastContext'
import { usePageAction } from '../context/ChromeContext'
import BlocksService from '../services/blocks.service'
import TerritoriesService from '../services/territories.service'
import { useDirty } from '../hooks/useDiscardGuard'
import { useStyles } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { cardShadow, radius } from '../theme/layout'
import { errorMessage } from '../utils/errors'
import { DEFAULT_TERRITORY_COLOR, LOCKED_FALLBACK_COLOR, featuresToPolygons } from '../utils/geo'
import Button from './Button'
import CitySearch from './CitySearch'
import ColorField from './ColorField'
import CongregationPicker from './CongregationPicker'
import ErrorState from './ErrorState'
import FormScreen, { FormFooter, FormScroll } from './FormScreen'
import { InputField } from './forms'
import GeoMap from './map/GeoMap'
import useMapScrollLock from './map/useMapScrollLock'
import Spinner from './Spinner'
import StatusPill from './StatusPill'

/**
 * Nuevo territorio (tarjeta de predicación) / editar un territorio. Las manzanas salen del mapa de la congregación
 * (GET /blocks/map?congregation_id=X): las libres se escogen al tocarlas (borde azul + check), máximo 5, y las que ya están
 * en otro territorio quedan BLOQUEADAS, pintadas con el color de ese territorio (al tocarlas avisa en cuál están).
 * La congregación llega por parámetro (detalle de congregación) o es la activa; la administración global o quien tiene
 * varias la escoge arriba. Guarda con POST /territories/store o PUT /territories/update/{id}:
 * `{ congregation_id (solo al crear), number, name, color, notes, block_ids }`.
 */
const MAX_BLOCKS = 5

const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, gap: 12 },
  card: { backgroundColor: t.surface, borderRadius: radius.card, padding: 16, ...cardShadow },
  title: { fontFamily: font.montserratBold, fontSize: 15, color: t.textEmphasis },
  label: { fontFamily: font.interSemi, fontSize: 12, color: t.textMuted, marginBottom: 8 },
  hint: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  bar: { alignItems: 'center', paddingBottom: 8 },
  barText: { fontFamily: font.montserratBold, fontSize: 13, color: t.blue },
  barFull: { color: t.warningDark },
  error: { fontFamily: font.inter, fontSize: 13, color: t.dangerDark, backgroundColor: t.dangerSoft, borderRadius: radius.sm, padding: 10 },
})

const SubterritoryForm = ({ id, congregationId: presetCongregation }) => {
  const editing = id !== undefined && id !== null
  usePageAction(editing ? 'Editar territorio' : 'Nuevo territorio')
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()
  const styles = useStyles(makeStyles)
  const lock = useMapScrollLock()
  const { activeCongregationId, chooseCongregation } = useAuth()
  const { height: screenHeight } = useWindowDimensions()
  const [values, setValues] = useState({ number: '', name: '', color: DEFAULT_TERRITORY_COLOR, notes: '' })
  const [territoryCongregation, setTerritoryCongregation] = useState(null) // al editar: la del territorio
  const [selected, setSelected] = useState([])
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [loading, setLoading] = useState(editing)
  const [loadError, setLoadError] = useState(null)
  const [catalog, setCatalog] = useState({ key: null, data: null })
  const [focus, setFocus] = useState(null)
  const [saving, setSaving] = useState(false)
  const dirty = useDirty({ values, selected }, !loading)

  // Abierto desde una congregación: esa queda como la activa (así el selector la muestra escogida)
  useEffect(() => {
    if (!editing && presetCongregation && Number(presetCongregation) !== activeCongregationId) chooseCongregation(Number(presetCongregation))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const congregationId = editing ? territoryCongregation : (activeCongregationId ?? (presetCongregation ? Number(presetCongregation) : null))

  // Editar: carga el territorio y sus manzanas actuales
  useEffect(() => {
    if (!editing) return
    let active = true
    TerritoriesService.find(id)
      .then((response) => {
        if (!active) return
        const t = response.data
        setValues({ number: t.number ?? '', name: t.name ?? '', color: t.color ?? DEFAULT_TERRITORY_COLOR, notes: t.notes ?? '' })
        setTerritoryCongregation(t.congregation_id ?? t.congregation?.id ?? null)
        setSelected((t.blocks ?? []).map((block) => block.id))
      })
      .catch((e) => active && setLoadError(errorMessage(e, 'No se pudo cargar el territorio')))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [id, editing])

  // Manzanas de la congregación (con su territorio, si ya están en uno)
  const catalogKey = congregationId ? String(congregationId) : null
  useEffect(() => {
    if (!catalogKey) return
    let active = true
    BlocksService.map({ congregation_id: catalogKey })
      .then((response) => active && setCatalog({ key: catalogKey, data: response.data }))
      .catch((e) => active && setCatalog({ key: catalogKey, data: null, error: errorMessage(e, 'No se pudieron cargar las manzanas') }))
    return () => {
      active = false
    }
  }, [catalogKey])
  const mapLoading = !!catalogKey && catalog.key !== catalogKey
  const collection = catalog.key === catalogKey ? catalog.data : null

  const polygons = useMemo(() => {
    const picked = new Set(selected.map(String))
    return featuresToPolygons(collection, (feature) => feature.properties?.code).map((polygon) => {
      const p = polygon.props
      const locked = p.assigned && String(p.territory_id) !== String(id ?? '')
      if (locked) return { ...polygon, color: p.territory_color ?? LOCKED_FALLBACK_COLOR, fillAlpha: '24', strokeWidth: 1.5, locked: true }
      return { ...polygon, tone: picked.has(String(p.id)) ? 'picked' : 'free' }
    })
  }, [collection, selected, id])

  // Encuadre inicial: donde están las manzanas que importan (las escogidas al editar o la mayoría de las libres), con
  // zoom de barrio; si la congregación tiene barrios lejanos (Puerto Santander) no se abre el mapa a 50 km
  const autoFocus = useMemo(() => {
    const pool = (selected.length ? polygons.filter((p) => selected.map(String).includes(String(p.props?.id))) : polygons.filter((p) => !p.locked))
      .map((p) => p.props?.center).filter((c) => c?.[0] != null)
    if (!pool.length) return null
    const median = (values) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)]
    return { latitude: median(pool.map((c) => Number(c[0]))), longitude: median(pool.map((c) => Number(c[1]))), delta: 0.008 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection])

  const free = polygons.filter((polygon) => !polygon.locked && polygon.showLabel).length
  const locked = polygons.filter((polygon) => polygon.locked && polygon.showLabel).length

  const onPolygonPress = (polygon) => {
    const p = polygon.props
    if (polygon.locked) return toast.warning(`La manzana ${p.code} ya está en ${p.territory_number}${p.territory_name ? ` · ${p.territory_name}` : ''}`)
    const blockId = p.id
    if (!selected.includes(blockId) && selected.length >= MAX_BLOCKS) return toast.warning(`Un territorio puede tener máximo ${MAX_BLOCKS} manzanas. Quita una para elegir ${p.code}.`)
    setErrors((current) => ({ ...current, block_ids: undefined }))
    setSelected((current) => (current.includes(blockId) ? current.filter((item) => item !== blockId) : [...current, blockId]))
  }

  const set = (patch) => {
    setValues((current) => ({ ...current, ...patch }))
    setErrors((current) => {
      const next = { ...current }
      Object.keys(patch).forEach((key) => delete next[key])
      return next
    })
  }

  const save = async () => {
    if (saving) return
    const missing = {}
    if (!congregationId) missing.congregation_id = ['Escoge la congregación.']
    if (!String(values.number).trim()) missing.number = ['El número es obligatorio.']
    if (!String(values.name).trim()) missing.name = ['El nombre es obligatorio.']
    if (!selected.length) missing.block_ids = ['Elige al menos una manzana en el mapa.']
    if (Object.keys(missing).length) {
      setErrors(missing)
      return toast.error(missing.block_ids && Object.keys(missing).length === 1 ? missing.block_ids[0] : 'Completa los campos obligatorios.')
    }
    const ok = await confirm({ icon: 'question', title: editing ? 'Editar territorio' : 'Crear territorio', message: `Se guardará con ${selected.length} ${selected.length === 1 ? 'manzana' : 'manzanas'}.`, question: '¿Deseas continuar?', confirmText: editing ? 'Sí, actualizar' : 'Sí, crear', cancelText: 'Cancelar' })
    if (!ok) return
    setSaving(true)
    setFormError(null)
    try {
      const payload = { number: String(values.number).trim(), name: String(values.name).trim(), color: values.color, notes: values.notes.trim() || null, block_ids: selected }
      if (!editing) payload.congregation_id = Number(congregationId)
      const response = await (editing ? TerritoriesService.update(id, payload) : TerritoriesService.store(payload))
      toast.success(response.message ?? 'Guardado')
      router.back()
    } catch (e) {
      setSaving(false)
      if (e?.errors) setErrors(e.errors)
      const message = e?.errors?.block_ids?.[0] ?? errorMessage(e)
      setFormError(message)
      toast.error(message)
    }
  }

  if (loading) return <Spinner screen />
  if (loadError) return <ErrorState error={loadError} onRetry={() => router.back()} />

  const blockError = errors.block_ids?.[0]
  const full = selected.length >= MAX_BLOCKS

  return (
    <FormScreen dirty={dirty && !saving}>
      <FormScroll contentContainerStyle={styles.scroll} scrollEnabled={lock.scrollEnabled}>
        {!editing ? (
          <CongregationPicker
            onChange={() => {
              setSelected([])
              setFocus(null)
            }}
          />
        ) : null}
        {errors.congregation_id ? <Text style={styles.error}>{errors.congregation_id[0]}</Text> : null}

        {congregationId ? (
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.title}>Elige las manzanas</Text>
              <StatusPill label={`${free} libres · ${locked} ocupadas`} tone="gray" dot={false} />
            </View>
            <CitySearch onSelect={setFocus} />
            <View style={{ height: 10 }} />
            {mapLoading ? (
              <Spinner />
            ) : catalog.error ? (
              <Text style={styles.error}>{catalog.error}</Text>
            ) : polygons.length === 0 ? (
              <Text style={styles.hint}>Esta congregación todavía no tiene manzanas con mapa. Asígnale barrios y carga sus manzanas desde el detalle del barrio.</Text>
            ) : (
              <GeoMap
                polygons={polygons}
                selectedIds={selected}
                onPolygonPress={onPolygonPress}
                focus={focus ?? autoFocus}
                height={Math.max(380, Math.round(screenHeight * 0.6))}
                mapTypeToggle
                locate
                onTouchChange={lock.onTouchChange}
                attribution={polygons.some((polygon) => polygon.props?.source === 'osm')}
              />
            )}
            {blockError ? <Text style={[styles.error, { marginTop: 8 }]}>{blockError}</Text> : null}
            <Text style={[styles.hint, { marginTop: 8 }]}>
              Toca las manzanas libres (gris) para elegirlas, hasta {MAX_BLOCKS} y contiguas: se marcan en azul con check. Las que ya están en otro territorio llevan su color y están bloqueadas. Acércate para ver el código de cada manzana.
            </Text>
          </View>
        ) : (
          <Text style={styles.hint}>Escoge primero la congregación para ver sus manzanas en el mapa.</Text>
        )}

        <View style={styles.card}>
          <InputField icon="hash" label="Número" required value={values.number} onChangeText={(text) => set({ number: text })} errors={errors.number} maxLength={20} placeholder="T-15" />
          <InputField icon="type" label="Nombre" required value={values.name} onChangeText={(text) => set({ name: text })} errors={errors.name} maxLength={100} />
          <ColorField value={values.color} onChange={(color) => set({ color })} />
          <InputField icon="file-text" label="Notas" value={values.notes} onChangeText={(text) => set({ notes: text })} errors={errors.notes} multiline maxLength={1000} placeholder="Notas del territorio (opcional)" autoCapitalize="sentences" />
        </View>
        {formError && formError !== blockError ? <Text style={styles.error}>{formError}</Text> : null}
      </FormScroll>
      <FormFooter>
        <View style={styles.bar}>
          <Text style={[styles.barText, full && styles.barFull]}>
            {selected.length}/{MAX_BLOCKS} manzanas
          </Text>
        </View>
        <Button variant="save" icon="save" title={editing ? 'Guardar cambios' : 'Crear territorio'} loading={saving} onPress={save} />
      </FormFooter>
    </FormScreen>
  )
}

export default SubterritoryForm
