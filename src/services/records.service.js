import { post } from '../api/call'
import { createCrudService } from './crud.service'

const crud = createCrudService('/records')

export default {
  ...crud,
  store: (data) => post('/records/store', data),
}
