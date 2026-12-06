import { useMemo, useState } from 'react'
import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { radius, navInsetOf } from '../../theme/layout'
import Button from '../../components/Button'
import { columnGroups, defaultColumnKeys } from './reportUtils'

/**
 * "Columnas del reporte" en una hoja desde abajo: los grupos del reporte (Registro, Territorio, Salida…) se abren y
 * cierran, cada grupo tiene su casilla para marcarlo entero y arriba "Seleccionar todo". Abajo: Por defecto · Aplicar.
 *
 * @param {Object} report - Configuración de GET /reports/find
 * @param {string[]} selected - Claves elegidas
 * @param {Function} onSave - (claves) => void
 */
const makeStyles = (t) => ({
  backdrop: { flex: 1, backgroundColor: t.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: t.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '85%', paddingTop: 10 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: t.gray300, marginBottom: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20 },
  title: { flex: 1, fontFamily: font.montserratBold, fontSize: 17, color: t.textEmphasis },
  subtitle: { fontFamily: font.inter, fontSize: 13, color: t.textMuted, paddingHorizontal: 20, marginTop: 2, marginBottom: 10 },
  allRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 12, borderTopWidth: 1, borderTopColor: t.border },
  allText: { flex: 1, fontFamily: font.poppinsSemi, fontSize: 14, color: t.navyText },
  body: { paddingHorizontal: 12, paddingBottom: 12, gap: 10 },
  group: { borderWidth: 1, borderColor: t.border, borderRadius: radius.card, overflow: 'hidden' },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, backgroundColor: t.tertiaryBg },
  groupName: { flex: 1, fontFamily: font.poppinsSemi, fontSize: 14, color: t.text },
  pill: { backgroundColor: t.infoSoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  pillText: { fontFamily: font.interBold, fontSize: 11, color: t.navyText },
  check: { width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: t.gray400, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: t.navy, borderColor: t.navy },
  checkPartial: { backgroundColor: t.gray300, borderColor: t.gray300 },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: t.border },
  fieldText: { flex: 1, fontFamily: font.inter, fontSize: 14, color: t.text },
  error: { fontFamily: font.inter, fontSize: 12, color: t.danger, paddingHorizontal: 20, paddingBottom: 6 },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: t.border },
  footerButton: { flex: 1 },
})

// Casilla: marcada, parcial (gris) o vacía
const Check = ({ on, partial, styles, theme }) => (
  <View style={[styles.check, on && styles.checkOn, !on && partial && styles.checkPartial]}>
    {on ? <Feather name="check" size={14} color={theme.onBrand} /> : partial ? <Feather name="minus" size={14} color={theme.onBrand} /> : null}
  </View>
)

const ReportColumnsSheet = ({ report, selected = [], onSave, onClose }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const insets = useSafeAreaInsets()
  const groups = useMemo(() => columnGroups(report), [report])
  const allKeys = useMemo(() => groups.flatMap((group) => group.fields.map((field) => field.key)), [groups])
  const [keys, setKeys] = useState(selected)
  // Con un solo grupo se abre de entrada
  const [openGroups, setOpenGroups] = useState(() => (groups.length === 1 ? [groups[0].key] : []))

  const has = (key) => keys.includes(key)
  const toggle = (key) => setKeys((prev) => (prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]))
  const toggleGroup = (group) => {
    const groupKeys = group.fields.map((field) => field.key)
    const full = groupKeys.every(has)
    setKeys((prev) => (full ? prev.filter((key) => !groupKeys.includes(key)) : [...prev, ...groupKeys.filter((key) => !prev.includes(key))]))
  }
  const allSelected = allKeys.length > 0 && allKeys.every(has)

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: navInsetOf(insets) + 12 }]}>
          <View style={styles.grabber} />
          <View style={styles.titleRow}>
            <Text style={styles.title}>Columnas del reporte</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Cerrar">
              <Feather name="x" size={22} color={theme.gray700} />
            </Pressable>
          </View>
          <Text style={styles.subtitle}>
            {keys.length} de {allKeys.length} {allKeys.length === 1 ? 'columna seleccionada' : 'columnas seleccionadas'}
          </Text>

          <Pressable style={styles.allRow} onPress={() => setKeys(allSelected ? [] : allKeys)} accessibilityRole="checkbox" accessibilityState={{ checked: allSelected }}>
            <Text style={styles.allText}>Seleccionar todo</Text>
            <Check on={allSelected} partial={keys.length > 0} styles={styles} theme={theme} />
          </Pressable>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {groups.map((group) => {
              const isOpen = openGroups.includes(group.key)
              const count = group.fields.filter((field) => has(field.key)).length
              const full = count > 0 && count === group.fields.length
              return (
                <View key={group.key} style={styles.group}>
                  <Pressable
                    style={styles.groupHead}
                    onPress={() => setOpenGroups((prev) => (prev.includes(group.key) ? prev.filter((key) => key !== group.key) : [...prev, group.key]))}
                    accessibilityState={{ expanded: isOpen }}
                  >
                    <Feather name={isOpen ? 'chevron-down' : 'chevron-right'} size={18} color={theme.gray500} />
                    <Text style={styles.groupName}>{group.label}</Text>
                    <View style={styles.pill}>
                      <Text style={styles.pillText}>{`${count}/${group.fields.length}`}</Text>
                    </View>
                    <Pressable onPress={() => toggleGroup(group)} hitSlop={10} accessibilityRole="checkbox" accessibilityLabel={`Seleccionar todo ${group.label}`} accessibilityState={{ checked: full }}>
                      <Check on={full} partial={count > 0} styles={styles} theme={theme} />
                    </Pressable>
                  </Pressable>
                  {isOpen
                    ? group.fields.map((field) => (
                        <Pressable key={field.key} style={styles.fieldRow} onPress={() => toggle(field.key)} accessibilityRole="checkbox" accessibilityState={{ checked: has(field.key) }}>
                          <Text style={styles.fieldText}>{field.label}</Text>
                          <Check on={has(field.key)} styles={styles} theme={theme} />
                        </Pressable>
                      ))
                    : null}
                </View>
              )
            })}
          </ScrollView>

          {keys.length === 0 ? <Text style={styles.error}>Elige al menos una columna.</Text> : null}
          <View style={styles.footer}>
            <View style={styles.footerButton}>
              <Button title="Por defecto" variant="light" onPress={() => setKeys(defaultColumnKeys(report))} />
            </View>
            <View style={styles.footerButton}>
              <Button title="Aplicar" icon="check" variant="save" disabled={keys.length === 0} onPress={() => onSave(keys)} />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

export default ReportColumnsSheet
