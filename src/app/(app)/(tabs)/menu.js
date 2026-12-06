import { useEffect, useMemo, useState } from 'react'
import { Animated, Platform, ScrollView, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import Feather from '@expo/vector-icons/Feather'
import { useAuth } from '../../../context/AuthContext'
import { useToast } from '../../../context/ToastContext'
import { open as openRoute, useRouteParams } from '../../../navigation/params'
import { resolveRoute } from '../../../navigation/routes'
import { useStyles, useTheme } from '../../../theme/ThemeContext'
import { font } from '../../../theme/fonts'
import { cardShadow, radius, NAV_SPACE } from '../../../theme/layout'
import EmptyState from '../../../components/EmptyState'
import IconBadge from '../../../components/IconBadge'
import PressableScale from '../../../components/PressableScale'
import Reveal from '../../../components/Reveal'
import SearchInput from '../../../components/SearchInput'
import StatusPill from '../../../components/StatusPill'
import TabHeader from '../../../components/TabHeader'

/**
 * Módulos: el menú del sistema (el sidebar de la web) como lista de grupos que se despliegan, con buscador que
 * filtra todas las opciones. Solo aparece lo que los permisos del usuario dejan ver (`navegation` del backend).
 * Cada grupo lleva su tinte (el mismo que su acceso rápido del Inicio) y el chevron gira al abrirse.
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 32 + NAV_SPACE, gap: 12 },
  group: { backgroundColor: t.surface, borderRadius: radius.lg, overflow: 'hidden', ...cardShadow },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 72 },
  headOpen: { backgroundColor: t.surfaceAlt },
  name: { fontFamily: font.montserratBold, fontSize: 15, color: t.textEmphasis },
  count: { fontFamily: font.inter, fontSize: 12, color: t.textMuted, marginTop: 1 },
  chevron: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: t.tertiaryBg },
  items: { paddingHorizontal: 10, paddingBottom: 10, paddingTop: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8, paddingHorizontal: 8, borderRadius: radius.input },
  itemPressed: { backgroundColor: t.surfaceAlt },
  itemName: { flex: 1, fontFamily: font.interSemi, fontSize: 14, color: t.text },
  summary: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
})

const norm = (text) => String(text ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Chevron que gira 180° al abrir el grupo. */
const Chevron = ({ open, color, style }) => {
  const [spin] = useState(() => new Animated.Value(open ? 1 : 0))
  useEffect(() => {
    Animated.timing(spin, { toValue: open ? 1 : 0, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start()
  }, [open, spin])
  return (
    <Animated.View style={[style, { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }]}>
      <Feather name="chevron-down" size={18} color={color} />
    </Animated.View>
  )
}

const Modules = () => {
  const router = useRouter()
  const toast = useToast()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { navegation } = useAuth()
  const { open: openParam } = useRouteParams()
  const [opened, setOpened] = useState({})
  const [query, setQuery] = useState('')

  const text = norm(query.trim())
  const groups = useMemo(
    () =>
      navegation
        .map((module, index) => ({
          ...module,
          index, // posición original: el tinte coincide con el del acceso rápido del Inicio
          single: (module.submodules ?? []).length === 1, // un solo submódulo: enlace directo, como el menú de la web
          submodules: (module.submodules ?? []).filter(
            (item) => !text || norm(item.name).includes(text) || norm(module.name).includes(text),
          ),
        }))
        .filter((module) => module.submodules.length > 0),
    [navegation, text],
  )
  const totalOptions = navegation.reduce((sum, module) => sum + (module.submodules ?? []).length, 0)

  const isOpen = (id) => !!text || (opened[id] ?? String(id) === openParam)

  const go = (submodule) => {
    const route = resolveRoute(submodule.url)
    if (!route) {
      toast.info(`${submodule.name} todavía no está disponible en el celular`)
      return
    }
    // Entrada desde el menú: sin parámetros (borra los que dejó una navegación anterior, p. ej. el país de /departments)
    openRoute(router, route, {})
  }

  return (
    <View style={{ flex: 1 }}>
      <TabHeader title="Módulos" subtitle={`${totalOptions} ${totalOptions === 1 ? 'opción' : 'opciones'} en ${navegation.length} ${navegation.length === 1 ? 'módulo' : 'módulos'}`}>
        <SearchInput placeholder="Buscar opción..." onSearch={setQuery} delay={200} />
      </TabHeader>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {groups.length === 0 ? (
          <EmptyState icon="search" tint="purple" title="Sin coincidencias" text={text ? `No hay opciones que contengan «${query.trim()}».` : 'No tienes módulos asignados. Pide acceso al administrador.'} />
        ) : null}
        {groups.map((module, position) => {
          const open = isOpen(module.id)
          if (module.single) {
            const submodule = module.submodules[0]
            const available = !!resolveRoute(submodule.url)
            return (
              <Reveal key={module.id} index={position}>
                <View style={styles.group}>
                  <PressableScale scaleTo={0.985} style={styles.head} onPress={() => go(submodule)} accessibilityRole="button">
                    <IconBadge icon={submodule.icon ?? module.icon} family="nav" index={module.index} size={46} style={{ opacity: available ? 1 : 0.55 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.name, !available && { opacity: 0.5 }]}>{submodule.name}</Text>
                    </View>
                    {available ? <Feather name="chevron-right" size={18} color={theme.gray400} /> : <StatusPill label="Pronto" tone="warning" />}
                  </PressableScale>
                </View>
              </Reveal>
            )
          }
          return (
            <Reveal key={module.id} index={position}>
              <View style={styles.group}>
                <PressableScale
                  scaleTo={0.985}
                  style={[styles.head, open && styles.headOpen]}
                  onPress={() => setOpened((value) => ({ ...value, [module.id]: !open }))}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                >
                  <IconBadge icon={module.icon} family="nav" index={module.index} size={46} solid={open} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{module.name}</Text>
                    <Text style={styles.count}>{module.submodules.length} {module.submodules.length === 1 ? 'opción' : 'opciones'}</Text>
                  </View>
                  <Chevron open={open} color={theme.gray600} style={styles.chevron} />
                </PressableScale>
                {open ? (
                  <View style={styles.items}>
                    {module.submodules.map((submodule, itemIndex) => {
                      const available = !!resolveRoute(submodule.url)
                      return (
                        <Reveal key={submodule.id} index={itemIndex} distance={6} duration={240}>
                          <PressableScale scaleTo={0.98} style={styles.item} pressedStyle={styles.itemPressed} onPress={() => go(submodule)} accessibilityRole="button">
                            <IconBadge icon={submodule.icon} family="nav" index={module.index} size={36} style={{ opacity: available ? 1 : 0.55 }} />
                            <Text style={[styles.itemName, !available && { opacity: 0.5 }]}>{submodule.name}</Text>
                            {available ? <Feather name="chevron-right" size={16} color={theme.gray400} /> : <StatusPill label="Pronto" tone="warning" />}
                          </PressableScale>
                        </Reveal>
                      )
                    })}
                  </View>
                ) : null}
              </View>
            </Reveal>
          )
        })}
      </ScrollView>
    </View>
  )
}

export default Modules
