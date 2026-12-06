import { get } from '../api/call'
import { createCrudService } from './crud.service'

export default {
  ...createCrudService('/users'),
  options: (params) => get('/users/options', params),
}
