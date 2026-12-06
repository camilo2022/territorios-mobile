import { Platform } from 'react-native'
import { Directory, File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { API_URL } from '../config'
import { getToken } from '../api/token'

/**
 * Descarga de la tarjeta de territorio en PDF (GET /reports/territory/{id}/pdf). La ruta pide el header
 * Authorization, así que no se puede abrir con un enlace simple:
 * - Celular: se baja con expo-file-system (con el token en el header) al caché y se abre la hoja del sistema (expo-sharing).
 * - Web: se descarga con fetch (Authorization) y se abre el blob en otra pestaña.
 */
const PDF_MIME = 'application/pdf'

const statusMessage = (status) => {
  if (status === 403) return 'No tienes permiso para descargar este PDF.'
  if (status === 404) return 'No se encontró el territorio.'
  if (status === 401) return 'Tu sesión venció. Inicia sesión de nuevo.'
  return `No se pudo generar el PDF (error ${status}).`
}

const fail = (message) => {
  throw { error: { message } }
}

export const downloadTerritoryPdf = async (territory) => {
  const url = `${API_URL}/reports/territory/${territory.id}/pdf`
  const headers = { Authorization: `Bearer ${getToken()}`, Accept: PDF_MIME }
  const name = `territorio-${String(territory.number ?? territory.id).replace(/[^\w.-]+/g, '-')}.pdf`

  if (Platform.OS === 'web') {
    let response
    try {
      response = await fetch(url, { headers })
    } catch {
      fail('No hay conexión con el servidor.')
    }
    if (!response.ok) fail(statusMessage(response.status))
    const blob = await response.blob()
    window.open(URL.createObjectURL(blob), '_blank', 'noopener')
    return
  }

  const folder = new Directory(Paths.cache, 'territorios-pdf')
  folder.create({ idempotent: true, intermediates: true })
  const destination = new File(folder, name)
  let file
  try {
    file = await File.downloadFileAsync(url, destination, { idempotent: true, headers })
  } catch (error) {
    const status = Number(/\b(4\d\d|5\d\d)\b/.exec(String(error?.message ?? ''))?.[1])
    fail(status ? statusMessage(status) : 'No se pudo descargar el PDF. Revisa tu conexión.')
  }
  if (!(await Sharing.isAvailableAsync())) fail('Este dispositivo no permite abrir el PDF descargado.')
  await Sharing.shareAsync(file.uri, { dialogTitle: name, mimeType: PDF_MIME, UTI: 'com.adobe.pdf' })
}
