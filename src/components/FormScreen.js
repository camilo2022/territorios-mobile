import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Dimensions, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import useKeyboard from '../hooks/useKeyboard'
import useDiscardGuard from '../hooks/useDiscardGuard'
import { useStyles } from '../theme/ThemeContext'
// NAV_INSET_MAX: un inset inferior mayor no es la barra de navegación, es el teclado (safe-area lo incluye en Expo Go)
import { NAV_INSET_MAX, NAV_SPACE, navInsetOf } from '../theme/layout'

/**
 * Contenedor de formulario que sigue al teclado (todas las pantallas con campos y pie "Guardar" fijo):
 *
 *   <FormScreen>
 *     <FormScroll contentContainerStyle={…}>…campos…</FormScroll>
 *     <FormFooter><Button variant="save" … /></FormFooter>
 *   </FormScreen>
 *
 * - Teclado cerrado: el pie queda ARRIBA del menú inferior (relleno = menú + margen del teléfono), sin pisarlo.
 * - Teclado abierto: el menú inferior se oculta (BottomBar) y el pie queda pegado justo encima del teclado, sin el
 *   relleno del menú ni el margen del teléfono (antes quedaba una franja vacía entre Guardar y el teclado).
 * - Android con edge-to-edge (Expo Go / Android 15, targetSdk 36): la ventana NO se encoge con el teclado (medido:
 *   frame [0,0][1080,2400] con y sin teclado). FormScreen mide cuánto del marco tapa el teclado y aparta exactamente
 *   ese espacio (relleno inferior del marco); si en otro entorno la ventana sí se encoge, la medida da 0 y no se suma
 *   nada (sin doble compensación). En iOS se usa `KeyboardAvoidingView` 'padding'.
 * - OJO: en Expo Go `useSafeAreaInsets().bottom` INCLUYE el teclado cuando está abierto (24 dp → 336 dp); por eso el
 *   margen del teléfono se acota a la barra de navegación (`NAV_INSET_MAX`).
 * - El campo enfocado se desplaza hasta quedar visible por encima del pie (InputField y TextField avisan solos; los
 *   TextInput sueltos se revisan al tocarlos) y se puede desplazar la lista sin que se cierre el teclado.
 */
const FormKeyboardContext = createContext(null)

/** Datos del contenedor: { keyboardOpen, reveal(node) … } o null fuera de un FormScreen. */
export const useFormKeyboard = () => useContext(FormKeyboardContext)

const GAP = 16 // aire entre el campo enfocado y el pie
const FOOTER_TOP = 12
// Android con edge-to-edge (Expo Go, Android 15+): la ventana NO se encoge con el teclado; todo el espacio lo aparta
// FormScreen. Diferencias menores a esto son redondeos.
const MIN_OVERLAP = 2

const makeStyles = (t) => ({
  fill: { flex: 1 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: t.surface, borderTopWidth: 1, borderTopColor: t.border, paddingHorizontal: 12, paddingTop: FOOTER_TOP },
})

/**
 * Un campo con error (422 o validación local) lo avisa: el formulario se desplaza al PRIMERO de la pantalla, así los
 * errores nunca quedan escondidos al final o bajo el pie (por ejemplo "El certificado bancario es obligatorio.").
 */
export const useErrorReveal = (ref, errors) => {
  const form = useContext(FormKeyboardContext)
  const report = form?.reportError
  const invalid = Array.isArray(errors) ? errors.length > 0 : !!errors
  useEffect(() => {
    if (invalid && report && ref.current) report(ref.current)
  }, [errors, invalid, report, ref])
}

/**
 * @param {boolean} [dirty] - hay datos escritos sin guardar: salir (flecha, Atrás de Android, menú) pide confirmación
 * @param {boolean} [sheet] - hoja o modal desde abajo: no reserva el espacio del menú inferior (FormScroll respeta su
 *   propio relleno); `contentStyle` va en la vista interna (el fondo oscuro que alinea la hoja abajo)
 */
