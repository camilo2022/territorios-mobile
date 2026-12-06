import { ScrollView, Text } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { radius } from '../theme/layout'
import PressableScale from './PressableScale'

/**
 * Fichas de filtro en una fila horizontal ("Todos", "Activos"…), el segmento de las apps de referencia: la activa
 * va rellena del azul de la marca y las demás con fondo suave. Cada opción puede traer `icon` (Feather) y `count`.
 *
 * @param {Array<{ value: any, label: string, icon?: string, count?: number }>} options
 */
const makeStyles = (t) => ({
  row: { gap: 8, paddingVertical: 2, paddingRight: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    height: 38,
    borderRadius: radius.chip,
    backgroundColor: t.surface,
    borderWidth: 1,
    borderColor: t.border,
  },
  active: { backgroundColor: t.blue, borderColor: t.blue },
  text: { fontFamily: font.poppinsSemi, fontSize: 13, color: t.gray600 },
  textActive: { color: t.onBrand },
  count: { fontFamily: font.poppinsSemi, fontSize: 11, color: t.gray500, backgroundColor: t.tertiaryBg, borderRadius: radius.chip, paddingHorizontal: 7, paddingVertical: 1, overflow: 'hidden' },
  countActive: { color: t.onBrand, backgroundColor: t.onBrandSoft },
})

const FilterChips = ({ options, value, onChange }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {options.map((option) => {
        const active = option.value === value
        return (
          <PressableScale
            key={String(option.value)}
            scaleTo={0.94}
            style={[styles.chip, active && styles.active]}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            {option.icon ? <Feather name={option.icon} size={14} color={active ? theme.onBrand : theme.gray500} /> : null}
            <Text style={[styles.text, active && styles.textActive]}>{option.label}</Text>
            {option.count !== undefined && option.count !== null ? (
              <Text style={[styles.count, active && styles.countActive]}>{option.count}</Text>
            ) : null}
          </PressableScale>
        )
      })}
    </ScrollView>
  )
}

export default FilterChips
