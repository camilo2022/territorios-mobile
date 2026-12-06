/**
 * Utilidades de GeoJSON. El backend usa [longitud, latitud]; react-native-maps y el mapa web usan { latitude, longitude }.
 */
const toCoords = (ring) => ring.map(([longitude, latitude]) => ({ latitude, longitude }))

/** Centro del cuadro que encierra los anillos (respaldo cuando la feature no trae `center`). */
const centerOfRings = (rings) => {
  const points = rings.flat()
  if (!points.length) return null
  const lats = points.map((p) => p.latitude)
  const lngs = points.map((p) => p.longitude)
  return { latitude: (Math.min(...lats) + Math.max(...lats)) / 2, longitude: (Math.min(...lngs) + Math.max(...lngs)) / 2 }
}

/** Cuadro { minLat, maxLat, minLng, maxLng } de un anillo (para descartar rápido lo que está fuera de la pantalla). */
const boxOf = (ring) => {
  let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity
  for (const p of ring) {
    if (p.latitude < minLat) minLat = p.latitude
    if (p.latitude > maxLat) maxLat = p.latitude
    if (p.longitude < minLng) minLng = p.longitude
    if (p.longitude > maxLng) maxLng = p.longitude
  }
  return { minLat, maxLat, minLng, maxLng }
}

/**
 * ¿El polígono (o el punto { latitude, longitude }) toca la región visible del mapa? `pad` agranda la región en esa
 * fracción de su tamaño por cada lado, para que al desplazarse un poco no aparezcan huecos.
 */
export const inRegion = (polygon, region, pad = 0.3) => {
  if (!region) return true
  const dLat = region.latitudeDelta * (0.5 + pad)
  const dLng = region.longitudeDelta * (0.5 + pad)
  const box = polygon.box ?? (polygon.rings ? boxOf(polygon.rings[0]) : { minLat: polygon.latitude, maxLat: polygon.latitude, minLng: polygon.longitude, maxLng: polygon.longitude })
  return box.maxLat >= region.latitude - dLat && box.minLat <= region.latitude + dLat && box.maxLng >= region.longitude - dLng && box.minLng <= region.longitude + dLng
}

/**
 * Convierte una feature (Polygon o MultiPolygon) en polígonos de mapa:
 * { key, id, rings: [anillo exterior, ...huecos], center, status, label, props }.
 * Un MultiPolygon produce varios polígonos con el mismo `id` (tocar cualquiera selecciona la misma entidad).
 * `status` sale de `properties.map_status` (recent | stale | pending | free).
 */
export const featureToPolygons = (feature, label) => {
  const geometry = feature?.geometry
  if (!geometry?.coordinates) return []
  const props = feature.properties ?? {}
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : []
  const center = Array.isArray(props.center) && props.center[0] != null ? { latitude: Number(props.center[0]), longitude: Number(props.center[1]) } : null
  return polygons
    .filter((polygon) => polygon?.[0]?.length >= 3)
    .map((polygon, index) => {
      const rings = polygon.map(toCoords)
      return {
        key: `${props.id ?? 'f'}-${index}`,
        id: props.id,
        rings,
        box: boxOf(rings[0]),
        center: center ?? centerOfRings(rings),
        status: props.map_status ?? 'pending',
        label: label ?? props.code ?? props.number ?? '',
        shortLabel: props.code ? shortCode(label ?? props.code) : undefined,
        props,
        // Solo el primer trozo lleva la etiqueta, para no repetirla en cada parte de un MultiPolygon
        showLabel: index === 0,
      }
    })
}

export const featuresToPolygons = (collection, labeler) =>
  (collection?.features ?? []).flatMap((feature) => featureToPolygons(feature, labeler?.(feature)))

/** Cuadro que encierra polígonos y marcadores, o null si no hay nada que dibujar. */
export const boundsOf = (polygons = [], markers = []) => {
  const points = [...polygons.flatMap((p) => p.rings[0] ?? []), ...markers]
  if (!points.length) return null
  const lats = points.map((p) => p.latitude)
  const lngs = points.map((p) => p.longitude)
  return { minLat: Math.min(...lats), maxLat: Math.max(...lats), minLng: Math.min(...lngs), maxLng: Math.max(...lngs) }
}

/** Cuadro pequeño alrededor de un punto (mapa sin polígonos, p. ej. para elegir una ubicación). */
export const around = (center, delta = 0.006) => ({ minLat: center.latitude - delta, maxLat: center.latitude + delta, minLng: center.longitude - delta, maxLng: center.longitude + delta })

export const regionFor = (bounds) => {
  if (!bounds) return { latitude: 4.65, longitude: -74.1, latitudeDelta: 8, longitudeDelta: 8 }
  return {
    latitude: (bounds.minLat + bounds.maxLat) / 2,
    longitude: (bounds.minLng + bounds.maxLng) / 2,
    latitudeDelta: Math.max((bounds.maxLat - bounds.minLat) * 1.4, 0.004),
    longitudeDelta: Math.max((bounds.maxLng - bounds.minLng) * 1.4, 0.004),
  }
}

/** Colores del mapa por estado lógico: recent=verde, stale=amarillo, pending=rojo (theme.map). */
export const statusColors = (theme, status) => theme.map[status] ?? theme.map.pending

