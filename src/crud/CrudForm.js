import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useConfirm } from '../context/ConfirmContext'
import { useToast } from '../context/ToastContext'
import { usePageAction } from '../context/ChromeContext'
import { useDirty } from '../hooks/useDiscardGuard'
import { useAuth } from '../context/AuthContext'
import { pointsToPolygon } from '../utils/geo'
import { itemOf } from '../utils/response'
import useRemoteOptions from '../hooks/useRemoteOptions'
import { useStyles } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { cardShadow, radius } from '../theme/layout'
import Button from '../components/Button'
import ColorField from '../components/ColorField'
import FormGate, { useGateTask } from '../components/FormGate'
import FormScreen, { FormFooter, FormScroll } from '../components/FormScreen'
import { DateField, FieldLabel, InputField, SelectField, SwitchField, TimeField } from '../components/forms'
import RelativesField from '../components/RelativesField'
import CityField from '../components/CityField'
import PlaceField from '../components/PlaceField'
import LocationField from '../components/LocationField'
import PolygonDrawer from '../components/PolygonDrawer'
import MultiSelectField from '../components/MultiSelectField'
import Spinner from '../components/Spinner'

/**
 * Formulario genérico de crear o editar un registro (países, departamentos, ciudades, barrios, manzanas, congregaciones,
 * usuarios). Revisa los obligatorios, pide confirmación, y si el backend responde 422 muestra cada
 * error bajo su campo. Salir con datos escritos pide confirmación (FormScreen `dirty`).
 *
 * Tipos de campo extra: `decimal` (latitud/longitud), `info` (texto de solo lectura: `value(values)`), `polygon`
 * (contorno; `focus(values, context)` centra el mapa). `required` puede ser una función (auth) => bool y `hidden`
 * recibe (auth, { editing }).
 *
 * @param {Object} config - entrada de CRUDS (service, fields, singular…)
 * @param {string|number} [id] - si viene, es edición
 * @param {Object} [initial] - valores iniciales al crear (por ejemplo { country_id } desde la lista de un país)
 * @param {string[]} [locked] - claves (o payloadKey) que vienen del padre: no se muestran, pero se envían
 * @param {Object} [context] - parámetros de la ruta (nombres y coordenadas del padre)
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, gap: 12 },
  card: { backgroundColor: t.surface, borderRadius: radius.card, padding: 16, ...cardShadow },
  loading: { alignItems: 'center', paddingVertical: 48, gap: 12 },
  loadingText: { fontFamily: font.montserratBold, fontSize: 12, letterSpacing: 1.5, color: t.gray500 },
  info: { fontFamily: font.interSemi, fontSize: 14, color: t.textEmphasis, backgroundColor: t.surfaceAlt, borderRadius: radius.input, paddingHorizontal: 14, paddingVertical: 12 },
})

const emptyValue = (field) => {
  if (field.type === 'switch') return field.default ?? false
  if (field.type === 'select') return null
  if (field.type === 'color') return field.default ?? ''
  if (field.type === 'location') return ''
  if (field.type === 'multiselect' || field.type === 'relatives') return []
  if (field.type === 'city' || field.type === 'place' || field.type === 'polygon' || field.type === 'info') return null
  return ''
}

const emptyValues = (config, initial) => {
  const values = {}
  config.fields.forEach((field) => {
    if (field.type === 'info') return
    if (field.type === 'location') {
      values.latitude = ''
      values.longitude = ''
    } else values[field.key] = emptyValue(field)
  })
  return { ...values, ...(initial ?? {}) }
}

// Polygon GeoJSON guardado → puntos del dibujo (sin repetir el vértice de cierre)
const polygonPoints = (geometry) => {
  const ring = geometry?.type === 'Polygon' ? geometry.coordinates?.[0] : geometry?.type === 'MultiPolygon' ? geometry.coordinates?.[0]?.[0] : null
  if (!ring?.length) return null
  const points = ring.map(([longitude, latitude]) => ({ latitude: Number(latitude), longitude: Number(longitude) }))
  const [first, last] = [points[0], points[points.length - 1]]
  if (points.length > 1 && first.latitude === last.latitude && first.longitude === last.longitude) points.pop()
  return points.length >= 3 ? points : null
}

const fromRecord = (config, record) => {
  const values = {}
  config.fields.forEach((field) => {
    if (field.type === 'info') return
    const value = field.valueFrom ? field.valueFrom(record) : record[field.key]
    if (field.type === 'location') {
      values.latitude = record.latitude ?? ''
      values.longitude = record.longitude ?? ''
    } else if (field.type === 'place') {
      // Lugar polimórfico (país, departamento o ciudad): se conserva el tipo guardado
      const id = record[field.idKey]
      const type = record[field.typeKey]
      const related = record[field.relation]
      values[field.key] = id && type ? { type, id, name: related?.name ?? null, subtitle: null } : null
    } else if (field.type === 'city') {
      const city = field.valueFrom ? value : record.city
      values[field.key] = city ? { ...city } : null
    } else if (field.type === 'relatives') values[field.key] = Array.isArray(value) ? value.map((item) => ({ person_id: item.person_id ?? null, kinship_id: item.kinship_id ?? null })) : []
    else if (field.type === 'time') values[field.key] = value ? String(value).slice(0, 5) : ''
    else if (field.type === 'polygon') values[field.key] = polygonPoints(record[field.payloadKey ?? 'geometry'])
    else if (field.type === 'switch') values[field.key] = !!value
    else if (field.type === 'select') values[field.key] = value ?? null
    else if (field.type === 'date') values[field.key] = value ? String(value).slice(0, 10) : ''
    else if (field.type === 'color') values[field.key] = value ?? field.default ?? ''
    else values[field.key] = value === null || value === undefined ? '' : String(value)
  })
  return values
}

const isRequired = (field, editing, auth) => (typeof field.required === 'function' ? field.required(auth) : !!field.required) || (field.requiredOnCreate && !editing)

const toPayload = (config, values, auth, editing) => {
  const payload = {}
  config.fields.forEach((field) => {
    if (field.type === 'info') return
    if (field.hidden?.(auth, { editing })) {
      // Oculto al editar pero que el backend exige completo (PUT sobrescribe con null lo que no llega): se reenvía igual
      if (editing && field.keepOnEdit) payload[field.key] = values[field.key] ?? null
      return
    }
    if (field.type === 'city') {
      payload[field.payloadKey ?? field.key] = values[field.key]?.id ?? null
      return
    }
    if (field.type === 'place') {
      const place = values[field.key]
      payload[field.idKey] = place?.id ?? null
      payload[field.typeKey] = place?.id ? place.type : null
      return
    }
    if (field.type === 'polygon') {
      if (values[field.key]?.length >= 3) payload[field.payloadKey ?? 'geometry'] = pointsToPolygon(values[field.key])
      return
    }
    if (field.type === 'location') {
      payload.latitude = values.latitude === '' || values.latitude == null ? null : Number(values.latitude)
      payload.longitude = values.longitude === '' || values.longitude == null ? null : Number(values.longitude)
      return
    }
    const value = values[field.key]
    if (field.type === 'number' || field.type === 'decimal') payload[field.key] = value === '' || value == null || Number.isNaN(Number(value)) ? null : Number(value)
    else if (field.type === 'switch') payload[field.key] = !!value
    else if (field.type === 'multiselect') payload[field.key] = value ?? []
    else if (field.type === 'relatives') payload[field.key] = (value ?? []).filter((item) => item.person_id).map((item) => ({ person_id: item.person_id, kinship_id: item.kinship_id ?? null }))
    else if (field.type === 'password') {
      if (value) payload[field.key] = value
    } else if (typeof value === 'string') payload[field.key] = value.trim() === '' ? null : value.trim()
    else payload[field.key] = value ?? null
  })
  return config.prepare ? config.prepare(payload, values) : payload
}

// Select cuyas opciones vienen del backend (y pueden depender de otro campo)
const RemoteSelect = ({ field, values, ...props }) => {
  const source = field.choices ? null : (field.options?.(values) ?? null)
  const { options } = useRemoteOptions(source)
  if (field.choices) return <SelectField {...props} options={field.choices} clearable={field.clearable} placeholder="Seleccione..." />
  return <SelectField {...props} options={options} clearable={field.clearable} placeholder={source ? 'Seleccione...' : 'Primero elige el campo anterior'} disabled={!source} />
}

// Selección múltiple cuyas opciones vienen del backend (roles, permisos)
const MultiSource = ({ field, values, onChange, ...props }) => {
  const { options } = useRemoteOptions(field.options?.(values) ?? null)
  return <MultiSelectField {...props} options={options} onChange={onChange} placeholder={field.placeholder ?? 'Selecciona una o varias opciones'} />
}

const CrudFormContent = ({ config, id, initial, locked = [], context = {} }) => {
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()
  const styles = useStyles(makeStyles)
  const auth = useAuth()
  const editing = id !== undefined && id !== null
  const service = config.service
  const [values, setValues] = useState(() => emptyValues(config, initial))
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(editing)
  useGateTask(loading)
  const [saving, setSaving] = useState(false)
  const dirty = useDirty(values, !loading)

  usePageAction(`${editing ? 'Editar' : 'Crear'} ${config.singular}`)

  useEffect(() => {
    if (!editing) return
    let active = true
    service
      .find(id, config.findParams)
      .then((response) => active && setValues(fromRecord(config, itemOf(response, config.itemKey) ?? {})))
      .catch((error) => {
        toast.error(error?.error?.message ?? 'No se pudo cargar el registro')
        router.back()
      })
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const set = (patch) => {
    setValues((current) => {
      const next = { ...current, ...patch }
      // Si cambia un campo del que otros dependen (territorio → manzana), esos se limpian
      config.fields.forEach((field) => {
        if (field.dependsOn && field.dependsOn in patch && patch[field.dependsOn] !== current[field.dependsOn]) next[field.key] = null
      })
      return next
    })
    setErrors((current) => {
      const next = { ...current }
      Object.keys(patch).forEach((key) => delete next[key])
      return next
    })
  }

  const save = async () => {
    if (saving) return
    const missing = {}
    config.fields.forEach((field) => {
      if (field.type === 'info' || field.hidden?.(auth, { editing })) return
      const value = values[field.key]
      const required = isRequired(field, editing, auth)
      if (required && field.type !== 'switch' && (value === '' || value === null || value === undefined || (Array.isArray(value) && value.length === 0))) missing[field.key] = ['Este campo es obligatorio.']
    })
    if (Object.keys(missing).length) {
      setErrors(missing)
      toast.error('Completa los campos obligatorios.')
      return
    }
    const ok = await confirm({
      icon: 'question',
      title: `${editing ? 'Editar' : 'Crear'} ${config.singular}`,
      message: `Se guardará ${editing ? 'la nueva información' : 'la información'} en el sistema.`,
      question: '¿Deseas continuar?',
      confirmText: editing ? 'Sí, actualizar' : 'Sí, crear',
      cancelText: 'Cancelar',
    })
    if (!ok) return toast.info('Acción cancelada')
    setSaving(true)
    try {
      const payload = toPayload(config, values, auth, editing)
      const response = await (editing ? service.update(id, payload) : service.store(payload))
      toast.success(response.message ?? 'Guardado')
      router.back()
    } catch (error) {
      setSaving(false)
      if (error.errors) {
        setErrors(error.errors)
        toast.error(error.message ?? 'Error de validación.')
      } else {
        toast.error(error?.error?.message ?? error?.message ?? 'No se pudo guardar')
      }
    }
  }

  return (
    <FormScreen dirty={dirty && !saving}>
      <FormScroll contentContainerStyle={styles.scroll}>
        {loading ? (
          <View style={styles.loading}>
            <Spinner screen>
              <Text style={styles.loadingText}>CARGANDO DATOS...</Text>
            </Spinner>
          </View>
        ) : (
          <View style={styles.card}>
            {config.fields.map((field) => {
              const common = { icon: field.icon, label: field.label, errors: errors[field.key] }
              const value = values[field.key]
              if (field.hidden?.(auth, { editing }) || locked.includes(field.key) || locked.includes(field.payloadKey)) return null
              const required = isRequired(field, editing, auth)
              if (field.type === 'info') {
                const text = field.value?.(values)
                return (
                  <View key={field.key} style={{ marginBottom: 16, gap: 6 }}>
                    <FieldLabel icon={field.icon} label={field.label} />
                    <Text style={styles.info}>{text || field.placeholder || '—'}</Text>
                  </View>
                )
              }
              if (field.type === 'city') return <CityField key={field.key} icon={field.icon} label={field.label} required={required} errors={errors[field.payloadKey ?? field.key] ?? errors[field.key]} value={value} onChange={(next) => set({ [field.key]: next })} />
              if (field.type === 'place') return <PlaceField key={field.key} icon={field.icon} label={field.label} errors={[...(errors[field.idKey] ?? []), ...(errors[field.typeKey] ?? [])]} value={value} onChange={(next) => set({ [field.key]: next })} />
              if (field.type === 'polygon') {
                return (
                  <View key={field.key} style={{ marginBottom: 16, gap: 8 }}>
                    <FieldLabel icon={field.icon} label={field.label} />
                    <PolygonDrawer value={value ?? []} onChange={(next) => set({ [field.key]: next })} focus={field.focus?.(values, context) ?? (values.city?.latitude != null ? { latitude: Number(values.city.latitude), longitude: Number(values.city.longitude) } : undefined)} height={300} />
                  </View>
                )
              }
              if (field.type === 'location') {
                return (
                  <LocationField
                    key={field.key}
                    label={field.label}
                    latitude={values.latitude}
                    longitude={values.longitude}
                    errors={[...(errors.latitude ?? []), ...(errors.longitude ?? []), ...(errors.location ?? [])]}
                    onChange={(point) => set(point)}
                  />
                )
              }
              if (field.type === 'multiselect') return <MultiSource key={field.key} field={field} values={values} {...common} required={required} value={value} onChange={(next) => set({ [field.key]: next })} />
              if (field.type === 'relatives') return <RelativesField key={field.key} icon={field.icon} label={field.label} errors={errors[field.key]} value={value} exclude={editing ? Number(id) : undefined} onChange={(next) => set({ [field.key]: next })} />
              if (field.type === 'time') return <TimeField key={field.key} {...common} required={required} value={value} onChange={(next) => set({ [field.key]: next })} />
              if (field.type === 'switch') return <SwitchField key={field.key} {...common} value={value} onValueChange={(next) => set({ [field.key]: next })} />
              if (field.type === 'color') return <ColorField key={field.key} {...common} value={value} onChange={(next) => set({ [field.key]: next })} />
              if (field.type === 'date') return <DateField key={field.key} {...common} required={required} value={value} onChange={(next) => set({ [field.key]: next })} maximumDate={field.maxToday ? new Date() : undefined} />
              if (field.type === 'select') {
                return <RemoteSelect key={field.key} field={field} values={values} {...common} required={required} value={value} onChange={(next) => set({ [field.key]: next })} />
              }
              const numeric = field.type === 'number'
              const decimal = field.type === 'decimal'
              const secret = field.type === 'password'
              return (
                <InputField
                  key={field.key}
                  {...common}
                  required={required}
                  editable={!field.readOnly || !editing}
                  secureTextEntry={secret}
                  autoComplete={secret ? 'new-password' : undefined}
                  value={value}
                  onChangeText={(text) => set({ [field.key]: numeric ? text.replace(/\D/g, '') : decimal ? text.replace(',', '.').replace(/[^0-9.-]/g, '') : text })}
                  keyboardType={numeric ? 'number-pad' : decimal ? 'numbers-and-punctuation' : (field.keyboardType ?? 'default')}
                  maxLength={field.maxLength ?? (numeric ? 6 : decimal ? 14 : 255)}
                  multiline={field.type === 'textarea'}
                  placeholder={editing && secret ? 'Déjala vacía para no cambiarla' : (field.placeholder ?? field.label)}
                  autoCapitalize={field.type === 'textarea' ? 'sentences' : 'none'}
                />
              )
            })}
          </View>
        )}
      </FormScroll>
      {loading ? null : (
        <FormFooter>
          <Button variant="save" icon="save" title="Guardar" loading={saving} onPress={save} />
        </FormFooter>
      )}
    </FormScreen>
  )
}

const CrudForm = (props) => (
  <FormGate>
    <CrudFormContent {...props} />
  </FormGate>
)

export default CrudForm
