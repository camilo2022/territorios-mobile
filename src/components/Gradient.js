import { useMemo } from 'react'
import { View } from 'react-native'
import { useTheme } from '../theme/ThemeContext'
import { gradientStops } from '../theme/color'

/**
 * Degradado sin librerías nativas: pinta `steps` franjas con colores intermedios una junto a otra. Con 28-36 franjas
 * el ojo no distingue los escalones en una tarjeta. Funciona igual en Android, iOS y la vista web.
 *
 * @param {string[]} [colors] - Paradas del degradado; por defecto el degradado de marca (navy → azul)
 * @param {'horizontal'|'vertical'|'diagonal'} [direction]
 * @param {number} [steps]
 * @param {object} [style] - Tamaño, radio, padding… (el degradado queda detrás de `children`)
 *
 * Uso: <Gradient style={{ borderRadius: 20, padding: 20 }}>…</Gradient>
 */
const Gradient = ({ colors, direction = 'diagonal', steps = 32, style, children, pointerEvents }) => {
  const { theme } = useTheme()
  const stops = useMemo(() => gradientStops(colors ?? theme.gradients.brand, steps), [colors, theme, steps])

  const row = direction !== 'vertical'
  // En diagonal el bloque de franjas se gira y se agranda para que siga cubriendo todo el contenedor
  const diagonal = direction === 'diagonal'
  const layer = diagonal
    ? { position: 'absolute', left: '-35%', top: '-35%', width: '170%', height: '170%', transform: [{ rotate: '-24deg' }] }
    : { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }

  return (
    <View style={[{ overflow: 'hidden', backgroundColor: stops[0] }, style]} pointerEvents={pointerEvents}>
      <View style={[layer, { flexDirection: row ? 'row' : 'column' }]} pointerEvents="none">
        {stops.map((color, index) => (
          <View key={index} style={{ flex: 1, backgroundColor: color, ...(row ? { marginRight: -1 } : { marginBottom: -1 }) }} />
        ))}
      </View>
      {children}
    </View>
  )
}

export default Gradient
