import { useCallback, useState } from 'react'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { useAuth } from '../../context/AuthContext'
import { useOffline } from '../../context/OfflineContext'
import { usePageAction } from '../../context/ChromeContext'
import OutingsService from '../../services/outings.service'
import TerritoriesService from '../../services/territories.service'
import useCrudList from '../../hooks/useCrudList'
import { open } from '../../navigation/params'
import { useStyles, useTheme } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { NAV_SPACE } from '../../theme/layout'
import { addDays, toDateString } from '../../utils/dates'
import Button from '../../components/Button'
import EmptyState from '../../components/EmptyState'
import ErrorState from '../../components/ErrorState'
import FilterChips from '../../components/FilterChips'
import OutingCard from '../../components/OutingCard'
import Pagination from '../../components/Pagination'
import Reveal from '../../components/Reveal'
import Spinner from '../../components/Spinner'

/**
 * Mis salidas (GET /outings/mine): las del capitán o auxiliar. Al cargarlas con conexión se guarda en el teléfono lo
 * mínimo para registrar sin internet (la salida, el territorio, sus manzanas y el mapa).
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 36 + NAV_SPACE, gap: 12 },
  count: { fontFamily: font.inter, fontSize: 13, color: t.textMuted },
  stack: { gap: 10 },
  hint: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
})

const FILTERS = {
  upcoming: { upcoming: 1, to: undefined, column: 'scheduled_at', dir: 'asc' },
  past: { upcoming: undefined, to: () => toDateString(addDays(new Date(), -1)), column: 'scheduled_at', dir: 'desc' },
  all: { upcoming: undefined, to: undefined, column: 'scheduled_at', dir: 'desc' },
}

const MyOutings = () => {
  usePageAction('Mis salidas')
  const router = useRouter()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { can } = useAuth()
  const { syncedAt } = useOffline()
  const [filter, setFilter] = useState('upcoming')
  const list = useCrudList(OutingsService.mine, undefined, { ...FILTERS.upcoming, per_page: 10, with_trashed: undefined })

  useFocusEffect(
    useCallback(() => {
      list.reload()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [syncedAt]),
  )

  // Caché para registrar sin conexión
  const prefetched = list.rows.map((row) => row.id).join(',')
  useFocusEffect(
    useCallback(() => {
      list.rows
        .filter((outing) => outing.status === 'scheduled')
        .forEach((outing) => {
          OutingsService.find(outing.id).catch(() => {})
          TerritoriesService.mapOne(outing.territory_id).catch(() => {})
        })
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [prefetched]),
  )

  const change = (value) => {
    setFilter(value)
    const preset = FILTERS[value]
    list.setFilter({ upcoming: preset.upcoming, to: typeof preset.to === 'function' ? preset.to() : preset.to, column: preset.column, dir: preset.dir })
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={theme.blue} colors={[theme.blue]} />}>
      <FilterChips
        value={filter}
        onChange={change}
        options={[
          { value: 'upcoming', label: 'Próximas', icon: 'calendar' },
          { value: 'past', label: 'Anteriores', icon: 'clock' },
          { value: 'all', label: 'Todas', icon: 'list' },
        ]}
      />
      <Text style={styles.count}>{list.loading ? 'Cargando...' : `${list.pagination.total} ${list.pagination.total === 1 ? 'salida' : 'salidas'}`}</Text>
      {list.loading && list.rows.length === 0 ? (
        <Spinner screen />
      ) : list.error && list.rows.length === 0 ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : list.rows.length === 0 ? (
        <EmptyState icon="calendar" title="Sin salidas" text={filter === 'upcoming' ? 'No tienes salidas próximas.' : 'No hay salidas en esta vista.'} />
      ) : (
        <View style={styles.stack}>
          {list.rows.map((outing, index) => (
            <Reveal key={outing.id} index={index}>
              <OutingCard outing={outing} showCaptain={false} onPress={() => open(router, '/outings/view', { id: outing.id })} />
              {outing.status === 'scheduled' && can('outings.record') ? (
                <View style={{ marginTop: 8 }}>
                  <Button size="sm" variant="light" icon="edit-3" title="Registrar predicación" onPress={() => open(router, '/record/form', { outingId: outing.id })} />
                </View>
              ) : null}
            </Reveal>
          ))}
        </View>
      )}
      {list.rows.length ? <Pagination current={list.pagination.current_page} last={list.pagination.total_pages} perPage={list.pagination.per_page} total={list.pagination.total} onPage={list.setPage} onPerPage={list.setPerPage} /> : null}
    </ScrollView>
  )
}

export default MyOutings
