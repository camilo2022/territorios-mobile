import { useMemo, useState } from 'react'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import Feather from '@expo/vector-icons/Feather'
import { useAuth } from '../../../context/AuthContext'
import { useOffline } from '../../../context/OfflineContext'
import { usePageAction } from '../../../context/ChromeContext'
import OutingsService from '../../../services/outings.service'
import useLoad from '../../../hooks/useLoad'
import { open } from '../../../navigation/params'
import { useStyles, useTheme } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { cardShadow, radius, NAV_SPACE } from '../../../theme/layout'
import { addDays, cap, DAYS, formatShortDate, isoWeek, parseDate, startOfWeek, toDateString, today, weekLabel } from '../../../utils/dates'
import EmptyState from '../../../components/EmptyState'
import ErrorState from '../../../components/ErrorState'
import CongregationPicker from '../../../components/CongregationPicker'
import Fab from '../../../components/Fab'
import OutingCard from '../../../components/OutingCard'
import PressableScale from '../../../components/PressableScale'
import Reveal from '../../../components/Reveal'
import Spinner from '../../../components/Spinner'
import StatusPill from '../../../components/StatusPill'

/**
 * Salidas semanales: agenda por semana (GET /outings/all?week=AAAA-Wss) con navegación semana anterior / siguiente y
 * una sección por día. Tocar una salida abre su detalle; el botón "+" programa una nueva (si tiene `outings.store`).
 * Con varias congregaciones (o administración global) se escoge arriba de cuál se ven las salidas.
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 110 + NAV_SPACE - 86, gap: 14 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.surface, borderRadius: radius.card, padding: 8, ...cardShadow },
  navButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surfaceAlt },
  navCenter: { flex: 1, alignItems: 'center' },
  navTitle: { fontFamily: font.montserratBold, fontSize: 15, color: t.textEmphasis, textAlign: 'center' },
  navSub: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  day: { gap: 8 },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  dayName: { fontFamily: font.montserratBold, fontSize: 14, color: t.textEmphasis },
  dayDate: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  dayEmpty: { fontFamily: font.inter, fontSize: 12, color: t.gray400, paddingHorizontal: 4 },
  todayDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: t.red },
})

const OutingsWeek = () => {
  usePageAction('Salidas semanales')
  const router = useRouter()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { can, activeCongregationId } = useAuth()
  const { syncedAt } = useOffline()
  const [start, setStart] = useState(() => startOfWeek(new Date()))
  const week = isoWeek(start)
  const { data, loading, error, reload, refreshing, refresh } = useLoad(() => OutingsService.all({ week, column: 'scheduled_at', dir: 'asc', per_page: 200, ...(activeCongregationId ? { congregation_id: activeCongregationId } : {}) }), [week, syncedAt, activeCongregationId])

  const days = useMemo(() => {
    const items = data?.data?.outings ?? []
    return Array.from({ length: 7 }, (_, index) => {
      const date = addDays(start, index)
      const key = toDateString(date)
      return { date, key, outings: items.filter((outing) => parseDate(outing.scheduled_at) && toDateString(parseDate(outing.scheduled_at)) === key) }
    })
  }, [data, start])
  const total = days.reduce((sum, day) => sum + day.outings.length, 0)
  const isCurrentWeek = week === isoWeek(new Date())

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.blue} colors={[theme.blue]} />}>
        <CongregationPicker allowAll />
        <View style={styles.nav}>
          <PressableScale scaleTo={0.9} style={styles.navButton} onPress={() => setStart((value) => addDays(value, -7))} accessibilityRole="button" accessibilityLabel="Semana anterior">
            <Feather name="chevron-left" size={22} color={theme.gray700} />
          </PressableScale>
          <PressableScale scaleTo={0.97} style={styles.navCenter} onPress={() => setStart(startOfWeek(new Date()))} accessibilityRole="button" accessibilityLabel="Ir a esta semana">
            <Text style={styles.navTitle}>{weekLabel(start)}</Text>
            <Text style={styles.navSub}>
              {week} · {total} {total === 1 ? 'salida' : 'salidas'}
              {isCurrentWeek ? ' · esta semana' : ' · toca para volver a hoy'}
            </Text>
          </PressableScale>
          <PressableScale scaleTo={0.9} style={styles.navButton} onPress={() => setStart((value) => addDays(value, 7))} accessibilityRole="button" accessibilityLabel="Semana siguiente">
            <Feather name="chevron-right" size={22} color={theme.gray700} />
          </PressableScale>
        </View>

        {loading ? (
          <Spinner screen />
        ) : error && !data ? (
          <ErrorState error={error} onRetry={reload} />
        ) : total === 0 ? (
          <EmptyState icon="calendar" title="Sin salidas esta semana" text={can('outings.store') ? 'Programa una con el botón +.' : 'No hay salidas programadas para esta semana.'} />
        ) : null}

        {!loading && !(error && !data)
          ? days.map((day, dayIndex) =>
              total === 0 ? null : (
                <Reveal key={day.key} index={dayIndex} style={styles.day}>
                  <View style={styles.dayHead}>
                    {day.key === today() ? <View style={styles.todayDot} /> : null}
                    <Text style={styles.dayName}>{cap(DAYS[day.date.getDay()])}</Text>
                    <Text style={styles.dayDate}>{formatShortDate(day.date)}</Text>
                    {day.key === today() ? <StatusPill label="Hoy" tone="danger" dot={false} /> : null}
                  </View>
                  {day.outings.length === 0 ? (
                    <Text style={styles.dayEmpty}>Sin salidas</Text>
                  ) : (
                    day.outings.map((outing) => <OutingCard key={outing.id} outing={outing} showDate={false} onPress={() => open(router, '/outings/view', { id: outing.id })} />)
                  )}
                </Reveal>
              ),
            )
          : null}
      </ScrollView>
      {can('outings.store') ? <Fab label="Programar salida" onPress={() => open(router, '/outings/form', {})} /> : null}
    </View>
  )
}

export default OutingsWeek
