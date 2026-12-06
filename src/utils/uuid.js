import * as Crypto from 'expo-crypto'

/** UUID v4 para `client_uuid` (hace idempotente el reenvío de un registro sin conexión). */
export const uuid = () => Crypto.randomUUID()
