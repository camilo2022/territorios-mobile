import { ScrollView, Text, View } from 'react-native'
import { useStyles } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { cardShadow, radius } from '../../theme/layout'
import EmptyState from '../../components/EmptyState'

/**
 * Resultados del reporte como tabla: encabezado con las columnas (`fields`), columna # que sigue la numeración entre
 * páginas, filas alternadas y desplazamiento horizontal cuando las columnas no caben. Una celda con `style`
 * ({ background, color }) se muestra como pastilla de color (estado, sí/no, hace cuánto).
 *
 * @param {Array<Object>} rows - Registros: { [etiqueta]: { value, style } }
 * @param {string[]} fields - Etiquetas de las columnas, en orden
 * @param {{ total, per_page, current_page, total_pages }} [pagination]
 */
const INDEX_WIDTH = 48
const CELL_WIDTH = 150

const makeStyles = (t) => ({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingVertical: 4 },
  title: { flexShrink: 1, fontFamily: font.montserratBold, fontSize: 15, color: t.textEmphasis },
  badge: { backgroundColor: t.tertiaryBg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontFamily: font.interBold, fontSize: 11, color: t.gray700 },
  tableBox: { backgroundColor: t.surface, borderRadius: radius.card, overflow: 'hidden', ...cardShadow },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  rowAlt: { backgroundColor: t.tertiaryBg },
  headRow: { backgroundColor: t.navy, minHeight: 42 },
  indexCell: { width: INDEX_WIDTH, paddingHorizontal: 8, alignItems: 'center' },
  indexText: { fontFamily: font.interBold, fontSize: 11, color: t.textMuted },
  headCell: { width: CELL_WIDTH, paddingHorizontal: 10, paddingVertical: 10 },
  headText: { fontFamily: font.interBold, fontSize: 11, letterSpacing: 0.4, color: t.onBrand, textTransform: 'uppercase' },
  cell: { width: CELL_WIDTH, paddingHorizontal: 10, paddingVertical: 8 },
  cellValue: { fontFamily: font.montserrat, fontSize: 13, color: t.textEmphasis },
  pill: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  pillText: { fontFamily: font.montserratSemi, fontSize: 12 },
  hint: { fontFamily: font.inter, fontSize: 11, color: t.textMuted, textAlign: 'center' },
})

const ReportResults = ({ reportName, rows = [], fields = [], pagination }) => {
  const styles = useStyles(makeStyles)
  const total = pagination?.total ?? rows.length
  const offset = pagination ? (pagination.current_page - 1) * pagination.per_page : 0

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={2}>
          {reportName}
        </Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {total} {total === 1 ? 'registro' : 'registros'}
          </Text>
        </View>
      </View>

      {rows.length === 0 ? (
        <EmptyState compact icon="file-text" title="No hay datos para mostrar" text="Ajusta los filtros o las columnas y toca Generar." />
      ) : (
        <>
          <View style={styles.tableBox}>
            <ScrollView horizontal showsHorizontalScrollIndicator>
              <View>
                <View style={[styles.row, styles.headRow]}>
                  <View style={styles.indexCell}>
                    <Text style={styles.headText}>#</Text>
                  </View>
                  {fields.map((label) => (
                    <View key={label} style={styles.headCell}>
                      <Text style={styles.headText} numberOfLines={2}>
                        {label}
                      </Text>
                    </View>
                  ))}
                </View>
                {rows.map((row, index) => (
                  <View key={index} style={[styles.row, index % 2 === 1 && styles.rowAlt]}>
                    <View style={styles.indexCell}>
                      <Text style={styles.indexText}>{offset + index + 1}</Text>
                    </View>
                    {fields.map((label) => {
                      const cell = row[label] ?? {}
                      const text = cell.value === null || cell.value === undefined || cell.value === '' ? '—' : String(cell.value)
                      const style = cell.style ?? {}
                      return (
                        <View key={label} style={styles.cell}>
                          {style.background || style.color ? (
                            <View style={[styles.pill, style.background ? { backgroundColor: style.background } : null]}>
                              <Text style={[styles.pillText, style.color ? { color: style.color } : null]}>{text}</Text>
                            </View>
                          ) : (
                            <Text style={styles.cellValue}>{text}</Text>
                          )}
                        </View>
                      )
                    })}
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
          {fields.length > 2 ? <Text style={styles.hint}>Desliza hacia los lados para ver todas las columnas</Text> : null}
        </>
      )}
    </View>
  )
}

export default ReportResults