const HEX = /^#[0-9a-fA-F]{6}$/

/**
 * Colores de un polígono, de más a menos específico:
 *  - `tone` ('free' | 'picked'): estilos del selector de manzanas (theme.map.free / theme.map.picked);
 *  - `outline` + `color` (hex del territorio) + `status`: BORDE del color del territorio y relleno translúcido del estado;
 *  - `color` solo: borde y relleno translúcido (`fillAlpha`, por defecto 40) de ese color;
 *  - `status`: verde / amarillo / rojo.
 */
export const polygonColors = (theme, polygon) => {
  if (polygon.tone && theme.map[polygon.tone]) return theme.map[polygon.tone]
  if (polygon.color && HEX.test(polygon.color)) {
    if (polygon.outline) return { fill: statusColors(theme, polygon.status).fill, stroke: polygon.color }
    return { fill: `${polygon.color}${polygon.fillAlpha ?? '40'}`, stroke: polygon.color }
  }
  return statusColors(theme, polygon.status)
}

/**
 * Grosor del borde: 4 al elegirla; 1 en las manzanas libres (gris fino); 2,5 en las que tienen estado (verde/amarillo/rojo),
 * como un contorno marcado a mano; 3 en el contorno de un territorio (`outline`).
 */
export const polygonStroke = (polygon, isSelected) => {
  if (isSelected) return 4
  if (polygon.strokeWidth) return polygon.strokeWidth
  if (polygon.outline) return 3
  if (polygon.tone === 'free' || polygon.status === 'free') return 1
  return 2.5
}

/** Texto corto de la etiqueta de una manzana: el sufijo del código ('M-12-01' → '01'). */
export const shortCode = (code) => String(code ?? '').split('-').pop()

/** Cuadro alrededor de un punto de enfoque (búsqueda de ciudad). */
export const focusBounds = (focus) => around(focus, focus.delta ?? 0.03)

export const STATUS_LABELS = {
  recent: 'Trabajado recientemente',
  stale: 'Hace tiempo / parcial',
  pending: 'Pendiente',
  free: 'Libre (sin territorio)',
}

export const STATUS_TONES = { recent: 'success', stale: 'warning', pending: 'danger', free: 'gray' }

/** Atribución obligatoria (ODbL) cuando se muestran manzanas generadas desde OpenStreetMap. */
export const OSM_ATTRIBUTION = 'Manzanas © OpenStreetMap contributors'

/** Días desde una fecha 'AAAA-MM-DD' hasta hoy (null si no hay fecha). */
export const daysSince = (date) => {
  if (!date) return null
  const start = new Date(`${String(date).slice(0, 10)}T00:00:00`)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.max(0, Math.round((today - start) / 86400000))
}

/** "hoy", "ayer", "hace 12 días", "nunca" */
export const agoText = (date) => {
  const days = daysSince(date)
  if (days === null) return 'nunca'
  if (days === 0) return 'hoy'
  if (days === 1) return 'ayer'
  return `hace ${days} días`
}

/** Color por defecto de un territorio nuevo (el mismo que usa el backend). */
export const DEFAULT_TERRITORY_COLOR = '#1857b6'
export const LOCKED_FALLBACK_COLOR = '#64748b'

/** ¿El punto { latitude, longitude } cae dentro del anillo? (ray casting) */
const inRing = (point, ring) => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]
    const b = ring[j]
    if (a.latitude > point.latitude !== b.latitude > point.latitude && point.longitude < ((b.longitude - a.longitude) * (point.latitude - a.latitude)) / (b.latitude - a.latitude) + a.longitude) inside = !inside
  }
  return inside
}

/** ¿El punto cae dentro del polígono de mapa (anillo exterior, fuera de sus huecos)? */
export const pointInPolygon = (point, polygon) => {
  if (!point || !polygon?.rings?.length) return false
  const box = polygon.box ?? boxOf(polygon.rings[0])
  if (point.latitude < box.minLat || point.latitude > box.maxLat || point.longitude < box.minLng || point.longitude > box.maxLng) return false
  if (!inRing(point, polygon.rings[0])) return false
  return !polygon.rings.slice(1).some((hole) => inRing(point, hole))
}

/** Primer polígono que contiene el punto (o null). */
export const polygonAt = (point, polygons = []) => (point ? (polygons.find((polygon) => pointInPolygon(point, polygon)) ?? null) : null)

/** Texto del aviso "Estás en la manzana AE-012 · T-12" para un polígono de manzana. */
export const hereLabel = (polygon) => {
  const p = polygon?.props ?? {}
  const code = p.code ?? polygon?.label
  return `Estás en la manzana ${code}${p.territory_number ? ` · ${p.territory_number}` : ''}`
}

/** Puntos [{ latitude, longitude }] dibujados a mano → geometría GeoJSON Polygon con el anillo cerrado [lng, lat]. */
export const pointsToPolygon = (points) => {
  const ring = points.map((p) => [Number(p.longitude.toFixed(7)), Number(p.latitude.toFixed(7))])
  return { type: 'Polygon', coordinates: [[...ring, ring[0]]] }
}
