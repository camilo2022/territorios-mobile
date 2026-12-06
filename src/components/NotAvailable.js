import { View } from 'react-native'
import { useRouter } from 'expo-router'
import EmptyState from './EmptyState'

// Pantalla para rutas que todavía no existen en el celular
const NotAvailable = () => {
  const router = useRouter()
  return (
    <View style={{ flex: 1, justifyContent: 'center' }}>
      <EmptyState
        icon="tool"
        tint="amber"
        title="Pronto"
        text="Esta pantalla todavía no está disponible en el celular."
        actionLabel="Ir al inicio"
        onAction={() => router.replace('/')}
      />
    </View>
  )
}

export default NotAvailable
