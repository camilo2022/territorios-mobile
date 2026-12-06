import { Text } from 'react-native'
import { useStyles } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import Button from './Button'
import IconBadge from './IconBadge'
import Reveal from './Reveal'

/**
 * Estado vacío o informativo: ícono grande dentro de un círculo tintado, título, texto y un botón opcional.
 * Se usa en listas sin datos, módulos no disponibles y búsquedas sin coincidencias.
 *
 * @param {string} [icon] - Ícono Feather ('inbox' por defecto)
 * @param {string} [tint] - Tinte del círculo ('blue' por defecto; 'amber' para avisos, 'red' para errores)
 * @param {string} title
 * @param {string} [text]
 * @param {string} [actionLabel]
 * @param {Function} [onAction]
 * @param {boolean} [compact] - Menos aire vertical (dentro de tarjetas)
 */
const makeStyles = (t) => ({
  box: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40, paddingHorizontal: 24, gap: 6 },
  compact: { paddingVertical: 24 },
  ring: { width: 92, height: 92, borderRadius: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: t.tints.blue.bg, marginBottom: 10 },
  title: { fontFamily: font.montserratBold, fontSize: 16, color: t.textEmphasis, textAlign: 'center' },
  text: { fontFamily: font.inter, fontSize: 13, lineHeight: 19, color: t.textMuted, textAlign: 'center', maxWidth: 280 },
  action: { marginTop: 14, minWidth: 180 },
})

const EmptyState = ({ icon = 'inbox', tint = 'blue', title = 'No hay datos para mostrar', text, actionLabel, onAction, compact = false, style }) => {
  const styles = useStyles(makeStyles)
  return (
    <Reveal from="scale" style={[styles.box, compact && styles.compact, style]}>
      <IconBadge icon={icon} tint={tint} size={88} round iconSize={36} />
      <Text style={styles.title}>{title}</Text>
      {text ? <Text style={styles.text}>{text}</Text> : null}
      {actionLabel && onAction ? <Button title={actionLabel} onPress={onAction} style={styles.action} /> : null}
    </Reveal>
  )
}

export default EmptyState
