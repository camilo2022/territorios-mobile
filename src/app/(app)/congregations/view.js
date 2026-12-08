import { useState } from 'react'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import Feather from '@expo/vector-icons/Feather'
import { get } from '../../../api/call'
import { useAuth } from '../../../context/AuthContext'
import { useConfirm } from '../../../context/ConfirmContext'
import { useToast } from '../../../context/ToastContext'
import { usePageAction } from '../../../context/ChromeContext'
import CongregationsService from '../../../services/congregations.service'
import useLoad from '../../../hooks/useLoad'
import useRemoteOptions from '../../../hooks/useRemoteOptions'
import { open, useRouteParams } from '../../../navigation/params'
import { useStyles, useTheme } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { NAV_SPACE } from '../../../theme/layout'
import { errorMessage } from '../../../utils/errors'
import Avatar from '../../../components/Avatar'
import Button from '../../../components/Button'
import ErrorState from '../../../components/ErrorState'
import HeroCard, { HeroChip, HeroText } from '../../../components/HeroCard'
import ListRow from '../../../components/ListRow'
import MultiSelectField from '../../../components/MultiSelectField'
import PageCard from '../../../components/PageCard'
import PressableScale from '../../../components/PressableScale'
import ProgressBar from '../../../components/ProgressBar'
import Spinner from '../../../components/Spinner'
import StatusPill from '../../../components/StatusPill'

/**
 * Detalle de una congregación (GET /congregations/find/{id}): encabezado con la ciudad, botones Mapa / Editar / Historial
 * y tres secciones: barrios asignados (todo o parte, quitar y asignar), territorios de la congregación
 * (GET /territories/all?congregation_id=) con su estado en el mapa y avance, y los usuarios (PUT /congregations/users/{id}).
 * Se recarga al volver a la pantalla (useLoad) y con el gesto de arrastrar.
 */
const MAP_STATUS = {
  recent: { label: 'Al día', tone: 'success' },
  stale: { label: 'Hace tiempo / parcial', tone: 'warning' },
  pending: { label: 'Pendiente', tone: 'danger' },
}

const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 36 + NAV_SPACE, gap: 14 },
  group: { paddingVertical: 12, gap: 8, borderTopWidth: 1, borderTopColor: t.border },
  member: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 6 },
  memberName: { flex: 1, fontFamily: font.poppins, fontSize: 13, color: t.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  row: { flexDirection: 'row', gap: 10 },
  body: { paddingHorizontal: 16, paddingBottom: 12 },
  hint: { fontFamily: font.inter, fontSize: 13, color: t.textMuted, paddingVertical: 12 },
  territory: { paddingVertical: 12, borderTopWidth: 1, borderTopColor: t.border, gap: 6 },
  territoryFirst: { borderTopWidth: 0 },
  territoryHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  number: { minWidth: 48, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 10, alignItems: 'center' },
  numberText: { fontFamily: font.montserratBold, fontSize: 13, color: '#ffffff' },
  territoryName: { fontFamily: font.montserratBold, fontSize: 15, color: t.textEmphasis },
  territoryMeta: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  footer: { gap: 10, paddingTop: 8 },
})

const territoryNumber = (number) => (/^\d+$/.test(String(number ?? '')) ? `T-${String(number).padStart(2, '0')}` : String(number ?? ''))

const UsersManager = ({ congregationId, current, onSaved, onCancel }) => {
  const toast = useToast()
  const [value, setValue] = useState(current.map((user) => user.id))
  const [saving, setSaving] = useState(false)
  const { options, loading } = useRemoteOptions({ url: '/users/all', listKey: 'users', params: { per_page: 1000, column: 'username', dir: 'asc' }, label: (user) => `${user.name} (@${user.username})` })

  const save = async () => {
    setSaving(true)
    try {
      const response = await CongregationsService.users(congregationId, value)
      toast.success(response.message ?? 'Usuarios actualizados')
      onSaved()
    } catch (e) {
      toast.error(errorMessage(e, 'No se pudieron guardar los usuarios'))
      setSaving(false)
    }
  }

  return (
    <View style={{ gap: 4, paddingTop: 8 }}>
      <MultiSelectField icon="users" label="Usuarios de la congregación" value={value} onChange={setValue} options={options} placeholder={loading ? 'Cargando usuarios...' : 'Escoge uno o varios usuarios'} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Button variant="light" title="Cancelar" onPress={onCancel} disabled={saving} />
        </View>
        <View style={{ flex: 1 }}>
          <Button variant="save" icon="save" title="Guardar" loading={saving} onPress={save} />
        </View>
      </View>
    </View>
  )
}

