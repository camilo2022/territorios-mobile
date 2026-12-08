import { useState } from 'react'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import Feather from '@expo/vector-icons/Feather'
import { useAuth } from '../../../context/AuthContext'
import { useConfirm } from '../../../context/ConfirmContext'
import { useToast } from '../../../context/ToastContext'
import { usePageAction } from '../../../context/ChromeContext'
import OutingsService from '../../../services/outings.service'
import useLoad from '../../../hooks/useLoad'
import { open, useRouteParams } from '../../../navigation/params'
import { useStyles, useTheme } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { radius, NAV_SPACE } from '../../../theme/layout'
import { formatDate, formatLongDate, formatTime, parseDate } from '../../../utils/dates'
import { agoText } from '../../../utils/geo'
import Button from '../../../components/Button'
import ErrorState from '../../../components/ErrorState'
import HeroCard, { HeroChip, HeroText } from '../../../components/HeroCard'
import InfoLine from '../../../components/InfoLine'
import { OUTING_STATUS } from '../../../components/OutingCard'
import PageCard from '../../../components/PageCard'
import Reveal from '../../../components/Reveal'
import Spinner from '../../../components/Spinner'
import StatusPill from '../../../components/StatusPill'

/**
 * Detalle de una salida: fecha, territorio, casa del hermano anfitrión (el lugar de la salida), equipo, manzanas planeadas y avisos. Desde aquí se
 * registra la predicación (capitán/auxiliar, con `outings.record`), se edita o se cancela (con `outings.update`).
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 36 + NAV_SPACE, gap: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  actions: { gap: 10 },
  warn: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: t.warningSoft, borderRadius: radius.input, padding: 12 },
  warnText: { flex: 1, fontFamily: font.inter, fontSize: 13, color: t.warningDark },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
})

const OutingView = () => {
  const { id } = useRouteParams(['id'])
  usePageAction('Detalle de salida')
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { can, user, congregations, isGlobal } = useAuth()
  const [busy, setBusy] = useState(false)
  const { data, loading, error, reload, refreshing, refresh } = useLoad(id ? () => OutingsService.find(id) : null, [id])
  const outing = data?.data?.outing

  if (loading) return <Spinner screen />
  if (error && !outing) return <ErrorState error={error} onRetry={reload} />

  const date = parseDate(outing.scheduled_at)
  const status = OUTING_STATUS[outing.status] ?? OUTING_STATUS.scheduled
  const scheduled = outing.status === 'scheduled'
  const mine = !!user?.person_id && [outing.captain_id, outing.auxiliary_id].includes(user.person_id)
  const canRecord = scheduled && can('outings.record') && (mine || can('outings.update'))

  const cancel = async () => {
    const ok = await confirm({ icon: 'warning', title: 'Cancelar salida', message: 'Estás a punto de cancelar la salida del', emphasis: `${formatLongDate(date)} · ${outing.territory?.number}`, question: '¿Deseas continuar?', confirmText: 'Sí, cancelar salida', cancelText: 'No, volver', danger: true })
    if (!ok) return
    setBusy(true)
    try {
      const response = await OutingsService.update(outing.id, {
        scheduled_at: outing.scheduled_at,
        territory_id: outing.territory_id,
        captain_id: outing.captain_id,
        auxiliary_id: outing.auxiliary_id,
        host_person_id: outing.host_person_id ?? null,
        notes: outing.notes,
        block_ids: (outing.blocks ?? []).map((block) => block.id),
        status: 'cancelled',
      })
      toast.success(response.message ?? 'Salida cancelada')
      reload()
    } catch (e) {
      toast.error(e?.errors ? Object.values(e.errors).flat()[0] : (e?.error?.message ?? 'No se pudo cancelar la salida'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.blue} colors={[theme.blue]} />}>
      <Reveal distance={16}>
        <HeroCard>
          <HeroText variant="kicker">{formatLongDate(date)}</HeroText>
          <HeroText variant="title">
            {outing.territory?.number} · {outing.territory?.name}
          </HeroText>
          <HeroText variant="muted">{formatTime(date)}</HeroText>
          <View style={styles.chips}>
            <HeroChip icon={<Feather name="flag" size={13} color={theme.onBrand} />} label={status.label} />
            {outing.host ? <HeroChip icon={<Feather name="home" size={13} color={theme.onBrand} />} label={outing.host.full_name} /> : null}
          </View>
        </HeroCard>
      </Reveal>

      {(outing.warnings ?? []).map((warning) => (
        <View key={warning} style={styles.warn}>
          <Feather name="alert-triangle" size={16} color={theme.warningDark} />
          <Text style={styles.warnText}>{warning}</Text>
        </View>
      ))}

      <View style={styles.actions}>
        {canRecord ? <Button title="Registrar predicación" icon="edit-3" onPress={() => open(router, '/record/form', { outingId: outing.id })} /> : null}
        {can('territories.find') && outing.territory_id ? <Button variant="light" icon="layers" title="Ver territorio" onPress={() => open(router, '/territories/view', { id: outing.territory_id })} /> : null}
        {scheduled && can('outings.update') ? <Button variant="light" icon="edit-2" title="Editar salida" onPress={() => open(router, '/outings/form', { id: outing.id })} /> : null}
        {scheduled && can('outings.update') ? <Button variant="outline-danger" icon="x-circle" title="Cancelar salida" loading={busy} onPress={cancel} /> : null}
      </View>

      <PageCard title="Datos de la salida">
        <InfoLine first icon="calendar" label="Fecha y hora" value={`${formatLongDate(date)} · ${formatTime(date)}`} />
        <InfoLine icon="flag" label="Estado" value={status.label} tone={status.tone} />
        <InfoLine icon="layers" label="Territorio" value={`${outing.territory?.number} · ${outing.territory?.name} (último trabajo ${agoText(outing.territory?.last_worked_at)})`} />
        {isGlobal || congregations.length > 1 ? <InfoLine icon="flag" label="Congregación" value={outing.territory?.congregation?.name} /> : null}
        <InfoLine icon="user" label="Capitán" value={outing.captain?.full_name} />
        <InfoLine icon="users" label="Auxiliar" value={outing.auxiliary?.full_name} />
        <InfoLine icon="home" label="Casa del hermano" value={outing.host ? [outing.host.full_name, outing.host.address].filter(Boolean).join(' · ') : null} />
        <InfoLine icon="file-text" label="Notas" value={outing.notes} />
      </PageCard>

      <PageCard title="Manzanas planeadas">
        {(outing.blocks ?? []).length === 0 ? (
          <Text style={{ fontFamily: font.inter, fontSize: 13, color: theme.textMuted }}>No se planeó ninguna manzana en particular.</Text>
        ) : (
          <View style={styles.pills}>
            {outing.blocks.map((block) => (
              <StatusPill key={block.id} label={block.code} tone="info" dot={false} size="md" />
            ))}
          </View>
        )}
      </PageCard>

      {outing.record ? (
        <PageCard title="Registro de predicación">
          <InfoLine first icon="check-circle" label="Realizada el" value={formatDate(outing.record.performed_on)} />
          <InfoLine icon="flag" label="Resultado" value={outing.record.completed ? 'Territorio completo' : 'Parcial'} tone={outing.record.completed ? 'success' : 'warning'} />
          {can('records.find') ? <Button variant="ghost" icon="eye" title="Ver en el historial" onPress={() => open(router, '/records/view', { id: outing.record.id })} /> : null}
        </PageCard>
      ) : null}
    </ScrollView>
  )
}

export default OutingView
