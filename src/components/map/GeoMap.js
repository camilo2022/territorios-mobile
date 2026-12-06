import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Dimensions, StyleSheet, Text, View } from 'react-native'
import MapView, { Marker, Polygon } from 'react-native-maps'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { radius } from '../../theme/layout'
import { OSM_ATTRIBUTION, around, boundsOf, focusBounds, hereLabel, inRegion, polygonAt, polygonColors, polygonStroke, regionFor } from '../../utils/geo'
import { HereBanner, LocationProblem, MapButtons } from './MapControls'
import useUserLocation from './useUserLocation'

/**
 * Mapa nativo (react-native-maps, funciona en Expo Go). La versión web es GeoMap.web.js (SVG) con la MISMA API:
 *
 * @param {Array}  polygons        [{ key, id, rings, box, center, status, label, showLabel }] (ver utils/geo.js)
 * @param {Array}  selectedIds     ids resaltados (borde azul + check)
 * @param {Function} onPolygonPress  (polygon) => void; sin ella los polígonos no reciben toques
 * @param {Function} onMapPress    ({ latitude, longitude }) => void (tocar el fondo del mapa)
 * @param {Function} onRegionChangeComplete (region) => void, tras cada movimiento del mapa
 * @param {Array}  markers         [{ id, latitude, longitude, title }] (puntos de encuentro, ubicación elegida)
 * @param {Object} focus          { latitude, longitude, delta? } centra el mapa ahí (búsqueda de ciudad) en vez de encuadrar los polígonos
 * @param {Object} initialRegion  región inicial fija (p. ej. zoom de calle); con ella el mapa NO se reencuadra solo al cambiar los polígonos
 * @param {number|null} height     alto del mapa (null: lo da `style`, p. ej. flex: 1)
 * @param {boolean} showLabels     muestra el código/número sobre cada polígono
 * @param {number} labelZoom       latitudeDelta máximo para mostrar las etiquetas de manzana (más alejado no se ven)
 * @param {boolean} mapTypeToggle  botón flotante para cambiar entre mapa y satélite
 * @param {boolean} attribution    muestra "Manzanas © OpenStreetMap contributors" (obligatorio con manzanas de OSM)
 * @param {Object} mapRef          ref que recibe el MapView (getMapBoundaries, animateToRegion...)
 * @param {boolean} zoomControls   botones flotantes "+" y "−" (por defecto sí)
 * @param {boolean} locate         botón "Mi ubicación": pide permiso, muestra el punto azul, centra con zoom de calle, sigue
 *                                 la posición mientras el mapa está abierto y avisa en qué manzana estás (por defecto no)
 * @param {Function} locationLabel (polygon) => texto del aviso cuando la posición cae dentro de esa manzana
 *                                 (por defecto "Estás en la manzana AE-012 · T-12")
 * @param {Function} onTouchChange (tocando: boolean) => void; para apagar el ScrollView padre mientras se mueve el mapa
 *                                 (ver useMapScrollLock)
 */
const MAX_LABELS = 60
const CULL_FROM = 300 // con más polígonos solo se dibujan los que están en pantalla
const STREET_DELTA = 0.003 // zoom de calle al centrar en "Mi ubicación"
const MIN_DELTA = 0.0005
const MAX_DELTA = 60

const makeStyles = (t) => ({
  frame: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: t.map.canvas, borderWidth: 1, borderColor: t.border },
  label: { minWidth: 16, paddingHorizontal: 3, paddingVertical: 1, borderRadius: 6, alignItems: 'center', flexDirection: 'row', gap: 2, backgroundColor: t.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: t.border, opacity: 0.92 },
  labelBig: { minWidth: 22, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, borderWidth: 1 },
  labelSelected: { backgroundColor: t.map.selected, borderColor: t.map.selected },
  labelText: { fontFamily: font.montserratBold, fontSize: 9, color: t.map.label },
  labelTextBig: { fontSize: 11 },
  labelTextSelected: { color: t.onBrand },
  pin: { width: 26, height: 26, borderRadius: 13, backgroundColor: t.red, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: t.onBrand },
  attribution: { position: 'absolute', right: 6, bottom: 4, fontFamily: font.inter, fontSize: 9, color: '#334155', backgroundColor: 'rgba(255,255,255,0.75)', paddingHorizontal: 4, borderRadius: 3 },
})

// En Android una vista personalizada solo se pinta si el marcador "sigue" los cambios un instante tras montarse
const Pin = ({ coordinate, onPress, children, anchor = { x: 0.5, y: 0.5 } }) => {
  const [tracking, setTracking] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setTracking(false), 600)
    return () => clearTimeout(timer)
  }, [])
  return (
    <Marker coordinate={coordinate} anchor={anchor} tracksViewChanges={tracking} onPress={onPress} stopPropagation>
      {children}
    </Marker>
  )
}

