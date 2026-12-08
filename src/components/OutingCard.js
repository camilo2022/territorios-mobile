import { Text, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { useAuth } from '../context/AuthContext'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { cardShadow, radius } from '../theme/layout'
import { formatShortDate, formatTime, parseDate, DAYS_SHORT, cap } from '../utils/dates'
import PressableScale from './PressableScale'
import StatusPill from './StatusPill'

/** Estado de una salida → etiqueta y tono. */
export const OUTING_STATUS = {
  scheduled: { label: 'Programada', tone: 'info' },
  completed: { label: 'Realizada', tone: 'success' },
  cancelled: { label: 'Cancelada', tone: 'gray' },
}

/**
 * Tarjeta de una salida: bloque de fecha a la izquierda, territorio, casa del anfitrión, capitán/auxiliar y el estado.
 * `highlight` la pinta con el degradado de la marca (próxima salida del Inicio). `showDate` muestra el día; en la
 * agenda por semana ya hay un título de día y solo se muestra la hora. Si el usuario tiene varias congregaciones (o es
 * la administración global) también muestra la congregación del territorio.
 */
const makeStyles = (t) => ({
  card: { flexDirection: 'row', gap: 12, backgroundColor: t.surface, borderRadius: radius.card, padding: 14, ...cardShadow },
  cancelled: { opacity: 0.6 },
  date: { width: 52, borderRadius: radius.input, backgroundColor: t.tabActiveBg, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  dateDay: { fontFamily: font.poppinsSemi, fontSize: 11, color: t.blue },
  dateNum: { fontFamily: font.montserratXBold, fontSize: 19, color: t.blue, marginTop: -2 },
  time: { fontFamily: font.montserratBold, fontSize: 11, color: t.blue },
  body: { flex: 1, gap: 3 },
  title: { fontFamily: font.montserratBold, fontSize: 15, color: t.textEmphasis },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lineText: { flex: 1, fontFamily: font.inter, fontSize: 13, color: t.textMuted },
  warn: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', backgroundColor: t.warningSoft, borderRadius: radius.sm, padding: 8, marginTop: 4 },
  warnText: { flex: 1, fontFamily: font.inter, fontSize: 12, color: t.warningDark },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
})

const Line = ({ icon, text, styles, color }) => (
  <View style={styles.line}>
    <Feather name={icon} size={13} color={color} />
    <Text style={styles.lineText} numberOfLines={2}>
      {text}
    </Text>
  </View>
)

const OutingCard = ({ outing, onPress, showDate = true, showCaptain = true, style }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { congregations, isGlobal } = useAuth()
  const congregation = isGlobal || congregations.length > 1 ? outing.territory?.congregation?.name : null
  const date = parseDate(outing.scheduled_at)
  const status = OUTING_STATUS[outing.status] ?? OUTING_STATUS.scheduled
  const blocks = (outing.blocks ?? []).map((block) => block.code)
  const territory = outing.territory ? `${outing.territory.number} · ${outing.territory.name}` : 'Territorio'
  const people = [outing.captain?.full_name, outing.auxiliary?.full_name].filter(Boolean)

  return (
    <PressableScale scaleTo={0.98} style={[styles.card, outing.status === 'cancelled' && styles.cancelled, style]} onPress={onPress} disabled={!onPress} accessibilityRole="button">
      <View style={styles.date}>
        {showDate && date ? (
          <>
            <Text style={styles.dateDay}>{DAYS_SHORT[date.getDay()]}</Text>
            <Text style={styles.dateNum}>{date.getDate()}</Text>
            <Text style={styles.time}>{formatTime(date).replace(' a. m.', ' am').replace(' p. m.', ' pm')}</Text>
          </>
        ) : (
          <Feather name="clock" size={18} color={theme.blue} />
        )}
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={1}>
          {territory}
        </Text>
        {!showDate && date ? <Line icon="clock" text={formatTime(date)} styles={styles} color={theme.gray500} /> : null}
        {showDate && date ? <Line icon="calendar" text={`${cap(DAYS_SHORT[date.getDay()])} ${formatShortDate(date)} · ${formatTime(date)}`} styles={styles} color={theme.gray500} /> : null}
        {congregation ? <Line icon="flag" text={congregation} styles={styles} color={theme.gray500} /> : null}
        {outing.host ? <Line icon="home" text={[outing.host.full_name, outing.host.address].filter(Boolean).join(' · ')} styles={styles} color={theme.gray500} /> : null}
        {showCaptain && people.length ? <Line icon="user" text={people.join(' + ')} styles={styles} color={theme.gray500} /> : null}
        {blocks.length ? <Line icon="grid" text={`Manzanas: ${blocks.join(', ')}`} styles={styles} color={theme.gray500} /> : null}
        {(outing.warnings ?? []).map((warning) => (
          <View key={warning} style={styles.warn}>
            <Feather name="alert-triangle" size={14} color={theme.warningDark} />
            <Text style={styles.warnText}>{warning}</Text>
          </View>
        ))}
        <View style={styles.pills}>
          <StatusPill label={status.label} tone={status.tone} />
        </View>
      </View>
    </PressableScale>
  )
}

export default OutingCard
