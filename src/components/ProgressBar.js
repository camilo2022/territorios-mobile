import { Text, View } from 'react-native'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { radius } from '../theme/layout'
import Gradient from './Gradient'

/** Barra de avance (0-100) con el degradado de marca; `tone` 'success' la pinta en verde (100 %). */
const makeStyles = (t) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flex: 1, height: 8, borderRadius: radius.chip, backgroundColor: t.gray100, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.chip, overflow: 'hidden' },
  label: { minWidth: 40, textAlign: 'right', fontFamily: font.montserratBold, fontSize: 13, color: t.textEmphasis },
})

const ProgressBar = ({ value = 0, showLabel = true, style }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const pct = Math.max(0, Math.min(100, Math.round(Number(value) || 0)))
  return (
    <View style={[styles.row, style]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: pct }}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]}>
          <Gradient colors={pct >= 100 ? theme.gradients.success : theme.gradients.brandLight} direction="horizontal" style={{ flex: 1 }} />
        </View>
      </View>
      {showLabel ? <Text style={styles.label}>{pct}%</Text> : null}
    </View>
  )
}

export default ProgressBar
