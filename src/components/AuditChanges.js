import { useState } from 'react'
import { Text, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { radius } from '../theme/layout'
import PressableScale from './PressableScale'

/**
 * Cambios de un registro de auditoría: Campo · Antes → Después, como la tabla de la web
 * (kanri-frontend/src/views/pages/logs/AuditChanges.js), pero apilada para pantallas angostas.
 *
 * El backend manda `resolved` ({ campo_id: { id: nombre } }, ver App\Support\AuditResolver): con eso se muestra
 * "MEDIO → OSCURO PD" en lugar de "189 → 191". Un botón alterna con el JSON crudo.
 */
const FIELD_LABELS = {
  id: 'ID',
  name: 'Nombre',
  names: 'Nombres',
  last_names: 'Apellidos',
  description: 'Descripción',
  code: 'Código',
  email: 'Correo',
  phone: 'Teléfono',
  address: 'Dirección',
  status: 'Estado',
  active: 'Activo',
  settings: 'Configuración',
  item_id: 'Ítem',
  reference: 'Referencia',
  observations: 'Observaciones',
  created_at: 'Creado',
  updated_at: 'Actualizado',
  deleted_at: 'Desactivado',
  garment_type_id: 'Tipo de prenda',
  wash_tone_id: 'Tono de lavado',
  color_id: 'Color',
  waistband_type_id: 'Tipo de pretina',
  boot_type_id: 'Tipo de bota',
  yoke_type_id: 'Tipo de canesú',
  back_type_id: 'Tipo de trasero',
  subgroup_id: 'Subgrupo',
  group_id: 'Grupo',
  category_id: 'Categoría',
  subcategory_id: 'Subcategoría',
  supplier_id: 'Proveedor',
  blood_type_id: 'Tipo de sangre',
  document_type_id: 'Tipo de documento',
  gender_id: 'Género',
  permission_id: 'Permiso',
  trademark_id: 'Marca',
  collection_id: 'Colección',
  product_id: 'Producto',
  technical_sheet_id: 'Ficha técnica',
  production_order_id: 'Orden de producción',
  production_order_detail_id: 'Detalle de la orden',
  size_id: 'Talla',
  model_id: 'Modelo',
  position_id: 'Cargo',
  area_id: 'Área',
  user_id: 'Usuario',
  role_id: 'Rol',
  quantity: 'Cantidad',
  movement_id: 'Movimiento',
  movement_detail_id: 'Detalle de movimiento',
  model_type: 'Tipo de modelo',
  date: 'Fecha',
  type: 'Tipo',
  title: 'Título',
  consecutive: 'Consecutivo',
  workstation: 'Estación de trabajo',
}

export const fieldLabel = (key) =>
  FIELD_LABELS[key] ||
  key
    .replace(/_id$/, '')
    .replace(/_/g, ' ')
    .replace(/^./, (c) => c.toUpperCase())

/** Convierte el user agent en "Chrome 150 · Windows (Computador)" (misma lógica que la web). */
export const parseDevice = (ua) => {
  if (!ua) return null
  if (/symfony/i.test(ua)) return 'Sistema (comando o proceso interno)'
  if (/expo|okhttp|cfnetwork/i.test(ua) && !/mozilla/i.test(ua)) {
    return /android|okhttp/i.test(ua) ? 'App móvil · Android' : 'App móvil · iPhone'
  }
  let browser = null
  let m
  if ((m = /edg\/(\d+)/i.exec(ua))) browser = `Edge ${m[1]}`
  else if ((m = /opr\/(\d+)/i.exec(ua))) browser = `Opera ${m[1]}`
  else if ((m = /(?:chrome|crios)\/(\d+)/i.exec(ua))) browser = `Chrome ${m[1]}`
  else if ((m = /firefox\/(\d+)/i.exec(ua))) browser = `Firefox ${m[1]}`
  else if ((m = /version\/(\d+).*safari/i.exec(ua))) browser = `Safari ${m[1]}`

  let os = 'Dispositivo desconocido'
  let kind = ''
  if (/iphone/i.test(ua)) [os, kind] = ['iPhone', 'Celular']
  else if (/ipad/i.test(ua)) [os, kind] = ['iPad', 'Tableta']
  else if (/android/i.test(ua)) [os, kind] = ['Android', /mobile/i.test(ua) ? 'Celular' : 'Tableta']
  else if (/windows/i.test(ua)) [os, kind] = ['Windows', 'Computador']
  else if (/mac os x|macintosh/i.test(ua)) [os, kind] = ['macOS', 'Computador']
  else if (/linux/i.test(ua)) [os, kind] = ['Linux', 'Computador']
  return `${browser || 'Navegador desconocido'} · ${os}${kind ? ` (${kind})` : ''}`
}

const isDateKey = (key) => /_at$|_date$|^date$/.test(key)

const formatDate = (value) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  const p = (n) => String(n).padStart(2, '0')
  const h = date.getHours() % 12 || 12
  return `${p(date.getDate())}/${p(date.getMonth() + 1)}/${date.getFullYear()} ${p(h)}:${p(date.getMinutes())} ${date.getHours() < 12 ? 'AM' : 'PM'}`
}

