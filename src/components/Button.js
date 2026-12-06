import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { brandShadow, radius, size as sizes } from '../theme/layout'
import Gradient from './Gradient'
import PressableScale from './PressableScale'

/**
 * Botón de KANRI, con las variantes de la web y el acabado del rediseño móvil (degradado de marca, sombra teñida y
 * animación de presión):
 * - 'primary' → degradado azul (login y acciones generales)
 * - 'save'    → degradado navy ("Guardar"), el .btn-primary-add de la web
 * - 'add'     → contorno navy que se llena al presionar ("Agregar Banco")
 * - 'back'    → verde ("Volver")
 * - 'danger' | 'success' | 'light' → botones de las confirmaciones
 * - 'ghost'   → sin fondo, texto azul (acciones secundarias en línea)
 * - 'outline-danger' → contorno rojo ("Cerrar sesión")
 * `icon` es un nombre de Feather (el mismo estilo de íconos lucide de la web); con `iconRight` va después del texto.
 *
 * @param {'md'|'sm'} [size] - 'sm' es más bajo (42) para botones dentro de tarjetas
 */
const makeStyles = (t) => ({
  base: {
    minHeight: sizes.button,
    borderRadius: radius.button,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  sm: { minHeight: 42, paddingHorizontal: 14, borderRadius: radius.input },
  primary: { backgroundColor: t.blue, borderColor: 'transparent', ...brandShadow, shadowOpacity: 0.22 },
  save: { backgroundColor: t.navy, borderColor: 'transparent', ...brandShadow, shadowOpacity: 0.22 },
  back: { backgroundColor: t.success, borderColor: t.success },
  danger: { backgroundColor: t.danger, borderColor: t.danger },
  success: { backgroundColor: t.success, borderColor: t.success },
  light: { backgroundColor: t.surfaceAlt, borderColor: t.border },
  ghost: { backgroundColor: 'transparent', borderColor: 'transparent' },
  add: { backgroundColor: 'transparent', borderColor: t.navyText },
  addPressed: { backgroundColor: t.navy, borderColor: t.navy },
  'outline-danger': { backgroundColor: 'transparent', borderColor: t.danger },
  disabled: { opacity: 0.55 },
  text: { fontFamily: font.poppinsSemi, fontSize: 15, color: t.onBrand },
  textSm: { fontSize: 14 },
})

const GRADIENTS = { primary: 'brandLight', save: 'brand' }

const Button = ({ title, onPress, icon, iconRight = false, loading = false, disabled = false, variant = 'primary', size = 'md', style, fit = false }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const inactive = disabled || loading
  const gradientKey = GRADIENTS[variant]

  const colorFor = (pressed) => {
    if (variant === 'light') return theme.text
    if (variant === 'ghost') return theme.blue
    if (variant === 'outline-danger') return theme.danger
    if (variant === 'add' && !pressed) return theme.navyText
    return theme.onBrand
  }

  return (
    <PressableScale
      // Android no limpia el estado accesible "busy" al pasar a false (quedaba "ocupado" tras un 422): al terminar de
      // cargar se monta una vista nueva sin ese estado
      key={loading ? 'busy' : 'idle'}
      onPress={onPress}
      disabled={inactive}
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityState={loading ? { disabled: true, busy: true } : { disabled: !!inactive }}
      style={[styles.base, size === 'sm' && styles.sm, styles[variant], inactive && styles.disabled, style]}
      pressedStyle={variant === 'add' ? styles.addPressed : variant === 'ghost' || variant === 'outline-danger' ? { backgroundColor: theme.rowHover } : null}
    >
      {({ pressed }) => {
        const color = colorFor(pressed)
        return (
          <>
            {gradientKey && !inactive ? (
              <Gradient colors={theme.gradients[gradientKey]} direction="horizontal" steps={20} style={StyleSheet.absoluteFill} pointerEvents="none" />
            ) : null}
            {loading ? (
              <ActivityIndicator color={color} />
            ) : (
              <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, fit && { maxWidth: '100%', paddingHorizontal: 6 }]}>
                {icon && !iconRight ? <Feather name={icon} size={size === 'sm' ? 16 : 18} color={color} /> : null}
                <Text style={[styles.text, size === 'sm' && styles.textSm, { color }, fit && { flexShrink: 1, textAlign: 'center' }]} numberOfLines={fit ? 1 : undefined} adjustsFontSizeToFit={fit} minimumFontScale={0.7}>{title}</Text>
                {icon && iconRight ? <Feather name={icon} size={size === 'sm' ? 16 : 18} color={color} /> : null}
              </View>
            )}
          </>
        )
      }}
    </PressableScale>
  )
}

export default Button
