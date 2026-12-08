import { useMemo, useState } from 'react'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import Feather from '@expo/vector-icons/Feather'
import { useAuth } from '../../../context/AuthContext'
import { useConfirm } from '../../../context/ConfirmContext'
import { useToast } from '../../../context/ToastContext'
import { usePageAction } from '../../../context/ChromeContext'
import TerritoriesService from '../../../services/territories.service'
import { downloadTerritoryPdf } from '../../../services/pdf.service'
import useLoad from '../../../hooks/useLoad'
import { open, useRouteParams } from '../../../navigation/params'
import { useStyles, useTheme } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { radius, NAV_SPACE } from '../../../theme/layout'
import { agoText, featuresToPolygons, STATUS_LABELS, STATUS_TONES } from '../../../utils/geo'
import { DAYS, formatDate, formatShortDate, formatTime, parseDate } from '../../../utils/dates'
import ActionSheet from '../../../components/ActionSheet'
import BlockSheet from '../../../components/BlockSheet'
import Button from '../../../components/Button'
import EmptyState from '../../../components/EmptyState'
import ErrorState from '../../../components/ErrorState'
import HeroCard, { HeroChip, HeroText } from '../../../components/HeroCard'
import GeoMap from '../../../components/map/GeoMap'
import MapLegend from '../../../components/map/MapLegend'
import useMapScrollLock from '../../../components/map/useMapScrollLock'
import PageCard from '../../../components/PageCard'
import ProgressBar from '../../../components/ProgressBar'
import Reveal from '../../../components/Reveal'
import Spinner from '../../../components/Spinner'
import StatusPill from '../../../components/StatusPill'

