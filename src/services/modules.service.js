import { createCrudService } from './crud.service'

export const ModulesService = createCrudService('/navegation/modules')
export const SubmodulesService = createCrudService('/navegation/submodules')
export default ModulesService
