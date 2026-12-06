import { useLocalSearchParams } from 'expo-router'
import { CRUDS } from '../../../crud/cruds'
import CrudForm from '../../../crud/CrudForm'
import NotAvailable from '../../../components/NotAvailable'
import { useRouteParams } from '../../../navigation/params'

// El id llega por memoria (ver navigation/params.js), no por la ruta. Dentro de un padre, su campo no se muestra.
const ResourceEdit = () => {
  const { crud } = useLocalSearchParams()
  const params = useRouteParams(['id'])
  const config = CRUDS[crud]
  if (!config) return <NotAvailable />
  const locked = config.parent && params[config.parent.param] ? [config.parent.key] : []
  return <CrudForm config={config} id={params.id} locked={locked} context={params} />
}

export default ResourceEdit
