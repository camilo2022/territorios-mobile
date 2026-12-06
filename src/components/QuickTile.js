import { Text, View } from 'react-native'
import { useStyles } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { cardShadow, radius, size } from '../theme/layout'
import IconBadge from './IconBadge'
import PressableScale from './PressableScale'

/**
 * Acceso rápido del Inicio: ícono tintado grande arriba y nombre debajo, en un grid de 4 columnas (o 3 con
 * `wide`). El color del ícono rota con `index`, como en las apps de referencia, salvo que se pase `tint`.
 *
 * @param {string} icon - Nombre del ícono
 * @param {'feather'|'ionicons'|'nav'} [family] - 'nav' para los íconos del menú del backend
 * @param {string} label
 * @param {string} [caption] - Texto pequeño ("6 opciones")
 */
const makeStyles = (t) => ({
  tile: { alignItems: 'center', gap: 8, backgroundColor: t.surface, borderRadius: radius.lg, paddingVertical: 14, paddingHorizontal: 6, ...cardShadow },
  label: { fontFamily: font.interSemi, fontSize: 12, color: t.text, textAlign: 'center', lineHeight: 16 },
  caption: { fontFamily: font.inter, fontSize: 11, color: t.textMuted, marginTop: -4 },
})

const QuickTile = ({ icon, family = 'feather', label, caption, index = 0, tint, onPress, wide = false, style }) => {
  const styles = useStyles(makeStyles)
  return (
    <PressableScale
      scaleTo={0.93}
      style={[styles.tile, { width: wide ? '31.5%' : '22.5%' }, style]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <IconBadge icon={icon} family={family} index={index} tint={tint} size={size.iconBoxLg} />
      <View style={{ alignItems: 'center' }}>
        <Text style={styles.label} numberOfLines={2}>
          {label}
        </Text>
        {caption ? <Text style={styles.caption}>{caption}</Text> : null}
      </View>
    </PressableScale>
  )
}

export default QuickTile
