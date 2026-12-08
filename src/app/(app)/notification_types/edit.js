import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useToast } from '../../../context/ToastContext'
import { usePageAction } from '../../../context/ChromeContext'
import NotificationTypesService from '../../../services/notification_types.service'
import { useDirty } from '../../../hooks/useDiscardGuard'
import useRemoteOptions from '../../../hooks/useRemoteOptions'
import { useRouteParams } from '../../../navigation/params'
import { useStyles } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { cardShadow, radius } from '../../../theme/layout'
import Button from '../../../components/Button'
import FormGate, { useGateTask } from '../../../components/FormGate'
import FormScreen, { FormFooter, FormScroll } from '../../../components/FormScreen'
import { SwitchField } from '../../../components/forms'
import MultiSelectField from '../../../components/MultiSelectField'

/**
 * Detalle de un tipo de notificación: activo y destinatarios por tipo (usuarios, permisos, roles, rangos y
 * asignaciones). Guarda con PUT /notification_types/update/{id}. Sin ningún destinatario le llega a todos.
 */
const KINDS = [
  { type: 'user', label: 'Usuarios', icon: 'user', source: { url: '/users/all', listKey: 'users', params: { per_page: 1000, column: 'username', dir: 'asc' }, label: (u) => `${u.name ?? u.username} (@${u.username})` } },
  { type: 'permission', label: 'Permisos', icon: 'key', source: { url: '/authorization/permissions/all', listKey: 'permissions', params: { per_page: 1000, column: 'name', dir: 'asc' }, label: (p) => `${p.title} (${p.name})` } },
  { type: 'role', label: 'Roles', icon: 'shield', source: { url: '/authorization/roles/all', listKey: 'roles', params: { per_page: 200, column: 'title', dir: 'asc' }, label: (r) => r.title ?? r.name } },
  { type: 'rank', label: 'Rangos', icon: 'award', source: { url: '/ranks/all', listKey: 'ranks', params: { per_page: 500, column: 'name', dir: 'asc' }, label: (r) => r.name } },
  { type: 'assignment', label: 'Asignaciones', icon: 'briefcase', source: { url: '/assignments/all', listKey: 'assignments', params: { per_page: 500, column: 'name', dir: 'asc' }, label: (a) => a.name } },
]

const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, gap: 12 },
  card: { backgroundColor: t.surface, borderRadius: radius.card, padding: 16, ...cardShadow },
  name: { fontFamily: font.montserratBold, fontSize: 17, color: t.textEmphasis, marginBottom: 4 },
  hint: { fontFamily: font.inter, fontSize: 13, color: t.textMuted, marginBottom: 16 },
})

const Kind = ({ kind, value, onChange }) => {
  const { options } = useRemoteOptions(kind.source)
  return <MultiSelectField icon={kind.icon} label={kind.label} options={options} value={value} onChange={onChange} placeholder="Ninguno" />
}

const Content = ({ id }) => {
  const router = useRouter()
  const toast = useToast()
  const styles = useStyles(makeStyles)
  usePageAction('Tipo de notificación')
  const [type, setType] = useState(null)
  const [active, setActive] = useState(true)
  const [chosen, setChosen] = useState({})
  const [loading, setLoading] = useState(true)
  useGateTask(loading)
  const [saving, setSaving] = useState(false)
  const dirty = useDirty({ active, chosen }, !loading)

  useEffect(() => {
    let alive = true
    NotificationTypesService.find(id)
      .then((response) => {
        if (!alive) return
        const data = response.data?.notification_type
        if (!data) throw new Error('Sin tipo de notificación')
        setType(data)
        setActive(!!data.active)
        const byType = {}
        ;(data.recipients ?? []).forEach((recipient) => {
          byType[recipient.type] = [...(byType[recipient.type] ?? []), recipient.id]
        })
        setChosen(byType)
      })
      .catch((error) => {
        toast.error(error?.error?.message ?? error?.message ?? 'No se pudo cargar el tipo de notificación')
        router.back()
      })
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const save = async () => {
    if (saving) return
    setSaving(true)
    try {
      const recipients = KINDS.flatMap((kind) => (chosen[kind.type] ?? []).map((itemId) => ({ type: kind.type, id: itemId })))
      const response = await NotificationTypesService.update(id, { active, recipients })
      toast.success(response.message ?? 'Guardado')
      router.back()
    } catch (error) {
      setSaving(false)
      toast.error(error?.errors ? Object.values(error.errors).flat()[0] : (error?.error?.message ?? error?.message ?? 'No se pudo guardar'))
    }
  }

  return (
    <FormScreen dirty={dirty && !saving}>
      <FormScroll contentContainerStyle={styles.scroll}>
        {type ? (
          <View style={styles.card}>
            <Text style={styles.name}>{type.name}</Text>
            <Text style={styles.hint}>Si no eliges ningún destinatario, el aviso le llega a todos.</Text>
            <SwitchField icon="bell" label="Activo" value={active} onValueChange={setActive} />
            {KINDS.map((kind) => (
              <Kind key={kind.type} kind={kind} value={chosen[kind.type] ?? []} onChange={(next) => setChosen((current) => ({ ...current, [kind.type]: next }))} />
            ))}
          </View>
        ) : null}
      </FormScroll>
      {type ? (
        <FormFooter>
          <Button variant="save" icon="save" title="Guardar" loading={saving} onPress={save} />
        </FormFooter>
      ) : null}
    </FormScreen>
  )
}

const NotificationTypeEdit = () => {
  const { id } = useRouteParams(['id'])
  return (
    <FormGate>
      <Content id={id} />
    </FormGate>
  )
}

export default NotificationTypeEdit
