import { useLocalSearchParams } from 'expo-router'
import { CRUDS } from '../../../crud/cruds'
import CrudList from '../../../crud/CrudList'
import NotAvailable from '../../../components/NotAvailable'
import { useRouteParams } from '../../../navigation/params'

// Listado de cualquier catálogo definido en crud/cruds.js (la ruta es el `url` del menú: /countries, /neighborhoods…).
// Los parámetros (p. ej. { country_id, country_name } al bajar desde un país) filtran la lista por su padre.
const Resource = () => {
  const { crud } = useLocalSearchParams()
  const params = useRouteParams()
  const config = CRUDS[crud]
  return config ? <CrudList config={config} params={params} /> : <NotAvailable />
}

export default Resource
