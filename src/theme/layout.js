/**
 * Medidas del diseño móvil de Territorios. Mantiene la identidad de la web (colores, fuentes) pero con las proporciones
 * de una app móvil: tarjetas con esquinas de 16-20, campos y botones de 52 de alto (cómodos para el dedo) y
 * ninguna zona táctil por debajo de 44 px.
 *
 * Todo componente toma de aquí radios, espaciados, tamaños y sombras; así un cambio se propaga a toda la app.
 */
export const radius = {
  xs: 8,
  sm: 10,
  input: 12,
  button: 14,
  card: 16,
  lg: 20, // tarjetas destacadas (hero, accesos)
  xl: 24, // hojas desde abajo, tarjeta del login
  chip: 999,
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28, screen: 20 }

export const size = {
  input: 52,
  button: 52,
  tabBar: 64,
  fab: 58,
  touch: 44, // mínimo táctil
  iconBox: 44, // cuadrado tintado del ícono de una fila
  iconBoxLg: 52, // cuadrado del ícono de un acceso rápido
}

/** Sombra suave de las tarjetas (en oscuro casi no se nota, como en la web). */
export const cardShadow = {
  shadowColor: '#1b2559',
  shadowOpacity: 0.06,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
  elevation: 2,
}

/** Sombra apenas perceptible (filas, campos enfocados). */
export const softShadow = {
  shadowColor: '#1b2559',
  shadowOpacity: 0.04,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 3 },
  elevation: 1,
}

/** Sombra de los elementos que flotan (botón flotante, botón central de la barra, hojas). */
export const floatShadow = {
  shadowColor: '#1b2559',
  shadowOpacity: 0.22,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 8 },
  elevation: 8,
}

/** Sombra teñida del navy de la marca, para tarjetas y botones con degradado. */
export const brandShadow = {
  shadowColor: '#24247f',
  shadowOpacity: 0.28,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 10 },
  elevation: 6,
}

/** Duraciones de las microinteracciones (ms). */
export const motion = { fast: 120, base: 220, slow: 380, stagger: 55 }

/**
 * Espacio que ocupa el menú fijo de abajo cuando flota sobre las pantallas (alto de la barra + su separación; sin el margen inferior del propio teléfono, que se suma aparte). Las
 * listas le suman este valor a su `paddingBottom` para que lo último no quede tapado por la barra.
 */
export const NAV_SPACE = 86

/**
 * Margen inferior real del teléfono (barra de navegación). En Expo Go / Android 15 `useSafeAreaInsets().bottom` incluye el
 * teclado cuando está abierto (24 dp → 336 dp): se acota a 64 dp, que la barra de navegación nunca supera; lo demás es
 * el teclado. Usar SIEMPRE esto en vez de `insets.bottom` para rellenos y posiciones.
 */
export const NAV_INSET_MAX = 64
export const navInsetOf = (insets) => Math.min(insets?.bottom ?? 0, NAV_INSET_MAX)
