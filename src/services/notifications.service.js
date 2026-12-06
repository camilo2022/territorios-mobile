import { get, post } from '../api/call'

/**
 * Notificaciones ("Eventos"): GET /notifications/all (paginado, más recientes primero; `data.unread` = sin leer) y
 * POST /notifications/read (marca todo como leído).
 */
export default {
  all: (params) => get('/notifications/all', params),
  read: () => post('/notifications/read'),
}
