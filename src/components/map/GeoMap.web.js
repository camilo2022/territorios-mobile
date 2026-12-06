import { useCallback, useEffect, useMemo, useState } from 'react'
import { Text, View } from 'react-native'
import { useStyles, useTheme } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { radius } from '../../theme/layout'
import { OSM_ATTRIBUTION, around, boundsOf, focusBounds, hereLabel, polygonAt, polygonColors, polygonStroke } from '../../utils/geo'
import { HereBanner, LocationProblem, MapButtons } from './MapControls'
import useUserLocation from './useUserLocation'

/**
 * Variante web de GeoMap: react-native-maps no funciona en el navegador, así que los polígonos se dibujan con
 * SVG del DOM (proyección simple con corrección por latitud). Misma API que GeoMap.js: `polygons`, `selectedIds`,
 * `onPolygonPress`, `onMapPress` (devuelve latitud/longitud del toque), `markers`, `height`, `showLabels`, `attribution`.
 * `zoomControls` ("+" y "−" acercan/alejan el dibujo), `locate` (Mi ubicación con la geolocalización del navegador y el
 * aviso de la manzana en que estás) y `locationLabel` funcionan igual que en el nativo.
 * `initialRegion`, `mapTypeToggle`, `labelZoom`, `onTouchChange` y `onRegionChangeComplete` se aceptan pero no aplican (no hay satélite);
 * `mapRef` recibe un objeto con `getMapBoundaries()` del área dibujada.
 * Sirve para probar todo el flujo en el navegador; en el celular se usa el mapa nativo.
 */
const makeStyles = (t) => ({
  frame: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: t.map.canvas, borderWidth: 1, borderColor: t.border },
  note: { position: 'absolute', left: 10, bottom: 8, fontFamily: font.inter, fontSize: 11, color: t.textMuted },
  attribution: { position: 'absolute', right: 8, bottom: 8, fontFamily: font.inter, fontSize: 10, color: t.textMuted },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  emptyText: { fontFamily: font.inter, fontSize: 13, color: t.textMuted, textAlign: 'center' },
})

const PAD = 22

const ME_DELTA = 0.0015

