import { useMemo, useState } from 'react'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import Feather from '@expo/vector-icons/Feather'
import { usePageAction } from '../../context/ChromeContext'
import { open } from '../../navigation/params'
import ReportsService from '../../services/reports.service'
import useLoad from '../../hooks/useLoad'
import { useStyles, useTheme } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { cardShadow, radius, NAV_SPACE } from '../../theme/layout'
import EmptyState from '../../components/EmptyState'
import ErrorState from '../../components/ErrorState'
import IconBadge from '../../components/IconBadge'
import PressableScale from '../../components/PressableScale'
import Reveal from '../../components/Reveal'
import SearchInput from '../../components/SearchInput'
import Spinner from '../../components/Spinner'

/**
 * Lista de reportes (GET /reports/all): solo llegan los que el usuario puede generar. Buscador y una tarjeta por
 * reporte con su ícono y descripción; tocarla abre el reporte (/reports/view).
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 40 + NAV_SPACE, gap: 12 },
  count: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.surface, borderRadius: radius.card, padding: 14, ...cardShadow },
  body: { flex: 1, gap: 2 },
  name: { fontFamily: font.montserratBold, fontSize: 15, color: t.textEmphasis },
  description: { fontFamily: font.inter, fontSize: 13, lineHeight: 18, color: t.gray600 },
})

const ReportList = () => {
  usePageAction('Reportes')
  const router = useRouter()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const [search, setSearch] = useState('')
  const { data, loading, error, reload, refreshing, refresh } = useLoad(() => ReportsService.all(), [])

  const reports = useMemo(() => (Array.isArray(data?.data) ? data.data : (data?.data?.reports ?? [])), [data])
  const visible = useMemo(() => {
    const text = search.trim().toLowerCase()
    return text ? reports.filter((report) => `${report.name ?? ''} ${report.description ?? ''}`.toLowerCase().includes(text)) : reports
  }, [reports, search])

  if (loading) return <Spinner screen />
  if (error && !data) return <ErrorState error={error} onRetry={reload} />

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.blue} colors={[theme.blue]} />}
    >
      <SearchInput placeholder="Buscar reporte..." onSearch={setSearch} delay={200} />
      <Text style={styles.count}>
        {visible.length} {visible.length === 1 ? 'reporte disponible' : 'reportes disponibles'}
      </Text>
      {visible.length === 0 ? (
        <EmptyState icon="bar-chart-2" title="Sin reportes" text={search ? 'Ningún reporte coincide con la búsqueda.' : 'No tienes reportes disponibles.'} />
      ) : (
        visible.map((report, index) => (
          <Reveal key={report.id} index={index}>
            <PressableScale scaleTo={0.985} style={styles.card} onPress={() => open(router, '/reports/view', { id: report.id })} accessibilityRole="button">
              <IconBadge icon={report.icon || 'bar-chart-2'} family="nav" index={index} size={46} />
              <View style={styles.body}>
                <Text style={styles.name} numberOfLines={2}>
                  {report.name}
                </Text>
                {report.description ? (
                  <Text style={styles.description} numberOfLines={3}>
                    {report.description}
                  </Text>
                ) : null}
              </View>
              <Feather name="chevron-right" size={20} color={theme.gray400} />
            </PressableScale>
          </Reveal>
        ))
      )}
    </ScrollView>
  )
}

export default ReportList
