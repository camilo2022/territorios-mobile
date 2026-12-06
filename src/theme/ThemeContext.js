import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { StyleSheet, useColorScheme } from 'react-native'
import { getItem, setItem } from '../utils/storage'
import { dark, light } from './palette'

/**
 * Modo de color: 'light', 'dark' o 'auto' (sigue al sistema), como el selector de tema de la web.
 * La preferencia se guarda en el celular.
 */
const KEY = 'territorios_theme_mode'
const ThemeContext = createContext(null)

export const ThemeProvider = ({ children }) => {
  const system = useColorScheme()
  const [mode, setModeState] = useState('auto')

  useEffect(() => {
    getItem(KEY)
      .then((saved) => {
        if (['light', 'dark', 'auto'].includes(saved)) setModeState(saved)
      })
      .catch(() => {})
  }, [])

  const value = useMemo(() => {
    const setMode = (next) => {
      setModeState(next)
      setItem(KEY, next).catch(() => {})
    }
    const resolved = mode === 'auto' ? (system === 'dark' ? 'dark' : 'light') : mode
    return { theme: resolved === 'dark' ? dark : light, mode, setMode }
  }, [mode, system])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

/** Fuerza el tema claro en sus hijos (el login de la web no cambia con el modo oscuro). */
export const LightOnly = ({ children }) => {
  const value = useMemo(() => ({ theme: light, mode: 'light', setMode: () => {} }), [])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export const useTheme = () => useContext(ThemeContext)

/**
 * Estilos que dependen del tema: `const styles = useStyles(makeStyles)`, con `makeStyles = (t) => ({ ... })`
 * definida fuera del componente (así los estilos solo se recalculan cuando cambia el tema).
 */
export const useStyles = (factory) => {
  const { theme } = useTheme()
  return useMemo(() => StyleSheet.create(factory(theme)), [theme, factory])
}
