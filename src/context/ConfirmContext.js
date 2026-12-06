import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { Modal, Text, View } from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import Button from '../components/Button'

/**
 * Ventana de confirmación, como las de sweetalert2 de la web.
 *
 * const confirm = useConfirm()
 * const ok = await confirm({
 *   icon: 'warning' | 'question',
 *   title: 'Desactivar Banco',
 *   message: 'Estás a punto de desactivar el banco', emphasis: 'BANCOLOMBIA', // el nombre va en negrita
 *   question: '¿Deseas continuar?',
 *   confirmText: 'Sí, desactivar', cancelText: 'No, cancelar', danger: true,
 * })
 *
 * Con `reverseButtons` de la web: "Cancelar" a la izquierda y "Confirmar" a la derecha.
 */
const ConfirmContext = createContext(null)

const ICONS = {
  warning: { name: 'alert', token: 'warningIcon' },
  question: { name: 'help', token: 'info' },
}

const makeStyles = (t) => ({
  backdrop: { flex: 1, backgroundColor: t.overlay, alignItems: 'center', justifyContent: 'center', padding: 24 },
  popup: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: t.surface,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: t.shadowColor,
    shadowOpacity: 0.2,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 16,
  },
  icon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: { fontFamily: font.montserratBold, fontSize: 21, color: t.gray800, textAlign: 'center', marginBottom: 10 },
  body: { fontFamily: font.inter, fontSize: 15, lineHeight: 24, color: t.gray600, textAlign: 'center' },
  emphasis: { fontFamily: font.interSemi, color: t.gray900 },
  question: { fontFamily: font.interSemi, fontSize: 15, color: t.gray900, textAlign: 'center', marginTop: 8 },
  buttons: { flexDirection: 'row', gap: 12, marginTop: 22, width: '100%' },
  button: { flex: 1 },
})

export const ConfirmProvider = ({ children }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const [options, setOptions] = useState(null)
  const resolver = useRef(null)

  const confirm = useCallback(
    (config) =>
      new Promise((resolve) => {
        resolver.current = resolve
        setOptions(config)
      }),
    [],
  )

  const finish = (result) => {
    resolver.current?.(result)
    resolver.current = null
    setOptions(null)
  }

  const value = useMemo(() => confirm, [confirm])
  const icon = ICONS[options?.icon] ?? ICONS.question

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <Modal visible={!!options} transparent animationType="fade" onRequestClose={() => finish(false)}>
        <View style={styles.backdrop}>
          <View style={styles.popup}>
            <View style={[styles.icon, { borderColor: theme[icon.token] }]}>
              <Ionicons name={icon.name} size={40} color={theme[icon.token]} />
            </View>
            <Text style={styles.title}>{options?.title}</Text>
            {options?.message ? (
              <Text style={styles.body}>
                {options.message}
                {options.emphasis ? <Text style={styles.emphasis}> {options.emphasis}</Text> : null}
                {options.emphasis ? '.' : null}
              </Text>
            ) : null}
            {options?.question ? <Text style={styles.question}>{options.question}</Text> : null}
            {/* Siempre en fila, mitad y mitad: secundario a la izquierda y principal/destructivo a la derecha. Los textos largos
                ("Seguir editando") se ajustan a una línea dentro del botón (Button `fit`). */}
            <View style={styles.buttons}>
              <Button
                title={options?.cancelText ?? 'Cancelar'}
                variant="light"
                style={styles.button}
                fit
                onPress={() => finish(false)}
              />
              <Button
                title={options?.confirmText ?? 'Aceptar'}
                variant={options?.danger ? 'danger' : options?.success ? 'success' : 'primary'}
                style={styles.button}
                fit
                onPress={() => finish(true)}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ConfirmContext.Provider>
  )
}

export const useConfirm = () => useContext(ConfirmContext)