const FormScreen = ({ children, style, contentStyle, dirty = false, sheet = false }) => {
  useDiscardGuard(dirty)
  const styles = useStyles(makeStyles)
  const keyboard = useKeyboard()
  const insets = useSafeAreaInsets()
  const outerRef = useRef(null) // marco completo (Android: para saber si el teclado lo tapa)
  const innerRef = useRef(null) // zona visible del formulario
  const scrollRef = useRef(null)
  const scrollY = useRef(0)
  const pending = useRef(null)
  const lastFocused = useRef(null)
  const timers = useRef([])
  const [overlap, setOverlap] = useState(0)
  const [footers, setFooters] = useState(0)
  const [footerBase, setFooterBase] = useState(null) // alto del pie sin su relleno inferior

  // Acotado: al cerrar el teclado, `open` pasa a false un instante antes de que safe-area vuelva a 24 dp (sin esto el
  // pie saltaba ~434 dp)
  const footerPad = keyboard.open ? 12 : navInsetOf(insets) + NAV_SPACE + 12
  const hasFooter = footers > 0
  const footerHeight = hasFooter ? (footerBase ?? 52 + FOOTER_TOP + 1) + footerPad : 0

  // Últimos valores para los temporizadores (que se crean antes de que cambien)
  const live = useRef({ keyboard, footerHeight, hasFooter, insetBottom: insets.bottom })
  useEffect(() => {
    live.current = { keyboard, footerHeight, hasFooter, insetBottom: insets.bottom }
  })

  // Inset inferior real del teléfono (barra de navegación), tomado con el teclado cerrado
  const navInset = useRef(0)
  useEffect(() => {
    if (!keyboard.open && insets.bottom <= NAV_INSET_MAX) navInset.current = insets.bottom
  }, [keyboard.open, insets.bottom])

  const schedule = useCallback((fn, ms) => {
    const id = setTimeout(fn, ms)
    timers.current.push(id)
  }, [])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // Android: cuánto del marco queda tapado por el teclado. El borde superior del teclado se toma de tres fuentes y se
  // usa la más alta en pantalla; cada una es exacta o se queda corta, nunca se pasa:
  //  1. screenY del evento  2. pantalla − alto del evento − barra de navegación  3. pantalla − inset inferior de
  //  safe-area cuando ese inset ya incluye el teclado (Expo Go en Android 15: es el valor exacto, 883 px en 1080x2400).
  // Si la ventana sí se encoge sola, el borde del marco sube y el resultado es 0.
  const measureOverlap = useCallback(() => {
    if (Platform.OS !== 'android') return
    const { keyboard: current, insetBottom } = live.current
    const outer = outerRef.current
    if (!current.open || !outer?.measure) {
      setOverlap(0)
      return
    }
    // OJO: `measureInWindow` en Android da coordenadas de la "ventana visible", que empieza DEBAJO de la barra de estado
    // (medido: y=66.7 dp para una vista que está en 115.4 dp de pantalla; 48.8 dp = barra de estado), mientras que el
    // teclado (screenY) y safe-area están en coordenadas de PANTALLA. Esa mezcla dejaba el pie 48 dp (127 px) detrás del
    // teclado. `measure` da pageY respecto a la raíz de React, que en edge-to-edge empieza en 0 = pantalla.
    outer.measure((x, y0, width, height, pageX, y) => {
      if (!height) return
      const screen = Dimensions.get('screen').height
      const tops = []
      if (typeof current.top === 'number' && current.top > 0) tops.push(current.top)
      if (current.height > 0) tops.push(screen - current.height - navInset.current)
      if (insetBottom > NAV_INSET_MAX) tops.push(screen - insetBottom)
      if (!tops.length) return
      const raw = y + height - Math.min(...tops)
      // Sin redondear (el motor de layout ajusta al pixel) y nunca más que el propio marco
      const next = raw >= MIN_OVERLAP ? Math.min(raw, height) : 0
      setOverlap((value) => (Math.abs(value - next) < 0.5 ? value : next))
    })
  }, [])

  // Zona visible del formulario en la ventana: entre el encabezado y el pie (o el teclado)
  const visibleArea = useCallback((callback) => {
    const inner = innerRef.current
    if (!inner?.measureInWindow) return
    const { keyboard: current, footerHeight: footer } = live.current
    inner.measureInWindow((ix, iy, iw, ih) => {
      if (!ih) return
      let bottom = iy + ih
      if (Platform.OS === 'ios' && current.open && current.top != null) bottom = Math.min(bottom, current.top)
      callback({ top: iy + GAP, bottom: bottom - footer - GAP })
    })
  }, [])

  // Desplaza el formulario lo justo para que `node` (o el campo enfocado) quede entre el encabezado y el pie
  const revealNow = useCallback(
    (node) => {
      const focused = TextInput.State?.currentlyFocusedInput?.() ?? null
      const target = node ?? focused
      const scroll = scrollRef.current
      if (!target?.measureInWindow || !scroll?.scrollTo) return
      lastFocused.current = focused
      visibleArea(({ top, bottom }) => {
        target.measureInWindow((tx, ty, tw, th) => {
          if (!th) return
          let delta = 0
          if (ty + th > bottom) delta = ty + th - bottom
          if (ty - delta < top) delta = ty - top
          if (Math.abs(delta) < 2) return
          scroll.scrollTo({ y: Math.max(0, scrollY.current + delta), animated: true })
        })
      })
    },
    [visibleArea],
  )

  // Errores: de todos los campos que avisaron casi a la vez, se lleva a la vista el que está más arriba
  const errorNodes = useRef([])
  const errorTimer = useRef(null)
  const reportError = useCallback(
    (node) => {
      errorNodes.current.push(node)
      if (errorTimer.current) return
      errorTimer.current = setTimeout(() => {
        errorTimer.current = null
        const nodes = errorNodes.current.filter((item) => item?.measureInWindow)
        errorNodes.current = []
        const scroll = scrollRef.current
        if (!nodes.length || !scroll?.scrollTo) return
        let pendingCount = nodes.length
        let first = null
        nodes.forEach((item) =>
          item.measureInWindow((x, y, width, height) => {
            if (height && (!first || y < first.y)) first = { y, height }
            pendingCount -= 1
            if (pendingCount > 0 || !first) return
            const found = first
            visibleArea(({ top, bottom }) => {
              if (found.y >= top && found.y + found.height <= bottom) return
              scroll.scrollTo({ y: Math.max(0, scrollY.current + found.y - top - GAP), animated: true })
            })
          }),
        )
      }, 80)
    },
    [visibleArea],
  )
  useEffect(() => () => clearTimeout(errorTimer.current), [])

  // Al abrir (o cambiar de alto) el teclado: medir si tapa la pantalla y mostrar el campo enfocado
  useEffect(() => {
    if (!keyboard.open) {
      pending.current = null
      return
    }
    schedule(() => revealNow(pending.current), 160)
    schedule(() => revealNow(pending.current), 460)
    // Tras apartar el espacio del teclado, otra vez (la zona visible ya quedó recortada)
    schedule(() => revealNow(pending.current), 650)
  }, [keyboard.open, keyboard.top, revealNow, schedule])

  // Se mide enseguida y otra vez cuando cambian el teclado o el inset de safe-area (que puede llegar después)
  useEffect(() => {
    if (!keyboard.open) return
    measureOverlap()
    schedule(measureOverlap, 150)
    schedule(measureOverlap, 450)
  }, [keyboard.open, keyboard.top, keyboard.height, insets.bottom, measureOverlap, schedule])

  // Un campo recibió el foco: si el teclado ya está abierto se muestra enseguida; si no, cuando abra
  const reveal = useCallback(
    (node) => {
      pending.current = node ?? null
      if (!live.current.keyboard.open) return
      schedule(() => revealNow(node), 90)
      schedule(() => revealNow(node), 380)
    },
    [revealNow, schedule],
  )

  // Tras tocar dentro del formulario: si el foco pasó a otro TextInput suelto (sin InputField), se muestra ese
  const revealFocused = useCallback(() => {
    if (!live.current.keyboard.open) return
    schedule(() => {
      const focused = TextInput.State?.currentlyFocusedInput?.() ?? null
      if (focused && focused !== lastFocused.current) revealNow(null)
    }, 320)
  }, [revealNow, schedule])

  const setScrollNode = useCallback((node) => {
    scrollRef.current = node
  }, [])
  const setScrollY = useCallback((y) => {
    scrollY.current = y
  }, [])

  // Campos de texto del formulario, para la tecla "Siguiente" (M-27): el siguiente es el que sigue en pantalla
  // (de arriba abajo y de izquierda a derecha), medido al momento, así sirve aunque haya campos condicionales
  const inputs = useRef(new Set())
  // Último campo del formulario (en pantalla): se calcula ANTES de que el usuario lo toque (al montar, al cambiar los
  // campos y al acomodarse la pantalla), porque Android no cambia la tecla del teclado si returnKeyType cambia con el
  // campo ya enfocado (antes el último mostraba "Siguiente", p. ej. "Mensaje" de Código en Configurar Tallas)
  const [lastNode, setLastNode] = useState(null)
  const lastTimer = useRef(null)
  const orderedRef = useRef(null)
  const recomputeLast = useCallback(() => {
    clearTimeout(lastTimer.current)
    lastTimer.current = setTimeout(() => {
      orderedRef.current?.().then((list) => setLastNode(list.length ? list[list.length - 1].node : null))
    }, 60)
  }, [])
  useEffect(() => () => clearTimeout(lastTimer.current), [])
  const registerInput = useCallback(
    (getNode) => {
      inputs.current.add(getNode)
      recomputeLast()
      return () => {
        inputs.current.delete(getNode)
        recomputeLast()
      }
    },
    [recomputeLast],
  )
  // Ordena los campos visibles por posición; resuelve [{ node, y, x }]
  const orderedInputs = useCallback(
    () =>
      new Promise((resolve) => {
        const nodes = [...inputs.current].map((get) => get()).filter((node) => node?.measureInWindow)
        if (!nodes.length) return resolve([])
        const found = []
        let count = nodes.length
        nodes.forEach((node) =>
          node.measureInWindow((x, y, width, height) => {
            if (height) found.push({ node, x, y })
            count -= 1
            if (count === 0) resolve(found.sort((a, b) => (Math.abs(a.y - b.y) > 4 ? a.y - b.y : a.x - b.x)))
          }),
        )
      }),
    [],
  )
  useEffect(() => {
    orderedRef.current = orderedInputs
  }, [orderedInputs])
  const focusNext = useCallback(
    async (current) => {
      const list = await orderedInputs()
      const index = list.findIndex((item) => item.node === current)
      const next = index >= 0 ? list[index + 1] : null
      if (next) next.node.focus?.()
      else current?.blur?.()
    },
    [orderedInputs],
  )
  const isLastInput = useCallback(
    async (current) => {
      const list = await orderedInputs()
      const index = list.findIndex((item) => item.node === current)
      return index >= 0 && index === list.length - 1
    },
    [orderedInputs],
  )

  const registerFooter = useCallback(() => {
    setFooters((count) => count + 1)
    return () => setFooters((count) => count - 1)
  }, [])

  const value = useMemo(
    () => ({ sheet, keyboardOpen: keyboard.open, footerPad, footerHeight, hasFooter, registerFooter, setFooterBase, setScrollNode, setScrollY, reveal, revealFocused, reportError, registerInput, focusNext, isLastInput, lastNode, recomputeLast }),
    [sheet, keyboard.open, footerPad, footerHeight, hasFooter, registerFooter, setScrollNode, setScrollY, reveal, revealFocused, reportError, registerInput, focusNext, isLastInput, lastNode, recomputeLast],
  )

  const content = (
    <View ref={innerRef} collapsable={false} style={[styles.fill, contentStyle]}>
      {children}
    </View>
  )

  return (
    <FormKeyboardContext.Provider value={value}>
      {Platform.OS === 'ios' ? (
        <KeyboardAvoidingView style={[styles.fill, style]} behavior="padding">
          {content}
        </KeyboardAvoidingView>
      ) : (
        <View
          ref={outerRef}
          collapsable={false}
          style={[styles.fill, style, keyboard.open && overlap ? { paddingBottom: overlap } : null]}
          onLayout={keyboard.open ? measureOverlap : undefined}
        >
          {content}
        </View>
      )}
    </FormKeyboardContext.Provider>
  )
}

