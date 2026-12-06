import { useEffect, useState } from 'react'
import { Animated, Easing, Platform, View } from 'react-native'
import { useTheme } from '../theme/ThemeContext'

const DOT = 5
const STEP = 160 // desfase entre un punto y el siguiente (ms)

/**
 * Indicador discreto para acciones rápidas (asignar o retirar un permiso, un acceso…): tres puntos del azul de la
 * marca que laten uno tras otro. Es la versión pequeña del `Spinner` del logo, que queda grande para ir en una fila.
 *
 * @param {string} [color] - Si no se pasa, usa el azul de acento del tema
 */
const Dots = ({ color, style }) => {
  const { theme } = useTheme()
  const [values] = useState(() => [new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)])
  const tint = color ?? theme.blueAccent

  useEffect(() => {
    const native = Platform.OS !== 'web'
    const loops = values.map((value, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * STEP),
          Animated.timing(value, { toValue: 1, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: native }),
          Animated.timing(value, { toValue: 0, duration: 320, easing: Easing.in(Easing.quad), useNativeDriver: native }),
          Animated.delay((values.length - 1 - index) * STEP),
        ]),
      ),
    )
    loops.forEach((loop) => loop.start())
    return () => loops.forEach((loop) => loop.stop())
  }, [values])

  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Guardando" style={[{ flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 2 }, style]}>
      {values.map((value, index) => (
        <Animated.View
          key={index}
          style={{
            width: DOT,
            height: DOT,
            borderRadius: DOT / 2,
            backgroundColor: tint,
            opacity: value.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }),
            transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.15] }) }],
          }}
        />
      ))}
    </View>
  )
}

export default Dots
