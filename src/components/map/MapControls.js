import { ActivityIndicator, Platform, Pressable, Text, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { radius } from '../../theme/layout'

/**
 * Piezas flotantes comunes de GeoMap (nativo y web):
 *  - MapButtons: columna de botones a la derecha (satélite, Mi ubicación, + y −).
 *  - HereBanner: "Estás en la manzana AE-012 · T-12" / "Estás fuera de las manzanas del mapa".
 *  - LocationProblem: aviso cuando no hay permiso o el GPS está apagado, con botón para abrir Ajustes.
 */
const makeStyles = (t) => ({
  column: { position: 'absolute', top: 10, right: 10, gap: 8, alignItems: 'center' },
  button: { width: 40, height: 40, borderRadius: 20, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.border, elevation: 3 },
  zoomGroup: { width: 40, borderRadius: 20, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, elevation: 3, overflow: 'hidden' },
  zoomButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  zoomDivider: { height: 1, marginHorizontal: 8, backgroundColor: t.border },
  banner: { position: 'absolute', top: 10, left: 10, right: 60, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.chip, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, elevation: 3 },
  bannerIn: { borderColor: t.blue },
  bannerText: { flex: 1, fontFamily: font.interSemi, fontSize: 12, color: t.text },
  problem: { position: 'absolute', top: 10, left: 10, right: 60, padding: 12, borderRadius: radius.card, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, elevation: 4, gap: 6 },
  problemHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  problemTitle: { flex: 1, fontFamily: font.montserratBold, fontSize: 13, color: t.textEmphasis },
  problemText: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  problemActions: { flexDirection: 'row', gap: 8, marginTop: 4, flexWrap: 'wrap' },
  action: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: radius.chip, backgroundColor: t.blue },
  actionText: { fontFamily: font.interSemi, fontSize: 12, color: t.onBrand },
  actionLight: { backgroundColor: t.surfaceAlt },
  actionLightText: { color: t.text },
})

export const MapButtons = ({ mapType, onToggleType, onLocate, locating, onZoomIn, onZoomOut }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  return (
    <View style={styles.column} pointerEvents="box-none">
      {onToggleType ? (
        <Pressable style={styles.button} onPress={onToggleType} accessibilityRole="button" accessibilityLabel={mapType === 'standard' ? 'Ver satélite' : 'Ver mapa'}>
          <Feather name={mapType === 'standard' ? 'globe' : 'map'} size={18} color={theme.text} />
        </Pressable>
      ) : null}
      {onLocate ? (
        <Pressable style={styles.button} onPress={onLocate} disabled={locating} accessibilityRole="button" accessibilityLabel="Mi ubicación">
          {locating ? <ActivityIndicator size="small" color={theme.blue} /> : <Feather name="crosshair" size={18} color={theme.blue} />}
        </Pressable>
      ) : null}
      {onZoomIn ? (
        <View style={styles.zoomGroup}>
          <Pressable style={styles.zoomButton} onPress={onZoomIn} accessibilityRole="button" accessibilityLabel="Acercar">
            <Feather name="plus" size={20} color={theme.text} />
          </Pressable>
          <View style={styles.zoomDivider} />
          <Pressable style={styles.zoomButton} onPress={onZoomOut} accessibilityRole="button" accessibilityLabel="Alejar">
            <Feather name="minus" size={20} color={theme.text} />
          </Pressable>
        </View>
      ) : null}
    </View>
  )
}

export const HereBanner = ({ text, inside }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  if (!text) return null
  return (
    <View style={[styles.banner, inside && styles.bannerIn]} pointerEvents="none" accessibilityLiveRegion="polite">
      <Feather name={inside ? 'navigation' : 'map'} size={14} color={inside ? theme.blue : theme.gray500} />
      <Text style={styles.bannerText} numberOfLines={2}>
        {text}
      </Text>
    </View>
  )
}

export const LocationProblem = ({ problem, onDismiss, onOpenSettings, onEnableGps, onRetry }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  if (!problem) return null
  const web = Platform.OS === 'web'
  return (
    <View style={styles.problem}>
      <View style={styles.problemHead}>
        <Feather name={problem.kind === 'gps' ? 'navigation-2' : 'alert-circle'} size={16} color={theme.warningDark} />
        <Text style={styles.problemTitle}>{problem.title}</Text>
        <Pressable onPress={onDismiss} hitSlop={10} accessibilityRole="button" accessibilityLabel="Cerrar aviso">
          <Feather name="x" size={16} color={theme.gray500} />
        </Pressable>
      </View>
      <Text style={styles.problemText}>{web && problem.kind === 'denied' ? 'Permite la ubicación para este sitio en el navegador.' : problem.text}</Text>
      <View style={styles.problemActions}>
        {!web && problem.kind === 'denied' ? (
          <Pressable style={styles.action} onPress={onOpenSettings} accessibilityRole="button">
            <Text style={styles.actionText}>Abrir Ajustes</Text>
          </Pressable>
        ) : null}
        {!web && problem.kind === 'gps' ? (
          <Pressable style={styles.action} onPress={onEnableGps} accessibilityRole="button">
            <Text style={styles.actionText}>{Platform.OS === 'android' ? 'Activar GPS' : 'Abrir Ajustes'}</Text>
          </Pressable>
        ) : null}
        <Pressable style={[styles.action, styles.actionLight]} onPress={onRetry} accessibilityRole="button">
          <Text style={[styles.actionText, styles.actionLightText]}>Reintentar</Text>
        </Pressable>
      </View>
    </View>
  )
}
