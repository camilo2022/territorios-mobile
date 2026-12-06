import { useEffect, useState } from 'react'
import { Animated, Easing, Platform, Text, View } from 'react-native'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { cardShadow, radius } from '../theme/layout'
import Button from './Button'
import Feather from '@expo/vector-icons/Feather'

/**
 * Pantalla de error animada: una tarjeta blanca que entra con un resorte, un ícono distinto por tipo de error y ondas suaves que laten detrás, un código del error (ERR_RED, ERR_403…), el título, el mensaje y el botón
 * "Reintentar". El tipo se deduce del mensaje del servicio (sin conexión, sin permiso, no encontrado, servidor).
 *
 * @param {string|{message?:string, error?:{message?:string}}} error - mensaje o el error devuelto por un servicio
 * @param {Function} [onRetry] - si viene, se muestra "Reintentar"
 * @param {boolean} [compact] - menos aire vertical (dentro de otras tarjetas)
 */
const KINDS = {
  network: { icon: 'wifi-off', code: 'ERR_RED', title: 'Sin conexión', text: 'No pudimos comunicarnos con el servidor. Revisa tu conexión a internet e inténtalo de nuevo.', tone: 'warning' },
  timeout: { icon: 'wifi-off', code: 'ERR_TIEMPO', title: 'El servidor tarda en responder', text: 'La consulta tardó demasiado. Inténtalo de nuevo en unos segundos.', tone: 'warning' },
  forbidden: { icon: 'lock', code: 'ERR_403', title: 'Sin permiso', text: 'No tienes permiso para ver esta información.', tone: 'danger' },
  missing: { icon: 'help-circle', code: 'ERR_404', title: 'No encontrado', text: 'Lo que buscas ya no existe o fue movido.', tone: 'warning' },
  server: { icon: 'server', code: 'ERR_500', title: 'Algo falló en el servidor', text: 'Es un problema nuestro, no tuyo. Intenta de nuevo en unos segundos.', tone: 'danger' },
  generic: { icon: 'alert-triangle', code: 'ERR', title: 'No se pudo completar', text: '', tone: 'danger' },
}

const messageOf = (error) => (typeof error === 'string' ? error : (error?.error?.message ?? error?.message ?? ''))

const kindOf = (message) => {
  if (/tardando demasiado|tard[oó] demasiado|timeout/i.test(message)) return 'timeout'
  if (/conexi[oó]n|internet|t[uú]nel|network/i.test(message)) return 'network'
  if (/permiso|403|no autorizad/i.test(message)) return 'forbidden'
  if (/no se encontr|404/i.test(message)) return 'missing'
  if (/servidor|500|50\d/i.test(message)) return 'server'
  return 'generic'
}

const makeStyles = (t) => ({
  wrap: { alignItems: 'center', paddingVertical: 32, paddingHorizontal: 16 },
  wrapCompact: { paddingVertical: 16 },
  card: { width: '100%', maxWidth: 360, alignItems: 'center', gap: 8, backgroundColor: t.surface, borderRadius: radius.card + 4, paddingVertical: 28, paddingHorizontal: 22, ...cardShadow },
  stage: { width: 150, height: 150, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  ring: { position: 'absolute', width: 120, height: 120, borderRadius: 60 },
  code: { borderRadius: radius.chip, paddingHorizontal: 12, paddingVertical: 4 },
  codeText: { fontFamily: font.montserratBold, fontSize: 11, letterSpacing: 1.4 },
  title: { fontFamily: font.montserratBold, fontSize: 18, color: t.textEmphasis, textAlign: 'center', marginTop: 4 },
  text: { fontFamily: font.inter, fontSize: 13, lineHeight: 19, color: t.textMuted, textAlign: 'center', maxWidth: 290 },
  action: { marginTop: 14, minWidth: 190 },
})

const ErrorState = ({ error, onRetry, compact = false }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const message = messageOf(error)
  const kind = KINDS[kindOf(message)]
  const palette = kind.tone === 'warning' ? { bg: theme.warningSoft, fg: theme.warning, dark: theme.warningDark } : { bg: theme.dangerSoft, fg: theme.danger, dark: theme.dangerDark }
  const native = Platform.OS !== 'web'

  const [enter] = useState(() => new Animated.Value(0))
  const [pulse] = useState(() => new Animated.Value(0))

  useEffect(() => {
    Animated.spring(enter, { toValue: 1, friction: 7, tension: 70, useNativeDriver: native }).start()
    // Ondas que laten sin parar detrás del icono
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: native }))
    loop.start()
    return () => loop.stop()
  }, [enter, pulse, native])

  // Cada onda avanza con un desfase; `modulo` hace que reinicien en bucle
  const ring = (offset) => {
    const progress = Animated.modulo(Animated.add(pulse, offset), 1)
    return {
      opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
      transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.28] }) }],
    }
  }

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      <Animated.View
        style={[
          styles.card,
          { opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }, { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] },
        ]}
      >
        <View style={styles.stage}>
          <Animated.View style={[styles.ring, { backgroundColor: palette.bg }, ring(0)]} />
          <Animated.View style={[styles.ring, { backgroundColor: palette.bg }, ring(0.5)]} />
          <Feather name={kind.icon} size={52} color={palette.fg} />
        </View>
        <View style={[styles.code, { backgroundColor: palette.bg }]}>
          <Text style={[styles.codeText, { color: palette.dark }]}>{kind.code}</Text>
        </View>
        <Text style={styles.title}>{kind.title}</Text>
        <Text style={styles.text}>{kind === KINDS.network || kind === KINDS.timeout ? kind.text : message || kind.text}</Text>
        {onRetry ? <Button title="Reintentar" icon="refresh-cw" onPress={onRetry} style={styles.action} /> : null}
      </Animated.View>
    </View>
  )
}

export default ErrorState
