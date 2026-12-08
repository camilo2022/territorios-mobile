import { useCallback, useMemo, useRef, useState } from 'react'
import { RefreshControl, SectionList, Text, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { useAuth } from '../../context/AuthContext'
import { usePageAction } from '../../context/ChromeContext'
import NotificationsService from '../../services/notifications.service'
import { open } from '../../navigation/params'
import { listOf, paginationOf } from '../../utils/response'
import { useStyles, useTheme } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { cardShadow, radius, NAV_SPACE } from '../../theme/layout'
import { dayLabel, relativeTime } from '../../utils/dates'
import Button from '../../components/Button'
import EmptyState from '../../components/EmptyState'
import ErrorState from '../../components/ErrorState'
import IconBadge from '../../components/IconBadge'
import PressableScale from '../../components/PressableScale'
import Spinner from '../../components/Spinner'

/**
 * Notificaciones (GET /notifications/all): lista cronológica de lo que pasa en las congregaciones del usuario
 * (territorio trabajado, salida programada, barrios asignados…), agrupada por día. La abre la campana de la barra de
 * abajo (la opción "Eventos" del menú es la gestión de tipos de notificación). Al abrirla se marca todo como leído (POST /notifications/read_all) y la campana
 * (contador `unread`) pierde su insignia; los que estaban sin leer (`read_at` null) conservan el punto mientras la pantalla
 * siga abierta. Tocar un evento abre lo que lo originó (`model_type` + `model_id`: territorio, salida, congregación o persona)
 * y, si seguía sin leer, lo marca (PATCH /notifications/read/{id}).
 */
const PER_PAGE = 30

// model_type de la notificación → pantalla (y permiso que la abre)
const SUBJECT_ROUTES = {
  territory: { path: '/territories/view', permission: 'territories.find' },
  outing: { path: '/outings/view', permission: 'outings.find' },
  congregation: { path: '/congregations/view', permission: 'congregations.find' },
  person: { path: '/people/edit', permission: 'people.update' },
}

const makeStyles = (t) => ({
  list: { paddingHorizontal: 12, paddingBottom: 36 + NAV_SPACE, gap: 10 },
  day: { fontFamily: font.poppinsSemi, fontSize: 12, letterSpacing: 0.6, color: t.textMuted, textTransform: 'uppercase', marginTop: 10, marginBottom: 2, marginLeft: 4 },
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: t.surface, borderRadius: radius.card, padding: 14, ...cardShadow },
  body: { flex: 1, gap: 3 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontFamily: font.montserratBold, fontSize: 14, color: t.textEmphasis },
  message: { fontFamily: font.inter, fontSize: 13, lineHeight: 19, color: t.gray700 },
  meta: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: t.blue },
  footer: { paddingVertical: 14 },
})

