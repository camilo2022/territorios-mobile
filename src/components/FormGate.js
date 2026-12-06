import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Text, View } from 'react-native'
import Spinner from './Spinner'
import { useStyles } from '../theme/ThemeContext'
import { font } from '../theme/fonts'

const GateContext = createContext(null)

const makeStyles = (t) => ({
  loading: { alignItems: 'center', paddingVertical: 48, gap: 12 },
  loadingText: { fontFamily: font.montserratBold, fontSize: 12, letterSpacing: 1.5, color: t.gray500 },
})

/**
 * Registra una carga pendiente en el `FormGate` que envuelve al formulario: mientras `pending` sea true el formulario
 * sigue tapado por la pantalla de carga. Sin `FormGate` alrededor no hace nada. `useOptions` lo usa solo, así que
 * cualquier select que cargue opciones de la API cuenta; el formulario lo usa para su propio registro (`loading`).
 */
export const useGateTask = (pending) => {
  const gate = useContext(GateContext)
  useEffect(() => {
    if (!gate || !pending) return
    gate.begin()
    return () => gate.end()
  }, [gate, pending])
}

/**
 * Envuelve un formulario para que no se muestre hasta tener TODA la información que necesita (el registro al editar y
 * las opciones de todos sus selects). El formulario se monta oculto para que sus cargas arranquen de inmediato; cuando
 * terminan todas aparece completo. Una vez listo no vuelve a taparse (una carga posterior, como las opciones que
 * dependen de otro campo, se ve dentro del propio campo).
 */
const FormGate = ({ children }) => {
  const styles = useStyles(makeStyles)
  const [ready, setReady] = useState(false)
  const count = useRef(0)
  const gate = useMemo(
    () => ({
      begin: () => {
        count.current += 1
      },
      end: () => {
        count.current -= 1
        // Se revisa después de que terminen los efectos de este mismo cambio: lo que se monta justo al terminar una carga
        // (los selects que aparecen cuando llega el registro) alcanza a registrar la suya antes
        Promise.resolve().then(() => {
          if (count.current <= 0) setReady(true)
        })
      },
    }),
    [],
  )

  // Los efectos de los hijos corren antes que este: si ninguno registró una carga, ya está todo listo
  useEffect(() => {
    if (count.current === 0) setReady(true)
  }, [])

  return (
    <GateContext.Provider value={gate}>
      {ready ? null : (
        <View style={styles.loading}>
          <Spinner screen>
            <Text style={styles.loadingText}>CARGANDO DATOS...</Text>
          </Spinner>
        </View>
      )}
      <View style={ready ? { flex: 1 } : { display: 'none' }}>{children}</View>
    </GateContext.Provider>
  )
}

export default FormGate
