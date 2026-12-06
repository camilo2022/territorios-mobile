import Feather from '@expo/vector-icons/Feather'

/**
 * El menú del backend guarda los íconos como nombres de Feather ('map', 'layers', 'user-check'…). Si el nombre no existe
 * en el celular se muestra un círculo, para que una opción nueva del menú nunca rompa la pantalla.
 */
export const featherIcon = (name) => (name && Feather.glyphMap?.[name] ? name : 'circle')
