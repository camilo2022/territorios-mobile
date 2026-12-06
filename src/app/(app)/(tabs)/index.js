import { useState } from 'react'
import { RefreshControl, ScrollView, View } from 'react-native'
import { useRouter } from 'expo-router'
import Feather from '@expo/vector-icons/Feather'
import { useAuth } from '../../../context/AuthContext'
import { open } from '../../../navigation/params'
import { useStyles, useTheme } from '../../../theme/ThemeContext'
import { NAV_SPACE } from '../../../theme/layout'
import Avatar from '../../../components/Avatar'
import EmptyState from '../../../components/EmptyState'
import HeroCard, { HeroChip, HeroText } from '../../../components/HeroCard'
import PageCard from '../../../components/PageCard'
import QuickTile from '../../../components/QuickTile'
import Reveal from '../../../components/Reveal'
import SectionTitle from '../../../components/SectionTitle'
import TabHeader from '../../../components/TabHeader'

/**
 * Inicio: saludo, tarjeta con el usuario, su rol y sus congregaciones, y los módulos como "Accesos rápidos" (como en
 * kanri). Las salidas y los avisos viven en sus pantallas (Notificaciones, Mis salidas).
 */
const makeStyles = () => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 36 + NAV_SPACE, gap: 22 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
})

const greetingFor = (date = new Date()) => {
  const hour = date.getHours()
  if (hour < 12) return 'Buenos días'
  if (hour < 18) return 'Buenas tardes'
  return 'Buenas noches'
}

const Home = () => {
  const router = useRouter()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const { user, navegation, reload, congregations, isGlobal } = useAuth()
  const [refreshing, setRefreshing] = useState(false)

  const refresh = async () => {
    setRefreshing(true)
    await reload().catch(() => {})
    setRefreshing(false)
  }

  const firstName = (user?.name ?? user?.username ?? '').split(' ')[0]
  const roleTitles = (user?.roles ?? []).map((role) => role.title ?? role.name).join(' · ')
  const options = navegation.reduce((sum, module) => sum + (module.submodules ?? []).length, 0)
  // Congregaciones del usuario (puede tener varias); sin ninguna es la administración global
  const congregationText = isGlobal ? 'Administración global' : congregations.map((congregation) => congregation.name).join(' · ')
  const chipIcon = (name) => <Feather name={name} size={13} color={theme.onBrand} />

  return (
    <View style={{ flex: 1 }}>
      <TabHeader kicker={`${greetingFor()} 👋`} title={firstName} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.blue} colors={[theme.blue]} />}
      >
        <Reveal distance={18}>
          <HeroCard>
            <View style={styles.heroTop}>
              <Avatar name={user?.name} size={58} icon ring onBrand />
              <View style={{ flex: 1 }}>
                <HeroText variant="kicker">Bienvenido a Territorios</HeroText>
                <HeroText variant="title" numberOfLines={2}>
                  {user?.name}
                </HeroText>
                {roleTitles ? <HeroText variant="muted">{roleTitles}</HeroText> : null}
                {congregationText ? (
                  <HeroText variant="muted" numberOfLines={2}>
                    {congregationText}
                  </HeroText>
                ) : null}
              </View>
            </View>
            <View style={styles.heroChips}>
              <HeroChip icon={chipIcon('grid')} value={navegation.length} label={navegation.length === 1 ? 'módulo' : 'módulos'} />
              <HeroChip icon={chipIcon('layers')} value={options} label={options === 1 ? 'opción' : 'opciones'} />
            </View>
          </HeroCard>
        </Reveal>

        <View>
          <SectionTitle title="Accesos rápidos" subtitle="Tus módulos, a un toque" actionLabel="Ver todos" onAction={() => router.navigate('/menu')} />
          {navegation.length === 0 ? (
            <PageCard style={{ marginBottom: 0 }}>
              <EmptyState compact icon="lock" tint="amber" title="Sin módulos asignados" text="Pide acceso al administrador y luego actualiza tus permisos." actionLabel="Actualizar permisos" onAction={() => reload().catch(() => {})} />
            </PageCard>
          ) : (
            <View style={styles.grid}>
              {navegation.map((module, index) => {
                const count = (module.submodules ?? []).length
                return (
                  <Reveal key={module.id} index={index + 1} from="scale" style={{ width: '48%' }}>
                    <QuickTile
                      icon={module.icon}
                      family="nav"
                      index={index}
                      label={module.name}
                      caption={count === 1 ? '1 opción' : `${count} opciones`}
                      style={{ width: '100%' }}
                      onPress={() => open(router, '/menu', { open: String(module.id) }, 'navigate')}
                    />
                  </Reveal>
                )
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  )
}

export default Home
