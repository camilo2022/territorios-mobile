import { useState } from 'react'
import { Modal, Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Feather from '@expo/vector-icons/Feather'
import { useAuth } from '../../../context/AuthContext'
import { useToast } from '../../../context/ToastContext'
import { useStyles, useTheme } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { radius, NAV_SPACE, navInsetOf } from '../../../theme/layout'
import Avatar from '../../../components/Avatar'
import Button from '../../../components/Button'
import HeroCard, { HeroChip, HeroText } from '../../../components/HeroCard'
import IconBadge from '../../../components/IconBadge'
import InfoLine from '../../../components/InfoLine'
import PageCard from '../../../components/PageCard'
import PressableScale from '../../../components/PressableScale'
import Reveal from '../../../components/Reveal'
import StatTile from '../../../components/StatTile'
import StatusPill from '../../../components/StatusPill'
import TabHeader from '../../../components/TabHeader'

/**
 * Perfil: datos del usuario que entrega GET /auth/user, sus roles y la lista de permisos agrupados por recurso
 * (en una hoja desde abajo), el selector de tema y "Cerrar sesión".
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 36 + NAV_SPACE, gap: 18 },
  hero: { alignItems: 'center', gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 10 },
  stats: { flexDirection: 'row', gap: 10 },
  roles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  themeRow: { flexDirection: 'row', gap: 8 },
  themeOption: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: radius.card, backgroundColor: t.surfaceAlt, borderWidth: 1.5, borderColor: t.border },
  themeActive: { backgroundColor: t.tabActiveBg, borderColor: t.blue },
  themeText: { fontFamily: font.poppinsSemi, fontSize: 12, color: t.gray600 },
  themeTextActive: { color: t.blue },
  backdrop: { flex: 1, backgroundColor: t.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: t.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingTop: 10, paddingHorizontal: 16, maxHeight: '80%' },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: t.gray300, marginBottom: 14 },
  sheetTitle: { fontFamily: font.montserratBold, fontSize: 17, color: t.textEmphasis, marginBottom: 10 },
  group: { fontFamily: font.poppinsSemi, fontSize: 12, color: t.textMuted, marginTop: 12, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.6 },
  perm: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  permText: { flex: 1, fontFamily: font.inter, fontSize: 13, color: t.text },
})

const THEMES = [
  { mode: 'light', label: 'Claro', icon: 'sun' },
  { mode: 'dark', label: 'Oscuro', icon: 'moon' },
  { mode: 'auto', label: 'Automático', icon: 'smartphone' },
]

const Profile = () => {
  const insets = useSafeAreaInsets()
  const toast = useToast()
  const styles = useStyles(makeStyles)
  const { theme, mode, setMode } = useTheme()
  const { user, permissions, signOut, reload, congregations, isGlobal } = useAuth()
  const [showPermissions, setShowPermissions] = useState(false)

  const grouped = permissions.reduce((acc, name) => {
    const group = name.split('.').slice(0, -1).join('.') || name
    acc[group] = [...(acc[group] ?? []), name]
    return acc
  }, {})

  const refresh = async () => {
    try {
      await reload()
      toast.success('Permisos actualizados')
    } catch (error) {
      toast.error(error?.error?.message ?? 'No se pudieron actualizar los permisos')
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <TabHeader title="Perfil" subtitle="Tu cuenta y tus permisos" />
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Reveal distance={18}>
          <HeroCard>
            <View style={styles.hero}>
              <Avatar name={user?.name} size={84} icon ring onBrand />
              <HeroText variant="title">{user?.name}</HeroText>
              <HeroText variant="muted">@{user?.username}{user?.email ? ` · ${user.email}` : ''}</HeroText>
              <View style={styles.chips}>
                {(user?.roles ?? []).map((role) => (
                  <HeroChip key={role.id} icon={<Feather name="shield" size={13} color={theme.onBrand} />} label={role.title ?? role.name} />
                ))}
              </View>
            </View>
          </HeroCard>
        </Reveal>

        <Reveal index={1} style={styles.stats}>
          <StatTile icon="shield" tint="blue" value={(user?.roles ?? []).length} label="Roles" style={{ flex: 1 }} />
          <StatTile icon="key" tint="purple" value={permissions.length} label="Permisos" onPress={() => setShowPermissions(true)} style={{ flex: 1 }} />
        </Reveal>

        <PageCard title="Datos de la cuenta">
          <InfoLine first icon="user" label="Nombre" value={user?.name} />
          <InfoLine icon="at-sign" label="Usuario" value={user?.username} />
          <InfoLine icon="mail" label="Correo" value={user?.email} />
          <InfoLine icon="phone" label="Teléfono" value={user?.phone} />
          <InfoLine
            icon="users"
            label={congregations.length > 1 ? 'Congregaciones' : 'Congregación'}
            value={isGlobal ? 'Administración global' : congregations.map((congregation) => congregation.name).join(', ')}
          />
          {!isGlobal ? (
            <InfoLine
              icon="map-pin"
              label="Ciudad"
              value={
                Array.from(new Set(congregations.map((congregation) => [congregation.city?.name, congregation.city?.department?.name].filter(Boolean).join(' · ')).filter(Boolean))).join(' / ') || null
              }
            />
          ) : null}
          <InfoLine icon="check-circle" label="Estado" value={user?.active ? 'Activo' : 'Inactivo'} tone={user?.active ? 'success' : 'danger'} />
        </PageCard>

        <PageCard title="Apariencia">
          <View style={styles.themeRow}>
            {THEMES.map((option) => {
              const active = mode === option.mode
              return (
                <PressableScale key={option.mode} scaleTo={0.95} style={[styles.themeOption, active && styles.themeActive]} onPress={() => setMode(option.mode)} accessibilityRole="button" accessibilityState={{ selected: active }}>
                  <Feather name={option.icon} size={20} color={active ? theme.blue : theme.gray500} />
                  <Text style={[styles.themeText, active && styles.themeTextActive]}>{option.label}</Text>
                </PressableScale>
              )
            })}
          </View>
        </PageCard>

        <PageCard title="Roles">
          <View style={styles.roles}>
            {(user?.roles ?? []).map((role) => (
              <StatusPill key={role.id} label={role.title ?? role.name} tone="info" size="md" />
            ))}
          </View>
        </PageCard>

        <Button title="Ver mis permisos" icon="key" variant="light" onPress={() => setShowPermissions(true)} />
        <Button title="Actualizar permisos" icon="refresh-cw" variant="light" onPress={refresh} />
        <Button
          title="Cerrar sesión"
          icon="log-out"
          variant="outline-danger"
          onPress={() => {
            toast.success('Cierre de sesión exitoso')
            signOut()
          }}
        />
      </ScrollView>

      <Modal visible={showPermissions} transparent animationType="slide" onRequestClose={() => setShowPermissions(false)} statusBarTranslucent>
        <Pressable style={styles.backdrop} onPress={() => setShowPermissions(false)}>
          <Pressable style={[styles.sheet, { paddingBottom: navInsetOf(insets) + 12 }]}>
            <View style={styles.grabber} />
            <Text style={styles.sheetTitle}>Mis permisos ({permissions.length})</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              {Object.entries(grouped).map(([group, names]) => (
                <View key={group}>
                  <Text style={styles.group}>{group}</Text>
                  {names.map((name) => (
                    <View key={name} style={styles.perm}>
                      <IconBadge icon="check" tint="green" size={26} />
                      <Text style={styles.permText}>{name}</Text>
                    </View>
                  ))}
                </View>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

export default Profile
