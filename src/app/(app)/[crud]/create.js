import { useLocalSearchParams } from 'expo-router'
import { CRUDS } from '../../../crud/cruds'
import CrudForm from '../../../crud/CrudForm'
import NotAvailable from '../../../components/NotAvailable'
import { useRouteParams } from '../../../navigation/params'

/**
 * Crear un registro. Si la lista venía filtrada por su padre (p. ej. departamentos de un país), llega el id del padre:
 * se prellena y su campo no se muestra (`config.parent.initial(params)` arma el valor cuando no es un simple id).
 */
const ResourceCreate = () => {
  const { crud } = useLocalSearchParams()
  const params = useRouteParams()
  const config = CRUDS[crud]
  if (!config) return <NotAvailable />
  // Valores que llegan desde otra pantalla (p. ej. neighborhood_id desde el detalle de un barrio)
  const initial = Object.fromEntries((config.prefill ?? []).filter((key) => params[key]).map((key) => [key, Number(params[key])]))
  const parent = config.parent
  const locked = []
  if (parent && params[parent.param]) {
    Object.assign(initial, parent.initial ? parent.initial(params) : { [parent.key]: Number(params[parent.param]) })
    locked.push(parent.key)
  }
  return <CrudForm config={config} initial={initial} locked={locked} context={params} />
}

export default ResourceCreate
