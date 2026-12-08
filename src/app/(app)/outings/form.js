import { useEffect, useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import Feather from '@expo/vector-icons/Feather'
import { useAuth } from '../../../context/AuthContext'
import { useConfirm } from '../../../context/ConfirmContext'
import { useToast } from '../../../context/ToastContext'
import { usePageAction } from '../../../context/ChromeContext'
import OutingsService from '../../../services/outings.service'
import SettingsService from '../../../services/settings.service'
import TerritoriesService from '../../../services/territories.service'
import { useDirty } from '../../../hooks/useDiscardGuard'
import useRemoteOptions from '../../../hooks/useRemoteOptions'
import { useRouteParams } from '../../../navigation/params'
import { useStyles, useTheme } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { cardShadow, radius } from '../../../theme/layout'
import { parseDate, toDateString, toDateTimeString } from '../../../utils/dates'
import { daysSince } from '../../../utils/geo'
import Button from '../../../components/Button'
import CongregationPicker from '../../../components/CongregationPicker'
import FormGate, { useGateTask } from '../../../components/FormGate'
import FormScreen, { FormFooter, FormScroll } from '../../../components/FormScreen'
import { DateField, InputField, SelectField, TimeField } from '../../../components/forms'
import MultiSelectField from '../../../components/MultiSelectField'
import Spinner from '../../../components/Spinner'

/**
 * Programar o editar una salida: día, hora, territorio (de la congregación activa), capitán y
 * auxiliar (solo con `outings.assign_captain`; PERSONAS de /people/options, el capitán debe tener usuario), la casa del
 * hermano anfitrión (`host_person_id`; se muestra su dirección), manzanas planeadas (solo las que faltan en
 * el ciclo abierto, GET /outings/pending_blocks) y notas. Con `territory_id` por parámetro (desde el detalle del
 * territorio) el territorio llega escogido y bloqueado. La administración global o quien tiene varias congregaciones
 * escoge la congregación arriba (al cambiarla se limpian territorio, capitán y auxiliar). Avisa en vivo si el territorio
 * se trabajó hace pocos días y muestra los `warnings` de la respuesta.
 */
const TERRITORY_STATUS = { pending: 'Pendiente', in_progress: 'En curso', completed: 'Completado' }
const territoryLabel = (t) =>
  [t.number, t.name, t.neighborhood?.name ?? 'Sin barrio', `${t.total_blocks ?? 0} ${t.total_blocks === 1 ? 'manzana' : 'manzanas'}`, TERRITORY_STATUS[t.status]].filter(Boolean).join(' · ')
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, gap: 12 },
  card: { backgroundColor: t.surface, borderRadius: radius.card, padding: 16, ...cardShadow },
  warn: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: t.warningSoft, borderRadius: radius.input, padding: 12, marginBottom: 16 },
  warnText: { flex: 1, fontFamily: font.inter, fontSize: 13, color: t.warningDark },
  loading: { alignItems: 'center', paddingVertical: 48, gap: 12 },
  loadingText: { fontFamily: font.montserratBold, fontSize: 12, letterSpacing: 1.5, color: t.gray500 },
  hint: { fontFamily: font.inter, fontSize: 12, color: t.textMuted, marginTop: -10, marginBottom: 14 },
})

const DEFAULT_WARN_DAYS = 14

