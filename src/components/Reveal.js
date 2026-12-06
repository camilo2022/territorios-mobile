import { useEffect, useState } from 'react'
import { Animated, Easing, Platform } from 'react-native'
import { motion } from '../theme/layout'

const NATIVE = Platform.OS !== 'web'

/**
 * Entrada animada de un bloque: aparece (fade) y sube unos píxeles. Con `index` las tarjetas de una lista o un
 * grid entran escalonadas (una tras otra), como en las apps de referencia.
 *
 * @param {number} [index] - Posición en la secuencia (retrasa index × stagger ms)
 * @param {number} [delay] - Retraso extra en ms
 * @param {number} [distance] - Píxeles que sube al entrar
 * @param {'up'|'scale'} [from] - 'up' sube; 'scale' crece desde 0.94
 *
 * Uso: {rows.map((row, i) => <Reveal key={row.id} index={i}>…</Reveal>)}
 */
const Reveal = ({ index = 0, delay = 0, distance = 14, from = 'up', duration = motion.slow, style, children }) => {
  const [progress] = useState(() => new Animated.Value(0))

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration,
      delay: delay + Math.min(index, 12) * motion.stagger, // tope: después del 12.º ya no espera más
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE,
    })
    animation.start()
    return () => animation.stop()
  }, [progress, index, delay, duration])

  const transform =
    from === 'scale'
      ? [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }]
      : [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }]

  return <Animated.View style={[style, { opacity: progress, transform }]}>{children}</Animated.View>
}

export default Reveal
