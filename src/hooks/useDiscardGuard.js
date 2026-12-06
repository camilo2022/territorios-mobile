import { useCallback, useEffect, useRef, useState } from 'react'
import { BackHandler, Platform } from 'react-native'
import { useFocusEffect, useNavigation, useRouter } from 'expo-router'
import { useConfirm } from '../context/ConfirmContext'

/**
 * true cuando `values` ya no es igual a como estaba al quedar listo el formulario (`ready`: al terminar de cargar el
 * registro al editar; de una vez al crear). Se compara el contenido, no la referencia.
 */
export const useDirty = (values, ready = true) => {
  const [base, setBase] = useState(null)
  const snapshot = JSON.stringify(values ?? null)
  // Se fija durante el render en que queda listo (patrón de React para derivar estado sin un efecto extra)
  if (ready && base === null) setBase(snapshot)
  return base !== null && base !== snapshot
}

/**
 * Registro global de formularios con datos sin guardar (el que está enfocado). El encabezado (flecha Volver) y el menú
 * inferior lo consultan ANTES de navegar con `confirmLeave()`, el botón Atrás de Android se intercepta con BackHandler y,
 * como respaldo, el evento `beforeRemove` de la navegación cubre cualquier otra salida.
 */
const guards = new Set()

/** Si hay un formulario enfocado con cambios, pregunta; resuelve true si se puede salir. */
export const confirmLeave = async () => {
  const guard = [...guards].reverse().find((item) => item.isDirty())
  if (!guard) return true
  return guard.ask()
}

/** Texto ÚNICO del aviso de descartar cambios (flecha, Atrás de Android, menú inferior y pantallas con usePreventRemove). */
export const DISCARD_QUESTION = {
  icon: 'warning',
  title: 'Descartar cambios',
  message: 'Tienes información sin guardar. Si sales ahora, se perderá.',
  question: '¿Deseas salir sin guardar?',
  confirmText: 'Sí, salir',
  cancelText: 'Seguir editando',
  danger: true,
}

/**
 * Mientras `dirty` sea true, salir de la pantalla (flecha Volver, botón Atrás de Android, menú inferior) pide
 * confirmación antes de descartar lo escrito (MOV-14 / MOV-28). Tras guardar con éxito el formulario deja de estar
 * "sucio" (está guardando) y sale sin preguntar.
 */
const useDiscardGuard = (dirty) => {
  const navigation = useNavigation()
  const router = useRouter()
  const confirm = useConfirm()
  const dirtyRef = useRef(dirty)
  const asking = useRef(null)
  useEffect(() => {
    dirtyRef.current = dirty
  })

  // Una sola pregunta a la vez; si se acepta, ya no vuelve a preguntar (la navegación que sigue pasa sin aviso)
  const ask = useCallback(() => {
    if (!asking.current) {
      asking.current = confirm(DISCARD_QUESTION).then((ok) => {
        asking.current = null
        if (ok) dirtyRef.current = false
        return ok
      })
    }
    return asking.current
  }, [confirm])

  // Registro global mientras la pantalla está enfocada + botón Atrás de Android
  useFocusEffect(
    useCallback(() => {
      const guard = { isDirty: () => !!dirtyRef.current, ask }
      guards.add(guard)
      const back =
        Platform.OS === 'android'
          ? BackHandler.addEventListener('hardwareBackPress', () => {
              if (!dirtyRef.current) return false
              ask().then((ok) => {
                if (ok) router.back()
              })
              return true
            })
          : null
      return () => {
        guards.delete(guard)
        back?.remove()
      }
    }, [ask, router]),
  )

  // Respaldo: cualquier otra forma de cerrar la pantalla
  useEffect(() => {
    if (!navigation?.addListener) return undefined
    return navigation.addListener('beforeRemove', (event) => {
      if (!dirtyRef.current) return
      event.preventDefault()
      ask().then((ok) => {
        if (ok) navigation.dispatch(event.data.action)
      })
    })
  }, [navigation, ask])
}

export default useDiscardGuard
