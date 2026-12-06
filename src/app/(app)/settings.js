import { useState } from 'react'
import { Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useAuth } from '../../context/AuthContext'
import { useConfirm } from '../../context/ConfirmContext'
import { useToast } from '../../context/ToastContext'
import { usePageAction } from '../../context/ChromeContext'
import SettingsService from '../../services/settings.service'
import { useDirty } from '../../hooks/useDiscardGuard'
import useLoad from '../../hooks/useLoad'
import { useStyles } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { cardShadow, radius } from '../../theme/layout'
import Button from '../../components/Button'
import ErrorState from '../../components/ErrorState'
import FormScreen, { FormFooter, FormScroll } from '../../components/FormScreen'
import { InputField } from '../../components/forms'
import Spinner from '../../components/Spinner'

/** Parámetros generales (GET /settings/all, PUT /settings/update): cómo se calcula el avance y cuándo se avisa. */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, gap: 12 },
  card: { backgroundColor: t.surface, borderRadius: radius.card, padding: 16, ...cardShadow },
  hint: { fontFamily: font.inter, fontSize: 12, color: t.textMuted, marginTop: -10, marginBottom: 16 },
})

const FIELDS = [
  { key: 'partial_block_weight', label: 'Valor de una manzana parcial', icon: 'percent', hint: 'De 0 a 1. Con 0,5 una manzana a medias cuenta la mitad en el avance; con 0 queda pendiente hasta completarse.', keyboardType: 'decimal-pad' },
  { key: 'stale_days', label: 'Días para considerar "hace tiempo"', icon: 'clock', hint: 'Pasados estos días sin trabajar, el territorio pasa de verde a amarillo en el mapa.', keyboardType: 'number-pad' },
  { key: 'warn_recent_days', label: 'Días para advertir al programar', icon: 'alert-triangle', hint: 'Al programar una salida se avisa si el territorio se trabajó hace menos de estos días.', keyboardType: 'number-pad' },
]

const toValues = (source) => Object.fromEntries(FIELDS.map((field) => [field.key, String(source[field.key] ?? '')]))

const SettingsForm = ({ initial }) => {
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()
  const styles = useStyles(makeStyles)
  const { can } = useAuth()
  const [values, setValues] = useState(() => toValues(initial))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const dirty = useDirty(values)
  const canEdit = can('settings.update')

  const save = async () => {
    const ok = await confirm({ icon: 'question', title: 'Guardar parámetros', message: 'Los cambios afectan el cálculo del avance y los avisos de todos los usuarios.', question: '¿Deseas continuar?', confirmText: 'Sí, guardar', cancelText: 'Cancelar' })
    if (!ok) return
    setSaving(true)
    try {
      const payload = Object.fromEntries(FIELDS.map((field) => [field.key, Number(String(values[field.key]).replace(',', '.'))]))
      const response = await SettingsService.update(payload)
      toast.success('Parámetros actualizados')
      setValues(toValues(response.data))
      router.back()
    } catch (e) {
      setSaving(false)
      if (e.errors) {
        setErrors(e.errors)
        toast.error(e.message ?? 'Error de validación.')
      } else toast.error(e?.error?.message ?? 'No se pudo guardar')
    }
  }

  return (
    <FormScreen dirty={dirty && !saving}>
      <FormScroll contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          {FIELDS.map((field) => (
            <View key={field.key}>
              <InputField icon={field.icon} label={field.label} value={values[field.key]} onChangeText={(text) => setValues((current) => ({ ...current, [field.key]: text.replace(/[^0-9.,]/g, '') }))} errors={errors[field.key]} keyboardType={field.keyboardType} editable={canEdit} maxLength={6} />
              <Text style={styles.hint}>{field.hint}</Text>
            </View>
          ))}
        </View>
      </FormScroll>
      {canEdit ? (
        <FormFooter>
          <Button variant="save" icon="save" title="Guardar" loading={saving} onPress={save} />
        </FormFooter>
      ) : null}
    </FormScreen>
  )
}

const Settings = () => {
  usePageAction('Parámetros')
  const { data, loading, error, reload } = useLoad(() => SettingsService.all(), [])
  if (loading) return <Spinner screen />
  if (error && !data) return <ErrorState error={error} onRetry={reload} />
  return <SettingsForm initial={data.data} />
}

export default Settings
