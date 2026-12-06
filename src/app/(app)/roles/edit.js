import RoleMatrix from '../../../components/RoleMatrix'
import { useRouteParams } from '../../../navigation/params'

const RoleEdit = () => {
  const { id } = useRouteParams(['id'])
  return <RoleMatrix id={id} />
}

export default RoleEdit
