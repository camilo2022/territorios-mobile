# Guía de diseño móvil de KANRI

Qué patrones sigue la app y por qué. Salen de apps móviles profesionales (las 14 capturas de `INSPIRACION MOBILE/`:
gestores de tareas, RRHH, flotas, clínicas, parqueaderos, VPN…) combinados con la identidad de `kanri-frontend`
(colores de marca, fuentes, modo oscuro). Lo que cambia respecto a la web es **cómo se organiza, se toca y se mueve**;
lo que se mantiene es **la marca** (navy, azul, rojo, tipografías, triángulo rojo de los títulos).

## Qué tomamos de las capturas de referencia

| Patrón | Dónde se ve en KANRI |
|---|---|
| Fondo casi blanco con tinte azul y tarjetas blancas de esquinas grandes y sombra suavísima | `t.bg` + `PageCard`, `ListRow`, `StatTile` |
| "Hero card" arriba del inicio: degradado de marca, saludo/nombre, números y chips de cristal | `HeroCard` en Inicio y Perfil |
| Grid de accesos rápidos: ícono sobre cuadrado pastel, cada uno de un color, nombre debajo | `QuickTile` + `IconBadge` (Inicio) |
| Filas de lista: ícono tintado a la izquierda, título + subtítulo, etiqueta o chevron a la derecha | `ListRow`, `RecordList`, `CrudList`, Auditoría |
| Chips segmentados (activo relleno azul) y etiquetas de estado con punto de color | `FilterChips`, `StatusPill` |
| Barra de pestañas clara, ícono activo azul con pastilla suave y botón central circular elevado | `(tabs)/_layout.js` |
| Login con logo en cuadrado redondeado sobre degradado, campos de relleno suave con ícono, botón grande | `login.js`, `TextField`, `Button` |
| Perfil: avatar con aro, fila de indicadores, tarjetas de datos, roles como fichas, "Cerrar sesión" en rojo contorno | `profile.js`, `Avatar ring`, `StatTile`, `Button outline-danger` |
| Estados vacíos con ícono grande en círculo tintado, título y texto | `EmptyState` |
| Microinteracciones: todo lo tocable se encoge al presionar; las tarjetas entran escalonadas | `PressableScale`, `Reveal` |

## Principios

1. **Navegación por pestañas abajo** (Inicio · Módulos · [logo] · Auditoría · Perfil). Todo lo demás se abre encima con
   una flecha para volver. Nada de menús laterales ni migas de pan como navegación: la ruta se muestra solo como
   subtítulo ("Inicio › Administración › Áreas").
2. **Una acción principal por pantalla.** En listas es el botón flotante `+` (`Fab`); en formularios, un único botón
   "Guardar" fijo abajo. No hay botón "Volver": para eso está la flecha del encabezado.
3. **Acciones de una fila en una hoja desde abajo** (`ActionSheet`). Las destructivas van en rojo y piden
   confirmación (`useConfirm`).
4. **Áreas táctiles de al menos 44 px** (`size.touch`): campos y botones de 52, botones redondos de 44, fichas de 38 con
   margen, filas de 52-56.
5. **Jerarquía clara:** título grande (Montserrat bold) → subtítulo gris (Inter) → datos secundarios en etiquetas
   (`StatusPill`, chips). Nunca más de 3 niveles de peso en una tarjeta.
6. **Color con intención:** el degradado de marca solo en la hero, el login, los botones primarios, el FAB y el botón
   central; los tintes pastel (`IconBadge`) para diferenciar módulos y filas; el rojo de marca solo como acento
   (triángulo de títulos, burbuja de la hero) y para lo destructivo.
7. **Movimiento sutil y rápido:** presión (spring, ~120 ms), entrada escalonada (55 ms entre tarjetas, tope en la 12.ª),
   chevrons que giran. Nada que dure más de 400 ms ni bloquee el toque. Siempre `Animated` de react-native, sin
   dependencias nuevas, y `useNativeDriver` solo fuera de la web (`Platform.OS !== 'web'`).
