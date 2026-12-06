import { del, get, post, put } from '../api/call'
import { createCrudService } from './crud.service'

export default {
  ...createCrudService('/congregations'),
  /** Barrios que se pueden asignar: [{ id, name, city, blocks_count, assigned, congregations: [nombres] }] (sin paginar). */
  neighborhoodOptions: (id, params) => get(`/congregations/neighborhood_options/${id}`, params),
  /** { neighborhood_id, mode: 'all' | 'partial', block_ids? } → detalle de la congregación. */
  assignNeighborhood: (id, data) => post(`/congregations/assign_neighborhood/${id}`, data),
  unassignNeighborhood: (id, neighborhoodId) => del(`/congregations/unassign_neighborhood/${id}?neighborhood_id=${neighborhoodId}`),
  /** { user_ids: [] } → detalle de la congregación. */
  users: (id, userIds) => put(`/congregations/users/${id}`, { user_ids: userIds }),
}
