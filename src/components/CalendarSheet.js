import { useRef, useState } from 'react'
import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import Button from './Button'
import { navInsetOf } from '../theme/layout'

/**
 * Calendario para elegir una fecha, con el patrón móvil de la app (como `MultiSelectField`): hoja desde abajo con
 * agarrador, título, mes con flechas, días en rejilla (semana desde el lunes) y botón "Listo". Es el mismo en
 * Android, iPhone y web, así no depende del selector del sistema.
 * Al tocar el mes y el año se abre la lista de años y luego la de meses, para llegar rápido a una fecha lejana
 * (por ejemplo una fecha de nacimiento) sin pasar mes por mes.
 *
 * @param {boolean} open - Si está abierto (cerrado no se monta)
 * @param {string} title - Título de la hoja (la etiqueta del campo)
 * @param {Date} value - Día marcado al abrir
 * @param {Date} [minimumDate] - Los días anteriores se deshabilitan
 * @param {Date} [maximumDate] - Los días posteriores se deshabilitan
 * @param {(date: Date) => void} onPick - Se llama con el día elegido al pulsar "Listo"
 * @param {() => void} onClose
 */
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

const makeStyles = (t) => ({
  backdrop: { flex: 1, backgroundColor: t.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: t.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, paddingHorizontal: 20 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: t.gray300, marginBottom: 12 },
  title: { fontFamily: font.montserratBold, fontSize: 17, color: t.textEmphasis },
  subtitle: { fontFamily: font.inter, fontSize: 13, color: t.textMuted, marginTop: 2, marginBottom: 10 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  navButton: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: t.tertiaryBg },
  month: { fontFamily: font.montserratBold, fontSize: 15, color: t.textEmphasis },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontFamily: font.interBold, fontSize: 12, color: t.gray500, paddingVertical: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  today: { borderWidth: 1, borderColor: t.navy },
  selected: { backgroundColor: t.navy },
  dayText: { fontFamily: font.montserrat, fontSize: 14, color: t.text },
  selectedText: { color: t.onBrand, fontFamily: font.montserratBold },
  disabledText: { color: t.gray300 },
  footer: { paddingTop: 12 },
  monthButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, height: 40, borderRadius: 20 },
  picker: { height: 44 * 7 },
  pickerGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingVertical: 4 },
  pickerCell: { width: '25%', height: 52, alignItems: 'center', justifyContent: 'center' },
  pickerItem: { minWidth: 64, paddingHorizontal: 10, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
})

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

