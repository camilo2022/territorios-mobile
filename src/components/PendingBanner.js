import { useState } from 'react'
import { Text, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { useOffline } from '../context/OfflineContext'
import { useConfirm } from '../context/ConfirmContext'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { radius } from '../theme/layout'
import ActionSheet from './ActionSheet'
import PressableScale from './PressableScale'
import Spinner from './Spinner'

/**
 * Banner "N registros pendientes de enviar" (modo sin conexión). Se muestra bajo los encabezados mientras haya registros
 * en la cola. Al tocarlo abre la lista con "Reintentar ahora" y, por cada registro, reenviar o descartar (los fallidos
 * por un error del servidor muestran el motivo y no se reintentan solos).
 */
const makeStyles = (t) => ({
  wrap: { paddingHorizontal: 14, paddingBottom: 8, backgroundColor: t.bg },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.warningSoft, borderRadius: radius.card, paddingVertical: 10, paddingHorizontal: 14, minHeight: 44 },
  bannerFailed: { backgroundColor: t.dangerSoft },
  text: { flex: 1, fontFamily: font.poppinsSemi, fontSize: 13, color: t.warningDark },
  textFailed: { color: t.dangerDark },
  action: { fontFamily: font.poppinsSemi, fontSize: 12, color: t.blueAccent },
})

const PendingBanner = () => {
  const { pending, failed, flushing, flush, items, remove } = useOffline()
  const confirm = useConfirm()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState(null)

  if (pending + failed === 0) return null
  const onlyFailed = pending === 0
  const text = onlyFailed
    ? failed === 1 ? '1 registro no se pudo enviar' : `${failed} registros no se pudieron enviar`
    : pending === 1 ? '1 registro pendiente de enviar' : `${pending} registros pendientes de enviar`

  return (
    <View style={styles.wrap}>
      <PressableScale scaleTo={0.98} style={[styles.banner, onlyFailed && styles.bannerFailed]} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={text}>
        {flushing ? <Spinner size="small" /> : <Feather name={onlyFailed ? 'alert-triangle' : 'upload-cloud'} size={18} color={onlyFailed ? theme.dangerDark : theme.warningDark} />}
        <Text style={[styles.text, onlyFailed && styles.textFailed]} numberOfLines={1}>
          {text}
        </Text>
        <Text style={styles.action}>Ver</Text>
      </PressableScale>

      <ActionSheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Registros sin enviar"
        subtitle="Se guardan en este teléfono y se reenvían solos al abrir la app o al volver a tener conexión."
        actions={[
          { label: 'Reintentar ahora', icon: 'refresh-cw', onPress: () => flush({ includeFailed: true }) },
          ...items.map((item) => ({
            label: `${item.label ?? 'Registro'}${item.status === 'failed' ? ' · con error' : ''}`,
            icon: item.status === 'failed' ? 'alert-triangle' : 'clock',
            danger: item.status === 'failed',
            onPress: () => setSelected(item),
          })),
        ]}
      />
      <ActionSheet
        visible={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.label ?? 'Registro'}
        subtitle={selected?.status === 'failed' ? `El servidor lo rechazó: ${selected?.error}` : selected?.error ? `Último intento: ${selected.error}` : 'Esperando conexión para enviarse.'}
        actions={[
          { label: 'Descartar registro', icon: 'trash-2', danger: true, onPress: async () => {
            if (await confirm({ icon: 'warning', title: 'Descartar registro', message: 'Se borrará este registro del teléfono y no se enviará.', question: '¿Deseas continuar?', confirmText: 'Sí, descartar', cancelText: 'No, cancelar', danger: true })) remove(selected.id)
          } },
        ]}
      />
    </View>
  )
}

export default PendingBanner
