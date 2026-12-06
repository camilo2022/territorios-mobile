import { Text, View } from 'react-native'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { brandShadow, radius } from '../theme/layout'
import Gradient from './Gradient'

/**
 * Tarjeta destacada con el degradado de marca y burbujas decorativas (la "hero card" de las apps de referencia).
 * Va arriba del Inicio y del Perfil; dentro se escribe con `HeroText` y se agrupan datos con `HeroChip`.
 *
 * @param {string[]} [colors] - Paradas del degradado (por defecto `theme.gradients.brand`)
 * @param {boolean} [accent] - Agrega una burbuja roja tenue (el rojo de la marca como acento)
 */
const makeStyles = (t) => ({
  card: { borderRadius: radius.lg, ...brandShadow },
  inner: { padding: 20 },
  bubble: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)' },
  bubbleStrong: { backgroundColor: 'rgba(255,255,255,0.12)' },
  bubbleAccent: { backgroundColor: 'rgba(194,17,17,0.35)' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: t.onBrandSoft, borderWidth: 1, borderColor: t.onBrandBorder, borderRadius: radius.chip, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontFamily: font.poppinsSemi, fontSize: 12, color: t.onBrand },
  chipValue: { fontFamily: font.montserratBold, fontSize: 13, color: t.onBrand },
  kicker: { fontFamily: font.poppins, fontSize: 13, color: t.onBrandMuted },
  title: { fontFamily: font.montserratBold, fontSize: 20, color: t.onBrand },
  value: { fontFamily: font.montserratXBold, fontSize: 34, color: t.onBrand, letterSpacing: -0.5 },
  muted: { fontFamily: font.inter, fontSize: 13, color: t.onBrandMuted },
})

const HeroCard = ({ colors, accent = true, style, contentStyle, children }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  return (
    <Gradient colors={colors ?? theme.gradients.brand} style={[styles.card, style]}>
      <View style={[styles.bubble, { width: 180, height: 180, right: -60, top: -70 }]} pointerEvents="none" />
      <View style={[styles.bubble, styles.bubbleStrong, { width: 90, height: 90, right: 60, top: -40 }]} pointerEvents="none" />
      <View style={[styles.bubble, { width: 140, height: 140, left: -50, bottom: -80 }]} pointerEvents="none" />
      {accent ? <View style={[styles.bubble, styles.bubbleAccent, { width: 70, height: 70, right: 30, bottom: -30 }]} pointerEvents="none" /> : null}
      <View style={[styles.inner, contentStyle]}>{children}</View>
    </Gradient>
  )
}

/** Chip translúcido sobre el degradado: ícono opcional + texto (+ valor en negrita). */
export const HeroChip = ({ icon, label, value, style }) => {
  const styles = useStyles(makeStyles)
  return (
    <View style={[styles.chip, style]}>
      {icon}
      {value !== undefined && value !== null ? <Text style={styles.chipValue}>{value}</Text> : null}
      <Text style={styles.chipText} numberOfLines={1}>
        {label}
      </Text>
    </View>
  )
}

/**
 * Textos sobre el degradado.
 * @param {'kicker'|'title'|'value'|'muted'} [variant]
 */
export const HeroText = ({ variant = 'title', style, children, ...rest }) => {
  const styles = useStyles(makeStyles)
  return (
    <Text style={[styles[variant], style]} {...rest}>
      {children}
    </Text>
  )
}

export default HeroCard