/**
 * Detalle de un territorio (tarjeta de predicación): barrio y congregación, avance, mapa de manzanas coloreadas (tocar
 * una abre su hoja; "Mi ubicación" dice en qué manzana estás), lista de manzanas, acciones según permisos (Registrar
 * predicación, Asignar a una salida —u ofrecer la salida en la que ya está—, Historial de cambios, Editar, PDF,
 * Desactivar) e historial de predicación (GET /territories/history/{id}).
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 36 + NAV_SPACE, gap: 16 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  swatch: { width: 14, height: 54, borderRadius: 7 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  actions: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  note: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  record: { backgroundColor: t.surfaceAlt, borderRadius: radius.input, padding: 12, gap: 6 },
  recordHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  recordTitle: { fontFamily: font.montserratBold, fontSize: 14, color: t.textEmphasis },
  recordText: { fontFamily: font.inter, fontSize: 13, color: t.text },
  recordMuted: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stack: { gap: 10 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.infoSoft, borderRadius: radius.input, padding: 12 },
  nextText: { flex: 1, fontFamily: font.interSemi, fontSize: 13, color: t.text },
  blockRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: t.border },
  blockCode: { fontFamily: font.montserratBold, fontSize: 14, color: t.textEmphasis },
  cycle: { fontFamily: font.inter, fontSize: 12, color: t.textMuted, marginBottom: 8 },
})

const TerritoryView = () => {
  const { id } = useRouteParams(['id'])
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { can } = useAuth()
  const [block, setBlock] = useState(null)
  const [menu, setMenu] = useState(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const lock = useMapScrollLock()

  const map = useLoad(id ? () => TerritoriesService.mapOne(id) : null, [id])
  const detail = useLoad(id && can('territories.find') ? () => TerritoriesService.find(id) : null, [id])
  const history = useLoad(id && can('territories.history') ? () => TerritoriesService.history(id) : null, [id])
  const info = detail.data?.data?.territory
  const territory = map.data?.data?.territory ? { ...map.data.data.territory, ...(info ? { neighborhood: info.neighborhood, congregation: info.congregation } : {}) } : null
  usePageAction(territory ? `Territorio ${territory.number}` : 'Territorio')

  const polygons = useMemo(() => featuresToPolygons(map.data?.data?.blocks), [map.data])
  const withoutGeometry = map.data?.data?.without_geometry ?? []
  const canRecord = can('records.store')

  const pickBlock = (polygon) => setBlock(polygon.props)

  const downloadPdf = async () => {
    setPdfBusy(true)
    try {
      await downloadTerritoryPdf(territory)
    } catch (error) {
      toast.error(error?.error?.message ?? 'No se pudo descargar el PDF')
    } finally {
      setPdfBusy(false)
    }
  }

  const toggleActive = async () => {
    const trashed = !!territory.deleted_at
    const ok = await confirm({
      icon: 'warning',
      title: `${trashed ? 'Activar' : 'Desactivar'} territorio`,
      message: `Estás a punto de ${trashed ? 'activar' : 'desactivar'}`,
      emphasis: `${territory.number} · ${territory.name}`,
      question: '¿Deseas continuar?',
      confirmText: trashed ? 'Sí, activar' : 'Sí, desactivar',
      cancelText: 'No, cancelar',
      danger: !trashed,
    })
    if (!ok) return
    try {
      const response = await (trashed ? TerritoriesService.restore(territory.id) : TerritoriesService.remove(territory.id))
      toast.success(response.message ?? 'Listo')
      if (trashed) map.reload()
      else router.back()
    } catch (error) {
      toast.error(error?.error?.message ?? 'No se pudo completar la acción')
    }
  }

  if (map.loading) return <Spinner screen />
  if (map.error && !territory) return <ErrorState error={map.error} onRetry={map.reload} />

  const nextOuting = info?.next_outing
  const nextDate = nextOuting ? parseDate(nextOuting.scheduled_at) : null
  const nextText = nextDate ? `Ya está en la salida del ${DAYS[nextDate.getDay()]} ${formatShortDate(nextDate)} · ${formatTime(nextDate)}${nextOuting.captain?.full_name ? ` · ${nextOuting.captain.full_name}` : ''}` : null
  const assignOuting = () => open(router, '/outings/form', { territory_id: territory.id })
  const place = [territory.neighborhood?.name ? `Barrio ${territory.neighborhood.name}` : null, territory.congregation?.name].filter(Boolean).join(' · ')
  const blockList = (info?.blocks ?? []).slice().sort((a, b) => String(a.code).localeCompare(String(b.code), undefined, { numeric: true }))

  const menuActions = [
    can('territories.update') && { label: 'Editar territorio', icon: 'edit-2', onPress: () => open(router, '/territories/edit', { id: territory.id }) },
    can('reports.pdf') && { label: 'Descargar tarjeta PDF', icon: 'file-text', onPress: downloadPdf },
    can('territories.delete') && !territory.deleted_at && { label: 'Desactivar territorio', icon: 'slash', danger: true, onPress: toggleActive },
    can('territories.restore') && territory.deleted_at && { label: 'Activar territorio', icon: 'rotate-ccw', success: true, onPress: toggleActive },
  ].filter(Boolean)

  return (
    <ScrollView contentContainerStyle={styles.scroll} scrollEnabled={lock.scrollEnabled} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={map.refreshing} onRefresh={() => { map.refresh(); detail.reload(); history.reload() }} tintColor={theme.blue} colors={[theme.blue]} />}>
      <Reveal distance={16}>
        <HeroCard>
          <View style={styles.heroTop}>
            <View style={[styles.swatch, { backgroundColor: territory.color }]} />
            <View style={{ flex: 1 }}>
              <HeroText variant="kicker" numberOfLines={2}>{place || 'Territorio'}</HeroText>
              <HeroText variant="title" numberOfLines={2}>
                {territory.number} · {territory.name}
              </HeroText>
              <HeroText variant="muted">Último trabajo: {agoText(territory.last_worked_at)}</HeroText>
            </View>
            <HeroText variant="value">{territory.progress}%</HeroText>
          </View>
          <View style={styles.chips}>
            <HeroChip icon={<Feather name="check-circle" size={13} color={theme.onBrand} />} value={territory.complete_blocks} label="completas" />
            <HeroChip icon={<Feather name="clock" size={13} color={theme.onBrand} />} value={territory.partial_blocks} label="parciales" />
            <HeroChip icon={<Feather name="grid" size={13} color={theme.onBrand} />} value={territory.pending_blocks} label="pendientes" />
          </View>
        </HeroCard>
      </Reveal>

      <View style={styles.actions}>
        {canRecord ? <Button title="Registrar predicación" icon="edit-3" onPress={() => open(router, '/record/form', { territoryId: territory.id })} /> : null}
        {nextText ? (
          <View style={styles.next}>
            <Feather name="calendar" size={16} color={theme.blue} />
            <Text style={styles.nextText}>{nextText}</Text>
          </View>
        ) : null}
        <View style={styles.row}>
          {nextOuting && (can('outings.find') || can('outings.all') || can('outings.mine')) ? (
            <View style={{ flex: 1 }}>
              <Button variant="light" icon="external-link" title="Abrir salida" onPress={() => open(router, '/outings/view', { id: nextOuting.id })} />
            </View>
          ) : null}
          {can('outings.store') ? (
            <View style={{ flex: 1 }}>
              <Button variant="light" icon="calendar" title={nextOuting ? 'Otra salida' : 'Asignar a una salida'} onPress={assignOuting} />
            </View>
          ) : null}
        </View>
        {can('territories.audit') ? (
          <Button variant="light" icon="clock" title="Historial" onPress={() => open(router, '/audit_timeline', { path: '/territories', permission: 'territories.audit', id: territory.id, title: `${territory.number} · ${territory.name}` })} />
        ) : null}
        {menuActions.length ? <Button variant="ghost" icon="more-horizontal" title="Más acciones" loading={pdfBusy} onPress={() => setMenu(true)} /> : null}
      </View>

      <PageCard title="Avance del ciclo actual">
        <ProgressBar value={territory.progress} />
        <Text style={[styles.cycle, { marginTop: 8 }]}>
          {territory.cycle_started_at ? `Ciclo iniciado el ${formatDate(territory.cycle_started_at)}` : 'Todavía no se ha iniciado un ciclo.'}
          {territory.last_completed_at ? ` · Último ciclo completo: ${formatDate(territory.last_completed_at)}` : ''}
        </Text>
        <StatusPill label={STATUS_LABELS[territory.map_status] ?? '—'} tone={STATUS_TONES[territory.map_status] ?? 'gray'} />
      </PageCard>

      <PageCard title="Mapa de manzanas">
        {polygons.length === 0 ? (
          <EmptyState compact icon="map" tint="amber" title="Sin manzanas dibujadas" text="Este territorio todavía no tiene el contorno de sus manzanas. Se pueden importar desde GeoJSON." />
        ) : (
          <View style={{ gap: 12 }}>
            <GeoMap polygons={polygons} onPolygonPress={pickBlock} height={380} locate locationLabel={(polygon) => `Estás en la manzana ${polygon.props?.code} · ${territory.number}`} onTouchChange={lock.onTouchChange} />
            <MapLegend hideFree attribution={(map.data?.data?.blocks?.features ?? []).some((f) => f.properties?.source === 'osm')} />
            <Text style={styles.note}>Toca una manzana para ver su código, barrio, estado y notas.{map.data?.fromCache ? ' Datos guardados en el teléfono.' : ''}</Text>
          </View>
        )}
        {withoutGeometry.length ? <Text style={[styles.note, { marginTop: 8 }]}>Sin polígono: {withoutGeometry.join(', ')}</Text> : null}
      </PageCard>

      {blockList.length ? (
        <PageCard title={`Manzanas (${blockList.length})`}>
          {blockList.map((item, index) => (
            <View key={item.id} style={[styles.blockRow, index === 0 && { borderTopWidth: 0 }]}>
              <Text style={styles.blockCode}>{item.code}</Text>
              <Text style={styles.recordMuted}>Último trabajo: {agoText(item.last_worked_at)}</Text>
            </View>
          ))}
        </PageCard>
      ) : null}

      {can('territories.history') ? (
        <PageCard title="Historial de predicación">
          {history.loading ? (
            <Spinner />
          ) : history.error ? (
            <EmptyState compact icon="wifi-off" tint="amber" title="No se pudo cargar" text={history.error} actionLabel="Reintentar" onAction={history.reload} />
          ) : (history.data?.data?.records ?? []).length === 0 ? (
            <EmptyState compact icon="clock" title="Sin registros" text="Aún no se ha registrado predicación en este territorio." />
          ) : (
            <View style={styles.stack}>
              <Text style={styles.cycle}>
                {(history.data.data.cycles ?? []).filter((cycle) => cycle.ended_at).length} ciclos cerrados · {history.data.data.records.length} registros
              </Text>
              {history.data.data.records.map((record) => (
                <View key={record.id} style={styles.record}>
                  <View style={styles.recordHead}>
                    <Text style={styles.recordTitle}>{formatDate(record.performed_on)}</Text>
                    <StatusPill label={record.completed ? 'Territorio completo' : 'Parcial'} tone={record.completed ? 'success' : 'warning'} />
                  </View>
                  <Text style={styles.recordMuted}>
                    {[record.captain, record.participants ? `${record.participants} participantes` : null, record.duration_minutes ? `${record.duration_minutes} min` : null].filter(Boolean).join(' · ')}
                  </Text>
                  {!record.completed && record.blocks.length ? (
                    <View style={styles.pills}>
                      {record.blocks.map((item) => (
                        <StatusPill key={item.block_id} label={`${item.code}${item.status === 'partial' ? ' (parcial)' : ''}`} tone={item.status === 'complete' ? 'success' : 'warning'} dot={false} />
                      ))}
                    </View>
                  ) : null}
                  {record.observations ? <Text style={styles.recordText}>{record.observations}</Text> : null}
                </View>
              ))}
            </View>
          )}
        </PageCard>
      ) : null}

      <BlockSheet block={block} onClose={() => setBlock(null)} />
      <ActionSheet visible={menu} onClose={() => setMenu(false)} title={`${territory.number} · ${territory.name}`} actions={menuActions} />
    </ScrollView>
  )
}

export default TerritoryView
