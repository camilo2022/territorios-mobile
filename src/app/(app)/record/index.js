import { useCallback, useMemo, useState } from 'react'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useAuth } from '../../../context/AuthContext'
import { useOffline } from '../../../context/OfflineContext'
import { usePageAction } from '../../../context/ChromeContext'
import OutingsService from '../../../services/outings.service'
import TerritoriesService from '../../../services/territories.service'
import useLoad from '../../../hooks/useLoad'
import { open } from '../../../navigation/params'
import { useStyles, useTheme } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { NAV_SPACE } from '../../../theme/layout'
import { agoText } from '../../../utils/geo'
import EmptyState from '../../../components/EmptyState'
import ErrorState from '../../../components/ErrorState'
import ListRow from '../../../components/ListRow'
import OutingCard from '../../../components/OutingCard'
import PageCard from '../../../components/PageCard'
import Reveal from '../../../components/Reveal'
import SearchInput from '../../../components/SearchInput'
import SectionTitle from '../../../components/SectionTitle'
import Spinner from '../../../components/Spinner'
import StatusPill from '../../../components/StatusPill'

/**
 * Registrar predicación: punto de entrada del botón central. Se elige una de las salidas pendientes de registrar
 * (capitán/auxiliar) o, si no hay salida programada, un territorio para registrar suelto (`records.store`).
 * Las listas usan la caché de lecturas para poder entrar al registro sin conexión. El historial de predicación de cada
 * territorio se ve en su detalle (ya no hay acceso aquí).
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 36 + NAV_SPACE, gap: 18 },
  stack: { gap: 10 },
  hint: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
})

const RecordPicker = () => {
  usePageAction('Salidas y registro')
  const router = useRouter()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { can } = useAuth()
  const { syncedAt } = useOffline()
  const [search, setSearch] = useState('')
  const canOuting = can('outings.record') && can('outings.mine')
  const canLoose = can('records.store')
  const canManage = can('outings.store') || can('outings.update') || can('outings.all')

  const outings = useLoad(canOuting ? () => OutingsService.mine({ status: 'scheduled', column: 'scheduled_at', dir: 'asc', per_page: 20 }) : null, [syncedAt])
  const territories = useLoad(canLoose ? () => TerritoriesService.options() : null, [])

  const filtered = useMemo(() => {
    const text = search.trim().toLowerCase()
    const rows = territories.data?.data?.territories ?? []
    return text ? rows.filter((row) => `${row.number} ${row.name}`.toLowerCase().includes(text)) : rows
  }, [territories.data, search])
  const refresh = useCallback(() => {
    outings.reload()
    territories.reload()
  }, [outings, territories])

  const pending = outings.data?.data?.outings ?? []

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={theme.blue} colors={[theme.blue]} />}>
      {canOuting || canManage || can('outings.mine') ? (
        <View>
          <SectionTitle title="Salidas" subtitle="Programa, consulta y revisa tus salidas" />
          <PageCard flush style={{ marginBottom: 0, paddingVertical: 4 }}>
            <View style={{ paddingHorizontal: 12 }}>
              {canManage ? <ListRow card={false} first icon="calendar" tint="blue" title="Todas las salidas" subtitle="Programar y administrar las salidas de la semana" onPress={() => router.push('/outings')} /> : null}
              {can('outings.mine') ? <ListRow card={false} first={!canManage} icon="user-check" tint="green" title="Mis salidas" subtitle="Las que tienes como capitán o auxiliar" onPress={() => router.push('/my_outings')} /> : null}
            </View>
          </PageCard>
        </View>
      ) : null}

      {canOuting ? (
        <View>
          <SectionTitle title="Mis salidas por registrar" subtitle="Elige la salida que acabas de hacer" />
          {outings.loading ? (
            <Spinner />
          ) : outings.error && !outings.data ? (
            <ErrorState compact error={outings.error} onRetry={outings.reload} />
          ) : pending.length === 0 ? (
            <PageCard style={{ marginBottom: 0 }}>
              <EmptyState compact icon="check-circle" tint="green" title="Sin salidas pendientes" text="No tienes salidas programadas por registrar." />
            </PageCard>
          ) : (
            <View style={styles.stack}>
              {outings.data?.fromCache ? <Text style={styles.hint}>Sin conexión: mostrando tus salidas guardadas en el teléfono.</Text> : null}
              {pending.map((outing, index) => (
                <Reveal key={outing.id} index={index}>
                  <OutingCard outing={outing} showCaptain={false} onPress={() => open(router, '/record/form', { outingId: outing.id })} />
                </Reveal>
              ))}
            </View>
          )}
        </View>
      ) : null}

      {canLoose ? (
        <View>
          <SectionTitle title="Registrar sin salida" subtitle="Para un territorio que no estaba programado" />
          <SearchInput placeholder="Buscar territorio..." onSearch={setSearch} delay={200} />
          <View style={[styles.stack, { marginTop: 12 }]}>
            {territories.loading ? (
              <Spinner />
            ) : territories.error && !territories.data ? (
              <ErrorState compact error={territories.error} onRetry={territories.reload} />
            ) : filtered.length === 0 ? (
              <EmptyState compact icon="search" title="Sin coincidencias" text="No hay territorios con ese nombre." />
            ) : (
              filtered.slice(0, 30).map((territory, index) => (
                <Reveal key={territory.id} index={index}>
                  <ListRow icon="layers" index={territory.id} title={`${territory.number} · ${territory.name}`} subtitle={`Último trabajo: ${agoText(territory.last_worked_at)} · ${territory.progress}% de avance`} right={<StatusPill label={`${territory.total_blocks} manz.`} tone="gray" dot={false} />} onPress={() => open(router, '/record/form', { territoryId: territory.id })} />
                </Reveal>
              ))
            )}
          </View>
        </View>
      ) : null}

      {!canOuting && !canLoose ? <EmptyState icon="lock" tint="amber" title="Sin permiso" text="Tu usuario no puede registrar predicación." /> : null}
    </ScrollView>
  )
}

export default RecordPicker
