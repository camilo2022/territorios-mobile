import { useState } from 'react'
import { RefreshControl, ScrollView, Switch, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useAuth } from '../../../context/AuthContext'
import { useToast } from '../../../context/ToastContext'
import { usePageAction } from '../../../context/ChromeContext'
import NotificationTypesService from '../../../services/notification_types.service'
import useLoad from '../../../hooks/useLoad'
import { open } from '../../../navigation/params'
import { useStyles, useTheme } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { NAV_SPACE } from '../../../theme/layout'
import EmptyState from '../../../components/EmptyState'
import ErrorState from '../../../components/ErrorState'
import ListRow from '../../../components/ListRow'
import Reveal from '../../../components/Reveal'
import Spinner from '../../../components/Spinner'

/**
 * Tipos de notificación (GET /notification_types/all): cada uno con su interruptor de activo (PUT update) y, al
 * tocarlo, el detalle para elegir a quién le llega (sin destinatarios = le llega a todos).
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 36 + NAV_SPACE, gap: 10 },
  hint: { fontFamily: font.inter, fontSize: 12, color: t.textMuted, marginBottom: 4 },
})

const summary = (type) => {
  const count = (type.recipients ?? []).length
  return count === 0 ? 'Le llega a todos' : `${count} ${count === 1 ? 'destinatario' : 'destinatarios'}`
}

const NotificationTypes = () => {
  usePageAction('Eventos')
  const router = useRouter()
  const toast = useToast()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { can } = useAuth()
  const canUpdate = can('notification_types.update')
  const { data, loading, error, reload, refreshing, refresh } = useLoad(() => NotificationTypesService.all(), [])
  const [overrides, setOverrides] = useState({})
  const types = data?.data?.notification_types ?? []

  const toggle = async (type, active) => {
    setOverrides((current) => ({ ...current, [type.id]: active }))
    try {
      await NotificationTypesService.update(type.id, { active })
    } catch (e) {
      setOverrides((current) => ({ ...current, [type.id]: !active }))
      toast.error(e?.error?.message ?? e?.message ?? 'No se pudo actualizar')
    }
  }

  if (loading) return <Spinner screen />
  if (error && !data) return <ErrorState error={error} onRetry={reload} />

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.blue} colors={[theme.blue]} />}>
      <Text style={styles.hint}>Activa o desactiva cada aviso y toca uno para elegir a quién le llega.</Text>
      {types.length === 0 ? <EmptyState icon="bell" title="Sin tipos de notificación" text="No hay tipos configurados." /> : null}
      {types.map((type, index) => {
        const active = overrides[type.id] ?? !!type.active
        return (
          <Reveal key={type.id} index={index}>
            <ListRow
              icon={type.icon || 'bell'}
              index={type.id}
              title={type.name}
              subtitle={summary(type)}
              onPress={() => open(router, '/notification_types/edit', { id: type.id })}
              right={<View><Switch value={active} disabled={!canUpdate} onValueChange={(next) => toggle(type, next)} trackColor={{ false: theme.gray300, true: theme.blue }} thumbColor={theme.white} /></View>}
            />
          </Reveal>
        )
      })}
    </ScrollView>
  )
}

export default NotificationTypes
