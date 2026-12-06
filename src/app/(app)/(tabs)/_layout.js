import { Tabs } from 'expo-router'
import { useTheme } from '../../../theme/ThemeContext'

/**
 * Pantallas principales (Inicio, Módulos y Perfil). Su barra de abajo NO se dibuja aquí: el menú fijo vive en
 * `(app)/_layout.js` (components/BottomBar.js) para que aparezca igual en todas las pantallas. Aquí solo se agrupan las
 * pestañas y se oculta la barra propia.
 */
const TabsLayout = () => {
  const { theme } = useTheme()
  return (
    <Tabs tabBar={() => null} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.bg } }}>
      <Tabs.Screen name="index" options={{ title: 'Inicio' }} />
      <Tabs.Screen name="menu" options={{ title: 'Módulos' }} />
      <Tabs.Screen name="profile" options={{ title: 'Perfil' }} />
    </Tabs>
  )
}

export default TabsLayout