const formatScalar = (key, value, resolved) => {
  const name = resolved?.[key]?.[value]
  if (name !== undefined && name !== null) return String(name)
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  if (isDateKey(key)) {
    const text = formatDate(value)
    if (text) return text
  }
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

const isEmpty = (v) => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0)
const isList = (v) => Array.isArray(v) && v.every((x) => typeof x !== 'object' || x === null)

// Diferencia entre dos números: "+15.000 (5,6%)"
const diffOf = (before, after) => {
  if (isEmpty(before) || isEmpty(after) || typeof before === 'boolean') return null
  const x = Number(before)
  const y = Number(after)
  if (Number.isNaN(x) || Number.isNaN(y) || x === y) return null
  const d = y - x
  const pct = x !== 0 ? ` (${((Math.abs(d) / Math.abs(x)) * 100).toLocaleString('es-CO', { maximumFractionDigits: 1 })}%)` : ''
  return `${d > 0 ? '+' : '-'}${Math.abs(d).toLocaleString('es-CO')}${pct}`
}

const MAX_TEXT = 80

export const changedFields = (audit) =>
  Array.from(new Set([...Object.keys(audit?.old_values || {}), ...Object.keys(audit?.new_values || {})]))

const makeStyles = (t) => ({
  box: { borderWidth: 1, borderColor: t.border, borderRadius: radius.card, backgroundColor: t.surface, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: t.surfaceAlt, borderBottomWidth: 1, borderBottomColor: t.border },
  count: { fontFamily: font.inter, fontSize: 13, color: t.textMuted },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: radius.chip, borderWidth: 1, borderColor: t.borderStrong, backgroundColor: t.surface },
  toggleText: { fontFamily: font.poppinsSemi, fontSize: 12, color: t.blue },
  field: { paddingHorizontal: 12, paddingVertical: 10, gap: 6 },
  fieldBorder: { borderTopWidth: 1, borderTopColor: t.border },
  fieldName: { fontFamily: font.interSemi, fontSize: 13, color: t.gray700 },
  values: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, flexShrink: 1 },
  chip: { borderRadius: radius.xs, paddingHorizontal: 8, paddingVertical: 3, maxWidth: '100%', overflow: 'hidden' },
  chipText: { fontFamily: font.inter, fontSize: 13 },
  old: { backgroundColor: t.tints.orange.bg },
  oldText: { color: t.tints.orange.fg, textDecorationLine: 'line-through' },
  new: { backgroundColor: t.tints.blue.bg },
  newText: { color: t.tints.blue.fg, fontFamily: font.interSemi },
  keep: { backgroundColor: t.tints.gray.bg },
  keepText: { color: t.tints.gray.fg },
  muted: { fontFamily: font.inter, fontSize: 13, color: t.textMuted },
  diff: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  empty: { alignItems: 'center', paddingVertical: 28, gap: 8 },
  jsonWrap: { padding: 12, gap: 12 },
  jsonTitle: { fontFamily: font.montserratBold, fontSize: 12, color: t.textMuted, marginBottom: 4 },
  code: { backgroundColor: t.surfaceAlt, borderWidth: 1, borderColor: t.border, borderRadius: radius.input, padding: 12 },
  codeText: { fontFamily: 'monospace', fontSize: 12, color: t.text },
})

