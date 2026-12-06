import AsyncStorage from '@react-native-async-storage/async-storage'

/**
 * Almacenamiento local para datos grandes (caché de lecturas y cola de registros pendientes). El token de sesión NO va
 * aquí: sigue en SecureStore (utils/storage.js). En la web AsyncStorage usa localStorage.
 */
export const readJson = async (key, fallback = null) => {
  try {
    const raw = await AsyncStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export const writeJson = async (key, value) => {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value))
  } catch {
    // sin espacio o sin permiso: la caché es opcional
  }
}

export const removeKey = async (key) => {
  try {
    await AsyncStorage.removeItem(key)
  } catch {
    // nada
  }
}

export const removeByPrefix = async (prefix) => {
  try {
    const keys = await AsyncStorage.getAllKeys()
    await AsyncStorage.multiRemove(keys.filter((key) => key.startsWith(prefix)))
  } catch {
    // nada
  }
}
