import { useEffect, useState } from 'react'
import { Animated, Easing, Platform, View, useWindowDimensions } from 'react-native'
import { useTheme } from '../theme/ThemeContext'
import BrandMark from './BrandMark'


const SIZES = {
  large: { ring: 72, logo: 46, border: 3 },
  small: { ring: 30, logo: 17, border: 2 },
}

/**
 * Indicador de carga: el ícono de la marca "respira" (crece y se atenúa suave) dentro de un aro que gira.
 * Usa el logo azul en tema claro y el blanco en oscuro; con `light` fuerza el blanco (para fondos azules).
 *
 * @param {'large'|'small'} [size]
 * @param {boolean} [screen] - Lo centra en vertical y horizontal en el espacio de la pantalla (para cargas de página completa)
 * @param {node} [children] - Texto que va justo debajo (con `screen`), por ejemplo "CARGANDO DATOS..."
 * @param {boolean} [light] - Logo y aro en blanco, para usarlo sobre el azul de la marca
 */
const Spinner = ({ size = 'large', light = false, screen = false, style, children }) => {
  const { theme } = useTheme()
  const [spin] = useState(() => new Animated.Value(0))
  const [pulse] = useState(() => new Animated.Value(0))
  const { height } = useWindowDimensions()
  const dims = SIZES[size] ?? SIZES.large
  const white = light || theme.isDark
  const accent = white ? theme.onBrand : theme.blueAccent

  useEffect(() => {
    const native = Platform.OS !== 'web'
    const turning = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: native }))
    const breathing = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.ease), useNativeDriver: native }),
        Animated.timing(pulse, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.ease), useNativeDriver: native }),
      ]),
    )
    turning.start()
    breathing.start()
    return () => {
      turning.stop()
      breathing.stop()
    }
  }, [spin, pulse])

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] })
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1.06] })
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] })

  const spinner = (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel="Cargando"
      style={[{ width: dims.ring, height: dims.ring, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }, style]}
    >
      {/* Aro de fondo tenue + arco que gira encima */}
      <View
        style={{
          position: 'absolute',
          width: dims.ring,
          height: dims.ring,
          borderRadius: dims.ring / 2,
          borderWidth: dims.border,
          borderColor: accent,
          opacity: 0.15,
        }}
      />
      <Animated.View
        style={{
          position: 'absolute',
          width: dims.ring,
          height: dims.ring,
          borderRadius: dims.ring / 2,
          borderWidth: dims.border,
          borderColor: 'transparent',
          borderTopColor: accent,
          transform: [{ rotate }],
        }}
      />
      <Animated.View style={{ opacity, transform: [{ scale }] }}>
        <BrandMark size={dims.logo * 0.7} light={white} />
      </Animated.View>
    </View>
  )

  if (!screen) return spinner
  return (
    <View style={{ flex: 1, alignSelf: 'stretch', minHeight: height * 0.6, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
      {spinner}
      {children}
    </View>
  )
}

export default Spinner
