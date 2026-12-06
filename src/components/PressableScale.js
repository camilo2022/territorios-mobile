import { useState } from 'react'
import { Animated, Platform, Pressable } from 'react-native'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)
const NATIVE = Platform.OS !== 'web'

/**
 * Pressable que se encoge un poco al tocarlo y vuelve con un rebote suave: la microinteracción base de tarjetas,
 * fichas, accesos y botones. Mismos props que `Pressable` (onPress, disabled, accessibilityLabel…), salvo que
 * `style` debe ser un objeto o arreglo (no una función); para el estado presionado usa `pressedStyle`.
 *
 * @param {number} [scaleTo] - Escala al presionar (0.96 por defecto; 0.9 para botones redondos pequeños)
 * @param {boolean} [dim] - Además baja un poco la opacidad al presionar
 * @param {object|Array} [pressedStyle] - Estilo extra mientras está presionado
 */
const PressableScale = ({ scaleTo = 0.96, dim = false, style, pressedStyle, disabled, onPressIn, onPressOut, children, ...rest }) => {
  // El valor animado vive en un estado perezoso (misma convención que Spinner y Dots): se crea una sola vez
  const [scale] = useState(() => new Animated.Value(1))
  const [pressed, setPressed] = useState(false)

  const animate = (to) =>
    Animated.spring(scale, { toValue: to, useNativeDriver: NATIVE, speed: 40, bounciness: to === 1 ? 8 : 0 }).start()

  return (
    <AnimatedPressable
      disabled={disabled}
      onPressIn={(event) => {
        setPressed(true)
        animate(scaleTo)
        onPressIn?.(event)
      }}
      onPressOut={(event) => {
        setPressed(false)
        animate(1)
        onPressOut?.(event)
      }}
      style={[style, pressed && pressedStyle, dim && pressed && { opacity: 0.85 }, { transform: [{ scale }] }]}
      {...rest}
    >
      {typeof children === 'function' ? children({ pressed }) : children}
    </AnimatedPressable>
  )
}

export default PressableScale