/**
 * ScrollView del formulario: guarda el desplazamiento, deja el relleno inferior justo para el pie (o el menú) y no
 * cierra el teclado al desplazarse. Acepta las mismas props que ScrollView (`ref` incluido).
 */
export const FormScroll = ({ ref, contentContainerStyle, onScroll, onTouchEnd, children, ...rest }) => {
  const form = useFormKeyboard()
  const insets = useSafeAreaInsets()
  const setScrollNode = form?.setScrollNode
  const setScrollY = form?.setScrollY
  const setRef = useCallback(
    (node) => {
      setScrollNode?.(node)
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    },
    [ref, setScrollNode],
  )
  let bottom = null
  if (form && !form.sheet) bottom = form.hasFooter ? form.footerHeight + GAP : form.keyboardOpen ? GAP * 2 : navInsetOf(insets) + NAV_SPACE + GAP * 2
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="none"
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      {...rest}
      ref={setRef}
      contentContainerStyle={[contentContainerStyle, bottom !== null ? { paddingBottom: bottom } : null]}
      onScroll={(event) => {
        setScrollY?.(event.nativeEvent.contentOffset.y)
        if (typeof onScroll === 'function') onScroll(event)
      }}
      onTouchEnd={(event) => {
        form?.revealFocused()
        onTouchEnd?.(event)
      }}
    >
      {children}
    </ScrollView>
  )
}

/** Pie fijo con el botón principal. Arriba del menú con el teclado cerrado; pegado al teclado con el teclado abierto. */
export const FormFooter = ({ children, style }) => {
  const styles = useStyles(makeStyles)
  const form = useFormKeyboard()
  const insets = useSafeAreaInsets()
  const register = form?.registerFooter
  useEffect(() => register?.(), [register])
  const pad = form ? form.footerPad : navInsetOf(insets) + NAV_SPACE + 12
  const setBase = form?.setFooterBase
  return (
    <View style={[styles.footer, style, { paddingBottom: pad }]} onLayout={(event) => setBase?.(Math.round(event.nativeEvent.layout.height - pad))}>
      {children}
    </View>
  )
}

export default FormScreen
