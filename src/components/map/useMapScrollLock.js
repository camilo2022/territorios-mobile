import { useCallback, useMemo, useState } from 'react'

/**
 * Para un mapa que va DENTRO de un ScrollView: mientras el dedo está sobre el mapa se apaga el desplazamiento de la
 * pantalla, así el ScrollView no se "roba" el arrastre y el mapa se puede mover y acercar con los dedos.
 *
 *   const lock = useMapScrollLock()
 *   <ScrollView scrollEnabled={lock.scrollEnabled}> … <GeoMap onTouchChange={lock.onTouchChange} /> … </ScrollView>
 */
const useMapScrollLock = () => {
  const [touching, setTouching] = useState(false)
  const onTouchChange = useCallback((active) => setTouching(!!active), [])
  return useMemo(() => ({ scrollEnabled: !touching, onTouchChange }), [touching, onTouchChange])
}

export default useMapScrollLock
