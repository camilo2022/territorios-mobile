import { useCallback, useEffect, useMemo, useState } from 'react'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { get } from '../../api/call'
import { useAuth } from '../../context/AuthContext'
import { usePageAction } from '../../context/ChromeContext'
import { useRouteParams } from '../../navigation/params'
import { listOf, paginationOf } from '../../utils/response'
import { useStyles, useTheme } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { cardShadow, radius, NAV_SPACE } from '../../theme/layout'
import { DAYS, MONTHS, cap } from '../../utils/dates'
import AuditChanges, { changedFields } from '../../components/AuditChanges'
import Button from '../../components/Button'
import EmptyState from '../../components/EmptyState'
import ErrorState from '../../components/ErrorState'
import IconBadge from '../../components/IconBadge'
import NotAvailable from '../../components/NotAvailable'
import Spinner from '../../components/Spinner'

/**
 * Historial de cambios de un registro (portado de kanri): GET `${path}/audit/${id}?page&per_page` → paginado
 * `{ data: { audits: [{ id, event, user, ip_address, old_values, new_values, created_at }], meta: { pagination } } }`.
 * Los eventos se agrupan por día, cada uno con su ícono (Creó/Editó/Desactivó/Activó), quién, la hora y los cambios.
 *
 * Se abre con `open(router, '/audit_timeline', { path: '/congregations', permission: 'congregations.audit', id, title })`.
 */
const EVENTS = {
  created: { label: 'Creó', icon: 'plus-circle', tone: 'success' },
  updated: { label: 'Editó', icon: 'edit-3', tone: 'info' },
  // Mismos términos de la interfaz: los registros se desactivan y activan (no se eliminan)
  deleted: { label: 'Desactivó', icon: 'slash', tone: 'danger' },
  restored: { label: 'Activó', icon: 'rotate-ccw', tone: 'warning' },
}

const PER_PAGE = 20

const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 48 + NAV_SPACE, gap: 12 },
  subtitle: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.infoSoft, borderRadius: radius.input, padding: 12 },
  subtitleText: { flex: 1, fontFamily: font.poppinsSemi, fontSize: 13, color: t.navyText },
  day: { fontFamily: font.montserratBold, fontSize: 12, letterSpacing: 0.5, color: t.blue, textTransform: 'uppercase', marginTop: 6 },
  card: { backgroundColor: t.surface, borderRadius: radius.card, padding: 14, gap: 8, ...cardShadow },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  headBody: { flex: 1, gap: 2 },
  who: { fontFamily: font.inter, fontSize: 14, color: t.gray700, lineHeight: 20 },
  whoBold: { fontFamily: font.interBold, color: t.textEmphasis },
  time: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  error: { fontFamily: font.inter, fontSize: 13, color: t.danger },
  center: { alignItems: 'center', paddingVertical: 36, gap: 10 },
  centerText: { fontFamily: font.montserratBold, fontSize: 11, letterSpacing: 1.5, color: t.gray500 },
})

// Las fechas llegan como 'AAAA-MM-DD HH:mm:ss' ya en la hora de la aplicación: se muestran tal cual (sin desfase)
const parts = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(value ?? '')
  return match ? match.slice(1).map((n) => Number(n ?? 0)) : null
}

const dayLabel = (value) => {
  const p = parts(value)
  if (!p) return String(value ?? '')
  const weekday = DAYS[new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()]
  return cap(`${weekday}, ${p[2]} de ${MONTHS[p[1] - 1]} de ${p[0]}`)
}

const timeLabel = (value) => {
  const p = parts(value)
  if (!p) return ''
  const two = (n) => String(n).padStart(2, '0')
  return `${two(p[3] % 12 || 12)}:${two(p[4])} ${p[3] < 12 ? 'a. m.' : 'p. m.'}`
}

