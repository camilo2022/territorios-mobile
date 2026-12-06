import { getSecret, removeSecret, setSecret } from '../utils/storage'

/**
 * Token de sesión (Sanctum). En el celular se guarda cifrado con SecureStore (Keychain en iPhone, Keystore en Android);
 * en la vista web de desarrollo, en una cookie (ver utils/storage.js). Se copia en memoria para no leer el almacenamiento
 * en cada petición.
 */
const KEY = 'territorios_token'
let current = null

export const getToken = () => current

export const loadToken = async () => {
  current = await getSecret(KEY)
  return current
}

export const saveToken = async (token) => {
  current = token
  await setSecret(KEY, token)
}

export const clearToken = async () => {
  current = null
  await removeSecret(KEY)
}
