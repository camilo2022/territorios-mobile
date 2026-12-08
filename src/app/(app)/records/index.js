import { useCallback, useState } from 'react'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { useAuth } from '../../../context/AuthContext'
import { usePageAction } from '../../../context/ChromeContext'
import RecordsService from '../../../services/records.service'
import useCrudList from '../../../hooks/useCrudList'
import useRemoteOptions from '../../../hooks/useRemoteOptions'
import { open } from '../../../navigation/params'
import { useStyles, useTheme } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { NAV_SPACE } from '../../../theme/layout'
import { formatDate } from '../../../utils/dates'
import EmptyState from '../../../components/EmptyState'
import ErrorState from '../../../components/ErrorState'
import Fab from '../../../components/Fab'
import FilterChips from '../../../components/FilterChips'
import { SelectField } from '../../../components/forms'
import ListRow from '../../../components/ListRow'
import Pagination from '../../../components/Pagination'
import Reveal from '../../../components/Reveal'
import SearchInput from '../../../components/SearchInput'
import Spinner from '../../../components/Spinner'
import StatusPill from '../../../components/StatusPill'

/** Historial de predicación: lista filtrable (búsqueda, territorio, completos/parciales). Tocar un registro abre su detalle. */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 110 + NAV_SPACE - 86, gap: 12 },
  count: { fontFamily: font.inter, fontSize: 13, color: t.textMuted },
  stack: { gap: 10 },
})

const territoryOptions = { url: '/territories/all', listKey: 'territories', params: { per_page: 500, column: 'number', dir: 'asc' }, label: (t) => `${t.number} · ${t.name}` }

const Records = () => {
  usePageAction('Historial de predicación')
  const router = useRouter()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { can } = useAuth()
  const list = useCrudList(RecordsService.all, 'records', undefined, { column: 'performed_on', dir: 'desc', with_trashed: undefined })
  const [completed, setCompleted] = useState('')
  const [territory, setTerritory] = useState(null)
  const { options } = useRemoteOptions(territoryOptions)

  useFocusEffect(
    useCallback(() => {
      list.reload()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  )

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={theme.blue} colors={[theme.blue]} />}>
        <SearchInput placeholder="Buscar por territorio, capitán u observaciones..." onSearch={list.setSearch} />
        <FilterChips
          value={completed}
          onChange={(value) => {
            setCompleted(value)
            list.setFilter({ completed: value === '' ? undefined : value })
          }}
          options={[
            { value: '', label: 'Todos' },
            { value: 1, label: 'Completos', icon: 'check-circle' },
            { value: 0, label: 'Parciales', icon: 'clock' },
          ]}
        />
        <SelectField
          label="Territorio"
          icon="layers"
          value={territory}
          clearable
          placeholder="Todos los territorios"
          options={options}
          onChange={(value) => {
            setTerritory(value)
            list.setFilter({ territory_id: value ?? undefined })
          }}
        />
        <Text style={styles.count}>{list.loading ? 'Cargando...' : `${list.pagination.total} ${list.pagination.total === 1 ? 'registro' : 'registros'}`}</Text>

        {list.loading && list.rows.length === 0 ? (
          <Spinner screen />
        ) : list.error && list.rows.length === 0 ? (
          <ErrorState error={list.error} onRetry={list.reload} />
        ) : list.rows.length === 0 ? (
          <EmptyState icon="clock" title="Sin registros" text="Todavía no hay predicación registrada con esos filtros." />
        ) : (
          <View style={styles.stack}>
            {list.rows.map((record, index) => (
              <Reveal key={record.id} index={index}>
                <ListRow
                  icon={record.completed ? 'check-circle' : 'clock'}
                  tone={record.completed ? 'success' : 'warning'}
                  title={`${record.territory?.number ?? ''} · ${record.territory?.name ?? ''}`}
                  subtitle={`${formatDate(record.performed_on)} · ${record.captain?.full_name ?? 'Sin capitán'} · ${(record.blocks ?? []).length} manzanas`}
                  right={<StatusPill label={record.completed ? 'Completo' : 'Parcial'} tone={record.completed ? 'success' : 'warning'} />}
                  onPress={() => open(router, '/records/view', { id: record.id })}
                />
              </Reveal>
            ))}
          </View>
        )}
        {list.rows.length ? <Pagination current={list.pagination.current_page} last={list.pagination.total_pages} perPage={list.pagination.per_page} total={list.pagination.total} onPage={list.setPage} onPerPage={list.setPerPage} /> : null}
      </ScrollView>
      {can('records.store') ? <Fab icon="edit-3" label="Registrar predicación" onPress={() => router.push('/record')} /> : null}
    </View>
  )
}

export default Records