8. **Filtrar antes de paginar:** buscador arriba + fichas de filtro (`FilterChips`) + conteo de resultados.
9. **Estados siempre visibles:** cargando (`Spinner` + "CARGANDO DATOS..."), vacío (`EmptyState`), error (toast con el
   mensaje del backend y, en formularios, el error 422 bajo cada campo).
10. **Modo oscuro completo:** ningún color fijo en los componentes; todo sale de `useTheme()`/`useStyles()`. Los únicos
    hex permitidos viven en `src/theme/palette.js` y `src/theme/layout.js` (sombras).

## Tokens (`src/theme`)

### Paleta (`palette.js`)

Marca: navy `#24247f`, azul `#1857b6`, rojo `#c21111`. `t.primary` es el azul de marca (paginación activa, menús).

| Token | Para qué |
|---|---|
| `bg` / `surface` / `surfaceAlt` | fondo de pantalla (blanco azulado) / tarjetas / relleno de campos y filas presionadas |
| `border` / `borderStrong` | separadores y bordes de campos (1-1.5 px) |
| `text` / `textMuted` / `textEmphasis` | cuerpo / secundario / títulos |
| `focus`, `focusRing` | borde y halo de un campo enfocado (azul de marca) |
| `gradients.brand` `brandDeep` `brandLight` `accent` `success` | paradas de los degradados (navy→azul; el "deep" para login y carga) |
| `tints.{blue,navy,red,green,orange,purple,teal,pink,amber,gray}` | `{ bg, fg }` pastel para `IconBadge`; versión clara y oscura |
| `onBrand`, `onBrandMuted`, `onBrandFaint`, `onBrandSoft`, `onBrandBorder` | texto y "cristal" sobre un degradado |
| `tabBar`, `tabActive`, `tabInactive`, `tabActiveBg` | barra de pestañas |
| `overlay`, `glass`, `shadowColor` | fondos de modales, superficies translúcidas, color de sombra |
| `successSoft/Dark`, `dangerSoft/Dark`, `warningSoft/Dark`, `infoSoft` | tonos de `StatusPill` y avisos |

`tints.js`: `tintFor(theme, index)` rota por `TINT_ORDER` (los módulos del Inicio y de Módulos comparten índice, así
cada módulo tiene siempre el mismo color), `tintByKey(theme, 'green')`, `tintByTone(theme, 'danger')`.
`color.js`: `withAlpha`, `mix`, `gradientStops` (utilidades puras).

### Medidas (`layout.js`)

| Token | Valor |
|---|---|
| `radius` | xs 8 · sm 10 · input 12 · button 14 · card 16 · lg 20 (hero, accesos, PageCard) · xl 24 (hojas, login) · chip 999 |
| `spacing` | xs 4 · sm 8 · md 12 · lg 16 · xl 20 · xxl 28 · screen 20 (padding horizontal de toda pantalla) |
| `size` | input 52 · button 52 · tabBar 64 · fab 58 · touch 44 · iconBox 44 · iconBoxLg 52 |
| `cardShadow` / `softShadow` / `floatShadow` / `brandShadow` | tarjetas / filas y campos / FAB y hojas / degradados (sombra teñida de navy) |
| `motion` | fast 120 · base 220 · slow 380 · stagger 55 (ms) |

Fuentes (iguales a la web): **Montserrat** títulos y valores de campos, **Inter** cuerpo y listas, **Poppins**
botones, etiquetas, pestañas y encabezados pequeños.

## Componentes (`src/components`)

### Primitivos del rediseño

- `Gradient` — degradado por franjas (sin librerías). `colors`, `direction` ('diagonal' | 'horizontal' | 'vertical'),
  `steps`, `style`. Úsalo como fondo (`StyleSheet.absoluteFill`) o como contenedor.
