import { useCallback, useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import { useFocusEffect } from 'expo-router'
import Feather from '@expo/vector-icons/Feather'
import { useOffline } from '../../context/OfflineContext'
import { usePageAction } from '../../context/ChromeContext'
import OutingsService from '../../services/outings.service'
import TerritoriesService from '../../services/territories.service'
import useLoad from '../../hooks/useLoad'
import { useStyles, useTheme } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { cardShadow, radius, NAV_SPACE } from '../../theme/layout'
import { addDays, cap, formatLongDate, toDateString } from '../../utils/dates'
import CalendarSheet from '../../components/CalendarSheet'
import EmptyState from '../../components/EmptyState'
import ErrorState from '../../components/ErrorState'
import useMapScrollLock from '../../components/map/useMapScrollLock'
import MyOutingCard from '../../components/MyOutingCard'
import Reveal from '../../components/Reveal'
import Spinner from '../../components/Spinner'

/**
 * Mis salidas (GET /outings/mine?from=&to=): las del día elegido donde la persona del usuario es capitán o auxiliar.
 * Por defecto hoy, con flechas para el día anterior o siguiente y un botón de calendario. Cada salida es una tarjeta
 * expandible (ver MyOutingCard). Al cargarlas con conexión se guarda en el teléfono lo mínimo para registrar sin
 * internet (la salida, el territorio, sus manzanas y el mapa).
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 36 + NAV_SPACE, gap: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.surface, borderRadius: radius.card, padding: 8, ...cardShadow },
  arrow: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: t.tertiaryBg },
  day: { flex: 1, alignItems: 'center' },
  dayText: { fontFamily: font.montserratBold, fontSize: 14, color: t.textEmphasis, textAlign: 'center' },
  daySub: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  count: { fontFamily: font.inter, fontSize: 13, color: t.textMuted },
  stack: { gap: 10 },
})

const MyOutings = () => {
  usePageAction('Mis salidas')
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { syncedAt } = useOffline()
  const lock = useMapScrollLock()
  const [date, setDate] = useState(() => new Date())
  const [calendar, setCalendar] = useState(false)
  const day = toDateString(date)
  const isToday = day === toDateString(new Date())

  const { data, loading, error, reload, refreshing, refresh } = useLoad(
    () => OutingsService.mine({ from: day, to: day, per_page: 50, column: 'scheduled_at', dir: 'asc' }),
    [day, syncedAt],
  )
  const outings = useMemo(() => data?.data?.outings ?? [], [data])

  // Caché para registrar sin conexión
  const prefetched = outings.map((outing) => outing.id).join(',')
  useFocusEffect(
    useCallback(() => {
      outings
        .filter((outing) => outing.status === 'scheduled')
        .forEach((outing) => {
          OutingsService.find(outing.id).catch(() => {})
          TerritoriesService.mapOne(outing.territory_id).catch(() => {})
        })
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [prefetched]),
  )

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        scrollEnabled={lock.scrollEnabled}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.blue} colors={[theme.blue]} />}
      >
        <View style={styles.bar}>
          <Pressable style={styles.arrow} onPress={() => setDate((current) => addDays(current, -1))} accessibilityLabel="Día anterior">
            <Feather name="chevron-left" size={22} color={theme.gray700} />
          </Pressable>
          <View style={styles.day}>
            <Text style={styles.dayText}>{cap(formatLongDate(date))}</Text>
            <Text style={styles.daySub}>{isToday ? 'Hoy' : ' '}</Text>
          </View>
          <Pressable style={styles.arrow} onPress={() => setCalendar(true)} accessibilityLabel="Elegir fecha">
            <Feather name="calendar" size={20} color={theme.blue} />
          </Pressable>
          <Pressable style={styles.arrow} onPress={() => setDate((current) => addDays(current, 1))} accessibilityLabel="Día siguiente">
            <Feather name="chevron-right" size={22} color={theme.gray700} />
          </Pressable>
        </View>

        {!loading ? <Text style={styles.count}>{outings.length} {outings.length === 1 ? 'salida' : 'salidas'}</Text> : null}

        {loading ? (
          <Spinner screen />
        ) : error && !data ? (
          <ErrorState error={error} onRetry={reload} />
        ) : outings.length === 0 ? (
          <EmptyState icon="calendar" title="Sin salidas" text={isToday ? 'No tienes salidas hoy.' : 'No tienes salidas este día.'} />
        ) : (
          <View style={styles.stack}>
            {outings.map((outing, index) => (
              <Reveal key={outing.id} index={index}>
                <MyOutingCard outing={outing} onTouchChange={lock.onTouchChange} />
              </Reveal>
            ))}
          </View>
        )}
      </ScrollView>

      <CalendarSheet
        open={calendar}
        title="Elegir fecha"
        value={date}
        onPick={(picked) => {
          setDate(picked)
          setCalendar(false)
        }}
        onClose={() => setCalendar(false)}
      />
    </View>
  )
}

export default MyOutings
