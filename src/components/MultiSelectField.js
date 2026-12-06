import { useMemo, useState } from 'react'
import { FlatList, Modal, Pressable, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Feather from '@expo/vector-icons/Feather'
import Dots from './Dots'
import useWaitingOptions from '../hooks/useWaitingOptions'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { radius, size, navInsetOf } from '../theme/layout'
import Button from './Button'
import { FieldLabel } from './forms'

/**
 * Select de varias opciones (el react-select `isMulti` de la web) con el patrón móvil: el campo se ve igual que los
 * demás (`forms.js`), las elegidas quedan como etiquetas debajo y la lista se abre como hoja desde abajo con
 * casillas de verificación, buscador y botón "Listo".
 *
 * @param {Array<{label: string, value: any}>} props.options
 * @param {Array} props.value - Valores elegidos
 * @param {Function} props.onChange - (valores) => void
 * @param {string|string[]} [props.errors]
 */
const makeStyles = (t) => ({
  group: { marginBottom: 16 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: t.surfaceAlt,
    borderWidth: 1.5,
    borderColor: t.border,
    borderRadius: radius.button,
    paddingHorizontal: 14,
    minHeight: size.input,
  },
  invalid: { borderColor: t.danger },
  boxText: { flex: 1, fontFamily: font.montserrat, fontSize: 15, color: t.textEmphasis },
  placeholder: { color: t.gray400 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: t.infoSoft, borderRadius: radius.chip, paddingHorizontal: 12, paddingVertical: 6 },
  tagText: { fontFamily: font.interSemi, fontSize: 12, color: t.navyText },
  feedback: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  feedbackText: { flexShrink: 1, fontFamily: font.inter, fontSize: 12, color: t.danger },
  backdrop: { flex: 1, backgroundColor: t.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: t.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '80%', paddingTop: 10 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: t.gray300, marginBottom: 12 },
  title: { fontFamily: font.montserratBold, fontSize: 17, color: t.textEmphasis, paddingHorizontal: 20 },
  subtitle: { fontFamily: font.inter, fontSize: 13, color: t.textMuted, paddingHorizontal: 20, marginTop: 2, marginBottom: 10 },
  search: {
    marginHorizontal: 20,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: t.border,
    borderRadius: radius.input,
    paddingHorizontal: 14,
    minHeight: 46,
    fontFamily: font.inter,
    fontSize: 14,
    color: t.textEmphasis,
  },
  option: { minHeight: 52, paddingVertical: 10, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 14, borderTopWidth: 1, borderTopColor: t.border },
  groupTitle: { fontFamily: font.poppinsSemi, fontSize: 11, letterSpacing: 0.8, color: t.textMuted, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6, textTransform: 'uppercase' },
  optionText: { flex: 1, fontFamily: font.montserrat, fontSize: 15, color: t.text },
  optionTextOn: { fontFamily: font.montserratSemi, color: t.textEmphasis },
  check: { width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: t.gray400, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: t.blue, borderColor: t.blue },
  empty: { fontFamily: font.inter, color: t.textMuted, padding: 20, textAlign: 'center' },
  footer: { paddingHorizontal: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: t.border },
})

const MultiSelectField = ({ icon, label, required, errors, value = [], onChange, options = [], placeholder = 'Selecciona una o varias opciones' }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const insets = useSafeAreaInsets()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const { empty, waiting } = useWaitingOptions(options)
  const list = Array.isArray(errors) ? errors : errors ? [errors] : []

  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase()
    return text ? options.filter((option) => String(option.label).toLowerCase().includes(text)) : options
  }, [options, query])

  const selected = options.filter((option) => value.includes(option.value))
  const toggle = (item) => onChange(value.includes(item) ? value.filter((current) => current !== item) : [...value, item])
  const close = () => {
    setOpen(false)
    setQuery('')
  }

  return (
    <View style={styles.group}>
      <FieldLabel icon={icon} label={label} required={required} />
      <Pressable style={[styles.box, list.length > 0 && styles.invalid, empty && { opacity: 0.6 }]} onPress={empty ? undefined : () => setOpen(true)}>
        <Text style={[styles.boxText, !selected.length && styles.placeholder]} numberOfLines={1}>
          {selected.length ? `${selected.length} seleccionado${selected.length === 1 ? '' : 's'}` : empty && !waiting ? 'Sin opciones disponibles' : placeholder}
        </Text>
        {waiting ? <Dots /> : <Feather name="chevron-down" size={16} color={theme.gray500} />}
      </Pressable>
      {selected.length ? (
        <View style={styles.tags}>
          {selected.map((option) => (
            <Pressable key={String(option.value)} style={styles.tag} onPress={() => toggle(option.value)} accessibilityLabel={`Quitar ${option.label}`}>
              <Text style={styles.tagText}>{option.label}</Text>
              <Feather name="x" size={13} color={theme.navyText} />
            </Pressable>
          ))}
        </View>
      ) : null}
      {list.map((message, index) => (
        <View key={index} style={styles.feedback}>
          <Feather name="alert-circle" size={13} color={theme.danger} />
          <Text style={styles.feedbackText}>{message}</Text>
        </View>
      ))}

      <Modal visible={open} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
        <Pressable style={styles.backdrop} onPress={close}>
          <Pressable style={[styles.sheet, { paddingBottom: navInsetOf(insets) + 12 }]}>
            <View style={styles.grabber} />
            <Text style={styles.title}>{label}</Text>
            <Text style={styles.subtitle}>
              {selected.length ? `${selected.length} de ${options.length} seleccionad${selected.length === 1 ? 'o' : 'os'}` : 'Marca las opciones que apliquen'}
            </Text>
            {options.length > 8 ? (
              <TextInput value={query} onChangeText={setQuery} placeholder="Buscar..." placeholderTextColor={theme.gray400} style={styles.search} autoCorrect={false} />
            ) : null}
            <FlatList
              data={filtered}
              keyExtractor={(item) => String(item.value)}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={<Text style={styles.empty}>Sin opciones</Text>}
              renderItem={({ item, index }) => {
                const active = value.includes(item.value)
                // Opcional: `group` agrupa las opciones consecutivas bajo un encabezado (como los grupos del react-select)
                const header = item.group && item.group !== filtered[index - 1]?.group ? item.group : null
                return (
                  <>
                    {header ? <Text style={styles.groupTitle}>{header}</Text> : null}
                    <Pressable style={styles.option} onPress={() => toggle(item.value)} accessibilityRole="checkbox" accessibilityState={{ checked: active }}>
                      <View style={[styles.check, active && styles.checkOn]}>{active ? <Feather name="check" size={15} color={theme.onBrand} /> : null}</View>
                      <Text style={[styles.optionText, active && styles.optionTextOn]}>{item.label}</Text>
                    </Pressable>
                  </>
                )
              }}
            />
            <View style={styles.footer}>
              <Button variant="save" icon="check" title={selected.length ? `Listo (${selected.length})` : 'Listo'} onPress={close} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

export default MultiSelectField
