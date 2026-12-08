import { useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import Feather from '@expo/vector-icons/Feather'
import { useAuth } from '../../../context/AuthContext'
import { useOffline } from '../../../context/OfflineContext'
import { useToast } from '../../../context/ToastContext'
import { usePageAction } from '../../../context/ChromeContext'
import BlocksService from '../../../services/blocks.service'
import OutingsService from '../../../services/outings.service'
import TerritoriesService from '../../../services/territories.service'
import { useDirty } from '../../../hooks/useDiscardGuard'
import useLoad from '../../../hooks/useLoad'
import { useRouteParams } from '../../../navigation/params'
import { useStyles, useTheme } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { cardShadow, radius } from '../../../theme/layout'
import { formatLongDate, formatShortDate, today } from '../../../utils/dates'
import { featuresToPolygons } from '../../../utils/geo'
import { uuid } from '../../../utils/uuid'
import Button from '../../../components/Button'
import ErrorState from '../../../components/ErrorState'
import FormScreen, { FormFooter, FormScroll } from '../../../components/FormScreen'
import { DateField, InputField } from '../../../components/forms'
import GeoMap from '../../../components/map/GeoMap'
import MapLegend from '../../../components/map/MapLegend'
import useMapScrollLock from '../../../components/map/useMapScrollLock'
import PageCard from '../../../components/PageCard'
import PressableScale from '../../../components/PressableScale'
import ProgressBar from '../../../components/ProgressBar'
import Spinner from '../../../components/Spinner'
import StatusPill from '../../../components/StatusPill'
import { CYCLE_STATUS } from '../../../components/BlockSheet'

/**
 * REGISTRAR PREDICACIÓN (pantalla clave). Se abre desde una salida (`outingId`) o desde un territorio (`territoryId`).
 *
 *  1. Fecha real y "¿Se completó el territorio?" Sí / No.
 *  2. Si es No: el mapa del territorio donde se TOCAN las manzanas trabajadas (borde azul + check); también se pueden
 *     elegir por lista. Cada manzana elegida lleva Completa / Parcial y una nota.
 *  3. Observaciones, participantes y duración (opcionales) y el avance estimado.
 *
 * Envía POST /outings/record/{id} (con salida) o POST /records/store (suelto) con un `client_uuid` generado aquí UNA vez:
 * si no hay conexión el registro queda en la cola local (offline/queue.js) y se reenvía solo, sin duplicarse.
 * Lo que se necesita para trabajar sin internet (salida, territorio, manzanas y mapa) sale de la caché de lecturas.
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, gap: 14 },
  card: { backgroundColor: t.surface, borderRadius: radius.card, padding: 16, ...cardShadow },
  title: { fontFamily: font.montserratBold, fontSize: 17, color: t.textEmphasis },
  sub: { fontFamily: font.inter, fontSize: 13, color: t.textMuted, marginTop: 2 },
  question: { fontFamily: font.poppinsSemi, fontSize: 14, color: t.gray800, marginBottom: 8 },
  toggle: { flexDirection: 'row', gap: 10 },
  option: { flex: 1, minHeight: 48, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, backgroundColor: t.surfaceAlt, borderWidth: 1.5, borderColor: t.border },
  optionOn: { backgroundColor: t.blue, borderColor: t.blue },
  optionText: { fontFamily: font.poppinsSemi, fontSize: 15, color: t.gray700 },
  optionTextOn: { color: t.onBrand },
  hint: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  notice: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: t.infoSoft, borderRadius: radius.input, padding: 12 },
  noticeText: { flex: 1, fontFamily: font.inter, fontSize: 13, color: t.text },
  alert: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: t.dangerSoft, borderRadius: radius.input, padding: 12 },
  alertText: { flex: 1, fontFamily: font.inter, fontSize: 13, color: t.dangerDark },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sel: { gap: 8, paddingVertical: 12, borderTopWidth: 1, borderTopColor: t.border },
  selHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  selCode: { fontFamily: font.montserratBold, fontSize: 15, color: t.textEmphasis },
  selSeg: { flexDirection: 'row', gap: 8, flex: 1, justifyContent: 'flex-end' },
  seg: { paddingHorizontal: 12, minHeight: 36, borderRadius: radius.chip, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surfaceAlt, borderWidth: 1, borderColor: t.border },
  segOn: { backgroundColor: t.tabActiveBg, borderColor: t.blue },
  segGreen: { backgroundColor: t.successSoft, borderColor: t.success },
  segYellow: { backgroundColor: t.warningSoft, borderColor: t.warning },
  segRed: { backgroundColor: t.dangerSoft, borderColor: t.danger },
  segText: { fontFamily: font.poppinsSemi, fontSize: 12, color: t.gray600 },
  segTextOn: { color: t.blue },
  remove: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 6, borderTopWidth: 1, borderTopColor: t.border },
  check: { width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: t.gray400, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: t.blue, borderColor: t.blue },
  listCode: { fontFamily: font.montserratBold, fontSize: 14, color: t.textEmphasis },
  listSub: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  row2: { flexDirection: 'row', gap: 10 },
  footerEstimate: { fontFamily: font.inter, fontSize: 12, color: t.textMuted, textAlign: 'center', marginBottom: 6 },
})

// Cuánto vale una manzana parcial en el avance (parámetro `partial_block_weight` del backend; 0,5 por defecto)
const PARTIAL_WEIGHT = 0.5

const YesNo = ({ value, onChange, styles }) => (
  <View style={styles.toggle}>
    {[
      { label: 'Sí', on: true, icon: 'check' },
      { label: 'No', on: false, icon: 'x' },
    ].map((option) => {
      const active = value === option.on
      return (
        <PressableScale key={option.label} scaleTo={0.96} style={[styles.option, active && styles.optionOn]} onPress={() => onChange(option.on)} accessibilityRole="button" accessibilityState={{ selected: active }}>
          <Text style={[styles.optionText, active && styles.optionTextOn]}>{option.label}</Text>
        </PressableScale>
      )
    })}
  </View>
)

const RecordFormContent = ({ outingId, territoryId, outing, territory, blocks, polygons, host, fromCache }) => {
  const router = useRouter()
  const toast = useToast()
  const { submit } = useOffline()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const lock = useMapScrollLock()
  const [clientUuid] = useState(() => uuid())
  const [values, setValues] = useState({ performed_on: today(), completed: false, not_preached: false, participants: '', duration_minutes: '', observations: '' })
  const [selected, setSelected] = useState({}) // { [block_id]: { status, note } }
  const [errors, setErrors] = useState({})
  const [alert, setAlert] = useState(null)
  const [saving, setSaving] = useState(false)
  const dirty = useDirty({ values, selected })

  const set = (patch) => {
    setValues((current) => ({ ...current, ...patch }))
    setErrors((current) => {
      const next = { ...current }
      Object.keys(patch).forEach((key) => delete next[key])
      return next
    })
    setAlert(null)
  }

  const toggleBlock = (id) => {
    setAlert(null)
    setSelected((current) => {
      const next = { ...current }
      if (next[id]) delete next[id]
      else next[id] = { status: 'complete', note: '' }
      return next
    })
  }
  const patchBlock = (id, patch) => setSelected((current) => ({ ...current, [id]: { ...current[id], ...patch } }))

  const planned = outing?.blocks ?? []
  const selectedIds = Object.keys(selected).map(Number)
  const byId = useMemo(() => Object.fromEntries(blocks.map((block) => [block.id, block])), [blocks])
  const selectedList = selectedIds.map((id) => byId[id]).filter(Boolean).sort((a, b) => String(a.code).localeCompare(String(b.code), undefined, { numeric: true }))
  const markers = useMemo(() => (host?.latitude != null ? [{ id: 'meeting', latitude: Number(host.latitude), longitude: Number(host.longitude) }] : []), [host])

  // Avance estimado: lo que ya estaba en el ciclo abierto + lo que se marca ahora (la manzana toma su mejor estado)
  const estimate = useMemo(() => {
    if (values.completed) return 100
    if (!blocks.length) return territory.progress ?? 0
    const total = blocks.length
    const score = blocks.reduce((sum, block) => {
      const now = selected[block.id]?.status
      const before = block.cycle_status
      const best = now === 'complete' || before === 'complete' ? 'complete' : now === 'partial' || before === 'partial' ? 'partial' : 'pending'
      return sum + (best === 'complete' ? 1 : best === 'partial' ? PARTIAL_WEIGHT : 0)
    }, 0)
    return Math.round((score / total) * 100)
  }, [values.completed, blocks, selected, territory.progress])

  const save = async () => {
    if (saving) return
    if (!values.performed_on) return setErrors({ performed_on: ['La fecha es obligatoria.'] })
    // Verde = completa, amarillo = parcial, rojo = no se hizo (igual que sin marcar: no se envía)
    const worked = selectedIds.filter((id) => selected[id].status !== 'none')
    if (!values.completed && !values.not_preached && worked.length === 0) {
      setAlert('Marca al menos una manzana trabajada (verde o amarillo), indica que el territorio se completó o que no se predicó.')
      toast.error('Marca al menos una manzana trabajada.')
      return
    }
    const payload = {
      client_uuid: clientUuid,
      performed_on: values.performed_on,
      completed: values.completed,
      observations: values.observations.trim() || null,
      participants: values.participants ? Number(values.participants) : null,
      duration_minutes: values.duration_minutes ? Number(values.duration_minutes) : null,
    }
    // El backend exige manzanas salvo que se marque que no se predicó (TerritoryService::record)
    if (values.not_preached && !values.completed) payload.not_preached = true
    if (!values.completed && !values.not_preached) payload.blocks = worked.map((id) => ({ block_id: id, status: selected[id].status, note: selected[id].note.trim() || null }))
    if (!outingId) payload.territory_id = territory.id

    setSaving(true)
    setAlert(null)
    try {
      const result = await submit({
        id: clientUuid,
        outingId: outingId ?? null,
        label: `${territory.number} · ${formatShortDate(values.performed_on)}`,
        payload,
      })
      if (result.queued) toast.warning('Sin conexión: el registro se guardó en el teléfono y se enviará solo cuando haya señal.')
      else toast.success(result.response?.message ?? 'Registro guardado')
      router.back()
    } catch (error) {
      setSaving(false)
      const first = error?.errors ? Object.values(error.errors).flat()[0] : null
      if (error?.errors) setErrors(error.errors)
      const message = first ?? error?.error?.message ?? error?.message ?? 'No se pudo guardar el registro'
      setAlert(message)
      toast.error(message)
    }
  }

  const title = outing ? `Salida ${formatLongDate(outing.scheduled_at)}` : 'Registro sin salida programada'

  return (
    <FormScreen dirty={dirty && !saving}>
      <FormScroll contentContainerStyle={styles.scroll} scrollEnabled={lock.scrollEnabled}>
        <View style={styles.card}>
          <Text style={styles.title}>
            {territory.number} · {territory.name}
          </Text>
          <Text style={styles.sub}>
            {title}
            {fromCache ? ' · datos guardados en el teléfono' : ''}
          </Text>
          <View style={{ height: 12 }} />
          <ProgressBar value={territory.progress} />
          <Text style={[styles.hint, { marginTop: 4 }]}>Avance actual del ciclo</Text>
        </View>

        {alert ? (
          <View style={styles.alert}>
            <Feather name="alert-circle" size={16} color={theme.dangerDark} />
            <Text style={styles.alertText}>{alert}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <DateField label="Fecha real de la salida" required value={values.performed_on} onChange={(next) => set({ performed_on: next })} errors={errors.performed_on} maximumDate={new Date()} />
          <Text style={styles.question}>¿Se completó el territorio?</Text>
          <YesNo value={values.completed} onChange={(next) => set({ completed: next, ...(next ? { not_preached: false } : {}) })} styles={styles} />
          {!values.completed ? (
            <PressableScale scaleTo={0.97} style={[styles.option, { marginTop: 10 }, values.not_preached && styles.segRed]} onPress={() => set({ not_preached: !values.not_preached })} accessibilityRole="checkbox" accessibilityState={{ checked: values.not_preached }}>
              <Feather name={values.not_preached ? 'check-square' : 'square'} size={18} color={values.not_preached ? theme.danger : theme.gray600} />
              <Text style={[styles.optionText, values.not_preached && { color: theme.dangerDark }]}>No se predicó en esta salida</Text>
            </PressableScale>
          ) : null}
          {values.completed ? (
            <View style={[styles.notice, { marginTop: 12 }]}>
              <Feather name="info" size={16} color={theme.blue} />
              <Text style={styles.noticeText}>Se marcarán todas las manzanas ({blocks.length}) como completas y se cerrará el ciclo del territorio.</Text>
            </View>
          ) : null}
        </View>

        {!values.completed && !values.not_preached ? (
          <>
            <PageCard title="Toca en el mapa las manzanas que se trabajaron">
              {polygons.length === 0 ? (
                <Text style={styles.hint}>Este territorio no tiene las manzanas dibujadas: elígelas de la lista de abajo.</Text>
              ) : (
                <View style={{ gap: 12 }}>
                  <GeoMap polygons={polygons} markers={markers} selectedIds={selectedIds} onPolygonPress={(polygon) => toggleBlock(polygon.id)} height={380} locate locationLabel={(polygon) => `Estás en la manzana ${polygon.props?.code} · ${territory.number}`} onTouchChange={lock.onTouchChange} />
                  <MapLegend hideFree attribution={polygons.some((polygon) => polygon.props?.source === 'osm')} />
                  {host ? <Text style={styles.hint}>El círculo rojo es la casa de {host.full_name}, punto de encuentro de la salida.</Text> : null}
                </View>
              )}
              {planned.length ? (
                <View style={{ marginTop: 12, gap: 8 }}>
                  <Text style={styles.hint}>Manzanas planeadas para esta salida:</Text>
                  <View style={styles.chips}>
                    {planned.map((block) => (
                      <StatusPill key={block.id} label={block.code} tone={selected[block.id] ? 'success' : 'info'} dot={false} />
                    ))}
                  </View>
                  <Button size="sm" variant="light" icon="check-square" title="Marcar las planeadas" onPress={() => setSelected((current) => ({ ...current, ...Object.fromEntries(planned.filter((block) => byId[block.id]).map((block) => [block.id, current[block.id] ?? { status: 'complete', note: '' }])) }))} />
                </View>
              ) : null}
            </PageCard>

            <PageCard title={`Manzanas marcadas (${selectedList.length})`}>
              {selectedList.length === 0 ? (
                <Text style={styles.hint}>Todavía no has marcado ninguna manzana. Verde = completa, amarillo = parcial, rojo = no se hizo; sin marcar = no se hizo.</Text>
              ) : (
                selectedList.map((block, index) => {
                  const item = selected[block.id]
                  return (
                    <View key={block.id} style={[styles.sel, index === 0 && { borderTopWidth: 0 }]}>
                      <View style={styles.selHead}>
                        <Text style={styles.selCode}>{block.code}</Text>
                        <View style={styles.selSeg}>
                          {[
                            ['complete', 'Completa', styles.segGreen],
                            ['partial', 'Parcial', styles.segYellow],
                            ['none', 'No se hizo', styles.segRed],
                          ].map(([status, label, tint]) => (
                            <PressableScale key={status} scaleTo={0.95} style={[styles.seg, item.status === status && tint]} onPress={() => patchBlock(block.id, { status })} accessibilityRole="button" accessibilityState={{ selected: item.status === status }}>
                              <Text style={[styles.segText, item.status === status && styles.segTextOn]}>{label}</Text>
                            </PressableScale>
                          ))}
                        </View>
                        <PressableScale scaleTo={0.9} style={styles.remove} onPress={() => toggleBlock(block.id)} accessibilityRole="button" accessibilityLabel={`Quitar ${block.code}`}>
                          <Feather name="x" size={18} color={theme.gray500} />
                        </PressableScale>
                      </View>
                      <InputField label="" value={item.note} onChangeText={(text) => patchBlock(block.id, { note: text })} placeholder={`Nota de ${block.code} (opcional)`} maxLength={255} />
                    </View>
                  )
                })
              )}
            </PageCard>

            <PageCard title="Elegir por lista">
              {blocks.length === 0 ? (
                <Text style={styles.hint}>Este territorio no tiene manzanas registradas.</Text>
              ) : (
                blocks.map((block, index) => {
                  const on = !!selected[block.id]
                  const status = CYCLE_STATUS[block.cycle_status] ?? CYCLE_STATUS.pending
                  return (
                    <PressableScale key={block.id} scaleTo={0.99} dim style={[styles.listRow, index === 0 && { borderTopWidth: 0 }]} onPress={() => toggleBlock(block.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                      <View style={[styles.check, on && styles.checkOn]}>{on ? <Feather name="check" size={15} color={theme.onBrand} /> : null}</View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.listCode}>{block.code}</Text>
                        {block.neighborhood ? <Text style={styles.listSub}>{block.neighborhood}</Text> : null}
                      </View>
                      <StatusPill label={status.label} tone={status.tone} />
                    </PressableScale>
                  )
                })
              )}
            </PageCard>
          </>
        ) : null}

        <View style={styles.card}>
          <InputField icon="file-text" label="Observaciones" value={values.observations} onChangeText={(text) => set({ observations: text })} errors={errors.observations} multiline maxLength={2000} placeholder="Casas que no se deben visitar, calles peligrosas, edificios con portería..." autoCapitalize="sentences" />
          <View style={styles.row2}>
            <View style={{ flex: 1 }}>
              <InputField icon="users" label="Participantes" value={values.participants} onChangeText={(text) => set({ participants: text.replace(/\D/g, '') })} errors={errors.participants} keyboardType="number-pad" maxLength={3} placeholder="Opcional" />
            </View>
            <View style={{ flex: 1 }}>
              <InputField icon="clock" label="Duración (min)" value={values.duration_minutes} onChangeText={(text) => set({ duration_minutes: text.replace(/\D/g, '') })} errors={errors.duration_minutes} keyboardType="number-pad" maxLength={4} placeholder="Opcional" />
            </View>
          </View>
        </View>
      </FormScroll>
      <FormFooter>
        <Text style={styles.footerEstimate}>Avance estimado tras este registro: {estimate}%</Text>
        <Button variant="save" icon="save" title={`Guardar registro · avance ${estimate} %`} loading={saving} onPress={save} />
      </FormFooter>
    </FormScreen>
  )
}

/** Carga salida, territorio y manzanas (con caché para el modo sin conexión) y monta el formulario. */
const RecordForm = () => {
  usePageAction('Registrar predicación')
  const params = useRouteParams()
  const { can } = useAuth()
  const outingId = params.outingId
  const territoryParam = params.territoryId
  const router = useRouter()

  const { data, loading, error, reload } = useLoad(
    async () => {
      const outing = outingId ? (await OutingsService.find(outingId)).data?.outing ?? null : null
      const territoryId = outing?.territory_id ?? territoryParam
      const map = await TerritoriesService.mapOne(territoryId)
      // Lista completa de manzanas (incluye las que no tienen polígono); si no hay permiso, solo las del mapa
      let list = null
      if (can('blocks.all')) list = await BlocksService.byTerritory(territoryId).catch(() => null)
      return { outing, map, list }
    },
    [outingId, territoryParam],
  )

  const prepared = useMemo(() => {
    if (!data) return null
    const features = data.map.data?.blocks?.features ?? []
    const polygons = featuresToPolygons(data.map.data?.blocks, (feature) => feature.properties?.code)
    const fromMap = features.map((feature) => ({ id: feature.properties.id, code: feature.properties.code, neighborhood: feature.properties.neighborhood, cycle_status: feature.properties.cycle_status }))
    const extra = (data.list?.data?.blocks ?? []).filter((block) => !fromMap.some((item) => item.id === block.id)).map((block) => ({ id: block.id, code: block.code, neighborhood: block.neighborhood?.name, cycle_status: block.cycle_status ?? 'pending' }))
    const blocks = [...fromMap, ...extra].sort((a, b) => String(a.code).localeCompare(String(b.code), undefined, { numeric: true }))
    return { polygons, blocks }
  }, [data])

  if (!outingId && !territoryParam) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ErrorState error="No se indicó la salida ni el territorio." onRetry={() => router.replace('/record')} />
      </View>
    )
  }
  if (loading) return <Spinner screen />
  if (error || !data) return <ErrorState error={error ?? 'No se pudo cargar el territorio'} onRetry={reload} />

  return (
    <RecordFormContent
      key={`${outingId ?? 't'}-${territoryParam ?? ''}`}
      outingId={outingId}
      outing={data.outing}
      territory={data.map.data.territory}
      blocks={prepared.blocks}
      polygons={prepared.polygons}
      host={data.outing?.host}
      fromCache={!!data.map.fromCache}
    />
  )
}

export default RecordForm
