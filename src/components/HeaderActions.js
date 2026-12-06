import { useState } from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { size, softShadow } from '../theme/layout'
import Avatar from './Avatar'
import DropdownMenu, { MenuDivider, MenuHeader, MenuInfo, MenuItem } from './DropdownMenu'
import PressableScale from './PressableScale'

/**
 * Acciones de la esquina del encabezado de las pestañas, como en la web: tema (claro/oscuro/automático) y el avatar
 * (foto real si la tiene) con su menú (Perfil, Actualizar permisos, Cerrar sesión).
 */
const THEME_OPTIONS = [
  { mode: 'light', label: 'Claro', icon: 'sunny-outline' },
  { mode: 'dark', label: 'Oscuro', icon: 'moon-outline' },
  { mode: 'auto', label: 'Automático', icon: 'contrast-outline' },
]

const makeStyles = (t) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: {
    width: size.touch,
    height: size.touch,
    borderRadius: size.touch / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.border,
    ...softShadow,
  },
})

const HeaderActions = () => {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const toast = useToast()
  const styles = useStyles(makeStyles)
  const { theme, mode, setMode } = useTheme()
  const { user, signOut, reload } = useAuth()
  const [menu, setMenu] = useState(null) // 'theme' | 'user' | null

  const fullName = user?.name || user?.username
  const close = () => setMenu(null)
  const top = insets.top + 58
  const themeIcon = THEME_OPTIONS.find((item) => item.mode === mode)?.icon

  const refreshPermissions = async () => {
    close()
    try {
      await reload()
      toast.success('Permisos actualizados')
    } catch (error) {
      toast.error(error?.error?.message ?? 'No se pudieron actualizar los permisos')
    }
  }

  return (
    <View style={styles.row}>
      <PressableScale scaleTo={0.9} style={styles.round} onPress={() => setMenu('theme')} accessibilityLabel="Cambiar tema" accessibilityRole="button">
        <Ionicons name={themeIcon} size={20} color={theme.gray700} />
      </PressableScale>
      <PressableScale scaleTo={0.9} onPress={() => setMenu('user')} accessibilityLabel="Menú de usuario" accessibilityRole="button">
        <Avatar name={fullName} size={38} ring />
      </PressableScale>

      <DropdownMenu visible={menu === 'theme'} onClose={close} top={top}>
        {THEME_OPTIONS.map((option) => (
          <MenuItem
            key={option.mode}
            icon={option.icon}
            label={option.label}
            active={mode === option.mode}
            onPress={() => {
              setMode(option.mode)
              close()
            }}
          />
        ))}
      </DropdownMenu>

      <DropdownMenu visible={menu === 'user'} onClose={close} top={top}>
        <MenuHeader title="Cuenta" />
        <MenuInfo name={fullName} email={user?.username ? `@${user.username}` : null} />
        <MenuItem
          icon="person-outline"
          label="Perfil"
          onPress={() => {
            close()
            router.navigate('/profile')
          }}
        />
        <MenuHeader title="Ajustes" />
        <MenuItem icon="settings-outline" label="Actualizar permisos" onPress={refreshPermissions} />
        <MenuDivider />
        <MenuItem
          icon="lock-closed-outline"
          label="Cerrar sesión"
          onPress={() => {
            close()
            toast.success('Cierre de sesión exitoso')
            signOut()
          }}
        />
      </DropdownMenu>
    </View>
  )
}

export default HeaderActions
