import { StyleSheet } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { brandShadow, size, NAV_SPACE, navInsetOf } from '../theme/layout'
import Gradient from './Gradient'
import PressableScale from './PressableScale'

/**
 * Botón flotante "+" de las listas (agregar un registro): círculo con el degradado de marca, sombra teñida y
 * animación de presión, abajo a la derecha, como en las capturas de referencia.
 */
const makeStyles = (t) => ({
  fab: {
    position: 'absolute',
    right: 20,
    width: size.fab,
    height: size.fab,
    borderRadius: size.fab / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: t.navy,
    borderWidth: 1.5,
    borderColor: t.onBrandBorder,
    ...brandShadow,
  },
})

const Fab = ({ onPress, icon = 'plus', label = 'Agregar' }) => {
  const insets = useSafeAreaInsets()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityRole="button"
      scaleTo={0.9}
      style={[styles.fab, { bottom: navInsetOf(insets) + NAV_SPACE + 8 }]}
    >
      <Gradient colors={theme.gradients.brand} style={[StyleSheet.absoluteFill, { borderRadius: size.fab / 2 }]} pointerEvents="none" />
      <Feather name={icon} size={26} color={theme.onBrand} />
    </PressableScale>
  )
}

export default Fab
