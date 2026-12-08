import { useEffect, useMemo, useState } from 'react'
import { Switch, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useConfirm } from '../context/ConfirmContext'
import { useToast } from '../context/ToastContext'
import { usePageAction } from '../context/ChromeContext'
import RolesService from '../services/roles.service'
import PermissionsService from '../services/permissions.service'
import { useDirty } from '../hooks/useDiscardGuard'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { cardShadow, radius } from '../theme/layout'
import { groupPermissions } from '../utils/permissions'
import Button from './Button'
import ErrorState from './ErrorState'
import FormScreen, { FormFooter, FormScroll } from './FormScreen'
import { InputField } from './forms'
import PageCard from './PageCard'
import Spinner from './Spinner'
import StatusPill from './StatusPill'

/**
 * Crear o editar un rol con la MATRIZ DE PERMISOS: los permisos del sistema (GET /authorization/permissions/all) agrupados
 * por recurso, cada uno con su interruptor, y un interruptor general por grupo. Guarda con PUT /authorization/roles/update/{id}
 * enviando `permission_ids` (o POST /authorization/roles/store al crear).
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, gap: 12 },
  card: { backgroundColor: t.surface, borderRadius: radius.card, padding: 16, ...cardShadow },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 },
  count: { fontFamily: font.poppinsSemi, fontSize: 12, color: t.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: t.border },
  rowText: { flex: 1 },
  rowTitle: { fontFamily: font.inter, fontSize: 14, color: t.text },
  rowName: { fontFamily: font.inter, fontSize: 11, color: t.textMuted },
  loading: { alignItems: 'center', paddingVertical: 48 },
})

const RoleMatrix = ({ id }) => {
  const editing = id !== undefined && id !== null
  usePageAction(editing ? 'Editar rol' : 'Crear rol')
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [permissions, setPermissions] = useState([])
  const [values, setValues] = useState({ name: '', title: '', description: '', permission_ids: [] })
  const [errors, setErrors] = useState({})
  const [open, setOpen] = useState({})
  const [saving, setSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const dirty = useDirty(values, !loading)

  useEffect(() => {
    let active = true
    Promise.all([PermissionsService.all({ per_page: 1000, column: 'name', dir: 'asc' }), editing ? RolesService.find(id) : null])
      .then(([all, role]) => {
        if (!active) return
        setPermissions(all.data?.permissions ?? [])
        if (role) {
          const record = role.data?.role ?? {}
          setValues({ name: record.name, title: record.title ?? '', description: record.description ?? '', permission_ids: (record.permissions ?? []).map((permission) => permission.id) })
        }
      })
      .catch((e) => active && setError(e?.error?.message ?? e?.message ?? 'No se pudo cargar la matriz de permisos'))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [id, editing, reloadKey])

  const groups = useMemo(() => groupPermissions(permissions), [permissions])
  const selected = useMemo(() => new Set(values.permission_ids), [values.permission_ids])

  const setPermission = (permissionId, on) =>
    setValues((current) => ({ ...current, permission_ids: on ? [...new Set([...current.permission_ids, permissionId])] : current.permission_ids.filter((item) => item !== permissionId) }))
  const setGroup = (group, on) =>
    setValues((current) => {
      const ids = group.items.map((item) => item.id)
      return { ...current, permission_ids: on ? [...new Set([...current.permission_ids, ...ids])] : current.permission_ids.filter((item) => !ids.includes(item)) }
    })

  const save = async () => {
    if (saving) return
    const missing = {}
    if (!values.name.trim()) missing.name = ['El nombre es obligatorio.']
    if (!values.title.trim()) missing.title = ['El título es obligatorio.']
    if (!values.description.trim()) missing.description = ['La descripción es obligatoria.']
    if (Object.keys(missing).length) {
      setErrors(missing)
      return toast.error('Completa los campos obligatorios.')
    }
    const ok = await confirm({ icon: 'question', title: editing ? 'Editar rol' : 'Crear rol', message: `Se guardará el rol con ${values.permission_ids.length} permisos.`, question: '¿Deseas continuar?', confirmText: editing ? 'Sí, actualizar' : 'Sí, crear', cancelText: 'Cancelar' })
    if (!ok) return
    setSaving(true)
    try {
      const payload = { name: values.name.trim(), title: values.title.trim(), description: values.description.trim(), permission_ids: values.permission_ids }
      const response = await (editing ? RolesService.update(id, payload) : RolesService.store(payload))
      toast.success(response.message ?? 'Guardado')
      router.back()
    } catch (e) {
      setSaving(false)
      if (e.errors) {
        setErrors(e.errors)
        toast.error(e.message ?? 'Error de validación.')
      } else toast.error(e?.error?.message ?? 'No se pudo guardar')
    }
  }

  if (loading)
    return (
      <View style={styles.loading}>
        <Spinner screen />
      </View>
    )
  if (error) return <ErrorState error={error} onRetry={() => {
          setLoading(true)
          setError(null)
          setReloadKey((value) => value + 1)
        }} />

  return (
    <FormScreen dirty={dirty && !saving}>
      <FormScroll contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <InputField icon="shield" label="Nombre técnico" required value={values.name} onChangeText={(text) => setValues((current) => ({ ...current, name: text }))} errors={errors.name} editable={!editing} placeholder="captain" maxLength={60} />
          <InputField icon="type" label="Título" required value={values.title} onChangeText={(text) => setValues((current) => ({ ...current, title: text }))} errors={errors.title} placeholder="Capitán" maxLength={100} />
          <InputField icon="align-left" label="Descripción" required value={values.description} onChangeText={(text) => setValues((current) => ({ ...current, description: text }))} errors={errors.description} multiline maxLength={255} placeholder="Descripción" autoCapitalize="sentences" />
          <View style={styles.head}>
            <Text style={styles.count}>Permisos del rol</Text>
            <StatusPill label={`${values.permission_ids.length} de ${permissions.length}`} tone="info" dot={false} />
          </View>
        </View>

        {groups.map((group) => {
          const on = group.items.filter((item) => selected.has(item.id)).length
          const isOpen = !!open[group.key]
          return (
            <PageCard
              key={group.key}
              title={group.label}
              open={isOpen}
              onToggle={() => setOpen((current) => ({ ...current, [group.key]: !isOpen }))}
              aside={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.count}>
                    {on}/{group.items.length}
                  </Text>
                  <Switch value={on === group.items.length} onValueChange={(value) => setGroup(group, value)} trackColor={{ false: theme.gray300, true: theme.blue }} thumbColor={theme.white} accessibilityLabel={`Todos los permisos de ${group.label}`} />
                </View>
              }
            >
              {group.items.map((permission) => (
                <View key={permission.id} style={styles.row}>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{permission.title}</Text>
                    <Text style={styles.rowName}>{permission.name}</Text>
                  </View>
                  <Switch value={selected.has(permission.id)} onValueChange={(value) => setPermission(permission.id, value)} trackColor={{ false: theme.gray300, true: theme.blue }} thumbColor={theme.white} accessibilityLabel={permission.title} />
                </View>
              ))}
            </PageCard>
          )
        })}
      </FormScroll>
      <FormFooter>
        <Button variant="save" icon="save" title="Guardar rol" loading={saving} onPress={save} />
      </FormFooter>
    </FormScreen>
  )
}

export default RoleMatrix
