import { Text, View } from 'react-native'
import { useStyles } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { cardShadow, radius } from '../theme/layout'
import IconBadge from './IconBadge'
import PressableScale from './PressableScale'

/**
 * Tarjeta pequeña de indicador: ícono tintado, valor grande y etiqueta (las "stat cards" en fila de 2 o 3 de las
 * apps de referencia). Si recibe `onPress` se vuelve tocable con la animación de presión.
 *
 * @param {string|number} value
 * @param {string} label
 * @param {string} icon - Ícono Feather
 * @param {string} [tint] - Tinte del ícono ('blue', 'green'…)
 * @param {string} [hint] - Texto pequeño bajo la etiqueta ("+3 esta semana")
 */
const makeStyles = (t) => ({
  tile: { flex: 1, backgroundColor: t.surface, borderRadius: radius.card, padding: 14, gap: 10, minHeight: 104, ...cardShadow },
  value: { fontFamily: font.montserratXBold, fontSize: 22, color: t.textEmphasis, letterSpacing: -0.3 },
  valueLong: { fontSize: 16, letterSpacing: 0 }, // fechas y textos: caben en un tercio de pantalla
  label: { fontFamily: font.inter, fontSize: 12, color: t.textMuted, marginTop: -2 },
  hint: { fontFamily: font.interSemi, fontSize: 11, color: t.success },
})

const StatTile = ({ value, label, icon, tint = 'blue', hint, onPress, style }) => {
  const styles = useStyles(makeStyles)
  const long = String(value ?? '').length > 5
  const body = (
    <>
      <IconBadge icon={icon} tint={tint} size={38} />
      <View>
        <Text style={[styles.value, long && styles.valueLong]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {value ?? '—'}
        </Text>
        <Text style={styles.label} numberOfLines={2}>
          {label}
        </Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
    </>
  )
  if (onPress) {
    return (
      <PressableScale style={[styles.tile, style]} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${value}`}>
        {body}
      </PressableScale>
    )
  }
  return <View style={[styles.tile, style]}>{body}</View>
}

export default StatTile
