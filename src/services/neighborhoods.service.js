import { post } from '../api/call'
import { createCrudService } from './crud.service'
import { cachedGet } from '../offline/cache'

export default {
  ...createCrudService('/neighborhoods'),
  /** Manzanas del barrio: { neighborhood (con geometry), blocks: FeatureCollection } (properties.assigned, territory_*, map_status, center). */
  map: (id, params) => cachedGet(`/neighborhoods/map/${id}`, params),
  /**
   * Manzanas reales desde OpenStreetMap: body { bbox?: [S, W, N, E], preview?: bool, refs?: string[], inset?, include_service?, prefix? }.
   * Con `preview` devuelve { blocks, rejected, stats, attribution } sin guardar; sin él crea las nuevas ({ created, skipped }).
   * Overpass puede tardar: timeout propio de 90 s (el global es 30 s).
   */
  osmBlocks: (id, body) => post(`/neighborhoods/osm_blocks/${id}`, body, { timeout: 90000 }),
}
