import { Text, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { cardShadow, radius } from '../theme/layout'
import IconBadge from './IconBadge'
import PressableScale from './PressableScale'

/**
 * Fila de lista con el patrón de las apps de referencia: ícono tintado a la izquierda, título y subtítulo, y a la
 * derecha un accesorio (etiqueta de estado, valor) y/o el chevron.
 *
 * Dos presentaciones:
 * - `card` (por defecto): tarjeta blanca independiente con sombra (listas de registros).
 * - `card={false}`: fila plana con separador arriba, para apilar dentro de una tarjeta (menús del perfil).
 *
 * @param {string} [icon] - Ícono Feather (o `family` 'ionicons' | 'nav')
 * @param {React.ReactNode} [left] - Reemplaza el ícono (por ejemplo un Avatar)
 * @param {string} title
 * @param {string} [subtitle]
 * @param {React.ReactNode} [right] - Accesorio derecho (StatusPill, texto…)
 * @param {boolean} [chevron] - Muestra la flecha (true si hay onPress)
 * @param {boolean} [first] - En filas planas, la primera no lleva separador
 */
const makeStyles = (t) => ({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.surface, borderRadius: radius.card, padding: 14, ...cardShadow },
  flat: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: t.border, minHeight: 56 },
  first: { borderTopWidth: 0 },
  body: { flex: 1, gap: 2 },
  title: { fontFamily: font.montserratBold, fontSize: 15, color: t.textEmphasis },
  titleFlat: { fontFamily: font.interSemi, fontSize: 15, color: t.textEmphasis },
  subtitle: { fontFamily: font.inter, fontSize: 13, color: t.textMuted },
  right: { alignItems: 'flex-end', gap: 6 },
  disabled: { opacity: 0.55 },
})

const ListRow = ({ icon, family, tint, tone, index, left, title, subtitle, right, chevron, onPress, card = true, first = false, disabled = false, danger = false, children, style }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const showChevron = chevron ?? !!onPress
  const content = (
    <>
      {left ?? (icon ? <IconBadge icon={icon} family={family} tint={danger ? 'red' : tint} tone={tone} index={index} size={card ? 44 : 40} /> : null)}
      <View style={styles.body}>
        <Text style={[card ? styles.title : styles.titleFlat, danger && { color: theme.danger }]} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
        {children}
      </View>
      {right || showChevron ? (
        <View style={styles.right}>
          {right}
          {showChevron ? <Feather name="chevron-right" size={18} color={theme.gray400} /> : null}
        </View>
      ) : null}
    </>
  )
  const base = [card ? styles.card : styles.flat, !card && first && styles.first, disabled && styles.disabled, style]
  if (!onPress) return <View style={base}>{content}</View>
  return (
    <PressableScale scaleTo={card ? 0.975 : 0.99} dim={!card} style={base} onPress={onPress} disabled={disabled} accessibilityRole="button">
      {content}
    </PressableScale>
  )
}

export default ListRow
