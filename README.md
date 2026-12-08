# Territorios (app móvil)

App Expo / React Native (JavaScript) para la gestión de territorios de predicación: mapa general, congregaciones con sus
barrios y territorios (1 a 5 manzanas), salidas semanales, registro de predicación (con modo sin conexión), eventos
(notificaciones), reportes dinámicos y administración. Todo el texto está en español y funciona en
modo claro y oscuro. Backend: `territorios-backend` (Laravel 12 + Sanctum).

## Configuración
```
cp .env.example .env.local
# EXPO_PUBLIC_API_URL=http://10.0.2.2:8000/api   (emulador Android)
# EXPO_PUBLIC_API_URL=http://127.0.0.1:8000/api  (web / iOS simulador)
# EXPO_PUBLIC_API_URL=http://<IP-de-tu-PC>:8000/api  (celular físico, misma red; el backend con `php artisan serve --host=0.0.0.0`)
npm install
npx expo start            # Expo Go (a: Android, i: iOS)
npx expo start --web      # solo para probar en el navegador (el mapa se dibuja en SVG)
npx expo lint && npx expo-doctor
```
Los mapas nativos usan `react-native-maps` (incluido en Expo Go). Para compilar para tiendas hace falta una clave de Google Maps.

## Usuarios de demostración
| Usuario | Contraseña | Rol |
|---|---|---|
| admin | Admin2026* | administración global (sin congregaciones: ve y escoge todas) |
| prueba | Prueba2026* | administrador de la congregación «Metrópolis» |
| encargado, coordinador, capitan, capitan2, publicador | Demo2026* | congregación «Metrópolis» |
| norte, capitan_norte | Demo2026* | congregación «Aeropuerto Norte» (comparte el barrio Aeropuerto con Metrópolis) |

## Modelo y menú
País → Departamento → Ciudad → **Barrio** (con sus manzanas) → la **Congregación** recibe barrios (todo el barrio o parte: por manzana) → **Territorio** (1 a 5 manzanas contiguas de la congregación) → **Salida semanal**. Un usuario puede pertenecer a varias congregaciones (sin ninguna = administración global); la congregación activa se escoge con `CongregationPicker` (mapa, territorios y salidas) y se guarda en `AuthContext`.
- **Configuración**: Módulos, Usuarios (con sus congregaciones), Roles, Permisos, Eventos, Importar territorios (GeoJSON a un barrio), Parámetros.
- **Administración**: Mapa general (selector de congregación), Congregaciones (detalle: barrios asignados con «Todo/Parte del barrio», territorios asignados, usuarios, botones Mapa · Editar · Historial; «Asignar barrio» con selección de manzanas en el mapa y atajo por área), País → Departamentos → Ciudades → Barrios (listas tipo kanri, cada nivel abre el siguiente con migas de pan; el barrio muestra y gestiona sus manzanas: OSM, dibujar, GeoJSON).
- **Programación**: Salidas semanales (día, hora, capitán, hermano anfitrión —su dirección es el lugar de la salida— y territorio de la congregación) y Mis salidas.
- **Reportes**: reportes dinámicos (columnas y filtros por reporte, tabla con paginación).
- La campana de la barra inferior y «Eventos» abren el mismo feed de notificaciones (con insignia de no leídas). El lápiz es «Salidas y registro».
- Cada detalle tiene «Historial» (`/audit_timeline`, auditoría del registro) si el usuario tiene el permiso `recurso.audit`.
- El detalle de un territorio permite «Asignar a una salida» (o abrir la salida en la que ya está).
- Colores: input libre `ColorInput` (#RRGGBB con matiz, saturación y brillo), validado también en el backend.
- Los diálogos de confirmación son propios (`ConfirmContext`): botones en fila (secundario a la izquierda); salir de un formulario con cambios pregunta «Seguir editando / Sí, salir» (flecha, Atrás de Android y barra inferior).

## Mapas
- **Mapa general** (`/map`, `GET /blocks/map?congregation_id=`): manzanas coloreadas por estado (verde reciente, amarillo hace tiempo o parcial, rojo pendiente, gris libre) y etiqueta por territorio. Abre donde están la mayoría de las manzanas de la congregación.
- **Controles en todos los mapas** (`components/map/GeoMap.js`): «+» / «−» (cámara del mapa), gestos de pellizco y arrastre (dentro de pantallas con scroll, el scroll se pausa mientras el dedo está sobre el mapa), satélite y **Mi ubicación**: pide permiso con expo-location (mensajes en español y atajo a Ajustes o para encender el GPS), punto azul, centra con zoom de calle, sigue la posición mientras el mapa está abierto y avisa «Estás en la manzana AE-047 · T-24» (punto en polígono en el celular). Permisos Android `ACCESS_FINE_LOCATION`/`ACCESS_COARSE_LOCATION` y plugin `expo-location` en `app.json`. En el emulador: `adb emu geo fix <lng> <lat>`.
- **Atribución ODbL**: los mapas con manzanas de OSM muestran «Manzanas © OpenStreetMap contributors». No la quites: es obligatoria por la licencia ODbL de OpenStreetMap.

## Estructura
```
src/app/          rutas (expo-router): login, (app)/(tabs), map, congregations/{view,assign}, neighborhoods/{view,osm,draw}, territories,
                  outings, record(s), notifications, reports/{index,view}, audit_timeline, import, [crud] (países, ciudades, barrios, manzanas, usuarios...)
src/components/   map/GeoMap(.web).js + MapControls/useUserLocation, SubterritoryForm, CongregationPicker, ColorInput, ActionSheet, BottomBar...
src/crud/         CRUD genérico dirigido por configuración (anidamiento padre/hijos, migas, historial)
src/modules/      reports (lista, columnas, filtros, resultados)
src/services/     un servicio por recurso con las rutas exactas del backend
src/offline/      caché de lecturas y cola de registros pendientes
src/theme/        paleta (claro/oscuro), tipografías y medidas
```

## Modo sin conexión
- Las lecturas del capitán (sus salidas, el territorio y sus manzanas) se guardan en caché (AsyncStorage) y se usan solo si falla la red.
- «Registrar predicación» genera un `client_uuid` y, si no hay red, el registro queda en una cola persistente (banner «N registros pendientes» arriba).
- La cola se reenvía al abrir la app, al volver a primer plano y con el botón «Reintentar». Reenviar el mismo `client_uuid` no duplica en el backend.
- Un error 4xx (validación) marca el registro como fallido y no se reintenta; se puede revisar o descartar desde el banner.

## Permisos
Cada pantalla y acción usa `useAuth().can('recurso.accion')`. Los usuarios con congregaciones solo ven lo de sus congregaciones (lo filtra el backend).
