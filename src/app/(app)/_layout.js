import { View } from 'react-native'
import { Stack } from 'expo-router'
import { ChromeProvider } from '../../context/ChromeContext'
import { OfflineProvider } from '../../context/OfflineContext'
import { useTheme } from '../../theme/ThemeContext'
import BottomBar from '../../components/BottomBar'
import ScreenHeader from '../../components/ScreenHeader'
import ScreenTransition from '../../components/ScreenTransition'

/**
 * Pantallas con sesión iniciada. Las pestañas principales viven en (tabs) con su propio encabezado y el menú fijo de
 * abajo se dibuja aquí para todas; todo lo demás (listas, formularios, detalles) se abre encima con el encabezado de
 * flecha atrás y el título de la acción. El OfflineProvider mantiene la cola de registros sin conexión.
 */
const AppLayout = () => {
  const { theme } = useTheme()
  return (
    <OfflineProvider>
      <ChromeProvider>
        <View style={{ flex: 1, backgroundColor: theme.bg }}>
          <ScreenTransition>
            <Stack
              screenOptions={{
                header: () => <ScreenHeader />,
                animation: 'slide_from_right',
                contentStyle: { backgroundColor: theme.bg },
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: 'fade' }} />
            </Stack>
          </ScreenTransition>
          {/* Menú fijo: flota sobre el contenido en todas las pantallas con sesión (no le quita espacio) */}
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }} pointerEvents="box-none">
            <BottomBar />
          </View>
        </View>
      </ChromeProvider>
    </OfflineProvider>
  )
}

export default AppLayout
