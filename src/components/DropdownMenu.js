import { Modal, Pressable, Text, View } from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'

/**
 * Menú desplegable del header (como los CDropdown de la web): radio .375rem, sombra, ítems con ícono.
 * Se abre sobre un fondo transparente; tocar fuera lo cierra.
 */
const makeStyles = (t) => ({
  backdrop: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center', backgroundColor: t.overlay },
  panelCentered: { position: 'relative', minWidth: 220 },
  panel: {
    position: 'absolute',
    minWidth: 190,
    maxWidth: 260,
    backgroundColor: t.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: t.border,
    paddingVertical: 6,
    overflow: 'hidden',
    shadowColor: t.shadowColor,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  header: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 },
  headerText: { fontFamily: font.poppinsSemi, fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase', color: t.textMuted },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 6, paddingHorizontal: 12, minHeight: 44, borderRadius: 10 },
  itemActive: { backgroundColor: t.blue },
  itemPressed: { backgroundColor: t.surfaceAlt },
  itemText: { fontFamily: font.poppins, fontSize: 14, color: t.text, flexShrink: 1 },
  itemTextActive: { color: t.onBrand },
  disabled: { opacity: 0.4 },
  divider: { height: 1, backgroundColor: t.border, marginVertical: 6 },
  info: { paddingHorizontal: 16, paddingVertical: 8 },
  infoName: { fontFamily: font.poppinsSemi, fontSize: 14, color: t.textEmphasis },
  infoMail: { fontFamily: font.inter, fontSize: 12, color: t.textMuted, marginTop: 2 },
})

const DropdownMenu = ({ visible, onClose, top, right = 8, children }) => {
  const styles = useStyles(makeStyles)
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable
        style={[styles.backdrop, top === undefined && styles.centered]}
        onPress={onClose}
      >
        {/* Con `top` se ancla bajo el header; sin `top` se muestra centrado (selectores de las listas) */}
        <View style={[styles.panel, top === undefined ? styles.panelCentered : { top, right }]}>
          {children}
        </View>
      </Pressable>
    </Modal>
  )
}

export const MenuHeader = ({ title }) => {
  const styles = useStyles(makeStyles)
  return (
    <View style={styles.header}>
      <Text style={styles.headerText}>{title}</Text>
    </View>
  )
}

export const MenuInfo = ({ name, email }) => {
  const styles = useStyles(makeStyles)
  return (
    <View style={styles.info}>
      <Text style={styles.infoName} numberOfLines={2}>
        {name}
      </Text>
      {email ? (
        <Text style={styles.infoMail} numberOfLines={1}>
          {email}
        </Text>
      ) : null}
    </View>
  )
}

export const MenuDivider = () => <View style={useStyles(makeStyles).divider} />

export const MenuItem = ({ icon, label, onPress, active = false, disabled = false }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.item,
        pressed && !active && styles.itemPressed,
        active && styles.itemActive,
        disabled && styles.disabled,
      ]}
    >
      {icon ? <Ionicons name={icon} size={18} color={active ? theme.onBrand : theme.gray600} /> : null}
      <Text style={[styles.itemText, active && styles.itemTextActive]}>{label}</Text>
    </Pressable>
  )
}

export default DropdownMenu
