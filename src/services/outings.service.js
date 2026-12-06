import { get, post } from '../api/call'
import { createCrudService } from './crud.service'
import { cachedGet } from '../offline/cache'

const crud = createCrudService('/outings')

export default {
  ...crud,
  find: (id) => cachedGet(`/outings/find/${id}`),
  mine: (params) => cachedGet('/outings/mine', params),
  suggestions: () => get('/outings/suggestions'),
  pendingBlocks: (territoryId) => get(`/outings/pending_blocks/${territoryId}`),
  record: (id, data) => post(`/outings/record/${id}`, data),
}
