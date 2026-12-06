import { createCrudService } from './crud.service'
import { cachedGet } from '../offline/cache'

const crud = createCrudService('/blocks')

export default {
  ...crud,
  /** Manzanas de un territorio con su estado en el ciclo abierto (con caché). */
  byTerritory: (territoryId) => cachedGet('/blocks/all', { territory_id: territoryId, per_page: 500, column: 'sort_order', dir: 'asc' }),
  /**
   * Mapa general por manzanas (con caché): FeatureCollection con map_status (recent | stale | pending | free), territory_*.
   * params: { congregation_id?, neighborhood_id?, territory_id?, bbox?: 'S,W,N,E' } (bbox filtra por el centro de cada manzana).
   */
  map: (params) => cachedGet('/blocks/map', params),
}
