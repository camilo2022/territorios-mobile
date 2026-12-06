import { Pressable } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../theme/ThemeContext'

/**
 * Botón cuadrado de acción de las tablas (.action-btn de la web): 40×40 (32 en la web, más grande para el dedo),
 * radio 8, ícono de 18 con trazo fino.
 *
 * @param {'edit'|'delete'|'restore'|'show'|'perm'} kind
 */
const KINDS = {
  edit: { icon: 'edit-2', label: 'Editar' },
  delete: { icon: 'trash-2', label: 'Desactivar' },
  restore: { icon: 'rotate-ccw', label: 'Activar' },
  show: { icon: 'eye', label: 'Ver' },
  perm: { icon: 'shield', label: 'Permisos' },
}

const makeStyles = (t) => ({
  base: { width: 40, height: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  edit: { backgroundColor: t.infoSoft },
  delete: { backgroundColor: t.dangerSoft },
  restore: { backgroundColor: t.successSoft },
  show: { backgroundColor: t.showBg },
  perm: { backgroundColor: t.permBg },
  disabled: { backgroundColor: t.gray100 },
  pressed: { transform: [{ scale: 0.95 }] },
})

const ActionButton = ({ kind, onPress, disabled = false }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const colors = {
    edit: theme.editFg,
    delete: theme.danger,
    restore: theme.success,
    show: theme.showFg,
    perm: theme.permFg,
  }
  const { icon, label } = KINDS[kind]
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.base, disabled ? styles.disabled : styles[kind], pressed && styles.pressed]}
    >
      <Feather name={icon} size={18} color={disabled ? theme.gray400 : colors[kind]} />
    </Pressable>
  )
}

export default ActionButton
