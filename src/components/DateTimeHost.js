import { createElement, useEffect, useRef } from 'react'
import { Modal, Platform, Pressable, Text, View } from 'react-native'
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker'
import CalendarSheet from './CalendarSheet'
import { useStyles } from '../theme/ThemeContext'
import { font } from '../theme/fonts'

/**
 * Abre el selector de fecha u hora. La fecha usa el calendario de la app (`CalendarSheet`); la hora, según la
 * plataforma (el componente nativo solo funciona dentro de un teléfono):
 * - Android: diálogo nativo (calendario o reloj).
 * - iPhone: hoja desde abajo con el calendario/reloj y botón Aceptar.
 * - Web: el selector del navegador (`<input type="date|time">`) sobre un fondo que cierra al tocar fuera.
 *
 * @param {boolean} open - Si el selector está abierto
 * @param {'date'|'time'} mode
 * @param {Date} value - Valor inicial
 * @param {(date: Date) => void} onPick - Se llama con lo elegido
 * @param {() => void} onClose - Se llama al cerrar, haya o no elegido
 */
const makeStyles = (t) => ({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  center: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: t.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, paddingBottom: 28 },
  dialog: { backgroundColor: t.surface, borderRadius: 16, padding: 20, width: '100%', maxWidth: 360, gap: 12 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 20, marginBottom: 4 },
  cancel: { fontFamily: font.montserratBold, fontSize: 14, color: t.textMuted },
  accept: { fontFamily: font.montserratBold, fontSize: 14, color: t.blueAccent },
  title: { fontFamily: font.montserratBold, fontSize: 15, color: t.textEmphasis },
})

const pad = (n) => String(n).padStart(2, '0')

const DateTimeHost = ({ open, mode = 'date', title, value, onPick, onClose, minimumDate, maximumDate }) => {
  const styles = useStyles(makeStyles)
  const picked = useRef(value)

  useEffect(() => {
    if (!open || mode === 'date' || Platform.OS !== 'android') return
    DateTimePickerAndroid.open({
      value,
      mode,
      is24Hour: false,
      minimumDate,
      maximumDate,
      onChange: (event, selected) => {
        if (event.type === 'set' && selected) onPick(selected)
        onClose()
      },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Las fechas usan el calendario de la app en todas las plataformas
  if (mode === 'date') {
    return <CalendarSheet open={open} title={title} value={value} minimumDate={minimumDate} maximumDate={maximumDate} onPick={onPick} onClose={onClose} />
  }

  if (!open || Platform.OS === 'android') return null

  if (Platform.OS === 'web') {
    const iso = mode === 'date' ? `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}` : `${pad(value.getHours())}:${pad(value.getMinutes())}`
    const min = minimumDate ? `${minimumDate.getFullYear()}-${pad(minimumDate.getMonth() + 1)}-${pad(minimumDate.getDate())}` : undefined
    const max = maximumDate ? `${maximumDate.getFullYear()}-${pad(maximumDate.getMonth() + 1)}-${pad(maximumDate.getDate())}` : undefined
    return (
      <Modal transparent animationType="fade" onRequestClose={onClose}>
        <Pressable style={styles.center} onPress={onClose}>
          <Pressable style={styles.dialog} onPress={() => {}}>
            <Text style={styles.title}>{mode === 'date' ? 'Selecciona la fecha' : 'Selecciona la hora'}</Text>
            {createElement('input', {
              type: mode,
              defaultValue: iso,
              min,
              max,
              autoFocus: true,
              style: { fontSize: 16, padding: 10, borderRadius: 8, border: '1px solid #ccc', width: '100%', boxSizing: 'border-box' },
              onChange: (event) => {
                const text = event.target.value
                if (!text) return
                const next = new Date(value)
                if (mode === 'date') {
                  const [y, m, d] = text.split('-').map(Number)
                  next.setFullYear(y, m - 1, d)
                } else {
                  const [h, mi] = text.split(':').map(Number)
                  next.setHours(h, mi, 0, 0)
                }
                onPick(next)
                onClose()
              },
            })}
            <View style={styles.actions}>
              <Pressable onPress={onClose}>
                <Text style={styles.cancel}>Cancelar</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    )
  }

  // iPhone: el valor se confirma con Aceptar
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.actions}>
            <Pressable onPress={onClose}>
              <Text style={styles.cancel}>Cancelar</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                onPick(picked.current)
                onClose()
              }}
            >
              <Text style={styles.accept}>Aceptar</Text>
            </Pressable>
          </View>
          <DateTimePicker
            value={value}
            mode={mode}
            display={mode === 'date' ? 'inline' : 'spinner'}
            is24Hour={false}
            minimumDate={minimumDate}
            maximumDate={maximumDate}
            onChange={(event, selected) => {
              if (selected) picked.current = selected
            }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  )
}

export default DateTimeHost
