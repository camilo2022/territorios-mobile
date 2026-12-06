import { LogBox, Platform, StyleSheet } from 'react-native'
import { Stack } from 'expo-router'
import Gradient from '../components/Gradient'
import Spinner from '../components/Spinner'
import { StatusBar } from 'expo-status-bar'
import { useFonts } from 'expo-font'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { AuthProvider, useAuth } from '../context/AuthContext'
import { ToastProvider } from '../context/ToastContext'
import { ConfirmProvider } from '../context/ConfirmContext'
import { ThemeProvider, useTheme } from '../theme/ThemeContext'
import { fontAssets } from '../theme/fonts'

// react-native-svg en web avisa de props de gestos que ignora; es inocuo (solo desarrollo)
LogBox.ignoreLogs(['Unknown event handler property'])

// Solo en el navegador: quita el borde negro que dibuja al enfocar un campo o botón (la app ya marca el foco con sus colores)
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const style = document.createElement('style')
  style.textContent = '*:focus,*:focus-visible{outline:none !important;}'
  document.head.appendChild(style)
}

/**
 * Raíz de la app. Con sesión se ve el grupo (app); sin sesión, solo el login.
 * Stack.Protected hace lo que PrivateRoute en la web: si cambia la sesión, Expo Router redirige solo.
 */
const RootNavigator = () => {
  const { status } = useAuth()
  const { theme } = useTheme()
  const [fontsLoaded] = useFonts(fontAssets)

  // Pantalla de carga: el degradado profundo de la marca con el logo "respirando" (las fuentes aún no están, así
  // que no lleva texto)
  if (status === 'loading' || !fontsLoaded) {
    return (
      <Gradient colors={theme.gradients.brandDeep} direction="vertical" style={styles.loading}>
        <Spinner light />
      </Gradient>
    )
  }

  const signedIn = status === 'signedIn'
  return (
    <>
      <StatusBar style={signedIn && !theme.isDark ? 'dark' : 'light'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" />
        </Stack.Protected>
      </Stack>
    </>
  )
}

const RootLayout = () => (
  <SafeAreaProvider>
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <ConfirmProvider>
            <RootNavigator />
          </ConfirmProvider>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  </SafeAreaProvider>
)

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})

export default RootLayout