const OutingFormContent = ({ id, territoryId }) => {
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { can, user, activeCongregationId } = useAuth()
  const editing = id !== undefined && id !== null
  const lockedTerritory = !editing && !!territoryId
  usePageAction(editing ? 'Editar salida' : 'Programar salida')
  const canAssign = can('outings.assign_captain')

  const [values, setValues] = useState(() => ({
    date: toDateString(new Date()),
    time: '09:00',
    territory_id: territoryId ? Number(territoryId) : null,
    captain_id: canAssign ? null : (user?.person_id ?? null),
    auxiliary_id: null,
    host_person_id: null,
    block_ids: [],
    notes: '',
  }))
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(editing)
  useGateTask(loading)
  const [saving, setSaving] = useState(false)
  const [existingBlocks, setExistingBlocks] = useState([])
  const [warnDays, setWarnDays] = useState(DEFAULT_WARN_DAYS)
  const dirty = useDirty(values, !loading)

  // Congregación de la salida: la del territorio (al editar o con territorio fijo) o la activa
  const [fixed, setFixed] = useState({ resolved: false, id: null })
  const fixedTerritory = editing ? null : territoryId
  useEffect(() => {
    if (!fixedTerritory) return
    let active = true
    TerritoriesService.find(fixedTerritory)
      .then((response) => active && setFixed({ resolved: true, id: response.data?.territory?.congregation_id ?? response.data?.territory?.congregation?.id ?? null }))
      .catch(() => active && setFixed({ resolved: true, id: null }))
    return () => {
      active = false
    }
  }, [fixedTerritory])
  const usesFixed = editing || lockedTerritory
  // Si no se pudo saber la congregación del territorio, se usa la activa
  const congregationId = usesFixed ? (fixed.id ?? (fixed.resolved ? activeCongregationId : null)) : activeCongregationId
  const ready = !usesFixed || fixed.resolved
  const byCongregation = congregationId ? { congregation_id: congregationId } : {}

  const territories = useRemoteOptions(ready ? { url: '/territories/all', listKey: 'territories', params: { ...byCongregation, per_page: 500, column: 'number', dir: 'asc' }, label: territoryLabel } : null)
  const people = useRemoteOptions(ready ? { url: '/people/options', params: byCongregation, paged: false, label: (p) => p.full_name } : null)
  const host = people.options.find((option) => option.value === values.host_person_id)?.item
  const pending = useRemoteOptions(values.territory_id ? { url: `/outings/pending_blocks/${values.territory_id}`, paged: false, label: (b) => `${b.code}${b.cycle_status === 'partial' ? ' (parcial)' : ''}` } : null)

  // Umbral de aviso (parámetro `warn_recent_days`): solo lo puede leer quien tiene settings.all; si no, el valor por defecto
  useEffect(() => {
    if (!can('settings.all')) return
    SettingsService.all()
      .then((response) => setWarnDays(Number(response.data?.warn_recent_days ?? DEFAULT_WARN_DAYS)))
      .catch(() => {})
  }, [can])

  useEffect(() => {
    if (!editing) return
    let active = true
    OutingsService.find(id)
      .then((response) => {
        if (!active) return
        const outing = response.data?.outing
        if (!outing) throw { error: { message: 'No se pudo cargar la salida' } }
        const date = parseDate(outing.scheduled_at)
        setExistingBlocks(outing.blocks ?? [])
        setFixed({ resolved: true, id: outing.territory?.congregation_id ?? outing.territory?.congregation?.id ?? null })
        setValues({
          date: toDateString(date),
          time: `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`,
          territory_id: outing.territory_id,
          captain_id: outing.captain_id,
          auxiliary_id: outing.auxiliary_id,
          host_person_id: outing.host_person_id ?? null,
          block_ids: (outing.blocks ?? []).map((block) => block.id),
          notes: outing.notes ?? '',
        })
      })
      .catch((error) => {
        toast.error(error?.error?.message ?? 'No se pudo cargar la salida')
        router.back()
      })
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const set = (patch) => {
    setValues((current) => ({ ...current, ...patch, ...('territory_id' in patch && patch.territory_id !== current.territory_id ? { block_ids: [] } : {}) }))
    setErrors((current) => {
      const next = { ...current }
      Object.keys(patch).forEach((key) => delete next[key])
      if ('date' in patch || 'time' in patch) delete next.scheduled_at
      return next
    })
  }

  const changeCongregation = () => {
    setValues((current) => ({ ...current, territory_id: null, captain_id: canAssign ? null : current.captain_id, auxiliary_id: null, host_person_id: null, block_ids: [] }))
    setErrors({})
  }

  // Manzanas que se pueden elegir: las que faltan + las que ya tenía la salida (aunque ya no falten)
  const blockOptions = useMemo(() => {
    const options = [...pending.options]
    existingBlocks.forEach((block) => {
      if (values.territory_id && !options.some((option) => option.value === block.id)) options.push({ label: block.code, value: block.id })
    })
    return options
  }, [pending.options, existingBlocks, values.territory_id])

  // Aviso en vivo: el territorio se trabajó hace pocos días respecto a la fecha de la salida
  const territory = territories.options.find((option) => option.value === values.territory_id)?.item
  const liveWarning = useMemo(() => {
    if (!territory?.last_worked_at || !values.date) return null
    const gap = Math.round((new Date(`${values.date}T00:00:00`) - new Date(`${String(territory.last_worked_at).slice(0, 10)}T00:00:00`)) / 86400000)
    if (gap < 0 || gap >= warnDays) return null
    return `El territorio se trabajó hace ${gap} día(s) (${String(territory.last_worked_at).slice(0, 10)}). Considera otro territorio o fecha.`
  }, [territory, values.date, warnDays])
  const sinceWorked = daysSince(territory?.last_worked_at)

  const save = async () => {
    if (saving) return
    const missing = {}
    if (!values.date) missing.scheduled_at = ['La fecha es obligatoria.']
    if (!values.territory_id) missing.territory_id = ['Elige un territorio.']
    if (canAssign && !values.captain_id) missing.captain_id = ['Elige un capitán.']
    if (Object.keys(missing).length) {
      setErrors(missing)
      toast.error('Completa los campos obligatorios.')
      return
    }
    const ok = await confirm({ icon: 'question', title: editing ? 'Editar salida' : 'Programar salida', message: editing ? 'Se guardarán los cambios de la salida.' : 'Se programará la salida en el sistema.', question: '¿Deseas continuar?', confirmText: editing ? 'Sí, actualizar' : 'Sí, programar', cancelText: 'Cancelar' })
    if (!ok) return toast.info('Acción cancelada')
    setSaving(true)
    try {
      const [hh, mm] = values.time.split(':').map(Number)
      const when = new Date(`${values.date}T00:00:00`)
      when.setHours(hh, mm, 0, 0)
      const payload = {
        scheduled_at: toDateTimeString(when),
        territory_id: values.territory_id,
        captain_id: values.captain_id,
        auxiliary_id: values.auxiliary_id,
        host_person_id: values.host_person_id,
        block_ids: values.block_ids,
        notes: values.notes.trim() || null,
      }
      const response = await (editing ? OutingsService.update(id, payload) : OutingsService.store(payload))
      const warnings = response.data?.outing?.warnings ?? []
      toast.success(response.message ?? 'Guardado')
      if (warnings.length) setTimeout(() => toast.warning(warnings.join(' ')), 400)
      router.back()
    } catch (error) {
      setSaving(false)
      if (error.errors) {
        setErrors(error.errors)
        toast.error(Object.values(error.errors).flat()[0] ?? error.message ?? 'Error de validación.')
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
          <>
          {!editing && !lockedTerritory ? <CongregationPicker onChange={changeCongregation} /> : null}
          <View style={styles.card}>
            <DateField label="Día" required value={values.date} onChange={(next) => set({ date: next })} errors={errors.scheduled_at} />
            <TimeField label="Hora" required value={values.time} onChange={(next) => set({ time: next })} />
            <SelectField
              label="Territorio"
              icon="layers"
              required
              value={values.territory_id}
              options={territories.options}
              onChange={(next) => set({ territory_id: next })}
              errors={errors.territory_id}
              disabled={lockedTerritory}
              placeholder={territories.loading ? 'Cargando territorios...' : territories.options.length ? 'Escoge el territorio' : 'La congregación no tiene territorios'}
            />
            {territory ? <Text style={styles.hint}>Último trabajo: {territory.last_worked_at ? `${territory.last_worked_at} (hace ${sinceWorked} días)` : 'nunca'} · avance {territory.progress}%</Text> : null}
            {liveWarning ? (
              <View style={styles.warn}>
                <Feather name="alert-triangle" size={16} color={theme.warningDark} />
                <Text style={styles.warnText}>{liveWarning}</Text>
              </View>
            ) : null}
            <SelectField label="Casa del hermano (lugar de la salida)" icon="home" clearable value={values.host_person_id} options={people.options} onChange={(next) => set({ host_person_id: next })} errors={errors.host_person_id} placeholder="Escoge al hermano anfitrión" />
            {values.host_person_id ? <Text style={styles.hint}>{host?.address ? `Dirección: ${host.address}` : 'Este hermano no tiene dirección registrada.'}</Text> : null}
            {canAssign ? (
              <>
                <SelectField label="Capitán" icon="user" required value={values.captain_id} options={people.options} onChange={(next) => set({ captain_id: next })} errors={errors.captain_id} />
                <SelectField label="Auxiliar" icon="users" clearable value={values.auxiliary_id} options={people.options.filter((option) => option.value !== values.captain_id)} onChange={(next) => set({ auxiliary_id: next })} errors={errors.auxiliary_id} />
              </>
            ) : null}
            <MultiSelectField
              icon="grid"
              label="Manzanas planeadas"
              value={values.block_ids}
              options={blockOptions}
              onChange={(next) => set({ block_ids: next })}
              errors={errors.block_ids}
              placeholder={values.territory_id ? (pending.loading ? 'Cargando manzanas...' : blockOptions.length ? 'Solo las que faltan' : 'No faltan manzanas') : 'Elige primero el territorio'}
            />
            <InputField icon="file-text" label="Notas" value={values.notes} onChangeText={(text) => set({ notes: text })} errors={errors.notes} multiline maxLength={1000} placeholder="Notas de la salida" autoCapitalize="sentences" />
          </View>
          </>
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

const OutingForm = () => {
  const params = useRouteParams()
  return (
    <FormGate>
      <OutingFormContent id={params.id} territoryId={params.territory_id ?? params.territoryId} />
    </FormGate>
  )
}

export default OutingForm
