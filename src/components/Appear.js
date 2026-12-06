import { useEffect, useState } from 'react'
import { Animated, Easing, LayoutAnimation, Platform, UIManager } from 'react-native'
import { motion } from '../theme/layout'

const NATIVE = Platform.OS !== 'web'

// En Android antiguo las animaciones de layout hay que activarlas; en el resto (y en web) no hace falta
if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true)
}

/**
 * Pide que el próximo cambio de layout (algo que se abre, se cierra, aparece o desaparece) se anime con suavidad en
 * lugar de saltar de golpe: lo de abajo se desliza en vez de teletransportarse. Se llama justo ANTES del setState que
 * abre o cierra. En web no hace nada (el navegador no soporta LayoutAnimation).
 */
export const animateLayout = () => {
  if (Platform.OS === 'web') return
  LayoutAnimation.configureNext({
    duration: motion.base + 60,
    create: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
    update: { type: LayoutAnimation.Types.easeInEaseOut },
    delete: { type: LayoutAnimation.Types.easeInEaseOut, property: LayoutAnimation.Properties.opacity },
  })
}

/**
 * Contenido que aparece suave cuando se abre (un acordeón, un panel) y se va suave cuando se cierra: entra con un
 * fundido y baja unos píxeles, y al cerrar hace lo mismo al revés antes de desmontarse. Es la versión corta de `Reveal`
 * para cosas que aparecen DESPUÉS de que la pantalla ya cargó.
 *
 * Con `visible` se encarga de montar y desmontar: `<Appear visible={open}>…</Appear>` (no hace falta `{open ? … : null}`).
 * Sin `visible` solo anima la entrada, para contenido que el padre monta y desmonta por su cuenta.
 *
 * @param {boolean} [visible] - Si está abierto; al pasar a false anima la salida y luego desmonta
 * @param {number} [index] - Posición en una lista (retrasa un poco cada fila para que entren en cascada)
 * @param {number} [distance] - Píxeles que baja al entrar (negativo sube)
 */
const Appear = ({ visible = true, index = 0, distance = -8, duration = motion.base, style, children }) => {
  const [progress] = useState(() => new Animated.Value(0))
  const [shown, setShown] = useState(visible)
  // Al abrirse se monta de inmediato (ajuste de estado durante el render, el patrón que recomienda React)
  if (visible && !shown) setShown(true)

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? duration : motion.base - 60,
      delay: visible ? Math.min(index, 8) * 35 : 0,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: NATIVE,
    })
    animation.start(({ finished }) => {
      if (finished && !visible) setShown(false)
    })
    return () => animation.stop()
  }, [progress, visible, index, duration])

  if (!shown) return null
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] })
  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY }] }]}>{children}</Animated.View>
}

export default Appear
