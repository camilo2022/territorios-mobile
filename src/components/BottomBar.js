import { useEffect, useState } from 'react'
import { Animated, Easing, StyleSheet, Text, View } from 'react-native'
import { usePathname, useRouter } from 'expo-router'
import Feather from '@expo/vector-icons/Feather'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStyles, useTheme } from '../theme/ThemeContext'
import PressableScale from './PressableScale'
import Gradient from './Gradient'
import { useAuth } from '../context/AuthContext'
import useKeyboard from '../hooks/useKeyboard'
import { confirmLeave } from '../hooks/useDiscardGuard'
import { brandShadow, navInsetOf } from '../theme/layout'


const BAR = 64 // alto de la barra
const SIDE = 18 // separación con los bordes laterales
const RADIUS = 28 // redondeo de la barra
const PILL = 46 // alto de la pastilla del acceso activo
const PILL_WIDTH = 56 // ancho de la pastilla del acceso activo (solo el icono, centrado en su espacio)

/**
 * Menú fijo de abajo, igual en TODAS las pantallas con sesión (listas, formularios, detalles…), con el estilo
 * "Neumorphism": una barra del mismo color del fondo que parece levantada de él por dos sombras suaves (una clara
 * arriba a la izquierda y una oscura abajo a la derecha). Solo íconos de contorno, sin nombres; el acceso activo queda
 * dentro de una pastilla hundida con su icono en el azul de la marca, siempre en el centro de su espacio. Va FLOTANDO sobre el contenido (posición absoluta
 * en `(app)/_layout.js`), no le quita espacio a la pantalla. Se oculta mientras el teclado está abierto.
 *
 * Las dos sombras necesitan dos capas (una vista solo dibuja una sombra). En Android solo se ve la oscura (elevation).
 * Accesos: Módulos · Mis salidas, Registrar o Mapa (según permisos) · [botón central: Inicio, con el logo JW] · Notificaciones · Perfil.
 * Los que el usuario no puede usar no se muestran.
 */
const makeStyles = (t) => ({
  wrap: { paddingHorizontal: SIDE, backgroundColor: 'transparent' },
  // Capa de la luz: sombra clara hacia arriba a la izquierda
  light: {
    borderRadius: RADIUS,
    backgroundColor: t.bg,
    shadowColor: t.neuLight,
    shadowOpacity: t.neuLightOpacity,
    shadowRadius: 10,
    shadowOffset: { width: -5, height: -5 },
  },
  // Capa de la sombra: oscura hacia abajo a la derecha
  dark: {
    height: BAR,
    borderRadius: RADIUS,
    backgroundColor: t.bg,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    shadowColor: t.neuDark,
    shadowOpacity: t.neuDarkOpacity,
    shadowRadius: 10,
    shadowOffset: { width: 5, height: 5 },
    elevation: 6,
  },
  logo: { color: t.onBrand, fontSize: 20, fontWeight: '900', letterSpacing: -0.5 },
  item: { height: PILL, justifyContent: 'center' },
  center: { width: 52, height: 52, borderRadius: 26, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: t.navy, borderWidth: 1.5, borderColor: t.onBrandBorder, ...brandShadow },
  pill: { width: PILL_WIDTH, height: PILL, borderRadius: PILL / 2, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  // Insignia de notificaciones sin leer sobre la campana
  badge: { position: 'absolute', top: 5, right: 9, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: t.danger, borderWidth: 1.5, borderColor: t.bg },
  badgeText: { color: t.onBrand, fontSize: 10, fontWeight: '800', lineHeight: 12 },
})

/** Accesos que ve el usuario, según sus permisos. */
const buildItems = (can) => {
  const items = [{ key: 'menu', path: '/menu', label: 'Módulos', icon: 'grid', match: (p) => p === '/menu' }]
  if (can('outings.mine')) {
    items.push({ key: 'record', path: '/my_outings', label: 'Mis salidas', icon: 'calendar', match: (p) => p.startsWith('/my_outings') })
  } else if (can('outings.record') || can('records.store')) {
    items.push({ key: 'record', path: '/record', label: 'Registrar predicación', icon: 'edit-3', match: (p) => p.startsWith('/record') })
  } else if (can('territories.map')) {
    items.push({ key: 'record', path: '/map', label: 'Mapa', icon: 'map', match: (p) => p === '/map' })
  }
  items.push({ key: 'center', path: '/', label: 'Inicio', center: true, match: (p) => p === '/' })
  // Eventos (notificaciones): solo con permiso, como el resto de accesos; lleva la insignia de no leídas
  if (can('notifications.all')) {
    items.push({ key: 'notifications', path: '/notifications', label: 'Notificaciones', icon: 'bell', badge: true, match: (p) => p === '/notifications' })
  }
  items.push({ key: 'profile', path: '/profile', label: 'Perfil', icon: 'user', match: (p) => p === '/profile' })
  return items
}

/** Botón central: círculo con el degradado de marca (Registrar / Mapa). */
const CenterItem = ({ item, active, onPress, theme, styles }) => (
  <View style={[styles.item, { flex: 1 }]}>
    <PressableScale scaleTo={0.92} onPress={onPress} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{ selected: active }} style={{ flex: 1, justifyContent: 'center' }}>
      <View style={styles.center}>
        <Gradient colors={theme.gradients.brand} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <Text style={styles.logo}>JW</Text>
      </View>
    </PressableScale>
  </View>
)

/** Un acceso: solo el icono, centrado; al activarse se pinta una pastilla hundida detrás (animado). */
const NavItem = ({ item, active, onPress, theme, styles, count = 0 }) => {
  const [progress] = useState(() => new Animated.Value(active ? 1 : 0))
  useEffect(() => {
    const animation = Animated.timing(progress, { toValue: active ? 1 : 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: false })
    animation.start()
    return () => animation.stop()
  }, [active, progress])

  const background = progress.interpolate({ inputRange: [0, 1], outputRange: [theme.tabActiveBgOff, theme.tabActiveBg] })

  return (
    <Animated.View style={[styles.item, { flex: 1 }]}>
      <PressableScale
        scaleTo={0.94}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={count > 0 ? `${item.label}: ${count} sin leer` : item.label}
        accessibilityState={{ selected: active }}
        style={{ flex: 1, justifyContent: 'center' }}
      >
        <Animated.View style={[styles.pill, { backgroundColor: background }]}>
          <Feather name={item.icon} size={22} color={active ? theme.blue : theme.gray500} />
          {count > 0 ? (
            <View style={styles.badge} pointerEvents="none">
              <Text style={styles.badgeText}>{count > 9 ? '9+' : count}</Text>
            </View>
          ) : null}
        </Animated.View>
      </PressableScale>
    </Animated.View>
  )
}

const BottomBar = () => {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const pathname = usePathname()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { can, unreadNotifications } = useAuth()
  const keyboardOpen = useKeyboard().open

  if (keyboardOpen) return null

  const items = buildItems(can)
  return (
    <View style={[styles.wrap, { paddingBottom: navInsetOf(insets) + 10 }]} pointerEvents="box-none">
      <View style={styles.light}>
        <View style={styles.dark}>
          {items.map((item) => {
            const Item = item.center ? CenterItem : NavItem
            return (
              <Item
                key={item.key}
                item={item}
                count={item.badge ? unreadNotifications : 0}
                active={item.match(pathname)}
                onPress={async () => {
                  // Un formulario con datos sin guardar pregunta antes de salir
                  if (await confirmLeave()) router.navigate(item.path)
                }}
                theme={theme}
                styles={styles}
              />
            )
          })}
        </View>
      </View>
    </View>
  )
}

export default BottomBar
