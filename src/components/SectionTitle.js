import { Pressable, Text, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'

/**
 * Título de una sección de pantalla ("Accesos rápidos") con, opcionalmente, un enlace a la derecha ("Ver todo").
 *
 * @param {string} title
 * @param {string} [subtitle]
 * @param {string} [actionLabel]
 * @param {Function} [onAction]
 */
const makeStyles = (t) => ({
  row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  title: { fontFamily: font.montserratBold, fontSize: 17, color: t.textEmphasis },
  subtitle: { fontFamily: font.inter, fontSize: 12, color: t.textMuted, marginTop: 1 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 32, paddingHorizontal: 4 },
  actionText: { fontFamily: font.poppinsSemi, fontSize: 13, color: t.blue },
})

const SectionTitle = ({ title, subtitle, actionLabel, onAction, style }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  return (
    <View style={[styles.row, style]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable style={styles.action} onPress={onAction} hitSlop={8} accessibilityRole="button">
          <Text style={styles.actionText}>{actionLabel}</Text>
          <Feather name="chevron-right" size={16} color={theme.blue} />
        </Pressable>
      ) : null}
    </View>
  )
}

export default SectionTitle