const Notifications = () => {
  usePageAction('Notificaciones')
  const router = useRouter()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { can, congregations, isGlobal, setUnreadNotifications } = useAuth()
  const allowed = can('notifications.all')
  const showCongregation = isGlobal || congregations.length > 1

  const [items, setItems] = useState([])
  const [page, setPage] = useState({ current: 0, last: 1 })
  const [loading, setLoading] = useState(allowed)
  const [loadingMore, setLoadingMore] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)
  const busy = useRef(false)

  // Pide una página; la 1 reemplaza la lista (abrir, refrescar o reintentar) y las demás se agregan al final
  const fetchPage = useCallback(
    async (number) => {
      if (!allowed || busy.current) return
      busy.current = true
      if (number > 1) setLoadingMore(true)
      try {
        const response = await NotificationsService.all({ page: number, per_page: PER_PAGE })
        const body = response.data ?? {}
        const rows = listOf(response, 'notifications')
        const pagination = paginationOf(response, { current_page: number, total_pages: number })
        setItems((prev) => (number === 1 ? rows : [...prev, ...rows.filter((row) => !prev.some((item) => item.id === row.id))]))
        setPage({ current: pagination.current_page ?? number, last: pagination.total_pages ?? number })
        setError(null)
        // Ya se vio la lista: todo queda leído y la campana pierde su insignia
        if (number === 1 && body.unread) {
          NotificationsService.readAll()
            .then(() => setUnreadNotifications(0))
            .catch(() => {})
        } else if (number === 1) {
          setUnreadNotifications(0)
        }
      } catch (e) {
        setError(e?.error?.message ?? e?.message ?? 'No se pudieron cargar los eventos')
      } finally {
        busy.current = false
        setLoading(false)
        setLoadingMore(false)
        setRefreshing(false)
      }
    },
    [allowed, setUnreadNotifications],
  )

  useFocusEffect(
    useCallback(() => {
      fetchPage(1)
    }, [fetchPage]),
  )

  const refresh = () => {
    setRefreshing(true)
    fetchPage(1)
  }

  const retry = () => {
    setLoading(true)
    fetchPage(1)
  }

  const loadMore = () => {
    if (!loading && !loadingMore && !error && page.current < page.last) fetchPage(page.current + 1)
  }

  // Agrupadas por día ("Hoy", "Ayer", "Sábado 12 de diciembre"); llegan ordenadas de la más reciente a la más vieja
  const sections = useMemo(() => {
    const out = []
    items.forEach((item) => {
      const title = dayLabel(item.created_at)
      const last = out[out.length - 1]
      if (last && last.title === title) last.data.push(item)
      else out.push({ title, data: [item] })
    })
    return out
  }, [items])

  const target = (item) => {
    const route = SUBJECT_ROUTES[item.model_type]
    return route && item.model_id && can(route.permission) ? route : null
  }

  const openSubject = (item) => {
    const route = target(item)
    if (!route) return
    // Si seguía sin leer, se marca esa sola; el contador de la campana sale de la respuesta (`unread`)
    if (!item.read_at) {
      NotificationsService.read(item.id)
        .then((response) => {
          const read = response.data?.notification?.read_at ?? new Date().toISOString()
          setItems((prev) => prev.map((row) => (row.id === item.id ? { ...row, read_at: read } : row)))
          if (typeof response.data?.unread === 'number') setUnreadNotifications(response.data.unread)
        })
        .catch(() => {})
    }
    // La ruta de la app para una persona edita en [crud]: la pantalla lee el recurso de la ruta
    open(router, route.path, { id: item.model_id })
  }

  if (!allowed) {
    return <EmptyState icon="lock" tint="amber" title="Sin acceso" text="No tienes permiso para ver los eventos." />
  }
  if (loading) return <Spinner screen />
  if (error && items.length === 0) return <ErrorState error={error} onRetry={retry} />

  return (
    <SectionList
      sections={sections}
      keyExtractor={(item) => String(item.id)}
      contentContainerStyle={styles.list}
      showsVerticalScrollIndicator={false}
      stickySectionHeadersEnabled={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.blue} colors={[theme.blue]} />}
      onEndReached={loadMore}
      onEndReachedThreshold={0.4}
      renderSectionHeader={({ section }) => <Text style={styles.day}>{section.title}</Text>}
      ListEmptyComponent={<EmptyState icon="bell" tint="blue" title="Sin eventos todavía" text="Aquí verás lo que pase en tus congregaciones: territorios trabajados, salidas programadas y más." />}
      ListFooterComponent={
        loadingMore ? (
          <View style={styles.footer}>
            <Spinner />
          </View>
        ) : error && items.length > 0 ? (
          <View style={styles.footer}>
            <Button title="Reintentar" icon="refresh-cw" variant="light" onPress={() => fetchPage(page.current + 1)} />
          </View>
        ) : null
      }
      renderItem={({ item }) => {
        const hasTarget = !!target(item)
        const meta = [showCongregation ? item.congregation : null, relativeTime(item.created_at)].filter(Boolean).join(' · ')
        return (
          <PressableScale scaleTo={0.985} style={styles.card} onPress={hasTarget ? () => openSubject(item) : undefined} disabled={!hasTarget} accessibilityRole={hasTarget ? 'button' : undefined}>
            <IconBadge icon={item.icon || 'bell'} tone={item.tone || 'gray'} size={42} />
            <View style={styles.body}>
              <View style={styles.head}>
                <Text style={styles.title} numberOfLines={2}>
                  {item.title}
                </Text>
                {!item.read_at ? <View style={styles.dot} accessibilityLabel="No leída" /> : null}
              </View>
              {item.message ? <Text style={styles.message}>{item.message}</Text> : null}
              <Text style={styles.meta}>{meta}</Text>
            </View>
          </PressableScale>
        )
      }}
    />
  )
}

export default Notifications
