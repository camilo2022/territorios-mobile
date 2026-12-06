import { Modal, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useStyles } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { navInsetOf, radius } from '../theme/layout'
import { agoText, STATUS_LABELS, STATUS_TONES } from '../utils/geo'
import { formatDate } from '../utils/dates'
import Button from './Button'
import InfoLine from './InfoLine'
import PressableScale from './PressableScale'
import StatusPill from './StatusPill'

/** Estado de una manzana en el ciclo abierto → etiqueta y tono. */
export const CYCLE_STATUS = {
  complete: { label: 'Completa', tone: 'success' },
  partial: { label: 'Parcial', tone: 'warning' },
  pending: { label: 'Pendiente', tone: 'danger' },
}

/**
 * Hoja desde abajo con los datos de una manzana tocada en el mapa: código, territorio, barrio, estado, notas y último
 * trabajo. `block` son las `properties` de la feature (id, code, neighborhood?, notes?, cycle_status, map_status,
 * territory_id?, territory_number?, territory_name?, last_worked_at). Con `onOpenTerritory` muestra "Ver territorio"
 * (si la manzana está en un territorio).
 */
const makeStyles = (t) => ({
  backdrop: { flex: 1, backgroundColor: t.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: t.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingTop: 10, paddingHorizontal: 16 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: t.gray300, marginBottom: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 6 },
  title: { fontFamily: font.montserratBold, fontSize: 20, color: t.textEmphasis },
  open: { marginTop: 12 },
  cancel: { alignItems: 'center', justifyContent: 'center', minHeight: 48, marginTop: 12, borderRadius: radius.button, backgroundColor: t.surfaceAlt },
  cancelText: { fontFamily: font.poppinsSemi, fontSize: 15, color: t.gray700 },
})

const BlockSheet = ({ block, onClose, onOpenTerritory }) => {
  const insets = useSafeAreaInsets()
  const styles = useStyles(makeStyles)
  const free = !!block && 'territory_id' in block && !block.territory_id
  const status = free ? { label: STATUS_LABELS.free, tone: STATUS_TONES.free } : (CYCLE_STATUS[block?.cycle_status] ?? CYCLE_STATUS.pending)
  const territory = block?.territory_number ? `${block.territory_number}${block.territory_name ? ` · ${block.territory_name}` : ''}` : null
  return (
    <Modal visible={!!block} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: navInsetOf(insets) + 12 }]}>
          <View style={styles.grabber} />
          {block ? (
            <>
              <View style={styles.head}>
                <Text style={styles.title}>Manzana {block.code}</Text>
                <StatusPill label={status.label} tone={status.tone} size="md" />
              </View>
              {'territory_id' in block ? <InfoLine first icon="layers" label="Territorio" value={territory ?? 'Libre, sin territorio'} /> : null}
              {block.neighborhood || !('territory_id' in block) ? <InfoLine first={!('territory_id' in block)} icon="home" label="Barrio" value={block.neighborhood ?? 'Sin barrio'} /> : null}
              <InfoLine icon="clock" label="Último trabajo" value={block.last_worked_at ? `${agoText(block.last_worked_at)} (${formatDate(block.last_worked_at)})` : 'Nunca'} />
              {block.notes ? <InfoLine icon="file-text" label="Notas" value={block.notes} /> : null}
              {onOpenTerritory && block.territory_id ? <Button style={styles.open} icon="layers" title="Ver territorio" onPress={() => onOpenTerritory(block)} /> : null}
            </>
          ) : null}
          <PressableScale scaleTo={0.98} style={styles.cancel} onPress={onClose} accessibilityRole="button">
            <Text style={styles.cancelText}>Cerrar</Text>
          </PressableScale>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

export default BlockSheet
