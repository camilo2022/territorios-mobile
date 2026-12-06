import { get, put } from '../api/call'

export default {
  all: () => get('/settings/all'),
  update: (data) => put('/settings/update', data),
}
