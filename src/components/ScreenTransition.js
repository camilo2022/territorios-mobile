import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, Platform } from 'react-native'
import { usePathname } from 'expo-router'
import { motion } from '../theme/layout'

const NATIVE = Platform.OS !== 'web'
const depthOf = (path) => path.split('/').filter((part) => part && !part.startsWith('(')).length

/**
 * Transición entre pantallas: cada vez que cambia la ruta, la pantalla nueva entra con un fundido y un deslizamiento
 * lateral. Si va hacia adentro (un nivel más profundo) entra desde la derecha; si se devuelve, desde la izquierda; si es
 * otra pestaña del mismo nivel, sube suave. En el celular la pila de navegación ya anima sola, así que ahí solo se
 * suma un fundido corto; en el navegador (que no tiene esa animación) es la transición completa.
 */
const ScreenTransition = ({ children }) => {
  const pathname = usePathname()
  const [progress] = useState(() => new Animated.Value(1))
  const previous = useRef(pathname)
  const [offset, setOffset] = useState({ x: 0, y: 0 })

  useEffect(() => {
    if (previous.current === pathname) return
    const from = depthOf(previous.current)
    const to = depthOf(pathname)
    previous.current = pathname
    const sideways = NATIVE ? 0 : to > from ? 36 : to < from ? -36 : 0
    setOffset({ x: sideways, y: sideways ? 0 : NATIVE ? 0 : 14 })
    progress.setValue(0)
    Animated.timing(progress, { toValue: 1, duration: motion.slow, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start()
  }, [pathname, progress])

  return (
    <Animated.View
      style={{
        flex: 1,
        opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }),
        transform: [
          { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [offset.x, 0] }) },
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [offset.y, 0] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  )
}

export default ScreenTransition
