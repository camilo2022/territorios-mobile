import { useRef, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { usePageAction } from '../../context/ChromeContext'
import { useToast } from '../../context/ToastContext'
import { useRouteParams } from '../../navigation/params'
import { useStyles, useTheme } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { cardShadow, radius, NAV_SPACE } from '../../theme/layout'
import Button from '../../components/Button'
import ErrorState from '../../components/ErrorState'
import IconBadge from '../../components/IconBadge'
import Pagination from '../../components/Pagination'
import Spinner from '../../components/Spinner'
import ReportColumnsSheet from './ReportColumnsSheet'
import ReportFilters from './ReportFilters'
import ReportResults from './ReportResults'
import useReport from './useReport'
import { activeFilterCount, columnGroups, messageOf, missingRequired } from './reportUtils'

/**
 * Un reporte dinámico, de arriba a abajo: encabezado (nombre y descripción), columnas del reporte (se eligen en una
 * hoja desde abajo), filtros (los obligatorios arriba), botón "Generar" y resultados en tabla con paginación.
 * Los mensajes del backend (422: falta un filtro obligatorio, columna inexistente) salen en un aviso.
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 40 + NAV_SPACE, gap: 14 },
  card: { backgroundColor: t.surface, borderRadius: radius.card, padding: 16, gap: 12, ...cardShadow },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  kicker: { fontFamily: font.interBold, fontSize: 11, letterSpacing: 0.8, color: t.gray500 },
  name: { fontFamily: font.montserratBold, fontSize: 18, color: t.textEmphasis },
  description: { fontFamily: font.inter, fontSize: 13, lineHeight: 19, color: t.gray600 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  sectionLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  sectionText: { fontFamily: font.interBold, fontSize: 11, letterSpacing: 0.8, color: t.gray500 },
  badge: { backgroundColor: t.infoSoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontFamily: font.interBold, fontSize: 11, color: t.navyText },
  configButton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: t.border, backgroundColor: t.tertiaryBg },
  configText: { fontFamily: font.poppinsSemi, fontSize: 13, color: t.navyText },
  groupsBox: { borderWidth: 1, borderColor: t.border, borderRadius: 12, overflow: 'hidden' },
  groupRow: { paddingHorizontal: 12, paddingVertical: 10, gap: 4, borderTopWidth: 1, borderTopColor: t.border },
  groupFirst: { borderTopWidth: 0 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  groupName: { fontFamily: font.poppinsSemi, fontSize: 13, color: t.textEmphasis },
  groupFields: { fontFamily: font.inter, fontSize: 12, lineHeight: 18, color: t.gray600 },
  note: { fontFamily: font.inter, fontSize: 13, color: t.textMuted },
  working: { alignItems: 'center', paddingVertical: 36, gap: 10 },
  workingText: { fontFamily: font.inter, fontSize: 13, color: t.textMuted },
})

// Al cambiar de reporte la pantalla se monta de nuevo (key): el estado de filtros y columnas empieza limpio
const ReportScreen = ({ reportId }) => {
  const toast = useToast()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const [columnsOpen, setColumnsOpen] = useState(false)
  const [errors, setErrors] = useState({})
  // Al generar se baja hasta los resultados
  const scrollRef = useRef(null)
  const resultsY = useRef(0)
  const state = useReport(reportId)
  const { report } = state

  usePageAction(report?.name ?? 'Reporte')

  if (state.loading) return <Spinner screen />
  if (state.loadError || !report) return <ErrorState error={messageOf(state.loadError, 'No se pudo cargar el reporte.')} onRetry={state.reload} />

  const runRequest = async (action) => {
    scrollRef.current?.scrollTo({ y: Math.max(resultsY.current - 12, 0), animated: true })
    try {
      await action()
    } catch (error) {
      toast.error(messageOf(error, 'No fue posible generar el reporte'))
    }
  }

  const runGenerate = () => {
    // Los filtros obligatorios (p. ej. el territorio del historial) se piden antes de ir al servidor
    const missing = missingRequired(report, state.filters)
    if (missing.length) {
      setErrors(Object.fromEntries(missing.map((filter) => [filter.key, `Escoge ${String(filter.label).toLowerCase()} para generar el reporte.`])))
      toast.warning(`Escoge «${missing[0].label}» para generar el reporte.`)
      return
    }
    if (state.columns.length === 0) {
      toast.warning('Elige al menos una columna.')
      return
    }
    setErrors({})
    runRequest(state.generate)
  }

  const changeFilter = (key, value) => {
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }))
    state.changeFilter(key, value)
  }

  // Columnas elegidas agrupadas por su grupo: una fila por grupo
  const chosen = columnGroups(report)
    .map((group) => ({ ...group, fields: group.fields.filter((field) => state.columns.includes(field.key)) }))
    .filter((group) => group.fields.length > 0)
  const active = activeFilterCount(report, state.filters)

  return (
    <>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.head}>
            <IconBadge icon={report.icon || 'bar-chart-2'} family="nav" tint="navy" size={48} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.kicker}>REPORTE</Text>
              <Text style={styles.name}>{report.name}</Text>
            </View>
          </View>
          {report.description ? <Text style={styles.description}>{report.description}</Text> : null}
        </View>

        <View style={styles.card}>
          <View style={styles.sectionRow}>
            <View style={styles.sectionLeft}>
              <Text style={styles.sectionText}>COLUMNAS DEL REPORTE</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {state.columns.length} {state.columns.length === 1 ? 'columna' : 'columnas'}
                </Text>
              </View>
            </View>
            <Pressable style={styles.configButton} onPress={() => setColumnsOpen(true)} accessibilityRole="button">
              <Feather name="settings" size={15} color={theme.navyText} />
              <Text style={styles.configText}>Configurar</Text>
            </Pressable>
          </View>
          {chosen.length ? (
            <View style={styles.groupsBox}>
              {chosen.map((group, index) => (
                <View key={group.key} style={[styles.groupRow, index === 0 && styles.groupFirst]}>
                  <View style={styles.groupHead}>
                    <Text style={styles.groupName}>{group.label}</Text>
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{group.fields.length}</Text>
                    </View>
                  </View>
                  <Text style={styles.groupFields}>{group.fields.map((field) => field.label).join('  ·  ')}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.note}>No hay columnas elegidas.</Text>
          )}
        </View>

        <View
          style={styles.card}
          onLayout={(event) => {
            const { y, height } = event.nativeEvent.layout
            resultsY.current = y + height
          }}
        >
          <View style={styles.sectionLeft}>
            <Text style={styles.sectionText}>FILTROS</Text>
            {active > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{active} con valor</Text>
              </View>
            ) : null}
          </View>
          <ReportFilters state={{ ...state, changeFilter }} errors={errors} />
          <Button title="Generar" icon="play" variant="save" loading={state.generating} onPress={runGenerate} />
        </View>

        {state.generating ? (
          <View style={styles.working}>
            <Spinner />
            <Text style={styles.workingText}>Generando reporte...</Text>
          </View>
        ) : state.rows !== undefined ? (
          <ReportResults reportName={report.name} rows={state.rows} fields={state.fields} pagination={state.pagination} />
        ) : null}

        {!state.generating && state.rows !== undefined && state.pagination?.total > 0 ? (
          <Pagination
            current={state.pagination.current_page}
            last={state.pagination.total_pages}
            perPage={state.perPage}
            total={state.pagination.total}
            onPage={(page) => page !== state.pagination.current_page && runRequest(() => state.changePage(page))}
            onPerPage={(value) => runRequest(() => state.changePerPage(value))}
          />
        ) : null}
      </ScrollView>

      {columnsOpen ? (
        <ReportColumnsSheet
          report={report}
          selected={state.columns}
          onClose={() => setColumnsOpen(false)}
          onSave={(keys) => {
            state.setColumns(keys)
            setColumnsOpen(false)
          }}
        />
      ) : null}
    </>
  )
}

const ReportView = () => {
  const { id } = useRouteParams(['id'])
  if (!id) return null
  return <ReportScreen key={String(id)} reportId={String(id)} />
}

export default ReportView
