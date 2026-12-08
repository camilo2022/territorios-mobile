import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { usePageAction } from '../../context/ChromeContext'
import { ModulesService } from '../../services/modules.service'
import useLoad from '../../hooks/useLoad'
import { resolveRoute } from '../../navigation/routes'
import { useStyles, useTheme } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { cardShadow, radius, NAV_SPACE } from '../../theme/layout'
import EmptyState from '../../components/EmptyState'
import ErrorState from '../../components/ErrorState'
import IconBadge from '../../components/IconBadge'
import Reveal from '../../components/Reveal'
import Spinner from '../../components/Spinner'
import StatusPill from '../../components/StatusPill'

/** Módulos y menú (solo lectura): los módulos del menú, sus submódulos, la ruta de cada pantalla y el permiso que los abre. */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 36 + NAV_SPACE, gap: 12 },
  card: { backgroundColor: t.surface, borderRadius: radius.lg, padding: 14, gap: 4, ...cardShadow },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  title: { fontFamily: font.montserratBold, fontSize: 15, color: t.textEmphasis },
  sub: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: t.border },
  itemTitle: { fontFamily: font.interSemi, fontSize: 14, color: t.text },
})

const Modules = () => {
  usePageAction('Módulos y menú')
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { data, loading, error, reload, refreshing, refresh } = useLoad(() => ModulesService.all({ per_page: 100, column: 'sort_order', dir: 'asc' }), [])
  const modules = data?.data?.modules ?? []

  if (loading) return <Spinner screen />
  if (error && !data) return <ErrorState error={error} onRetry={reload} />

  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.blue} colors={[theme.blue]} />}>
      {modules.length === 0 ? <EmptyState icon="menu" title="Sin módulos" text="No hay módulos configurados." /> : null}
      {modules.map((module, index) => (
        <Reveal key={module.id} index={index}>
          <View style={styles.card}>
            <View style={styles.head}>
              <IconBadge icon={module.icon} family="nav" index={index} />
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{module.name}</Text>
                <Text style={styles.sub}>{(module.submodules ?? []).length} opciones · orden {module.sort_order}</Text>
              </View>
            </View>
            {(module.submodules ?? []).map((submodule) => (
              <View key={submodule.id} style={styles.item}>
                <IconBadge icon={submodule.icon} family="nav" index={index} size={34} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{submodule.name}</Text>
                  <Text style={styles.sub}>
                    {submodule.url} · {submodule.permission?.name ?? 'sin permiso'}
                  </Text>
                </View>
                {resolveRoute(submodule.url) ? null : <StatusPill label="Pronto" tone="warning" />}
              </View>
            ))}
          </View>
        </Reveal>
      ))}
    </ScrollView>
  )
}

export default Modules
