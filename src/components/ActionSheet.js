import { Modal, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { radius, navInsetOf } from '../theme/layout'
import IconBadge from './IconBadge'
import PressableScale from './PressableScale'

/**
 * Hoja de acciones desde abajo (el patrón móvil para las acciones de una fila: Editar, Desactivar, Visualizar…).
 * Cada acción lleva su ícono en un cuadrado tintado (azul; verde si es `success`, rojo si es `danger`).
 *
 * @param {boolean} visible
 * @param {string} title - Nombre del registro
 * @param {string} [subtitle]
 * @param {Array<{ icon: string, label: string, onPress: Function, danger?: boolean, success?: boolean, disabled?: boolean }>} actions
 */
const makeStyles = (t) => ({
  backdrop: { flex: 1, backgroundColor: t.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: t.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingTop: 10, paddingHorizontal: 16 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: t.gray300, marginBottom: 14 },
  title: { fontFamily: font.montserratBold, fontSize: 17, color: t.textEmphasis },
  subtitle: { fontFamily: font.inter, fontSize: 13, color: t.textMuted, marginTop: 2 },
  list: { marginTop: 14, gap: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 10, borderRadius: radius.card, minHeight: 56 },
  itemPressed: { backgroundColor: t.surfaceAlt },
  label: { flex: 1, fontFamily: font.poppinsSemi, fontSize: 15, color: t.text },
  disabled: { opacity: 0.4 },
  cancel: { alignItems: 'center', justifyContent: 'center', minHeight: 48, marginTop: 8, borderRadius: radius.button, backgroundColor: t.surfaceAlt },
  cancelText: { fontFamily: font.poppinsSemi, fontSize: 15, color: t.gray700 },
})

const ActionSheet = ({ visible, onClose, title, subtitle, actions = [] }) => {
  const insets = useSafeAreaInsets()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: navInsetOf(insets) + 12 }]}>
          <View style={styles.grabber} />
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <View style={styles.list}>
            {actions.map((action) => {
              const color = action.danger ? theme.danger : action.success ? theme.success : theme.text
              return (
                <PressableScale
                  key={action.label}
                  scaleTo={0.98}
                  disabled={action.disabled}
                  onPress={() => {
                    onClose()
                    action.onPress()
                  }}
                  style={[styles.item, action.disabled && styles.disabled]}
                  pressedStyle={styles.itemPressed}
                  accessibilityRole="button"
                >
                  <IconBadge icon={action.icon} tint={action.danger ? 'red' : action.success ? 'green' : 'blue'} size={42} />
                  <Text style={[styles.label, (action.danger || action.success) && { color }]}>{action.label}</Text>
                  <Feather name="chevron-right" size={18} color={theme.gray400} />
                </PressableScale>
              )
            })}
          </View>
          <PressableScale scaleTo={0.98} style={styles.cancel} onPress={onClose} accessibilityRole="button">
            <Text style={styles.cancelText}>Cerrar</Text>
          </PressableScale>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

export default ActionSheet
