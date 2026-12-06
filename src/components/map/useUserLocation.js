import { useCallback, useEffect, useRef, useState } from 'react'
import { Linking, Platform } from 'react-native'
import * as Location from 'expo-location'

/**
 * Ubicación del usuario para los mapas (expo-location, solo con la app en uso).
 *
 * - Al montar: si el permiso YA estaba concedido (y el GPS encendido) empieza a seguir la posición sin preguntar nada.
 * - `locate()`: pide el permiso si hace falta, revisa que el GPS esté encendido, empieza a seguir la posición y devuelve
 *   las coordenadas actuales (para centrar el mapa) o null. Si algo falla deja `problem` con un mensaje en español.
 * - La suscripción (`watchPositionAsync`) se limpia al desmontar el mapa.
 *
 * @param {boolean} enabled  sin esto no hace nada (mapas que no usan la ubicación)
 * @returns {{ position: {latitude, longitude, accuracy}|null, problem: {kind, title, text}|null, busy: boolean, locate: Function, dismiss: Function, openSettings: Function, enableGps: Function }}
 */
const DENIED = {
  kind: 'denied',
  title: 'Sin permiso de ubicación',
  text: 'Para mostrarte en el mapa y decirte en qué manzana estás, permite el acceso a la ubicación en los ajustes del teléfono.',
}
const GPS_OFF = {
  kind: 'gps',
  title: 'El GPS está apagado',
  text: 'Activa la ubicación (GPS) del teléfono para verte en el mapa.',
}
const FAILED = {
  kind: 'error',
  title: 'No se pudo obtener tu ubicación',
  text: 'Intenta de nuevo en un lugar con mejor señal de GPS.',
}

const WATCH_OPTIONS = { accuracy: Location.Accuracy.High, distanceInterval: 5, timeInterval: 4000 }

const coordsOf = (location) => (location?.coords ? { latitude: location.coords.latitude, longitude: location.coords.longitude, accuracy: location.coords.accuracy } : null)

const useUserLocation = (enabled = true) => {
  const [position, setPosition] = useState(null)
  const [problem, setProblem] = useState(null)
  const [busy, setBusy] = useState(false)
  const subscription = useRef(null)
  const mounted = useRef(true)

  const startWatch = useCallback(async () => {
    if (subscription.current) return
    const sub = await Location.watchPositionAsync(WATCH_OPTIONS, (location) => {
      if (mounted.current) setPosition(coordsOf(location))
    })
    // El mapa pudo cerrarse mientras se pedía la suscripción
    if (!mounted.current || subscription.current) sub.remove()
    else subscription.current = sub
  }, [])

  useEffect(() => {
    mounted.current = true
    if (enabled) {
      ;(async () => {
        try {
          const permission = await Location.getForegroundPermissionsAsync()
          if (!permission.granted || !mounted.current) return
          if (!(await Location.hasServicesEnabledAsync())) return
          await startWatch()
        } catch {
          // Sin ubicación no pasa nada: el botón "Mi ubicación" vuelve a intentarlo con mensajes claros
        }
      })()
    }
    return () => {
      mounted.current = false
      subscription.current?.remove()
      subscription.current = null
    }
  }, [enabled, startWatch])

  const locate = useCallback(async () => {
    setBusy(true)
    setProblem(null)
    try {
      let permission = await Location.getForegroundPermissionsAsync()
      if (!permission.granted && permission.canAskAgain !== false) permission = await Location.requestForegroundPermissionsAsync()
      if (!permission.granted) {
        setProblem(DENIED)
        return null
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        setProblem(GPS_OFF)
        return null
      }
      await startWatch()
      const last = await Location.getLastKnownPositionAsync({ maxAge: 15000 }).catch(() => null)
      const current = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }))
      const coords = coordsOf(current)
      if (coords && mounted.current) setPosition(coords)
      return coords
    } catch {
      if (mounted.current) setProblem(FAILED)
      return null
    } finally {
      if (mounted.current) setBusy(false)
    }
  }, [startWatch])

  const dismiss = useCallback(() => setProblem(null), [])

  const openSettings = useCallback(() => {
    Linking.openSettings().catch(() => {})
  }, [])

  // Android muestra el diálogo del sistema para encender la ubicación; en iOS solo queda abrir Ajustes
  const enableGps = useCallback(async () => {
    if (Platform.OS === 'android') {
      try {
        await Location.enableNetworkProviderAsync()
        setProblem(null)
        return true
      } catch {
        // el usuario dijo que no: se queda el aviso
      }
      return false
    }
    Linking.openSettings().catch(() => {})
    return false
  }, [])

  return { position: enabled ? position : null, problem, busy, locate, dismiss, openSettings, enableGps }
}

export default useUserLocation
