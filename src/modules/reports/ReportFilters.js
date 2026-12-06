import { Text, View } from 'react-native'
import { useStyles } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import FilterChips from '../../components/FilterChips'
import MultiSelectField from '../../components/MultiSelectField'
import { DateField, FieldLabel, InputField, SelectField } from '../../components/forms'
import { filterList, isSingleSelect } from './reportUtils'

/**
 * Filtros del reporte, con los obligatorios arriba:
 *  - select: una opción si es obligatorio (Select, p. ej. el territorio del historial) o varias (MultiSelect)
 *  - date_range: "desde / hasta"
 *  - boolean: Todos · Sí · No
 *  - number / months_without: número (meses sin trabajar arranca en su `default`)
 *
 * @param {Object} state - Lo que devuelve useReport()
 * @param {Object} [errors] - Errores por filtro (el obligatorio que falta)
 */
const makeStyles = (t) => ({
  dates: { flexDirection: 'row', gap: 10 },
  dateItem: { flex: 1 },
  group: { marginBottom: 16 },
  empty: { fontFamily: font.inter, fontSize: 13, color: t.textMuted },
})

const BOOLEAN_OPTIONS = [
  { value: null, label: 'Todos' },
  { value: true, label: 'Sí' },
  { value: false, label: 'No' },
]

const ReportFilters = ({ state, errors = {} }) => {
  const styles = useStyles(makeStyles)
  const list = filterList(state.report)

  if (list.length === 0) return <Text style={styles.empty}>Este reporte no tiene filtros.</Text>

  return (
    <View>
      {list.map((filter) => {
        const value = state.filters[filter.key]
        const change = (next) => state.changeFilter(filter.key, next)
        const error = errors[filter.key]

        if (filter.type === 'date_range') {
          return (
            <View key={filter.key} style={styles.dates}>
              <View style={styles.dateItem}>
                <DateField label={`${filter.label}: desde`} required={filter.required} value={value?.from || ''} onChange={(date) => change({ ...value, from: date })} errors={error} />
              </View>
              <View style={styles.dateItem}>
                <DateField label="Hasta" value={value?.to || ''} onChange={(date) => change({ ...value, to: date })} />
              </View>
            </View>
          )
        }

        if (filter.type === 'boolean') {
          return (
            <View key={filter.key} style={styles.group}>
              <FieldLabel icon="toggle-left" label={filter.label} required={filter.required} />
              <FilterChips options={BOOLEAN_OPTIONS} value={value === true || value === false ? value : null} onChange={change} />
            </View>
          )
        }

        if (filter.type === 'number' || filter.type === 'months_without') {
          return (
            <InputField
              key={filter.key}
              icon={filter.type === 'months_without' ? 'clock' : 'hash'}
              label={filter.label}
              required={filter.required}
              value={value === undefined || value === null ? '' : String(value)}
              onChangeText={(text) => change(text.replace(/[^0-9.,]/g, ''))}
              keyboardType="numeric"
              placeholder={filter.type === 'months_without' ? 'Número de meses' : 'Número'}
              errors={error}
            />
          )
        }

        if (filter.type === 'select') {
          const options = state.options[filter.key] ?? []
          return isSingleSelect(filter) ? (
            <SelectField
              key={filter.key}
              icon="list"
              label={filter.label}
              required={filter.required}
              value={value ?? null}
              options={options}
              onChange={change}
              placeholder={`Escoge ${String(filter.label).toLowerCase()}...`}
              clearable={!filter.required}
              errors={error}
            />
          ) : (
            <MultiSelectField
              key={filter.key}
              icon="list"
              label={filter.label}
              required={filter.required}
              value={Array.isArray(value) ? value : []}
              options={options}
              onChange={change}
              errors={error}
            />
          )
        }

        return null
      })}
    </View>
  )
}

export default ReportFilters