const CalendarBody = ({ title = 'Selecciona la fecha', value, minimumDate, maximumDate, onPick, onClose }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const insets = useSafeAreaInsets()
  const [selected, setSelected] = useState(startOfDay(value))
  const [cursor, setCursor] = useState(new Date(value.getFullYear(), value.getMonth(), 1))
  const [view, setView] = useState('days') // 'days' | 'years' | 'months'
  const yearsRef = useRef(null)

  const today = startOfDay(new Date())
  const min = minimumDate ? startOfDay(minimumDate) : null
  const max = maximumDate ? startOfDay(maximumDate) : null
  const lead = (new Date(cursor.getFullYear(), cursor.getMonth(), 1).getDay() + 6) % 7 // lunes = 0
  const total = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate()
  const cells = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => new Date(cursor.getFullYear(), cursor.getMonth(), i + 1))]
  const shift = (months) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + months, 1))
  // Años disponibles: dentro de los límites del campo, o de 1920 a diez años adelante
  const firstYear = min ? min.getFullYear() : 1920
  const lastYear = max ? max.getFullYear() : today.getFullYear() + 10
  const years = Array.from({ length: Math.max(lastYear - firstYear + 1, 1) }, (_, i) => firstYear + i)
  const pickYear = (year) => {
    setCursor(new Date(year, cursor.getMonth(), 1))
    setView('months')
  }
  const pickMonth = (month) => {
    setCursor(new Date(cursor.getFullYear(), month, 1))
    setView('days')
  }
  // Al abrir la lista de años se baja hasta el año marcado
  const scrollToYear = () => {
    const row = Math.floor(Math.max(years.indexOf(cursor.getFullYear()), 0) / 4)
    yearsRef.current?.scrollTo({ y: Math.max(row - 2, 0) * 52, animated: false })
  }
  const label = `${selected.getDate()} de ${MONTHS[selected.getMonth()].toLowerCase()} de ${selected.getFullYear()}`

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: navInsetOf(insets) + 12 }]}>
          <View style={styles.grabber} />
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{label}</Text>

          <View style={styles.nav}>
            {view === 'days' ? (
              <Pressable style={styles.navButton} onPress={() => shift(-1)} accessibilityLabel="Mes anterior">
                <Feather name="chevron-left" size={20} color={theme.textEmphasis} />
              </Pressable>
            ) : (
              <View style={{ width: 40, height: 40 }} />
            )}
            <Pressable
              style={styles.monthButton}
              onPress={() => setView(view === 'days' ? 'years' : 'days')}
              accessibilityRole="button"
              accessibilityLabel="Elegir mes y año"
            >
              <Text style={styles.month}>
                {view === 'years' ? 'Elige el año' : view === 'months' ? `Elige el mes de ${cursor.getFullYear()}` : `${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`}
              </Text>
              <Feather name={view === 'days' ? 'chevron-down' : 'chevron-up'} size={16} color={theme.textEmphasis} />
            </Pressable>
            {view === 'days' ? (
              <Pressable style={styles.navButton} onPress={() => shift(1)} accessibilityLabel="Mes siguiente">
                <Feather name="chevron-right" size={20} color={theme.textEmphasis} />
              </Pressable>
            ) : (
              <View style={{ width: 40, height: 40 }} />
            )}
          </View>

          {view === 'years' ? (
            <ScrollView ref={yearsRef} style={styles.picker} onLayout={scrollToYear} showsVerticalScrollIndicator={false}>
              <View style={styles.pickerGrid}>
                {years.map((year) => {
                  const on = year === cursor.getFullYear()
                  return (
                    <View key={year} style={styles.pickerCell}>
                      <Pressable style={[styles.pickerItem, on && styles.selected]} onPress={() => pickYear(year)} accessibilityRole="button">
                        <Text style={[styles.dayText, on && styles.selectedText]}>{year}</Text>
                      </Pressable>
                    </View>
                  )
                })}
              </View>
            </ScrollView>
          ) : null}

          {view === 'months' ? (
            <View style={styles.picker}>
              <View style={styles.pickerGrid}>
                {MONTHS.map((month, index) => {
                  const on = index === cursor.getMonth()
                  const outside =
                    (min && new Date(cursor.getFullYear(), index + 1, 0) < min) || (max && new Date(cursor.getFullYear(), index, 1) > max)
                  return (
                    <View key={month} style={[styles.pickerCell, { width: '33.33%' }]}>
                      <Pressable
                        disabled={!!outside}
                        style={[styles.pickerItem, on && styles.selected]}
                        onPress={() => pickMonth(index)}
                        accessibilityRole="button"
                      >
                        <Text style={[styles.dayText, on && styles.selectedText, outside && styles.disabledText]}>{month.slice(0, 3)}</Text>
                      </Pressable>
                    </View>
                  )
                })}
              </View>
            </View>
          ) : null}

          {view === 'days' ? (
            <>
              <View style={styles.week}>
                {WEEKDAYS.map((day, index) => (
                  <Text key={index} style={styles.weekday}>
                    {day}
                  </Text>
                ))}
              </View>
              <View style={styles.grid}>
                {cells.map((date, index) => {
                  if (!date) return <View key={`e${index}`} style={styles.cell} />
                  const disabled = (min && date < min) || (max && date > max)
                  const on = sameDay(date, selected)
                  return (
                    <View key={index} style={styles.cell}>
                      <Pressable
                        disabled={!!disabled}
                        onPress={() => setSelected(date)}
                        style={[styles.day, sameDay(date, today) && styles.today, on && styles.selected]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on, disabled: !!disabled }}
                      >
                        <Text style={[styles.dayText, on && styles.selectedText, disabled && styles.disabledText]}>{date.getDate()}</Text>
                      </Pressable>
                    </View>
                  )
                })}
              </View>
            </>
          ) : null}

          <View style={styles.footer}>
            <Button
              variant="save"
              icon="check"
              title="Listo"
              onPress={() => {
                onPick(new Date(selected.getFullYear(), selected.getMonth(), selected.getDate(), 12))
                onClose()
              }}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

// Se monta solo al abrir, así el mes y el día marcados salen siempre del valor actual del campo
const CalendarSheet = ({ open, ...props }) => (open ? <CalendarBody {...props} /> : null)

export default CalendarSheet
