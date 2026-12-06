import { Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStyles } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import HeaderActions from './HeaderActions'
import PendingBanner from './PendingBanner'

/**
 * Encabezado de las pestañas principales (Inicio, Módulos, Auditoría, Perfil): saludo o título grande a la izquierda
 * y, a la derecha, el tema y el avatar del usuario (los mismos controles que el header de la web).
 *
 * @param {string} title - Título grande
 * @param {string} [kicker] - Línea pequeña sobre el título ("Hola,")
 * @param {string} [subtitle] - Línea pequeña bajo el título ("Que tengas un buen turno")
 * @param {React.ReactNode} [children] - Contenido extra bajo el título (por ejemplo un buscador)
 */
const makeStyles = (t) => ({
  header: { backgroundColor: t.bg, paddingHorizontal: 20, paddingBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 54 },
  texts: { flex: 1 },
  kicker: { fontFamily: font.poppins, fontSize: 14, color: t.textMuted },
  title: { fontFamily: font.montserratBold, fontSize: 26, color: t.textEmphasis, letterSpacing: -0.3 },
  subtitle: { fontFamily: font.inter, fontSize: 13, color: t.textMuted, marginTop: 2 },
  extra: { marginTop: 12 },
})

const TabHeader = ({ title, kicker, subtitle, children }) => {
  const insets = useSafeAreaInsets()
  const styles = useStyles(makeStyles)
  return (
    <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
      <View style={styles.row}>
        <View style={styles.texts}>
          {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <HeaderActions />
      </View>
      {children ? <View style={styles.extra}>{children}</View> : null}
      <View style={{ marginHorizontal: -20, marginTop: 8, marginBottom: -12 }}>
        <PendingBanner />
      </View>
    </View>
  )
}

export default TabHeader
