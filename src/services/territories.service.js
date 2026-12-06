import { get, post, put } from '../api/call'
import { createCrudService } from './crud.service'
import { cachedGet } from '../offline/cache'

const crud = createCrudService('/territories')

export default {
  ...crud,
  all: (params) => get('/territories/all', params),
  /** Lista corta de territorios (con caché) para escoger uno sin conexión. */
  options: (params) => cachedGet('/territories/all', { per_page: 500, column: 'number', dir: 'asc', ...params }),
  map: (params) => cachedGet('/territories/map', params),
  /** Mapa de un territorio: { territory, blocks: FeatureCollection, without_geometry }. Con caché para el modo sin conexión. */
  mapOne: (id) => cachedGet(`/territories/map/${id}`),
  history: (id) => get(`/territories/history/${id}`),
  /** Importa territorios desde un GeoJSON a un barrio. */
  import: (neighborhoodId, geojson) => post('/territories/import', { neighborhood_id: neighborhoodId, geojson }),
  /** Cambia solo las manzanas del territorio. */
  setBlocks: (id, blockIds) => put(`/territories/blocks/${id}`, { block_ids: blockIds }),
}
