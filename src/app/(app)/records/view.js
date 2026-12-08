import { ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useAuth } from '../../../context/AuthContext'
import { usePageAction } from '../../../context/ChromeContext'
import RecordsService from '../../../services/records.service'
import useLoad from '../../../hooks/useLoad'
import { open, useRouteParams } from '../../../navigation/params'
import { useStyles } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { NAV_SPACE, radius } from '../../../theme/layout'
import { formatLongDate } from '../../../utils/dates'
import Button from '../../../components/Button'
import ErrorState from '../../../components/ErrorState'
import InfoLine from '../../../components/InfoLine'
import PageCard from '../../../components/PageCard'
import Spinner from '../../../components/Spinner'
import StatusPill from '../../../components/StatusPill'

/** Detalle de un registro de predicación: datos generales, manzanas trabajadas (completa / parcial, con su nota) y observaciones. */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 36 + NAV_SPACE, gap: 16 },
  block: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: t.border },
  code: { fontFamily: font.montserratBold, fontSize: 14, color: t.textEmphasis },
  note: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  obs: { fontFamily: font.inter, fontSize: 14, color: t.text, backgroundColor: t.surfaceAlt, borderRadius: radius.input, padding: 12 },
})

const RecordView = () => {
  usePageAction('Detalle del registro')
  const { id } = useRouteParams(['id'])
  const router = useRouter()
  const styles = useStyles(makeStyles)
  const { can } = useAuth()
  const { data, loading, error, reload } = useLoad(id ? () => RecordsService.find(id) : null, [id])
  const record = data?.data?.record

  if (loading) return <Spinner screen />
  if (error && !record) return <ErrorState error={error} onRetry={reload} />

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <PageCard title={`${record.territory?.number} · ${record.territory?.name}`}>
        <InfoLine first icon="calendar" label="Fecha" value={formatLongDate(record.performed_on)} />
        <InfoLine icon="flag" label="Resultado" value={record.completed ? 'Territorio completo' : 'Parcial'} tone={record.completed ? 'success' : 'warning'} />
        <InfoLine icon="user" label="Capitán" value={record.captain?.full_name} />
        <InfoLine icon="users" label="Participantes" value={record.participants} />
        <InfoLine icon="clock" label="Duración" value={record.duration_minutes ? `${record.duration_minutes} min` : null} />
      </PageCard>

      <PageCard title={`Manzanas trabajadas (${(record.blocks ?? []).length})`}>
        {(record.blocks ?? []).map((item, index) => (
          <View key={item.id ?? item.block_id} style={[styles.block, index === 0 && { borderTopWidth: 0 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.code}>{item.block?.code ?? `#${item.block_id}`}</Text>
              {item.note ? <Text style={styles.note}>{item.note}</Text> : null}
            </View>
            <StatusPill label={item.status === 'complete' ? 'Completa' : 'Parcial'} tone={item.status === 'complete' ? 'success' : 'warning'} />
          </View>
        ))}
      </PageCard>

      {record.observations ? (
        <PageCard title="Observaciones">
          <Text style={styles.obs}>{record.observations}</Text>
        </PageCard>
      ) : null}

      {can('territories.find') ? <Button variant="light" icon="layers" title="Ver territorio" onPress={() => open(router, '/territories/view', { id: record.territory_id })} /> : null}
    </ScrollView>
  )
}

export default RecordView