/** Un polígono memorizado: solo se vuelve a dibujar si cambian sus colores, grosor o selección. */
const MapPolygon = memo(function MapPolygon({ polygon, fill, stroke, width, selected, onPress }) {
  const press = useCallback(() => onPress?.(polygon), [onPress, polygon])
  return (
    <Polygon
      coordinates={polygon.rings[0]}
      holes={polygon.rings.length > 1 ? polygon.rings.slice(1) : undefined}
      fillColor={fill}
      strokeColor={stroke}
      strokeWidth={width}
      tappable={!!onPress}
      onPress={onPress ? press : undefined}
      zIndex={selected ? 2 : 1}
    />
  )
})

const GeoMap = ({
  polygons = [], selectedIds = [], onPolygonPress, onMapPress, onRegionChangeComplete, markers = [], height = 320, showLabels = true, labelZoom = 0.006,
  center, focus, initialRegion, mapTypeToggle = false, attribution = false, mapRef, style,
  zoomControls = true, locate = false, locationLabel, onTouchChange,
}) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const ref = useRef(null)
  const fixed = !!initialRegion
  const bounds = useMemo(() => (focus ? focusBounds(focus) : fixed ? null : (boundsOf(polygons, markers) ?? (center ? around(center) : null))), [polygons, markers, center, focus, fixed])
  const initial = useMemo(() => initialRegion ?? regionFor(bounds), [initialRegion, bounds])
  const [region, setRegion] = useState(initial)
  const [mapType, setMapType] = useState('standard')
  // El MapView nativo se monta solo cuando su contenedor ya tiene tamaño: con tamaño 0 Google Maps lanza
  // «Map size can't be 0» (newLatLngBounds) y cierra la app, p. ej. al abrir un formulario con el mapa dentro
  const [sized, setSized] = useState(false)
  const onFrameLayout = useCallback((event) => {
    const { width, height: h } = event.nativeEvent.layout
    if (width > 0 && h > 0) setSized(true)
  }, [])
  const selected = useMemo(() => new Set(selectedIds.map(String)), [selectedIds])
  const location = useUserLocation(locate)

  const setRef = useCallback((instance) => {
    ref.current = instance
    if (mapRef) mapRef.current = instance
  }, [mapRef])

  // Solo se reencuadra si cambia el CUADRO (otro territorio, búsqueda de ciudad), no cada vez que se elige una manzana
  const boundsRef = useRef(bounds)
  useEffect(() => {
    boundsRef.current = bounds
  })
  const fit = useCallback(() => {
    const box = boundsRef.current
    if (!box || !ref.current) return
    // Ni fitToCoordinates ni animateToRegion: ambos usan newLatLngBounds en Android y lanzan una excepción nativa
    // («Map size can't be 0») que cierra la app si el mapa aún no tiene tamaño. setCamera no lo necesita.
    const target = regionFor(box)
    const width = Math.max(Dimensions.get('window').width - 24, 200)
    const lngZoom = Math.log2((360 * width) / (256 * target.longitudeDelta))
    const latZoom = Math.log2((180 * (height || 320)) / (256 * target.latitudeDelta))
    ref.current.setCamera({ center: { latitude: target.latitude, longitude: target.longitude }, zoom: Math.min(19, Math.max(2, Math.min(lngZoom, latZoom))) })
  }, [height])

  const fitKey = bounds ? `${bounds.minLat}|${bounds.maxLat}|${bounds.minLng}|${bounds.maxLng}` : ''
  useEffect(() => {
    const timer = setTimeout(fit, 150)
    return () => clearTimeout(timer)
  }, [fitKey, fit])

  const onRegion = useCallback((next) => {
    setRegion(next)
    onRegionChangeComplete?.(next)
  }, [onRegionChangeComplete])

  // Con muchos polígonos solo se dibujan los que están en pantalla (con margen)
  const visible = useMemo(() => (polygons.length > CULL_FROM ? polygons.filter((polygon) => inRegion(polygon, region)) : polygons), [polygons, region])

  // Zoom con botones: se lee la cámara real del mapa (la región guardada puede quedar atrás tras un encuadre
  // animado) y se acerca o aleja un nivel; si la cámara no responde, se parte de la región guardada
  const zoom = useCallback(async (factor) => {
    if (!ref.current) return
    try {
      const camera = await ref.current.getCamera()
      if (camera?.zoom != null) {
        ref.current.animateCamera({ center: camera.center, zoom: Math.min(21, Math.max(3, camera.zoom + (factor < 1 ? 1 : -1))) }, { duration: 250 })
        return
      }
    } catch {
      // sigue con la región guardada
    }
    const current = region ?? initial
    if (!current) return
    const latitudeDelta = Math.min(Math.max(current.latitudeDelta * factor, MIN_DELTA), MAX_DELTA)
    const longitudeDelta = Math.min(Math.max(current.longitudeDelta * factor, MIN_DELTA), MAX_DELTA)
    const next = { latitude: current.latitude, longitude: current.longitude, latitudeDelta, longitudeDelta }
    setRegion(next)
    ref.current.animateToRegion(next, 250)
  }, [region, initial])

  const goToMe = useCallback(async () => {
    const coords = await location.locate()
    if (!coords || !ref.current) return
    ref.current.animateToRegion({ latitude: coords.latitude, longitude: coords.longitude, latitudeDelta: STREET_DELTA, longitudeDelta: STREET_DELTA }, 500)
  }, [location])

  // ¿En qué manzana estoy? (punto en polígono sobre las manzanas que recibe el mapa)
  const here = useMemo(() => (location.position ? polygonAt(location.position, polygons) : null), [location.position, polygons])
  const hereText = !locate || !location.position || !polygons.length ? null : here ? (locationLabel ?? hereLabel)(here) : 'Estás fuera de las manzanas del mapa'

  const labels = useMemo(() => {
    if (!showLabels) return []
    const close = region && region.latitudeDelta <= labelZoom
    return polygons
      .filter((polygon) => polygon.showLabel && polygon.center && polygon.label !== '' && polygon.label != null)
      // Etiquetas de manzana: solo con zoom de calle; las de territorio (`labelAlways`) también de más lejos
      .filter((polygon) => polygon.labelAlways || close)
      .filter((polygon) => inRegion(polygon.center, region, 0))
      .slice(0, MAX_LABELS)
  }, [polygons, region, showLabels, labelZoom])

  return (
    <View
      style={[styles.frame, height ? { height } : null, style]}
      onLayout={onFrameLayout}
      onTouchStart={onTouchChange ? () => onTouchChange(true) : undefined}
      onTouchEnd={onTouchChange ? () => onTouchChange(false) : undefined}
      onTouchCancel={onTouchChange ? () => onTouchChange(false) : undefined}
    >
      {sized ? (
      <MapView
        ref={setRef}
        style={{ flex: 1 }}
        initialRegion={initial}
        onMapReady={fit}
        onRegionChangeComplete={onRegion}
        mapType={mapType}
        showsUserLocation={locate && !!location.position}
        showsMyLocationButton={false}
        zoomEnabled
        scrollEnabled
        zoomTapEnabled
        moveOnMarkerPress={false}
        onPress={(event) => onMapPress?.(event.nativeEvent.coordinate)}
        toolbarEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        userInterfaceStyle={theme.isDark ? 'dark' : 'light'}
      >
        {visible.map((polygon) => {
          const isSelected = selected.has(String(polygon.id))
          const colors = polygonColors(theme, polygon)
          return (
            <MapPolygon
              key={polygon.key}
              polygon={polygon}
              fill={colors.fill}
              stroke={isSelected ? theme.map.selected : colors.stroke}
              width={polygonStroke(polygon, isSelected)}
              selected={isSelected}
              onPress={onPolygonPress}
            />
          )
        })}
        {labels.map((polygon) => {
          const isSelected = selected.has(String(polygon.id))
          return (
            <Pin key={`${polygon.key}-${isSelected}`} coordinate={polygon.center} onPress={onPolygonPress ? () => onPolygonPress(polygon) : undefined}>
              <View style={[styles.label, polygon.labelAlways && styles.labelBig, polygon.labelColor && { borderColor: polygon.labelColor }, isSelected && styles.labelSelected]}>
                {isSelected ? <Feather name="check" size={polygon.labelAlways ? 11 : 9} color={theme.onBrand} /> : null}
                <Text style={[styles.labelText, polygon.labelAlways && styles.labelTextBig, isSelected && styles.labelTextSelected]}>{String(polygon.shortLabel ?? polygon.label)}</Text>
              </View>
            </Pin>
          )
        })}
        {markers.map((marker) => (
          <Pin key={`${marker.id ?? 'm'}-${marker.latitude}-${marker.longitude}`} coordinate={marker} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={styles.pin}>
              <Feather name="map-pin" size={14} color={theme.onBrand} />
            </View>
          </Pin>
        ))}
      </MapView>
      ) : null}
      {location.problem ? (
        <LocationProblem problem={location.problem} onDismiss={location.dismiss} onOpenSettings={location.openSettings} onEnableGps={async () => { if (await location.enableGps()) goToMe() }} onRetry={goToMe} />
      ) : (
        <HereBanner text={hereText} inside={!!here} />
      )}
      <MapButtons
        mapType={mapType}
        onToggleType={mapTypeToggle ? () => setMapType((type) => (type === 'standard' ? 'hybrid' : 'standard')) : undefined}
        onLocate={locate ? goToMe : undefined}
        locating={location.busy}
        onZoomIn={zoomControls ? () => zoom(0.5) : undefined}
        onZoomOut={zoomControls ? () => zoom(2) : undefined}
      />
      {attribution ? (
        <Text style={styles.attribution} pointerEvents="none">
          {OSM_ATTRIBUTION}
        </Text>
      ) : null}
    </View>
  )
}

export default GeoMap