- `PressableScale` — `Pressable` que se encoge al tocar (`scaleTo`, `dim`, `pressedStyle`). `style` debe ser objeto o
  arreglo; `children` puede ser función `({ pressed }) => …`. **Úsalo en vez de `Pressable` para todo lo que sea una
  tarjeta, ficha, acceso o botón.** Los `Pressable` simples (ojo de la contraseña, cerrar hoja, backdrop) se quedan.
- `Reveal` — entrada animada (`index` para escalonar, `from` 'up' | 'scale', `distance`, `delay`). Envuelve cada
  tarjeta de una lista: `rows.map((row, i) => <Reveal key={row.id} index={i}>…</Reveal>)`.
- `IconBadge` — cuadrado/círculo pastel con ícono. Color por `tint`, `tone` o `index`; `family` 'feather' | 'ionicons' |
  'nav' (íconos del menú del backend); `solid` invierte (fondo fuerte, ícono blanco); `round`.

### Bloques de pantalla

- `HeroCard` (+ `HeroText` variant 'kicker' | 'title' | 'value' | 'muted', `HeroChip` icon/value/label) — tarjeta con
  degradado y burbujas para la cabecera de Inicio y Perfil.
- `StatTile` — indicador (ícono, valor grande, etiqueta, `hint`), en fila de 2-3 con `gap: 10`.
- `QuickTile` — acceso rápido para grid de 4 columnas (`width 22.5%` + `gap 10`), o 3 con `wide`.
- `ListRow` — fila con ícono tintado, título, subtítulo, `right`, chevron. `card` (tarjeta suelta) o `card={false}`
  (fila plana con separador, dentro de `PageCard flush`). `danger` para acciones destructivas.
- `SectionTitle` — título de sección con `subtitle` y enlace `actionLabel`/`onAction` ("Ver todos").
- `EmptyState` — ícono en círculo tintado + título + texto + botón opcional; `compact` dentro de tarjetas.
- `PageCard` — tarjeta de agrupación con título (triángulo rojo) y `aside`; `flush` para listas de filas planas.

### Controles

- `Button` — variantes `primary` (degradado azul), `save` (degradado navy), `add`, `back`, `danger`, `success`, `light`,
  `ghost`, `outline-danger`; `size` 'md' | 'sm'; `icon` Feather; `loading`.
- `Fab` — botón flotante con degradado, 58 px, abajo a la derecha (las listas dejan `paddingBottom: 110`).
- `TextField` (login) y `forms.js` (`InputField`, `SelectField`, `DateField`, `SwitchField`), `MultiSelectField` —
  relleno `surfaceAlt`, borde 1.5 `border`, radio 14, foco en `focus` con fondo blanco; error en `danger`.
- `SearchInput` — campo redondeado con lupa que se pinta de azul al enfocar y botón redondo para limpiar.
- `FilterChips` — segmento (activo azul relleno); cada opción admite `icon` y `count`.
- `StatusPill` — tonos success/danger/warning/info/gray/purple, con punto (`dot={false}` para quitarlo), `size` 'md'.
- `Avatar` — foto o inicial; `ring` agrega el aro degradado de marca; `onBrand` para ir sobre un degradado.
- `ActionSheet`, `DropdownMenu` (radio 16, ítem activo azul), `Pagination`, `Spinner`, `Dots`, `InfoLine`.

### Marco de navegación

- `TabHeader` — saludo o título grande (+ `kicker`, `subtitle`), acciones a la derecha (tema y avatar con foto) y
  `children` opcional bajo el título (el buscador de Módulos).
- `ScreenHeader` — botón redondo de volver (44 px, sombra suave), título de la acción y ruta.
- `(tabs)/_layout.js` — barra clara (`tabBar`) con filo `border`, cúpula central y botón del logo con degradado y aro
  del color de la barra; ícono activo en `tabActive` dentro de una pastilla `tabActiveBg`.

## Pantallas principales

