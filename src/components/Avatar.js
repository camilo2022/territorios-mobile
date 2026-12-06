import { useState } from 'react'
import { Image, Text, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import Gradient from './Gradient'

/**
 * Foto redonda de una persona (`person.photo.path`). Si no tiene foto, o falla la carga, muestra la inicial del
 * nombre sobre fondo navy suave, como el avatar de las tablas de la web. Los colores salen del tema.
 *
 * @param {string|null} uri - dirección de la foto (pasar ya resuelta con fileUrl si viene del backend)
 * @param {string} name - nombre del que se toma la inicial
 * @param {number} [size]
 * @param {boolean} [icon] - sin foto, muestra un avatar genérico en vez de la inicial
 * @param {boolean} [ring] - aro con el degradado de marca alrededor (perfil, hero del inicio)
 * @param {boolean} [onBrand] - va sobre un degradado: el aro es blanco translúcido y el relleno "cristal"
 */
const makeStyles = (t) => ({
  box: { backgroundColor: t.tints.navy.bg, borderWidth: 1, borderColor: t.border, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  boxOnBrand: { backgroundColor: t.onBrandSoft, borderColor: t.onBrandBorder },
  initial: { fontFamily: font.montserratBold, color: t.navyText },
  initialOnBrand: { color: t.onBrand },
})

const Avatar = ({ uri, name, size = 44, icon = false, ring = false, onBrand = false, style }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const [failed, setFailed] = useState(false)
  const shape = { width: size, height: size, borderRadius: size / 2 }
  const initial = (name ?? '?').trim().charAt(0).toUpperCase() || '?'
  const fg = onBrand ? theme.onBrand : theme.navyText

  const face = (
    <View style={[styles.box, onBrand && styles.boxOnBrand, shape, !ring && style]}>
      {uri && !failed ? (
        <Image source={{ uri }} style={shape} resizeMode="cover" resizeMethod="resize" onError={() => setFailed(true)} />
      ) : icon ? (
        <Feather name="user" size={size * 0.5} color={fg} />
      ) : (
        <Text style={[styles.initial, onBrand && styles.initialOnBrand, { fontSize: size * 0.4 }]}>{initial}</Text>
      )}
    </View>
  )
  if (!ring) return face

  // Aro: degradado de marca con un filo del color de la superficie para separar la foto. Sobre un degradado
  // (`onBrand`) el aro es un borde blanco translúcido (la cara es translúcida y un degradado detrás se vería a rayas)
  const ringWidth = Math.max(2, Math.round(size * 0.04))
  const gap = Math.max(2, Math.round(size * 0.03))
  const outer = size + (ringWidth + gap) * 2
  const ringStyle = { width: outer, height: outer, borderRadius: outer / 2, alignItems: 'center', justifyContent: 'center' }
  if (onBrand) {
    return <View style={[ringStyle, { borderWidth: ringWidth, borderColor: theme.onBrandBorder }, style]}>{face}</View>
  }
  return (
    <Gradient colors={theme.gradients.brand} style={[ringStyle, style]}>
      <View style={{ width: size + gap * 2, height: size + gap * 2, borderRadius: (size + gap * 2) / 2, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' }}>
        {face}
      </View>
    </Gradient>
  )
}

export default Avatar
