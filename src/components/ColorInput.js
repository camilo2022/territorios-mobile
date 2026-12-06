import { useRef, useState } from 'react'
import { Modal, Pressable, Text, TextInput, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { radius } from '../theme/layout'
import Button from './Button'
import { FieldLabel } from './forms'

/**
 * Input de color libre (#RRGGBB): muestra el color y su código; al tocarlo abre una hoja con vista previa, campo
 * hexadecimal y tres barras (matiz, saturación y brillo) que se tocan o arrastran, sin dependencias nativas.
 * Aceptar guarda el color normalizado en minúsculas; Cancelar deja el anterior.
 *
 * @param {string} value - '#rrggbb'
 * @param {(hex: string) => void} onChange
 */
const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i

/** '#ABC' | 'abc123' → '#aabbcc' / '#abc123'; null si no es válido. */
export const normalizeHex = (text) => {
  const m = HEX.exec(String(text ?? '').trim())
  if (!m) return null
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1]
  return `#${h.toLowerCase()}`
}

const hexToHsv = (hex) => {
  const n = normalizeHex(hex) ?? '#1857b6'
  const r = parseInt(n.slice(1, 3), 16) / 255
  const g = parseInt(n.slice(3, 5), 16) / 255
  const b = parseInt(n.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  let h = 0
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max }
}

const hsvToHex = ({ h, s, v }) => {
  const f = (n) => {
    const k = (n + h / 60) % 6
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255)
  }
  return `#${[f(5), f(3), f(1)].map((x) => x.toString(16).padStart(2, '0')).join('')}`
}

const makeStyles = (t) => ({
  group: { marginBottom: 16 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: t.border, borderRadius: radius.input, padding: 10, backgroundColor: t.surfaceAlt },
  swatch: { width: 36, height: 36, borderRadius: 10, borderWidth: 1, borderColor: t.border },
  code: { flex: 1, fontFamily: font.interSemi, fontSize: 15, color: t.textEmphasis },
  backdrop: { flex: 1, backgroundColor: t.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: t.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 14 },
  title: { fontFamily: font.montserratBold, fontSize: 17, color: t.textEmphasis },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  preview: { width: 64, height: 64, borderRadius: 16, borderWidth: 1, borderColor: t.border },
  input: { flex: 1, borderWidth: 1.5, borderColor: t.border, borderRadius: radius.input, paddingHorizontal: 12, height: 48, fontFamily: font.interSemi, fontSize: 16, color: t.textEmphasis, backgroundColor: t.surfaceAlt },
  inputError: { borderColor: t.danger },
  label: { fontFamily: font.inter, fontSize: 12, color: t.textMuted, marginBottom: 6 },
  bar: { height: 30, borderRadius: 15, overflow: 'hidden', flexDirection: 'row', borderWidth: 1, borderColor: t.border },
  thumb: { position: 'absolute', top: -3, width: 22, height: 36, marginLeft: -11, borderRadius: 11, borderWidth: 3, borderColor: '#ffffff', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 3, elevation: 3 },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 6 },
})

const STEPS = 24

/** Barra horizontal con gradiente por tramos (sin dependencias) y un tirador que se arrastra o se toca. */
const Slider = ({ label, value, colorAt, onChange }) => {
  const styles = useStyles(makeStyles)
  // Gestos con las props de respuesta de View (tocar o arrastrar sobre la barra), sin PanResponder
  const width = useRef(1)
  const set = (e) => onChange(Math.min(1, Math.max(0, e.nativeEvent.locationX / width.current)))
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View
        onLayout={(e) => (width.current = e.nativeEvent.layout.width || 1)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={set}
        onResponderMove={set}
      >
        <View style={styles.bar} pointerEvents="none">
          {Array.from({ length: STEPS }, (_, i) => <View key={i} style={{ flex: 1, backgroundColor: colorAt(i / (STEPS - 1)) }} />)}
        </View>
        <View pointerEvents="none" style={[styles.thumb, { left: `${value * 100}%`, backgroundColor: colorAt(value) }]} />
      </View>
    </View>
  )
}

const ColorInput = ({ icon = 'droplet', label = 'Color', value, onChange }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const current = normalizeHex(value) ?? '#1857b6'
  const [open, setOpen] = useState(false)
  const [hsv, setHsv] = useState(() => hexToHsv(current))
  const [text, setText] = useState(current)
  const draft = hsvToHex(hsv)
  const invalid = !normalizeHex(text)

  const start = () => {
    setHsv(hexToHsv(current))
    setText(current)
    setOpen(true)
  }
  const update = (patch) => {
    const next = { ...hsv, ...patch }
    setHsv(next)
    setText(hsvToHex(next))
  }
  const typed = (t) => {
    setText(t)
    const hex = normalizeHex(t)
    if (hex) setHsv(hexToHsv(hex))
  }
  const accept = () => {
    onChange(normalizeHex(text) ?? draft)
    setOpen(false)
  }

  return (
    <View style={styles.group}>
      <FieldLabel icon={icon} label={label} />
      <Pressable style={styles.field} onPress={start} accessibilityRole="button" accessibilityLabel={`Color ${current}. Toca para cambiarlo`}>
        <View style={[styles.swatch, { backgroundColor: current }]} />
        <Text style={styles.code}>{current.toUpperCase()}</Text>
        <Feather name="edit-2" size={18} color={theme.gray500} />
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.title}>Escoge un color</Text>
            <View style={styles.previewRow}>
              <View style={[styles.preview, { backgroundColor: normalizeHex(text) ?? draft }]} />
              <TextInput
                style={[styles.input, invalid && styles.inputError]}
                value={text}
                onChangeText={typed}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={7}
                placeholder="#1857B6"
                placeholderTextColor={theme.gray400}
                accessibilityLabel="Código del color (#RRGGBB)"
              />
            </View>
            {invalid ? <Text style={{ fontFamily: font.inter, fontSize: 12, color: theme.danger }}>Escribe un color como #1857B6.</Text> : null}
            <Slider label="Matiz" value={hsv.h / 360} colorAt={(x) => hsvToHex({ h: x * 360, s: 1, v: 1 })} onChange={(x) => update({ h: x * 360 })} />
            <Slider label="Saturación" value={hsv.s} colorAt={(x) => hsvToHex({ ...hsv, s: x })} onChange={(x) => update({ s: x })} />
            <Slider label="Brillo" value={hsv.v} colorAt={(x) => hsvToHex({ ...hsv, v: x })} onChange={(x) => update({ v: x })} />
            <View style={styles.buttons}>
              <Button title="Cancelar" variant="light" style={{ flex: 1 }} onPress={() => setOpen(false)} />
              <Button title="Aceptar" icon="check" style={{ flex: 1 }} disabled={invalid} onPress={accept} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

export default ColorInput