- **Login:** degradado `brandDeep` vertical con burbujas; logo blanco en cuadrado de cristal (92 px, radio 28);
  tarjeta blanca radio 24 con los campos; todo entra con `Reveal`. Mantiene `LightOnly`.
- **Inicio:** `TabHeader` con saludo según la hora → `HeroCard` (avatar con aro, nombre, cargo · área, chips de
  módulos/opciones/roles) → `SectionTitle` "Accesos rápidos" + grid de `QuickTile` (un tinte por módulo, abre Módulos
  con ese grupo desplegado) → "Atajos" en `PageCard flush` con `ListRow` (perfil, buscar, auditoría si hay permiso,
  actualizar permisos). Solo usa lo que ya trae `GET /auth/user`.
- **Módulos:** buscador dentro del encabezado; cada grupo es una tarjeta radio 20 con `IconBadge` (sólido cuando está
  abierto), conteo y chevron que gira; las opciones entran escalonadas; "Pronto" como `StatusPill warning`.
- **Perfil:** `HeroCard` centrada (avatar 84 con aro, correo, chips de cargo y área) → 3 `StatTile` (roles, permisos,
  ingreso) → `PageCard` de datos con `InfoLine` → roles como fichas (activa azul) → `Button outline-danger` "Cerrar
  sesión". La hoja de permisos usa `IconBadge` por permiso.
- **Auditoría:** filtros plegables en una ficha, cada registro con ícono tintado por evento + `StatusPill`, toda la
  tarjeta abre el detalle (si hay permiso), hoja de detalle radio 24.

## Receta de una pantalla de lista

1. `usePageAction('Listar X')` para el título del encabezado.
2. `ScrollView` con `paddingHorizontal: 20`, `paddingBottom: 110` (deja espacio al botón flotante).
3. `SearchInput` + botón de orden (52×52, radio 14) → `FilterChips` → conteo → tarjetas → `Pagination`.
4. Cada tarjeta: `Reveal index={i}` → `PressableScale` con `IconBadge index={row.id}` (o `Avatar`) a la izquierda,
   nombre (Montserrat bold 15), detalle (Inter 13 gris), etiquetas, `#id` y `StatusPill` "Inactivo" a la derecha; al
   tocarla se abre `ActionSheet`. Sin datos: `EmptyState`.
5. `Fab` si el usuario tiene permiso de crear.

## Receta de un formulario

1. `usePageAction('Crear X' / 'Editar X')`.
2. `KeyboardAvoidingView` → `ScrollView` (padding inferior ~130) → `PageCard` (o tarjeta radio 16) con los campos.
3. Pie fijo: `View` absoluto abajo con `Button variant="save"` y `paddingBottom: insets.bottom + 12`.
4. Confirmación antes de guardar (`useConfirm`), toast con `response.message`, `router.back()`.

## Receta de un "dashboard" o detalle con números

`HeroCard` con el dato principal (`HeroText variant="value"`) y `HeroChip` para los secundarios → fila de `StatTile` →
`SectionTitle` + `ListRow` para lo reciente. Los colores de los indicadores salen de `tints` (nunca de un hex).

## Conexión con el backend

Todas las peticiones salen de `src/api/api.js` (axios con la URL de `EXPO_PUBLIC_API_URL`, `Authorization: Bearer` en
cada llamada y cierre de sesión automático si el backend responde 401). Los servicios usan las mismas rutas que
`kanri-frontend/src/services`. Los permisos de cada botón son los mismos que valida la web (`useAuth().can('x.y')`).

## Revisar sin backend

`EXPO_PUBLIC_MOCK=1 npx expo start --web` responde con datos de ejemplo (`src/dev/mockApi.js`) y deja la sesión
abierta, para ver Inicio, Módulos, Perfil, Auditoría y los catálogos con el diseño real. En `app.json`
`userInterfaceStyle` es `light`, así que en el celular el modo "Automático" siempre resuelve claro; el oscuro se
prueba eligiéndolo desde el botón de tema del encabezado.
