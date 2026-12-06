import { useEffect, useState } from 'react'
import { Dimensions, Keyboard, Platform } from 'react-native'

const CLOSED = { open: false, top: null, height: 0 }

/**
 * Estado del teclado del teléfono: `open`, `top` (borde superior del teclado en coordenadas de pantalla) y `height`.
 * En iOS se usan los eventos "Will" (llegan antes de la animación) y en Android los "Did" (los únicos que existen).
 * En la web no hay teclado del sistema: siempre cerrado.
 */
const useKeyboard = () => {
  const [state, setState] = useState(CLOSED)
  useEffect(() => {
    if (Platform.OS === 'web') return undefined
    const ios = Platform.OS === 'ios'
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (event) => {
      const height = event?.endCoordinates?.height ?? 0
      // Borde superior del teclado: el que informa el sistema o, si es menor, alto de pantalla − alto del teclado
      // (en edge-to-edge el teclado llega hasta abajo de la pantalla); se usa el más alto de los dos para no quedar corto
      const reported = event?.endCoordinates?.screenY
      const fromHeight = height > 0 ? Dimensions.get('screen').height - height : null
      const candidates = [reported, fromHeight].filter((value) => typeof value === 'number' && value > 0)
      const top = candidates.length ? Math.min(...candidates) : null
      setState((current) => (current.open && current.top === top && current.height === height ? current : { open: true, top, height }))
    })
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setState(CLOSED))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])
  return state
}

export default useKeyboard
