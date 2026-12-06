import { useMemo, useState } from 'react'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useAuth } from '../../../context/AuthContext'
import { useToast } from '../../../context/ToastContext'
import { usePageAction } from '../../../context/ChromeContext'
import NeighborhoodsService from '../../../services/neighborhoods.service'
import useLoad from '../../../hooks/useLoad'
import { open, useRouteParams } from '../../../navigation/params'
import { useStyles, useTheme } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { NAV_SPACE } from '../../../theme/layout'
import { STATUS_LABELS, STATUS_TONES, agoText, featuresToPolygons, featureToPolygons } from '../../../utils/geo'
import Button from '../../../components/Button'
import ErrorState from '../../../components/ErrorState'
import HeroCard, { HeroChip, HeroText } from '../../../components/HeroCard'
import ListRow from '../../../components/ListRow'
import GeoMap from '../../../components/map/GeoMap'
import MapLegend from '../../../components/map/MapLegend'
import PageCard from '../../../components/PageCard'
import Spinner from '../../../components/Spinner'
import StatusPill from '../../../components/StatusPill'

/**
 * Detalle de un barrio: sus manzanas en el mapa (GET /neighborhoods/map/{id}) con el color de su estado (verde al día,
 * amarillo hace tiempo/parcial, rojo pendiente, gris libre), la leyenda, la lista de manzanas y las acciones para
 * armar el catálogo: traer manzanas de OpenStreetMap, dibujar una manzana, importar GeoJSON e historial del barrio.
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 36 + NAV_SPACE, gap: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  actions: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  hint: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
})

const MAX_ROWS = 60

const NeighborhoodView = () => {
  const { id } = useRouteParams(['id'])
  usePageAction('Barrio')
  const router = useRouter()
  const toast = useToast()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { can } = useAuth()
  const [showAll, setShowAll] = useState(false)
  const { data, loading, error, reload, refreshing, refresh } = useLoad(() => NeighborhoodsService.map(id), [id])
  const hood = data?.data?.neighborhood
  const features = useMemo(() => data?.data?.blocks?.features ?? [], [data])

  const polygons = useMemo(() => {
    const blocks = featuresToPolygons(data?.data?.blocks, (feature) => feature.properties?.code)
    // Contorno del barrio (si lo tiene) debajo de las manzanas, con su color y sin etiqueta
    const outline = hood?.geometry
      ? featureToPolygons({ type: 'Feature', geometry: hood.geometry, properties: { id: 'outline' } }).map((polygon) => ({ ...polygon, key: `outline-${polygon.key}`, color: hood.color ?? '#64748b', fillAlpha: '0f', strokeWidth: 2, showLabel: false, outlineOnly: true }))
      : []
    return [...outline, ...blocks]
  }, [data, hood])

  if (loading) return <Spinner screen />
  if (error && !data) return <ErrorState error={error} onRetry={reload} />

  const assigned = features.filter((feature) => feature.properties?.assigned).length
  const center = hood?.center_lat != null ? { latitude: Number(hood.center_lat), longitude: Number(hood.center_lng) } : undefined
  const childParams = { neighborhood_id: id, neighborhood_name: hood?.name, city_name: hood?.city?.name }

  const onPress = (polygon) => {
    if (polygon.outlineOnly) return
    const p = polygon.props
    toast.info(p.assigned ? `${p.code}: territorio ${p.territory_number}${p.territory_name ? ` · ${p.territory_name}` : ''} (${agoText(p.last_worked_at)})` : `${p.code}: libre, sin territorio`)
  }

  const openBlock = (props) => {
    if (can('blocks.update')) open(router, '/blocks/edit', { ...childParams, id: props.id })
    else toast.info(props.assigned ? `${props.code}: territorio ${props.territory_number}` : `${props.code}: libre`)
  }

  const rows = showAll ? features : features.slice(0, MAX_ROWS)

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.blue} colors={[theme.blue]} />}>
      <HeroCard>
        <HeroText variant="kicker">{[hood?.city?.name, hood?.city?.department?.name, hood?.city?.department?.country?.name].filter(Boolean).join(' · ') || 'Barrio'}</HeroText>
        <HeroText variant="title">{hood?.name}</HeroText>
        <HeroText variant="muted">{hood?.congregation ? `Congregación: ${hood.congregation.name}` : 'Sin congregación asignada'}</HeroText>
        <View style={styles.chips}>
          <HeroChip value={features.length} label="manzanas" />
          <HeroChip value={features.length - assigned} label="libres" />
          <HeroChip value={hood?.territories_count ?? 0} label="territorios" />
        </View>
      </HeroCard>

      <View style={styles.actions}>
        {can('blocks.store') ? <Button icon="download-cloud" title="Traer manzanas de OpenStreetMap" onPress={() => open(router, '/neighborhoods/osm', { neighborhoodId: String(id) })} /> : null}
        {can('blocks.store') ? <Button variant="light" icon="edit-2" title="Dibujar manzana" onPress={() => open(router, '/neighborhoods/draw', { neighborhoodId: String(id) })} /> : null}
        <View style={styles.row}>
          {can('neighborhoods.update') ? (
            <View style={{ flex: 1 }}>
              <Button variant="light" icon="edit-3" title="Editar" onPress={() => open(router, '/neighborhoods/edit', { id })} />
            </View>
          ) : null}
          {can('neighborhoods.audit') ? (
            <View style={{ flex: 1 }}>
              <Button variant="light" icon="clock" title="Historial" onPress={() => open(router, '/audit_timeline', { path: '/neighborhoods', permission: 'neighborhoods.audit', id, title: hood?.name })} />
            </View>
          ) : null}
        </View>
        {can('territories.import') ? <Button variant="light" icon="upload" title="Importar manzanas (GeoJSON)" onPress={() => open(router, '/import', { neighborhood_id: String(id) })} /> : null}
      </View>

      <PageCard title="Mapa de manzanas">
        <View style={{ gap: 10 }}>
          {features.length === 0 && !hood?.geometry ? (
            <Text style={styles.hint}>Todavía no hay manzanas con mapa. Tráelas desde OpenStreetMap, dibuja una o importa un GeoJSON.</Text>
          ) : (
            <GeoMap polygons={polygons} onPolygonPress={onPress} center={center} height={380} mapTypeToggle attribution={features.some((feature) => feature.properties?.source === 'osm')} />
          )}
          <MapLegend compact />
        </View>
      </PageCard>

      <PageCard
        title="Manzanas"
        aside={can('blocks.all') ? <Button variant="ghost" size="sm" title="Ver lista" icon="list" onPress={() => open(router, '/blocks', childParams)} /> : null}
        flush
      >
        <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
          {features.length === 0 ? <Text style={[styles.hint, { paddingVertical: 12 }]}>Este barrio todavía no tiene manzanas.</Text> : null}
          {rows.map((feature, index) => {
            const p = feature.properties ?? {}
            const status = p.map_status ?? 'free'
            return (
              <ListRow
                key={p.id ?? index}
                card={false}
                first={index === 0}
                icon="grid"
                tone={STATUS_TONES[status]}
                title={p.code}
                subtitle={p.assigned ? `Territorio ${p.territory_number}${p.territory_name ? ` · ${p.territory_name}` : ''} · ${agoText(p.last_worked_at)}` : 'Libre, sin territorio'}
                right={<StatusPill label={status === 'free' ? 'Libre' : STATUS_LABELS[status]} tone={STATUS_TONES[status]} />}
                onPress={() => openBlock(p)}
              />
            )
          })}
          {!showAll && features.length > MAX_ROWS ? <Button variant="ghost" title={`Ver las ${features.length} manzanas`} icon="chevron-down" onPress={() => setShowAll(true)} /> : null}
        </View>
      </PageCard>
    </ScrollView>
  )
}

export default NeighborhoodView
