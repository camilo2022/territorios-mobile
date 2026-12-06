import SubterritoryForm from '../../../components/SubterritoryForm'
import { useRouteParams } from '../../../navigation/params'

const TerritoryCreate = () => {
  const { congregation_id: congregationId } = useRouteParams()
  return <SubterritoryForm congregationId={congregationId} />
}

export default TerritoryCreate
