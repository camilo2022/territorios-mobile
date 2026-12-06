import Feather from '@expo/vector-icons/Feather'
import { useTheme } from '../theme/ThemeContext'

/**
 * Marca neutra de la app: el ícono Feather `map`. Reemplaza al logo (no hay imágenes de marca en el proyecto).
 * `light` lo fuerza blanco (sobre degradados); si no, toma el azul de marca (claro) o el blanco (oscuro).
 */
const BrandMark = ({ size = 24, light = false, color, style }) => {
  const { theme } = useTheme()
  const tone = color ?? (light ? theme.onBrand : theme.isDark ? theme.onBrand : theme.blue)
  return <Feather name="map" size={size} color={tone} style={style} />
}

export default BrandMark