const Item = ({ audit, styles }) => {
  const event = EVENTS[audit.event] ?? EVENTS.updated
  // Al desactivar o activar solo cambia deleted_at: no hace falta la tabla de cambios
  const showChanges = changedFields(audit).length > 0 && audit.event !== 'deleted' && audit.event !== 'restored'
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <IconBadge icon={event.icon} tone={event.tone} size={40} />
        <View style={styles.headBody}>
          <Text style={styles.who}>
            <Text style={styles.whoBold}>{audit.user || 'Sistema'}</Text> {event.label.toLowerCase()} el registro
          </Text>
          <Text style={styles.time}>
            {timeLabel(audit.created_at)}
            {audit.ip_address ? ` · IP ${audit.ip_address}` : ''}
          </Text>
        </View>
      </View>
      {showChanges ? <AuditChanges audit={audit} /> : null}
    </View>
  )
}

const AuditTimelineContent = ({ path, id, title }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const [audits, setAudits] = useState([])
  const [pagination, setPagination] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)

  const fetchPage = useCallback(
    async (page) => {
      setError(null)
      try {
        const response = await get(`${path}/audit/${id}`, { page, per_page: PER_PAGE })
        const list = listOf(response, 'audits')
        const meta = paginationOf(response, { current_page: page, total_pages: 1, total: list.length })
        setAudits((previous) => (page === 1 ? list : [...previous, ...list]))
        setPagination({ current_page: meta.current_page ?? page, last_page: meta.total_pages ?? 1, total: meta.total ?? list.length })
      } catch (failure) {
        setError(failure?.error?.message ?? failure?.message ?? 'No se pudo cargar el historial')
      }
    },
    [path, id],
  )

  useEffect(() => {
    const run = async () => {
      await fetchPage(1)
      setLoading(false)
    }
    run()
  }, [fetchPage])

  const refresh = async () => {
    setRefreshing(true)
    await fetchPage(1)
    setRefreshing(false)
  }

  const loadMore = async () => {
    setLoading(true)
    await fetchPage((pagination?.current_page ?? 1) + 1)
    setLoading(false)
  }

  const days = useMemo(() => {
    const groups = []
    audits.forEach((audit) => {
      const key = String(audit.created_at ?? '').slice(0, 10)
      const last = groups[groups.length - 1]
      if (last && last.key === key) last.items.push(audit)
      else groups.push({ key, label: dayLabel(audit.created_at), items: [audit] })
    })
    return groups
  }, [audits])

  const hasMore = pagination && pagination.current_page < pagination.last_page

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.blue} colors={[theme.blue]} />}
    >
      <View style={styles.subtitle}>
        <Feather name="clock" size={16} color={theme.navyText} />
        <Text style={styles.subtitleText} numberOfLines={1}>
          Historial de cambios{title ? ` · ${title}` : ''}
        </Text>
      </View>

      {/* Sin historial cargado, el error ocupa la pantalla con "Reintentar"; si ya había, solo el aviso */}
      {error && audits.length === 0 ? <ErrorState error={error} onRetry={refresh} /> : error ? <Text style={styles.error}>{error}</Text> : null}

      {!loading && pagination && !error && audits.length === 0 ? <EmptyState icon="clock" title="Sin cambios guardados" text="Este registro todavía no tiene cambios guardados." /> : null}

      {days.map((day) => (
        <View key={day.key} style={{ gap: 10 }}>
          <Text style={styles.day}>{day.label}</Text>
          {day.items.map((audit) => (
            <Item key={audit.id} audit={audit} styles={styles} />
          ))}
        </View>
      ))}

      {loading ? (
        <View style={styles.center}>
          <Spinner screen>
            <Text style={styles.centerText}>CARGANDO DATOS...</Text>
          </Spinner>
        </View>
      ) : null}

      {hasMore && !loading ? <Button variant="light" icon="chevron-down" title="Ver más" onPress={loadMore} /> : null}
    </ScrollView>
  )
}

// Historial de cambios de un registro. Lo abre `open(router, '/audit_timeline', { path, permission, id, title })`
const AuditTimeline = () => {
  usePageAction('Historial de cambios')
  const { can } = useAuth()
  const params = useRouteParams(['path', 'id'])
  if (!params.path || !params.id) return null
  if (params.permission && !can(params.permission)) return <NotAvailable />
  return <AuditTimelineContent path={params.path} id={params.id} title={params.title} />
}

export default AuditTimeline
