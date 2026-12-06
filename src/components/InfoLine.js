import { Text, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import StatusPill from './StatusPill'

/**
 * Línea "ícono + etiqueta + valor" de las fichas de solo lectura (visualizar empleado, resúmenes).
 * La primera línea de una tarjeta no lleva borde superior (`first`); con `tone` el valor se muestra como etiqueta
 * de color (por ejemplo el tipo de sangre en rojo, como en la web).
 *
 * @param {'success'|'danger'|'warning'|'info'|'gray'} [tone]
 */
const makeStyles = (t) => ({
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: t.border },
  first: { borderTopWidth: 0 },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: t.tertiaryBg },
  label: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  value: { fontFamily: font.interSemi, fontSize: 14, color: t.textEmphasis, marginTop: 1 },
})

const InfoLine = ({ icon, label, value, tone, first = false }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const text = value === null || value === undefined || value === '' ? '—' : String(value)
  return (
    <View style={[styles.line, first && styles.first]}>
      <View style={styles.icon}>
        <Feather name={icon} size={16} color={theme.gray600} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        {tone ? (
          <View style={{ marginTop: 3 }}>
            <StatusPill label={text} tone={tone} />
          </View>
        ) : (
          <Text style={styles.value}>{text}</Text>
        )}
      </View>
    </View>
  )
}

export default InfoLine
