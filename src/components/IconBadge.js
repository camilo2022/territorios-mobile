import { View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useTheme } from '../theme/ThemeContext'
import { radius, size as sizes } from '../theme/layout'
import { tintByKey, tintByTone, tintFor } from '../theme/tints'
import { featherIcon } from '../utils/icons'

/**
 * Cuadrado redondeado con fondo pastel y un ícono encima: el "chip de ícono" que llevan las filas, los accesos
 * rápidos y los módulos. El color se elige de tres formas (en este orden):
 * - `tint`  → nombre del tinte ('blue', 'green', 'red', 'purple'…)
 * - `tone`  → tono de estado ('success', 'danger', 'warning', 'info', 'gray')
 * - `index` → posición en una lista (va rotando por los tintes)
 *
 * El ícono puede ser de Feather (por defecto), Ionicons (`family="ionicons"`) o del menú del backend
 * (`family="nav"`, nombres Feather con respaldo a un círculo).
 *
 * @param {number} [size] - Lado del cuadrado (44 por defecto)
 * @param {boolean} [round] - Círculo en vez de cuadrado redondeado
 * @param {boolean} [solid] - Fondo del color fuerte e ícono blanco
 */
const IconBadge = ({ icon, family = 'feather', tint, tone, index, size = sizes.iconBox, iconSize, round = false, solid = false, style, children }) => {
  const { theme } = useTheme()
  const colors = tint ? tintByKey(theme, tint) : tone ? tintByTone(theme, tone) : tintFor(theme, index ?? 0)
  const bg = solid ? colors.fg : colors.bg
  const fg = solid ? theme.onBrand : colors.fg
  const dimension = iconSize ?? Math.round(size * 0.46)

  let content = children
  if (!content && icon) {
    if (family === 'nav') content = <Feather name={featherIcon(icon)} size={dimension} color={fg} />
    else if (family === 'ionicons') content = <Ionicons name={icon} size={dimension} color={fg} />
    else content = <Feather name={icon} size={dimension} color={fg} />
  }

  return (
    <View
      style={[
        { width: size, height: size, borderRadius: round ? size / 2 : Math.round(size * 0.32), alignItems: 'center', justifyContent: 'center', backgroundColor: bg },
        size <= 32 && !round && { borderRadius: radius.xs },
        style,
      ]}
    >
      {content}
    </View>
  )
}

export default IconBadge
