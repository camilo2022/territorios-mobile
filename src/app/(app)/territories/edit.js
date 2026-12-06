import SubterritoryForm from '../../../components/SubterritoryForm'
import { useRouteParams } from '../../../navigation/params'

const TerritoryEdit = () => {
  const { id } = useRouteParams(['id'])
  return <SubterritoryForm id={id} />
}

export default TerritoryEdit
