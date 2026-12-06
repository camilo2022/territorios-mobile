import { Text, View } from 'react-native'
import { useStyles } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { radius } from '../theme/layout'

/**
 * Etiqueta de estado redondeada (Activo, Inactivo, Aprobado…) con un punto del color del tono, como las de las
 * apps de referencia.
 *
 * @param {'success'|'danger'|'warning'|'orange'|'info'|'gray'|'purple'} tone
 * @param {boolean} [dot] - Muestra el punto (true por defecto)
 * @param {'sm'|'md'} [size]
 */
const makeStyles = (t) => ({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.chip, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start' },
  md: { paddingHorizontal: 12, paddingVertical: 5 },
  text: { fontFamily: font.interSemi, fontSize: 11 },
  textMd: { fontSize: 12 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  success: { backgroundColor: t.successSoft },
  successText: { color: t.successDark },
  successDot: { backgroundColor: t.success },
  danger: { backgroundColor: t.dangerSoft },
  dangerText: { color: t.dangerDark },
  dangerDot: { backgroundColor: t.danger },
  warning: { backgroundColor: t.warningSoft },
  warningText: { color: t.warningDark },
  warningDot: { backgroundColor: t.warning },
  orange: { backgroundColor: t.tints.orange.bg },
  orangeText: { color: t.tints.orange.fg },
  orangeDot: { backgroundColor: t.tints.orange.fg },
  info: { backgroundColor: t.infoSoft },
  infoText: { color: t.isDark ? t.blue : t.blueAccent },
  infoDot: { backgroundColor: t.blue },
  purple: { backgroundColor: t.showBg },
  purpleText: { color: t.showFg },
  purpleDot: { backgroundColor: t.showFg },
  gray: { backgroundColor: t.gray100 },
  grayText: { color: t.gray700 },
  grayDot: { backgroundColor: t.gray400 },
})

const StatusPill = ({ label, tone = 'gray', dot = true, size = 'sm', style }) => {
  const styles = useStyles(makeStyles)
  const safeTone = styles[tone] ? tone : 'gray'
  return (
    <View style={[styles.pill, size === 'md' && styles.md, styles[safeTone], style]}>
      {dot ? <View style={[styles.dot, styles[`${safeTone}Dot`]]} /> : null}
      <Text style={[styles.text, size === 'md' && styles.textMd, styles[`${safeTone}Text`]]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  )
}

export default StatusPill
