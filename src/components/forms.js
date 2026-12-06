import { useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, Modal, Pressable, Switch, Text, TextInput, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import DateTimeHost from './DateTimeHost'
import Dots from './Dots'
import { useErrorReveal, useFormKeyboard } from './FormScreen'
import useWaitingOptions from '../hooks/useWaitingOptions'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'

/**
 * Campos de formulario con el estilo de la web: etiqueta con ícono y asterisco rojo si es obligatorio, valor en
 * Montserrat, borde rojo con el mensaje del backend (ícono de alerta + texto) cuando hay error.
 */
const makeStyles = (t) => ({
  group: { marginBottom: 16 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  labelText: { fontFamily: font.inter, fontSize: 14, color: t.gray800 },
  required: { color: t.danger, marginLeft: -4 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: t.surfaceAlt,
    borderWidth: 1.5,
    borderColor: t.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    minHeight: 52,
  },
  focused: { borderColor: t.focus, backgroundColor: t.surface },
  // `bare`: dentro de una celda de tabla el campo se ve como texto plano (sin caja) hasta que se toca
  bare: { backgroundColor: 'transparent', borderWidth: 0, borderRadius: 8, paddingHorizontal: 4, minHeight: 40, gap: 4, justifyContent: 'center' },
  bareInvalid: { borderWidth: 1.5, borderColor: t.danger },
  bareFocused: { borderWidth: 1.5, borderColor: t.focus, backgroundColor: t.surfaceAlt, paddingHorizontal: 6 },
  bareText: { fontSize: 13, textAlign: 'center' },
  invalid: { borderColor: t.danger },
  prefix: { fontFamily: font.montserratBold, fontSize: 15, color: t.gray500, marginRight: 2 },
  input: { flex: 1, fontFamily: font.montserrat, fontSize: 15, color: t.textEmphasis, paddingVertical: 10 },
  value: { flex: 1, fontFamily: font.montserrat, fontSize: 15, color: t.textEmphasis },
  placeholder: { color: t.gray400 },
  feedback: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  feedbackText: { flexShrink: 1, fontFamily: font.inter, fontSize: 12, color: t.danger },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sheetBackdrop: { flex: 1, backgroundColor: t.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: t.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '75%',
    paddingBottom: 16,
  },
  groupTitle: { fontFamily: font.poppinsSemi, fontSize: 12, letterSpacing: 0.5, textTransform: 'uppercase', color: t.navyText, paddingTop: 14, paddingBottom: 4, paddingRight: 16 },
  sheetTitle: { fontFamily: font.montserratBold, fontSize: 16, color: t.textEmphasis, padding: 16 },
  sheetSearch: {
    marginHorizontal: 16,
    marginBottom: 8,
    borderWidth: 1.5,
    borderColor: t.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 46,
    backgroundColor: t.surfaceAlt,
    fontFamily: font.inter,
    fontSize: 14,
    color: t.textEmphasis,
  },
  option: { minHeight: 48, paddingVertical: 12, paddingHorizontal: 16, marginHorizontal: 8, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  optionSelected: { backgroundColor: t.blue },
  optionText: { flex: 1, fontFamily: font.montserrat, fontSize: 14, color: t.text },
  optionTextSelected: { color: t.onBrand, fontFamily: font.montserratSemi },
  empty: { fontFamily: font.inter, color: t.textMuted, padding: 16, textAlign: 'center' },
})

const Errors = ({ errors }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const list = Array.isArray(errors) ? errors : errors ? [errors] : []
  return list.map((message, index) => (
    <View key={index} style={styles.feedback}>
      <Feather name="alert-circle" size={13} color={theme.danger} />
      <Text style={styles.feedbackText}>{message}</Text>
    </View>
  ))
}

/** Etiqueta de campo: ícono + texto + asterisco rojo si es obligatorio. */
export const FieldLabel = ({ icon, label, required, aside }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  if (!label && !icon) return null
  return (
    <View style={styles.label}>
      {icon ? <Feather name={icon} size={15} color={theme.gray700} /> : null}
      <Text style={styles.labelText}>{label}</Text>
      {required ? <Text style={[styles.labelText, styles.required]}>*</Text> : null}
      {aside ? <View style={{ marginLeft: 'auto' }}>{aside}</View> : null}
    </View>
  )
}

// Búsqueda sin distinguir tildes ni mayúsculas ("MEDELLIN" encuentra "MEDELLÍN"), como el buscador de los listados
export const normalizeSearch = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

export const InputField = ({ ref, icon, label, required, errors, value, onChangeText, upper = false, prefix, bare = false, deferred = false, onFocus, onBlur, ...rest }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const [focused, setFocused] = useState(false)
  // Dentro de un FormScreen, al enfocar el campo el formulario se desplaza para dejarlo visible sobre el teclado y el pie
  const form = useFormKeyboard()
  const groupRef = useRef(null)
  useErrorReveal(groupRef, errors)
  // Tecla "Siguiente" (M-27): dentro de un FormScreen cada campo de una línea pasa al siguiente SIN cerrar el teclado;
  // el último muestra "Listo" y cierra el teclado. Si el formulario define su propio returnKeyType/onSubmitEditing, manda
  const inputRef = useRef(null)
  // El nodo también en estado, para saber en el render si este campo es el último del formulario
  const [inputNode, setInputNode] = useState(null)
  const setInputRef = (node) => {
    inputRef.current = node
    if (node && node !== inputNode) setInputNode(node)
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }
  const registerInput = form?.registerInput
  useEffect(() => registerInput?.(() => inputRef.current), [registerInput])
  const isLast = !!inputNode && form?.lastNode === inputNode
  const chain = !!form && !rest.multiline && rest.onSubmitEditing === undefined && rest.returnKeyType === undefined
  const chainProps = chain
    ? {
        returnKeyType: isLast ? 'done' : 'next',
        submitBehavior: isLast ? 'blurAndSubmit' : 'submit',
        blurOnSubmit: isLast,
        onSubmitEditing: () => form.focusNext(inputRef.current),
      }
    : {}
  // `deferred`: en pantallas pesadas (la ficha técnica) lo que se teclea se ve al instante y el cambio se avisa al padre
  // a los 250 ms de dejar de escribir (o al salir del campo), para no redibujar toda la pantalla en cada letra
  const [local, setLocal] = useState(null)
  const timer = useRef(null)
  const pending = useRef(null)
  const emit = useRef(onChangeText)
  useEffect(() => {
    emit.current = onChangeText
  })
  const flush = () => {
    clearTimeout(timer.current)
    if (pending.current === null) return
    const next = pending.current
    pending.current = null
    emit.current(next)
    setLocal(null)
  }
  useEffect(() => () => {
    clearTimeout(timer.current)
    if (pending.current !== null) emit.current(pending.current)
  }, [])
  const change = (text) => {
    const next = upper ? text.toUpperCase() : text
    if (!deferred) return onChangeText(next)
    setLocal(next)
    pending.current = next
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, 250)
  }
  const invalid = Array.isArray(errors) ? errors.length > 0 : !!errors
  return (
    <View ref={groupRef} collapsable={false} style={styles.group} onLayout={form?.recomputeLast}>
      <FieldLabel icon={icon} label={label} required={required} />
      <View style={[styles.box, bare && styles.bare, focused && (bare ? styles.bareFocused : styles.focused), invalid && (bare ? styles.bareInvalid : styles.invalid)]}>
        {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
        <TextInput
          ref={setInputRef}
          value={local ?? value ?? ''}
          onChangeText={change}
          style={[styles.input, bare && styles.bareText]}
          placeholderTextColor={theme.gray400}
          autoCapitalize={upper ? 'characters' : 'none'}
          {...chainProps}
          {...rest}
          onFocus={(event) => {
            setFocused(true)
            form?.reveal(groupRef.current)
            onFocus?.(event)
          }}
          onBlur={(event) => {
            setFocused(false)
            flush()
            onBlur?.(event)
          }}
        />
      </View>
      <Errors errors={errors} />
    </View>
  )
}

export const SwitchField = ({ icon, label, value, onValueChange, errors }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  return (
    <View style={styles.group}>
      <View style={styles.switchRow}>
        <FieldLabel icon={icon} label={label} />
        <Switch
          value={!!value}
          onValueChange={onValueChange}
          trackColor={{ false: theme.gray300, true: theme.blue }}
          thumbColor={theme.white}
          activeThumbColor={theme.white}
        />
      </View>
      <Errors errors={errors} />
    </View>
  )
}

/** Fecha como 'AAAA-MM-DD' (formato que espera el backend). Se elige con el selector nativo. */
/** `minimumDate` / `maximumDate` (objetos Date) limitan lo que se puede elegir, como `min`/`max` del input date de la web. */
export const DateField = ({ icon = 'calendar', label, required, errors, value, onChange, minimumDate, maximumDate, disabled = false, bare = false }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const [open, setOpen] = useState(false)
  const invalid = Array.isArray(errors) ? errors.length > 0 : !!errors
  const groupRef = useRef(null)
  useErrorReveal(groupRef, errors)
  // Sin valor, el calendario abre en hoy; si hoy queda fuera del máximo (por ejemplo la mayoría de edad), abre en el máximo
  const now = new Date()
  const date = value ? new Date(`${String(value).slice(0, 10)}T12:00:00`) : maximumDate && now > maximumDate ? maximumDate : now
  const show = value ? String(value).slice(0, 10).split('-').reverse().join('/') : null

  const handle = (selected) => {
    const y = selected.getFullYear()
    const m = String(selected.getMonth() + 1).padStart(2, '0')
    const d = String(selected.getDate()).padStart(2, '0')
    onChange(`${y}-${m}-${d}`)
  }

  return (
    <View ref={groupRef} collapsable={false} style={styles.group}>
      <FieldLabel icon={bare ? undefined : icon} label={label} required={required} />
      <Pressable style={[styles.box, bare && styles.bare, invalid && (bare ? styles.bareInvalid : styles.invalid), disabled && { opacity: 0.5 }]} disabled={disabled} onPress={() => setOpen(true)}>
        <Text style={[styles.value, bare && styles.bareText, !show && styles.placeholder]}>{show ?? (bare ? '' : 'DD/MM/AAAA')}</Text>
        {value && !disabled && !bare ? (
          <Pressable onPress={() => onChange('')} hitSlop={10}>
            <Feather name="x" size={16} color={theme.gray500} />
          </Pressable>
        ) : null}
      </Pressable>
      <DateTimeHost open={open} mode="date" title={label} value={date} onPick={handle} onClose={() => setOpen(false)} minimumDate={minimumDate} maximumDate={maximumDate} />
      <Errors errors={errors} />
    </View>
  )
}

/**
 * Lista desplegable con buscador (el react-select de la web). `options` = [{ label, value }].
 * Se abre como una hoja desde abajo, más cómoda para el dedo.
 * Con `renderIcon(valor, color)` cada opción (y el valor elegido) muestra su ícono, útil para elegir íconos.
 * Una opción puede traer `groups` (['Proceso', 'Subproceso']): la lista muestra esos títulos como encabezados y
 * `summary` es el texto que queda en el campo al elegirla (por defecto, su `label`).
 * `disabled` apaga solo el campo (no el título) y `aside` pone un texto al extremo derecho del título.
 */
const toneColors = (theme, tone) => {
  switch (tone) {
    case 'success':
      return { bg: theme.successSoft, fg: theme.successDark }
    case 'info':
      return { bg: theme.infoSoft, fg: theme.isDark ? theme.blue : theme.blueAccent }
    case 'danger':
      return { bg: theme.dangerSoft, fg: theme.dangerDark }
    default:
      return { bg: theme.warningSoft, fg: theme.warningDark }
  }
}

export const SelectField = ({ icon, label, required, errors, value, onChange, options = [], placeholder = 'Seleccione...', clearable = false, renderIcon, disabled = false, aside, tone, bare = false }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const { empty, waiting } = useWaitingOptions(options)
  const invalid = Array.isArray(errors) ? errors.length > 0 : !!errors
  const groupRef = useRef(null)
  useErrorReveal(groupRef, errors)
  // Se compara como texto, igual que la web: un valor guardado como "5" debe encontrar la opción 5
  const same = (a, b) => a !== null && a !== undefined && b !== null && b !== undefined && String(a) === String(b)
  const selected = options.find((option) => same(option.value, value))
  // `tone`: (valor) => 'success'|'info'|'danger'|'warning'; el propio select toma el color del estado elegido, como en la web
  const tinted = tone && selected ? toneColors(theme, tone(selected.value)) : null
  const filtered = useMemo(() => {
    const text = normalizeSearch(query)
    return text ? options.filter((option) => normalizeSearch([option.label, ...(option.groups ?? [])].join(' ')).includes(text)) : options
  }, [options, query])

  // Con grupos, la lista intercala un encabezado cada vez que cambia el proceso (o el subproceso) de la opción
  const rows = useMemo(() => {
    if (!filtered.some((option) => option.groups?.length)) return filtered.map((option) => ({ kind: 'item', option, depth: 0 }))
    const out = []
    let previous = []
    filtered.forEach((option) => {
      const path = option.groups ?? []
      path.forEach((title, level) => {
        if (path.slice(0, level + 1).join('/') !== previous.slice(0, level + 1).join('/')) out.push({ kind: 'header', title, level, key: `h${level}:${path.slice(0, level + 1).join('/')}` })
      })
      out.push({ kind: 'item', option, depth: path.length })
      previous = path
    })
    return out
  }, [filtered])

  return (
    <View ref={groupRef} collapsable={false} style={styles.group}>
      <FieldLabel icon={icon} label={label} required={required} aside={aside} />
      <Pressable style={[styles.box, bare && styles.bare, tinted && { backgroundColor: tinted.bg, borderColor: tinted.fg }, invalid && (bare ? styles.bareInvalid : styles.invalid), (disabled || (empty && !selected)) && { opacity: bare ? 1 : 0.6 }]} onPress={disabled || (empty && !selected) ? undefined : () => setOpen(true)}>
        {renderIcon && selected ? renderIcon(selected.value, theme.navyText) : null}
        <Text style={[styles.value, bare && styles.bareText, !selected && styles.placeholder, tinted && { color: tinted.fg, fontFamily: font.interSemi }]} numberOfLines={1}>
          {selected?.summary ?? selected?.label ?? (bare ? '' : empty && !waiting ? 'Sin opciones disponibles' : placeholder)}
        </Text>
        {clearable && selected && !bare ? (
          <Pressable onPress={() => onChange(null)} hitSlop={10}>
            <Feather name="x" size={16} color={theme.gray500} />
          </Pressable>
        ) : null}
        {bare ? null : waiting && !selected ? <Dots /> : <Feather name="chevron-down" size={16} color={theme.gray500} />}
      </Pressable>
      <Errors errors={errors} />

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet}>
            <Text style={styles.sheetTitle}>{label}</Text>
            {options.length > 8 ? (
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Buscar..."
                placeholderTextColor={theme.gray400}
                style={styles.sheetSearch}
              />
            ) : null}
            <FlatList
              data={rows}
              keyExtractor={(row) => (row.kind === 'header' ? row.key : String(row.option.value))}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              ListEmptyComponent={<Text style={styles.empty}>Sin opciones</Text>}
              renderItem={({ item: row }) => {
                if (row.kind === 'header') return <Text style={[styles.groupTitle, { paddingLeft: 16 + row.level * 14 }]}>{row.title}</Text>
                const item = row.option
                const active = same(item.value, value)
                return (
                  <Pressable
                    style={[styles.option, active && styles.optionSelected, row.depth > 0 && { paddingLeft: 16 + row.depth * 14 }]}
                    onPress={() => {
                      onChange(item.value)
                      setOpen(false)
                      setQuery('')
                    }}
                  >
                    {renderIcon ? <View style={{ width: 28, alignItems: 'center' }}>{renderIcon(item.value, active ? theme.onBrand : theme.navyText)}</View> : null}
                    <Text style={[styles.optionText, active && styles.optionTextSelected, !active && tone && { color: toneColors(theme, tone(item.value)).fg }]}>{item.label}</Text>
                    {active ? <Feather name="check" size={16} color={theme.onBrand} /> : null}
                  </Pressable>
                )
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

/** Hora como 'HH:mm' (24 h, el formato que se combina con la fecha). Se elige con el selector nativo. */
export const TimeField = ({ icon = 'clock', label, required, errors, value, onChange }) => {
  const styles = useStyles(makeStyles)
  const [open, setOpen] = useState(false)
  const invalid = Array.isArray(errors) ? errors.length > 0 : !!errors
  const [hh, mm] = (value || '09:00').split(':').map(Number)
  const date = new Date()
  date.setHours(hh || 0, mm || 0, 0, 0)
  const hours = hh || 0
  const show = value ? `${hours % 12 === 0 ? 12 : hours % 12}:${String(mm || 0).padStart(2, '0')} ${hours < 12 ? 'a. m.' : 'p. m.'}` : null

  return (
    <View style={styles.group}>
      <FieldLabel icon={icon} label={label} required={required} />
      <Pressable style={[styles.box, invalid && styles.invalid]} onPress={() => setOpen(true)}>
        <Text style={[styles.value, !show && styles.placeholder]}>{show ?? 'HH:MM'}</Text>
      </Pressable>
      <DateTimeHost
        open={open}
        mode="time"
        title={label}
        value={date}
        onPick={(picked) => onChange(`${String(picked.getHours()).padStart(2, '0')}:${String(picked.getMinutes()).padStart(2, '0')}`)}
        onClose={() => setOpen(false)}
      />
      <Errors errors={errors} />
    </View>
  )
}
