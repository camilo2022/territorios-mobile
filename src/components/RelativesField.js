import { Pressable, Text, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import useRemoteOptions from '../hooks/useRemoteOptions'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { radius } from '../theme/layout'
import Button from './Button'
import { FieldLabel, SelectField } from './forms'

/**
 * Familiares de una persona: una fila por familiar con la persona (de /people/options) y su parentesco (catálogo
 * kinships). El valor es [{ person_id, kinship_id }]; el cabeza de familia relaciona a los demás.
 */
const makeStyles = (t) => ({
  group: { marginBottom: 16 },
  row: { backgroundColor: t.surfaceAlt, borderRadius: radius.input, padding: 12, marginTop: 8, borderWidth: 1, borderColor: t.border },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  title: { fontFamily: font.montserratBold, fontSize: 13, color: t.textEmphasis },
  empty: { fontFamily: font.inter, fontSize: 13, color: t.textMuted, marginTop: 6, marginBottom: 6 },
  error: { fontFamily: font.inter, fontSize: 12, color: t.danger, marginTop: 4 },
})

const RelativesField = ({ icon = 'users', label = 'Familiares', value = [], onChange, errors, exclude }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const people = useRemoteOptions({ url: '/people/options', paged: false, label: (person) => person.full_name })
  const kinships = useRemoteOptions({ url: '/kinships/all', listKey: 'kinships', params: { per_page: 200, column: 'name', dir: 'asc' }, label: (item) => item.name })
  const list = Array.isArray(errors) ? errors : errors ? [errors] : []
  const patch = (index, change) => onChange(value.map((item, position) => (position === index ? { ...item, ...change } : item)))
  const used = value.map((item) => item.person_id)

  return (
    <View style={styles.group}>
      <FieldLabel icon={icon} label={label} />
      {value.length === 0 ? <Text style={styles.empty}>Sin familiares agregados.</Text> : null}
      {value.map((item, index) => (
        <View key={index} style={styles.row}>
          <View style={styles.head}>
            <Text style={styles.title}>Familiar {index + 1}</Text>
            <Pressable onPress={() => onChange(value.filter((_, position) => position !== index))} accessibilityLabel="Quitar familiar" hitSlop={8}>
              <Feather name="trash-2" size={18} color={theme.danger} />
            </Pressable>
          </View>
          <SelectField
            label="Persona"
            icon="user"
            required
            value={item.person_id}
            options={people.options.filter((option) => option.value !== exclude && (option.value === item.person_id || !used.includes(option.value)))}
            onChange={(next) => patch(index, { person_id: next })}
          />
          <SelectField label="Parentesco" icon="heart" clearable value={item.kinship_id} options={kinships.options} onChange={(next) => patch(index, { kinship_id: next })} />
        </View>
      ))}
      <View style={{ marginTop: 10 }}>
        <Button size="sm" variant="light" icon="plus" title="Agregar familiar" onPress={() => onChange([...value, { person_id: null, kinship_id: null }])} />
      </View>
      {list.map((message, index) => (
        <Text key={index} style={styles.error}>
          {message}
        </Text>
      ))}
    </View>
  )
}

export default RelativesField