const CongregationView = () => {
  const { id } = useRouteParams(['id'])
  usePageAction('Congregación')
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { can } = useAuth()
  const [managingUsers, setManagingUsers] = useState(false)
  const detail = useLoad(() => CongregationsService.find(id), [id])
  const canTerritories = can('territories.all')
  const territories = useLoad(canTerritories ? () => get('/territories/all', { congregation_id: id, per_page: 200, column: 'number', dir: 'asc' }) : null, [id, canTerritories])

  const canGroups = can('groups.all')
  const groups = useLoad(canGroups ? () => get('/groups/all', { congregation_id: id, per_page: 200, column: 'number', dir: 'asc' }) : null, [id, canGroups])

  const congregation = detail.data?.data?.congregation
  const canUpdate = can('congregations.update')

  if (detail.loading) return <Spinner screen />
  if (detail.error && !congregation) return <ErrorState error={detail.error} onRetry={detail.reload} />

  const neighborhoods = congregation?.neighborhoods ?? []
  const users = congregation?.users ?? []
  const territoryRows = territories.data?.data?.territories ?? []
  const groupRows = groups.data?.data?.groups ?? []
  const place = [congregation?.city?.name, congregation?.city?.department?.name, congregation?.city?.department?.country?.name].filter(Boolean).join(' · ')

  const refresh = () => {
    detail.refresh()
    if (canTerritories) territories.reload()
    if (canGroups) groups.reload()
  }

  const unassign = async (hood) => {
    const ok = await confirm({
      icon: 'warning',
      title: 'Quitar barrio',
      message: 'Se quitará de la congregación el barrio',
      emphasis: hood.name,
      question: 'Sus manzanas quedan libres. ¿Deseas continuar?',
      confirmText: 'Sí, quitar',
      cancelText: 'No, cancelar',
      danger: true,
    })
    if (!ok) return toast.info('Acción cancelada')
    try {
      const response = await CongregationsService.unassignNeighborhood(id, hood.id)
      toast.success(response.message ?? 'Barrio quitado')
      detail.reload()
    } catch (e) {
      toast.error(errorMessage(e, 'No se pudo quitar el barrio'))
    }
  }

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={detail.refreshing} onRefresh={refresh} tintColor={theme.blue} colors={[theme.blue]} />}
    >
      <HeroCard>
        <HeroText variant="kicker">{place || 'Congregación'}</HeroText>
        <HeroText variant="title">{congregation?.name}</HeroText>
        {congregation?.deleted_at ? <HeroText variant="muted">Congregación inactiva</HeroText> : null}
        <View style={styles.chips}>
          <HeroChip value={neighborhoods.length} label="barrios" />
          <HeroChip value={congregation?.territories_count ?? 0} label="territorios" />
          <HeroChip value={congregation?.blocks_count ?? 0} label="manzanas" />
          <HeroChip value={users.length} label="usuarios" />
        </View>
      </HeroCard>

      <View style={styles.row}>
        {can('territories.map') ? (
          <View style={{ flex: 1 }}>
            <Button icon="map" title="Mapa" onPress={() => open(router, '/map', { congregation_id: id })} />
          </View>
        ) : null}
        {canUpdate ? (
          <View style={{ flex: 1 }}>
            <Button variant="light" icon="edit-2" title="Editar" onPress={() => open(router, '/congregations/edit', { id })} />
          </View>
        ) : null}
        {can('congregations.audit') ? (
          <View style={{ flex: 1 }}>
            <Button variant="light" icon="clock" title="Historial" onPress={() => open(router, '/audit_timeline', { path: '/congregations', permission: 'congregations.audit', id, title: congregation?.name })} />
          </View>
        ) : null}
      </View>

      <PageCard title="Barrios asignados" aside={<StatusPill label={`${neighborhoods.length}`} tone="info" dot={false} />} flush>
        <View style={styles.body}>
          {neighborhoods.length === 0 ? <Text style={styles.hint}>Todavía no tiene barrios asignados.</Text> : null}
          {neighborhoods.map((hood, index) => (
            <ListRow
              key={hood.id}
              card={false}
              first={index === 0}
              icon="home"
              index={hood.id}
              title={hood.name}
              subtitle={[hood.city?.name, hood.partial ? 'Parte del barrio' : 'Todo el barrio', `${hood.blocks_count ?? 0} de ${hood.total_blocks_count ?? 0} manzanas`].filter(Boolean).join(' · ')}
              right={
                canUpdate ? (
                  <PressableScale scaleTo={0.9} onPress={() => unassign(hood)} accessibilityLabel={`Quitar ${hood.name}`} accessibilityRole="button" style={{ padding: 8 }}>
                    <Feather name="x-circle" size={20} color={theme.danger} />
                  </PressableScale>
                ) : null
              }
              onPress={() => open(router, '/neighborhoods/view', { id: hood.id })}
            />
          ))}
          {canUpdate ? (
            <View style={styles.footer}>
              <Button variant="add" icon="plus" title="Asignar barrio" onPress={() => open(router, '/congregations/assign', { id, name: congregation?.name })} />
            </View>
          ) : null}
        </View>
      </PageCard>

      {canTerritories ? (
        <PageCard title="Territorios asignados" aside={<StatusPill label={`${territoryRows.length}`} tone="purple" dot={false} />} flush>
          <View style={styles.body}>
            {territories.loading ? <Spinner /> : null}
            {!territories.loading && territoryRows.length === 0 ? <Text style={styles.hint}>Todavía no tiene territorios.</Text> : null}
            {territoryRows.map((territory, index) => {
              const status = MAP_STATUS[territory.map_status] ?? MAP_STATUS.pending
              return (
                <PressableScale key={territory.id} scaleTo={0.98} style={[styles.territory, index === 0 && styles.territoryFirst]} onPress={() => open(router, '/territories/view', { id: territory.id })} accessibilityRole="button">
                  <View style={styles.territoryHead}>
                    <View style={[styles.number, { backgroundColor: territory.color ?? theme.blue }]}>
                      <Text style={styles.numberText}>{territoryNumber(territory.number)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.territoryName} numberOfLines={1}>
                        {territory.name}
                      </Text>
                      <Text style={styles.territoryMeta} numberOfLines={1}>
                        {[territory.neighborhood?.name, `${territory.total_blocks ?? 0} ${Number(territory.total_blocks) === 1 ? 'manzana' : 'manzanas'}`].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                    <StatusPill label={status.label} tone={status.tone} />
                  </View>
                  <ProgressBar value={territory.progress ?? 0} />
                </PressableScale>
              )
            })}
            {can('territories.store') ? (
              <View style={styles.footer}>
                <Button variant="add" icon="plus" title="Crear territorio" onPress={() => open(router, '/territories/create', { congregation_id: id })} />
              </View>
            ) : null}
          </View>
        </PageCard>
      ) : null}

      {canGroups ? (
        <PageCard title="Grupos" aside={<StatusPill label={`${groupRows.length}`} tone="info" dot={false} />} flush>
          <View style={styles.body}>
            {groups.loading ? <Spinner /> : null}
            {!groups.loading && groupRows.length === 0 ? <Text style={styles.hint}>Todavía no tiene grupos.</Text> : null}
            {groupRows.map((group, index) => (
              <View key={group.id} style={[styles.group, index === 0 && styles.territoryFirst]}>
                <PressableScale scaleTo={0.98} onPress={() => (can('groups.update') ? open(router, '/groups/edit', { id: group.id }) : null)} accessibilityRole="button">
                  <Text style={styles.territoryName}>{[`Grupo ${group.number}`, group.name].filter(Boolean).join(' · ')}</Text>
                  <Text style={styles.territoryMeta}>
                    {[group.captain?.full_name ? `Capitán: ${group.captain.full_name}` : null, group.assistant?.full_name ? `Subcapitán: ${group.assistant.full_name}` : null, `${group.people?.length ?? 0} ${group.people?.length === 1 ? 'persona' : 'personas'}`].filter(Boolean).join(' · ')}
                  </Text>
                </PressableScale>
                {(group.people ?? []).map((person) => (
                  <View key={person.id} style={styles.member}>
                    <Avatar name={person.full_name} size={30} />
                    <Text style={styles.memberName} numberOfLines={1}>{person.full_name}</Text>
                    {person.id === group.captain_id ? <StatusPill label="Capitán" tone="info" dot={false} /> : person.id === group.assistant_id ? <StatusPill label="Subcapitán" tone="gray" dot={false} /> : null}
                  </View>
                ))}
              </View>
            ))}
            {can('groups.store') ? (
              <View style={styles.footer}>
                <Button variant="add" icon="plus" title="Crear grupo" onPress={() => open(router, '/groups/create', { congregation_id: id })} />
              </View>
            ) : null}
          </View>
        </PageCard>
      ) : null}

      <PageCard title="Usuarios" aside={<StatusPill label={`${users.length}`} tone="gray" dot={false} />} flush>
        <View style={styles.body}>
          {users.length === 0 && !managingUsers ? <Text style={styles.hint}>No hay usuarios asociados.</Text> : null}
          {managingUsers ? (
            <UsersManager
              congregationId={id}
              current={users}
              onCancel={() => setManagingUsers(false)}
              onSaved={() => {
                setManagingUsers(false)
                detail.reload()
              }}
            />
          ) : (
            users.map((user, index) => (
              <ListRow
                key={user.id}
                card={false}
                first={index === 0}
                left={<Avatar name={user.name} size={40} />}
                title={user.name}
                subtitle={`@${user.username}`}
                right={user.active ? null : <StatusPill label="Desactivado" tone="gray" />}
                chevron={false}
              />
            ))
          )}
          {canUpdate && !managingUsers ? (
            <View style={styles.footer}>
              <Button variant="add" icon="users" title="Gestionar usuarios" onPress={() => setManagingUsers(true)} />
            </View>
          ) : null}
        </View>
      </PageCard>
    </ScrollView>
  )
}

export default CongregationView
