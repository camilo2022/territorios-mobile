import { Text, View } from 'react-native'
import { usePathname, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import Feather from '@expo/vector-icons/Feather'
import { useAuth } from '../context/AuthContext'
import { useChrome } from '../context/ChromeContext'
import { moduleTrail } from '../navigation/breadcrumb'
import { confirmLeave } from '../hooks/useDiscardGuard'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { size, softShadow } from '../theme/layout'
import PressableScale from './PressableScale'
import PendingBanner from './PendingBanner'

/**
 * Encabezado de las pantallas internas (listas, formularios, detalles): botón redondo para volver, el título de la
 * acción ("Listar Áreas", "Crear Área") y, debajo, la ruta de migas de la web ("Inicio › Administración › Áreas").
 */
const makeStyles = (t) => ({
  header: {
    zIndex: 10,
    backgroundColor: t.bg,
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  back: {
    width: size.touch,
    height: size.touch,
    borderRadius: size.touch / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.border,
    ...softShadow,
  },
  // Esquinas invertidas pegadas al borde de abajo: lo que se desliza por debajo del encabezado se ve con las puntas redondeadas
  corner: { position: 'absolute', top: '100%', width: CORNER, height: CORNER },
  cornerLeft: { left: 0 },
  cornerRight: { right: 0, transform: [{ scaleX: -1 }] },
  texts: { flex: 1, paddingLeft: 4 },
  title: { fontFamily: font.montserratBold, fontSize: 18, color: t.textEmphasis },
  trail: { fontFamily: font.poppins, fontSize: 12, color: t.textMuted, marginTop: 1 },
})

// Sin barra de estado (navegador) el título quedaba pegado al borde: se deja al menos este espacio arriba
const MIN_TOP = 12
const CORNER = 18

const ScreenHeader = () => {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const pathname = usePathname()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { navegation } = useAuth()
  const { action } = useChrome()

  const trail = moduleTrail(pathname, navegation)
  const title = action ?? trail[trail.length - 1] ?? ''

  return (
    <View style={[styles.header, { paddingTop: Math.max(insets.top, MIN_TOP) + 6 }]}>
      <View style={styles.row}>
      <PressableScale
        scaleTo={0.9}
        style={styles.back}
        onPress={async () => {
          // Un formulario con datos sin guardar pregunta antes de salir (M-06)
          if (!(await confirmLeave())) return
          if (router.canGoBack()) router.back()
          else router.replace('/')
        }}
        accessibilityLabel="Volver"
        accessibilityRole="button"
      >
        <Feather name="arrow-left" size={20} color={theme.gray800} />
      </PressableScale>
      <View style={styles.texts}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {trail.length > 0 ? (
          <Text style={styles.trail} numberOfLines={1}>
            {['Inicio', ...trail].join('  ›  ')}
          </Text>
        ) : null}
      </View>
      </View>
      <View style={{ marginHorizontal: -14, marginTop: 6, marginBottom: -10 }}>
        <PendingBanner />
      </View>
      {[styles.cornerLeft, styles.cornerRight].map((side, index) => (
        <View key={index} pointerEvents="none" style={[styles.corner, side]}>
          <Svg width={CORNER} height={CORNER}>
            <Path d={`M 0 0 H ${CORNER} A ${CORNER} ${CORNER} 0 0 0 0 ${CORNER} Z`} fill={theme.bg} />
          </Svg>
        </View>
      ))}
    </View>
  )
}

export default ScreenHeader
