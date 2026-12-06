import { Pressable } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useStyles, useTheme } from '../theme/ThemeContext'

/**
 * Botón cuadrado de acción con el ícono que se quiera (ActionButton solo trae editar, desactivar, activar, ver y
 * permisos). Misma medida y colores por tono que .action-btn de la web.
 *
 * @param {string} props.icon - Nombre del ícono (Feather, o Ionicons si family="ionicons")
 * @param {'perm'|'show'|'success'|'info'} [props.tone]
 * @param {string} props.label - Texto de accesibilidad
 */
const makeStyles = (t) => ({
  base: { width: 40, height: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  perm: { backgroundColor: t.permBg },
  show: { backgroundColor: t.showBg },
  success: { backgroundColor: t.successSoft },
  info: { backgroundColor: t.infoSoft },
  disabled: { backgroundColor: t.gray100 },
  pressed: { transform: [{ scale: 0.95 }] },
})

const IconActionButton = ({ icon, family = 'feather', tone = 'perm', label, onPress, disabled = false }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const colors = { perm: theme.permFg, show: theme.showFg, success: theme.success, info: theme.editFg }
  const color = disabled ? theme.gray400 : colors[tone]
  const Icon = family === 'ionicons' ? Ionicons : Feather
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.base, disabled ? styles.disabled : styles[tone], pressed && styles.pressed]}
    >
      <Icon name={icon} size={18} color={color} />
    </Pressable>
  )
}

export default IconActionButton