const GeoMap = ({
  polygons = [], selectedIds = [], onPolygonPress, onMapPress, markers = [], height = 320, showLabels = true, center, focus, initialRegion, attribution = false, mapRef, style,
  zoomControls = true, locate = false, locationLabel,
}) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const [width, setWidth] = useState(0)
  const location = useUserLocation(locate)
  const start = initialRegion ? { latitude: initialRegion.latitude, longitude: initialRegion.longitude, delta: initialRegion.latitudeDelta / 2 } : null
  const base = useMemo(
    () => (focus ? focusBounds(focus) : (boundsOf(polygons, markers) ?? (center ? around(center) : start ? focusBounds(start) : null))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [polygons, markers, center, focus, start?.latitude, start?.longitude],
  )
  // Vista acercada/alejada o centrada en "Mi ubicación"; se descarta si cambia lo que se dibuja
  const baseKey = base ? `${base.minLat}|${base.maxLat}|${base.minLng}|${base.maxLng}` : ''
  const [view, setView] = useState(null)
  const bounds = view && view.key === baseKey ? view.box : base
  const zoom = useCallback((factor) => {
    if (!bounds) return
    const lat = (bounds.minLat + bounds.maxLat) / 2
    const lng = (bounds.minLng + bounds.maxLng) / 2
    const dLat = ((bounds.maxLat - bounds.minLat) / 2) * factor
    const dLng = ((bounds.maxLng - bounds.minLng) / 2) * factor
    setView({ key: baseKey, box: { minLat: lat - dLat, maxLat: lat + dLat, minLng: lng - dLng, maxLng: lng + dLng } })
  }, [bounds, baseKey])
  const goToMe = useCallback(async () => {
    const coords = await location.locate()
    if (coords) setView({ key: baseKey, box: around(coords, ME_DELTA) })
  }, [location, baseKey])
  const here = useMemo(() => (location.position ? polygonAt(location.position, polygons) : null), [location.position, polygons])
  const hereText = !locate || !location.position || !polygons.length ? null : here ? (locationLabel ?? hereLabel)(here) : 'Estás fuera de las manzanas del mapa'
  const [boxHeight, setBoxHeight] = useState(height ?? 0)
  const drawHeight = height ?? boxHeight
  useEffect(() => {
    if (!mapRef) return
    mapRef.current = {
      getMapBoundaries: async () => (bounds ? { northEast: { latitude: bounds.maxLat, longitude: bounds.maxLng }, southWest: { latitude: bounds.minLat, longitude: bounds.minLng } } : null),
    }
  }, [mapRef, bounds])
  const selected = useMemo(() => new Set(selectedIds.map(String)), [selectedIds])

  const projection = useMemo(() => {
    if (!bounds || !width) return null
    const lat0 = (bounds.minLat + bounds.maxLat) / 2
    const k = Math.cos((lat0 * Math.PI) / 180)
    const w = Math.max((bounds.maxLng - bounds.minLng) * k, 1e-7)
    const h = Math.max(bounds.maxLat - bounds.minLat, 1e-7)
    const scale = Math.min((width - PAD * 2) / w, (drawHeight - PAD * 2) / h)
    const offsetX = (width - w * scale) / 2
    const offsetY = (drawHeight - h * scale) / 2
    return {
      x: (lng) => offsetX + (lng - bounds.minLng) * k * scale,
      y: (lat) => offsetY + (bounds.maxLat - lat) * scale,
      lng: (x) => (x - offsetX) / (k * scale) + bounds.minLng,
      lat: (y) => bounds.maxLat - (y - offsetY) / scale,
    }
  }, [bounds, width, drawHeight])

  const pathOf = (polygon) =>
    polygon.rings.map((ring) => `${ring.map((p, i) => `${i ? 'L' : 'M'}${projection.x(p.longitude).toFixed(1)} ${projection.y(p.latitude).toFixed(1)}`).join(' ')} Z`).join(' ')

  return (
    <View style={[styles.frame, height ? { height } : null, style]} onLayout={(event) => { setWidth(event.nativeEvent.layout.width); setBoxHeight(event.nativeEvent.layout.height) }}>
      {projection ? (
        <svg width={width} height={drawHeight} style={{ display: 'block' }}>
          <rect
            x={0}
            y={0}
            width={width}
            height={drawHeight}
            fill="transparent"
            onClick={(event) => {
              if (!onMapPress) return
              const box = event.currentTarget.getBoundingClientRect()
              onMapPress({ latitude: projection.lat(event.clientY - box.top), longitude: projection.lng(event.clientX - box.left) })
            }}
          />
          {polygons.map((polygon) => {
            const isSelected = selected.has(String(polygon.id))
            const colors = polygonColors(theme, polygon)
            return (
              <path
                key={polygon.key}
                d={pathOf(polygon)}
                fillRule="evenodd"
                fill={colors.fill}
                stroke={isSelected ? theme.map.selected : colors.stroke}
                strokeWidth={polygonStroke(polygon, isSelected)}
                style={{ cursor: onPolygonPress ? 'pointer' : 'default', pointerEvents: onPolygonPress ? 'auto' : 'none' }}
                onClick={onPolygonPress ? (event) => { event.stopPropagation(); onPolygonPress(polygon) } : undefined}
              />
            )
          })}
          {showLabels
            ? polygons
                .filter((polygon) => polygon.showLabel && polygon.center && polygon.label !== '')
                // Etiquetas de manzana: solo si el polígono es lo bastante grande en pantalla; las de territorio (`labelAlways`) siempre
                .filter((polygon) => {
                  if (polygon.labelAlways) return true
                  const xs = polygon.rings[0].map((point) => projection.x(point.longitude))
                  return Math.max(...xs) - Math.min(...xs) >= 22
                })
                .map((polygon) => {
                  const cx = projection.x(polygon.center.longitude)
                  const cy = projection.y(polygon.center.latitude)
                  const isSelected = selected.has(String(polygon.id))
                  const text = `${isSelected ? '✓ ' : ''}${polygon.shortLabel ?? polygon.label}`
                  const small = !polygon.labelAlways
                  const boxWidth = Math.max(small ? 16 : 22, text.length * (small ? 6 : 7) + (small ? 6 : 10))
                  return (
                    <g key={`label-${polygon.key}`} style={{ cursor: onPolygonPress ? 'pointer' : 'default' }} onClick={onPolygonPress ? (event) => { event.stopPropagation(); onPolygonPress(polygon) } : undefined}>
                      <rect x={cx - boxWidth / 2} y={cy - (small ? 7 : 9)} width={boxWidth} height={small ? 14 : 18} rx={small ? 6 : 8} fill={isSelected ? theme.map.selected : theme.surface} stroke={isSelected ? theme.map.selected : theme.border} />
                      <text x={cx} y={cy + (small ? 3 : 4)} fontSize={small ? 9 : 11} fontWeight="700" textAnchor="middle" fill={isSelected ? theme.onBrand : theme.map.label} style={{ fontFamily: 'Inter_600SemiBold, sans-serif' }}>
                        {text}
                      </text>
                    </g>
                  )
                })
            : null}
          {markers.map((marker) => (
            <g key={`${marker.id ?? 'm'}-${marker.latitude}-${marker.longitude}`} pointerEvents="none">
              <circle cx={projection.x(marker.longitude)} cy={projection.y(marker.latitude)} r={11} fill={theme.red} stroke={theme.onBrand} strokeWidth={2} />
              <circle cx={projection.x(marker.longitude)} cy={projection.y(marker.latitude)} r={3.5} fill={theme.onBrand} />
            </g>
          ))}
          {location.position ? (
            <g pointerEvents="none">
              <circle cx={projection.x(location.position.longitude)} cy={projection.y(location.position.latitude)} r={12} fill={theme.blue} opacity={0.2} />
              <circle cx={projection.x(location.position.longitude)} cy={projection.y(location.position.latitude)} r={6} fill={theme.blue} stroke="#ffffff" strokeWidth={2} />
            </g>
          ) : null}
        </svg>
      ) : (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{bounds ? '' : 'Sin geometría para mostrar.'}</Text>
        </View>
      )}
      <Text style={styles.note} pointerEvents="none">
        Vista de navegador (SVG). En el celular se usa el mapa real.
      </Text>
      {attribution ? (
        <Text style={styles.attribution} pointerEvents="none">
          {OSM_ATTRIBUTION}
        </Text>
      ) : null}
      {location.problem ? <LocationProblem problem={location.problem} onDismiss={location.dismiss} onRetry={goToMe} /> : <HereBanner text={hereText} inside={!!here} />}
      <MapButtons onLocate={locate ? goToMe : undefined} locating={location.busy} onZoomIn={zoomControls ? () => zoom(0.5) : undefined} onZoomOut={zoomControls ? () => zoom(2) : undefined} />
    </View>
  )
}

export default GeoMap
