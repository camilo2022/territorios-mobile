import { useCallback, useState } from 'react'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { useAuth } from '../../../context/AuthContext'
import { usePageAction } from '../../../context/ChromeContext'
import TerritoriesService from '../../../services/territories.service'
import useCrudList from '../../../hooks/useCrudList'
import { open } from '../../../navigation/params'
import { useStyles, useTheme } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { cardShadow, radius, NAV_SPACE } from '../../../theme/layout'
import { agoText, STATUS_LABELS, STATUS_TONES } from '../../../utils/geo'
import EmptyState from '../../../components/EmptyState'
import ErrorState from '../../../components/ErrorState'
import Fab from '../../../components/Fab'
import FilterChips from '../../../components/FilterChips'
import Pagination from '../../../components/Pagination'
import PressableScale from '../../../components/PressableScale'
import ProgressBar from '../../../components/ProgressBar'
import Reveal from '../../../components/Reveal'
import SearchInput from '../../../components/SearchInput'
import Spinner from '../../../components/Spinner'
import StatusPill from '../../../components/StatusPill'

/**
 * Territorios: buscador, fichas por estado (pendiente / en curso / completado), avance en % y "último trabajo hace N días".
 * Tocar una tarjeta abre el detalle con su mapa de manzanas.
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 110 + NAV_SPACE - 86, gap: 12 },
  count: { fontFamily: font.inter, fontSize: 13, color: t.textMuted },
  stack: { gap: 10 },
  card: { backgroundColor: t.surface, borderRadius: radius.card, padding: 14, gap: 10, ...cardShadow },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: { width: 14, height: 36, borderRadius: 7 },
  title: { fontFamily: font.montserratBold, fontSize: 15, color: t.textEmphasis },
  sub: { fontFamily: font.inter, fontSize: 13, color: t.textMuted },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
})

const STATUS_FILTERS = [
  { value: '', label: 'Todos' },
  { value: 'pending', label: 'Pendientes' },
  { value: 'in_progress', label: 'En curso' },
  { value: 'completed', label: 'Completados' },
]
const STATUS_PILL = { pending: ['Pendiente', 'gray'], in_progress: ['En curso', 'info'], completed: ['Completado', 'success'] }

const Territories = () => {
  usePageAction('Listar Territorios')
  const router = useRouter()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { can, congregations, isGlobal } = useAuth()
  const showCongregation = isGlobal || congregations.length > 1
  const list = useCrudList(TerritoriesService.all, 'territories', undefined, { column: 'number', dir: 'asc', with_trashed: false })
  const [status, setStatus] = useState('')

  useFocusEffect(
    useCallback(() => {
      list.reload()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  )

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={theme.blue} colors={[theme.blue]} />}
      >
        <SearchInput placeholder="Buscar por número o nombre..." onSearch={list.setSearch} />
        <FilterChips
          value={status}
          onChange={(value) => {
            setStatus(value)
            list.setFilter({ status: value || undefined })
          }}
          options={STATUS_FILTERS}
        />
        <Text style={styles.count}>{list.loading ? 'Cargando...' : `${list.pagination.total} ${list.pagination.total === 1 ? 'territorio' : 'territorios'}`}</Text>

        {list.loading && list.rows.length === 0 ? (
          <Spinner screen />
        ) : list.error && list.rows.length === 0 ? (
          <ErrorState error={list.error} onRetry={list.reload} />
        ) : list.rows.length === 0 ? (
          <EmptyState icon="layers" title="Sin territorios" text={list.params.search || status ? 'No hay resultados con esos filtros.' : 'Todavía no hay territorios registrados.'} actionLabel={can('territories.store') ? 'Crear territorio' : undefined} onAction={() => router.push('/territories/create')} />
        ) : (
          <View style={styles.stack}>
            {list.rows.map((territory, index) => {
              const [label, tone] = STATUS_PILL[territory.status] ?? STATUS_PILL.pending
              return (
                <Reveal key={territory.id} index={index}>
                  <PressableScale scaleTo={0.98} style={styles.card} onPress={() => open(router, '/territories/view', { id: territory.id })} accessibilityRole="button">
                    <View style={styles.head}>
                      <View style={[styles.dot, { backgroundColor: territory.color }]} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.title} numberOfLines={1}>
                          {territory.number} · {territory.name}
                        </Text>
                        <Text style={styles.sub} numberOfLines={1}>
                          {[territory.neighborhood?.name ?? 'Sin barrio', showCongregation ? territory.congregation?.name : null].filter(Boolean).join(' · ')} · {territory.total_blocks} {territory.total_blocks === 1 ? 'manzana' : 'manzanas'}
                        </Text>
                      </View>
                      <StatusPill label={label} tone={tone} />
                    </View>
                    <ProgressBar value={territory.progress} />
                    <View style={styles.meta}>
                      <StatusPill label={`Último trabajo: ${agoText(territory.last_worked_at)}`} tone={STATUS_TONES[territory.map_status] ?? 'gray'} dot={false} />
                      <Text style={styles.sub}>{STATUS_LABELS[territory.map_status]}</Text>
                    </View>
                  </PressableScale>
                </Reveal>
              )
            })}
          </View>
        )}

        {list.rows.length ? (
          <Pagination current={list.pagination.current_page} last={list.pagination.total_pages} perPage={list.pagination.per_page} total={list.pagination.total} onPage={list.setPage} onPerPage={list.setPerPage} />
        ) : null}
      </ScrollView>
      {can('territories.store') ? <Fab label="Crear territorio" onPress={() => router.push('/territories/create')} /> : null}
    </View>
  )
}

export default Territories