const Chip = ({ kind, text, styles }) => {
  const long = text.length > MAX_TEXT
  return (
    <View style={[styles.chip, styles[kind]]}>
      <Text style={[styles.chipText, styles[`${kind}Text`]]}>{long ? `${text.slice(0, MAX_TEXT)}…` : text}</Text>
    </View>
  )
}

const ValueCell = ({ field, value, other, side, emptyText, resolved, styles }) => {
  if (isEmpty(value)) return <Text style={styles.muted}>{emptyText}</Text>
  if (isList(value)) {
    const otherList = isList(other) ? other : []
    return (
      <View style={styles.chips}>
        {value.map((item, i) => (
          <Chip key={i} kind={otherList.includes(item) ? 'keep' : side} text={formatScalar(field, item, resolved)} styles={styles} />
        ))}
      </View>
    )
  }
  return <Chip kind={side} text={formatScalar(field, value, resolved)} styles={styles} />
}

const AuditChanges = ({ audit }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const [showJson, setShowJson] = useState(false)
  const oldV = audit.old_values || {}
  const newV = audit.new_values || {}
  const resolved = audit.resolved
  const keys = changedFields(audit)

  if (!keys.length) {
    return (
      <View style={[styles.box, styles.empty]}>
        <Feather name="inbox" size={26} color={theme.gray400} />
        <Text style={styles.muted}>Sin datos registrados</Text>
      </View>
    )
  }

  const emptyOld = audit.event === 'created' ? '—' : 'sin valor'
  const emptyNew = audit.event === 'deleted' ? 'desactivado' : 'sin valor'

  return (
    <View style={styles.box}>
      <View style={styles.head}>
        <Text style={styles.count}>
          {keys.length} {keys.length === 1 ? 'campo cambió' : 'campos cambiaron'}
        </Text>
        <PressableScale scaleTo={0.95} style={styles.toggle} onPress={() => setShowJson((v) => !v)} accessibilityRole="button">
          <Feather name={showJson ? 'list' : 'code'} size={14} color={theme.blue} />
          <Text style={styles.toggleText}>{showJson ? 'Ver tabla' : 'Ver JSON'}</Text>
        </PressableScale>
      </View>

      {showJson ? (
        <View style={styles.jsonWrap}>
          {[
            ['Valores anteriores', oldV],
            ['Valores nuevos', newV],
          ].map(([title, values]) => (
            <View key={title}>
              <Text style={styles.jsonTitle}>{title}</Text>
              <View style={styles.code}>
                <Text style={styles.codeText} selectable>
                  {JSON.stringify(values, null, 2)}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : (
        keys.map((key, i) => {
          const diff = diffOf(oldV[key], newV[key])
          return (
            <View key={key} style={[styles.field, i ? styles.fieldBorder : null]}>
              <Text style={styles.fieldName}>{fieldLabel(key)}</Text>
              <View style={styles.values}>
                <ValueCell field={key} value={oldV[key]} other={newV[key]} side="old" emptyText={emptyOld} resolved={resolved} styles={styles} />
                <Feather name="arrow-right" size={14} color={theme.gray400} />
                <ValueCell field={key} value={newV[key]} other={oldV[key]} side="new" emptyText={emptyNew} resolved={resolved} styles={styles} />
                {diff ? <Text style={styles.diff}>{diff}</Text> : null}
              </View>
            </View>
          )
        })
      )}
    </View>
  )
}

export default AuditChanges
