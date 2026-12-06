import { get } from '../api/call'
import { cachedGet } from '../offline/cache'

/** Catálogo País → Departamento → Ciudad (las ciudades traen latitude/longitude cuando se conocen). */
export default {
  countries: () => cachedGet('/geo/countries'),
  departments: (params) => get('/geo/departments', params),
  cities: (params) => get('/geo/cities', params),
}
