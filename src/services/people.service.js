import { get } from '../api/call'
import { createCrudService } from './crud.service'

export default {
  ...createCrudService('/people'),
  /** Lista corta para escoger una persona: [{ id, full_name, address, latitude, longitude }] (sin paginar). */
  options: (params) => get('/people/options', params),
}
