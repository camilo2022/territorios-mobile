import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Animated, Easing, Pressable, Text, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { navInsetOf } from '../theme/layout'

/**
 * Avisos cortos arriba a la derecha, como el Toast (sweetalert2) de la web: 3 segundos, título en Poppins bold.
 * Uso: `const toast = useToast(); toast.success('Banco creado')`.
 */
const ToastContext = createContext(null)

const ICONS = {
  success: { name: 'checkmark-circle', token: 'success' },
  error: { name: 'close-circle', token: 'danger' },
  info: { name: 'information-circle', token: 'info' },
  warning: { name: 'warning', token: 'warningIcon' },
}

const makeStyles = (t) => ({
  toast: {
    position: 'absolute',
    right: 12,
    maxWidth: 340,
    minWidth: 200,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: t.surface,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    shadowColor: t.shadowColor,
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
    zIndex: 1000,
  },
  title: { flexShrink: 1, fontFamily: font.poppinsBold, fontSize: 14, color: t.gray700 },
})

export const ToastProvider = ({ children }) => {
  const insets = useSafeAreaInsets()
  const window = useWindowDimensions()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const [current, setCurrent] = useState(null)
  const [opacity] = useState(() => new Animated.Value(0))
  const timer = useRef(null)

  const hide = useCallback(() => {
    Animated.timing(opacity, { toValue: 0, duration: 260, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(({ finished }) => finished && setCurrent(null))
  }, [opacity])

  const show = useCallback(
    (type, title, options) => {
      clearTimeout(timer.current)
      setCurrent({ type, title: String(title ?? ''), bottom: !!options?.bottom })
      opacity.stopAnimation()
      Animated.timing(opacity, { toValue: 1, duration: 360, easing: Easing.out(Easing.back(1.2)), useNativeDriver: true }).start()
      timer.current = setTimeout(hide, 3000)
    },
    [hide, opacity],
  )

  useEffect(() => () => clearTimeout(timer.current), [])

  const api = useMemo(
    () => ({
      success: (title) => show('success', title),
      // `{ bottom: true }` lo muestra abajo, centrado (para avisos pequeños dentro de una pantalla de captura)
      error: (title, options) => show('error', title, options),
      info: (title) => show('info', title),
      warning: (title) => show('warning', title),
    }),
    [show],
  )

  const icon = ICONS[current?.type] ?? ICONS.info
  return (
    <ToastContext.Provider value={api}>
      {children}
      {current ? (
        <Animated.View
          style={[
            styles.toast,
            current.bottom ? { top: window.height - navInsetOf(insets) - 160, left: 12, maxWidth: undefined, minWidth: 0 } : { top: insets.top + 8 },
            {
              opacity: opacity.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
              // Entra deslizándose desde el borde derecho y sale de vuelta hacia él, mientras se desvanece
              transform: current.bottom
                ? [{ translateY: opacity.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }]
                : [{ translateX: opacity.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }],
            },
          ]}
        >
          <Pressable onPress={hide} style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name={icon.name} size={24} color={theme[icon.token]} />
            <Text style={styles.title} numberOfLines={3}>{current.title}</Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
