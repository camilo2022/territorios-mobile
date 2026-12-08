import CountriesService from '../services/countries.service'
import DepartmentsService from '../services/departments.service'
import CitiesService from '../services/cities.service'
import NeighborhoodsService from '../services/neighborhoods.service'
import BlocksService from '../services/blocks.service'
import CongregationsService from '../services/congregations.service'
import UsersService from '../services/users.service'
import RolesService from '../services/roles.service'
import PermissionsService from '../services/permissions.service'
import PeopleService from '../services/people.service'
import GroupsService from '../services/groups.service'
import KingdomHallsService from '../services/kingdom_halls.service'
import GendersService from '../services/genders.service'
import MaritalStatusesService from '../services/marital_statuses.service'
import KinshipsService from '../services/kinships.service'
import RanksService from '../services/ranks.service'
import AssignmentsService from '../services/assignments.service'
import PersonTypesService from '../services/person_types.service'
import DocumentTypesService from '../services/document_types.service'

/**
 * Configuración de los catálogos que comparten el mismo CRUD (CrudList + CrudForm).
 * La clave es el primer tramo de la ruta (`/countries`, `/neighborhoods`…), igual que el `url` del menú del backend.
 *
 *  service        servicio con all/find/store/update/remove/restore
 *  perm           prefijo de los permisos ('countries.' → countries.store, countries.update, countries.audit…)
 *  fields         campos del formulario: { key, label, type, icon, required, placeholder, options, hidden }
 *                 type: text | textarea | number | decimal | select | multiselect | switch | date | color | city |
 *                       polygon | info | location (guarda latitude y longitude)
 *                 options: (values) => { url, params, label, paged } | null (null = todavía no se puede elegir)
 *                 required: bool | (auth) => bool;  hidden: (auth, { editing }) => bool
 *  row            (item) => { title, subtitle, badges: [{ label, tone }], inactive, located } para la tarjeta
 *  parent         { key, param, trail(params), initial?(params) }: lista anidada (filtra y prellena el padre)
 *  children       { label, path, params(row), perm }: acción para bajar al nivel siguiente
 *  viewPath       pantalla de detalle (recibe { id })
 *  sorts          [{ column, label }] opciones del botón de orden
 *  auditPath      ruta del API para el historial si no es `path` (p. ej. /authorization/permissions)
 */
const SORT_NAME = [
  { column: 'name', label: 'Nombre' },
  { column: 'created_at', label: 'Fecha de creación' },
]

const plural = (count, one, many) => `${count ?? 0} ${Number(count) === 1 ? one : many}`
const place = (...parts) => parts.filter(Boolean).join(' · ')

const PERSON_OPTIONS = { url: '/people/options', paged: false, label: (person) => person.full_name }
const CONGREGATION_OPTIONS = { url: '/congregations/all', listKey: 'congregations', params: { per_page: 500, column: 'name', dir: 'asc' }, label: (c) => c.name }
const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'].map((label, value) => ({ label, value }))
const weekday = (day, time) => (day != null && time ? `${WEEKDAYS[day]?.label ?? ''} ${String(time).slice(0, 5)}` : null)
const catalogOptions = (name, extra = {}) => () => ({ url: `/${name}/all`, listKey: name, params: { per_page: 500, column: 'name', dir: 'asc', ...extra }, label: (item) => item.name })
// Congregación al crear: obligatoria para la administración global; quien tiene varias escoge cuál (vacío = la activa)
const congregationField = {
  key: 'congregation_id',
  label: 'Congregación',
  type: 'select',
  icon: 'home',
  required: (auth) => auth.isGlobal,
  clearable: true,
  // Al editar no se muestra, pero se reenvía la del registro (la validación la exige a la administración global)
  keepOnEdit: true,
  hidden: (auth, { editing }) => editing || (!auth.isGlobal && (auth.congregations ?? []).length <= 1),
  options: () => CONGREGATION_OPTIONS,
}

export const CRUDS = {
  users: {
    key: 'users',
    service: UsersService,
    perm: 'users.',
    path: '/users',
    title: 'Usuarios',
    singular: 'Usuario',
    icon: 'users',
    initial: { column: 'username', dir: 'asc' },
    sorts: [{ column: 'username', label: 'Usuario' }, { column: 'created_at', label: 'Fecha de creación' }],
    searchPlaceholder: 'Buscar usuario...',
    fields: [
      { key: 'person_id', label: 'Persona', type: 'select', icon: 'user', required: true, options: () => PERSON_OPTIONS },
      { key: 'username', label: 'Usuario', type: 'text', icon: 'at-sign', required: true, maxLength: 50, placeholder: 'juan_perez' },
      { key: 'password', label: 'Contraseña', type: 'password', icon: 'lock', requiredOnCreate: true, maxLength: 100 },
      {
        key: 'congregation_ids',
        label: 'Congregaciones',
        type: 'multiselect',
        icon: 'home',
        // Quien tiene congregaciones debe escoger al menos una; la administración global puede dejarlo vacío (= global)
        required: (auth) => !auth.isGlobal,
        placeholder: 'Sin congregaciones = administración global',
        valueFrom: (record) => (record.congregations ?? []).map((congregation) => congregation.id),
        options: () => ({ url: '/congregations/all', listKey: 'congregations', params: { per_page: 500, column: 'name', dir: 'asc' }, label: (c) => c.name }),
      },
      { key: 'active', label: 'Usuario activo (puede iniciar sesión)', type: 'switch', icon: 'check-circle', default: true },
      {
        key: 'role_ids',
        label: 'Roles',
        type: 'multiselect',
        icon: 'shield',
        valueFrom: (record) => (record.roles ?? []).map((role) => role.id),
        options: () => ({ url: '/authorization/roles/all', listKey: 'roles', params: { per_page: 200, column: 'title', dir: 'asc' }, label: (role) => role.title ?? role.name }),
      },
      {
        key: 'permission_ids',
        label: 'Permisos directos (además de los del rol)',
        type: 'multiselect',
        icon: 'key',
        valueFrom: (record) => (record.permissions ?? []).map((permission) => permission.id),
        options: () => ({ url: '/authorization/permissions/all', listKey: 'permissions', params: { per_page: 1000, column: 'name', dir: 'asc' }, label: (permission) => `${permission.title} (${permission.name})` }),
      },
    ],
    row: (item) => ({
      title: item.person?.full_name ?? item.name ?? item.username,
      subtitle: place(
        item.username ? `@${item.username}` : null,
        (item.congregations ?? []).length ? item.congregations.map((c) => c.name).join(', ') : item.id ? 'Administración global' : null,
        (item.roles ?? []).length ? item.roles.map((role) => role.title ?? role.name).join(', ') : null,
      ),
      inactive: item.active === false || item.active === 0,
      inactiveLabel: 'Desactivado',
    }),
  },
  permissions: {
    key: 'permissions',
    service: PermissionsService,
    perm: 'authorization.permissions.',
    path: '/permissions',
    auditPath: '/authorization/permissions',
    title: 'Permisos',
    singular: 'Permiso',
    icon: 'lock',
    initial: { column: 'name', dir: 'asc' },
    noTrash: true,
    fields: [
      { key: 'name', label: 'Nombre técnico (recurso.accion)', type: 'text', icon: 'key', required: true, readOnly: true, maxLength: 100 },
      { key: 'title', label: 'Título', type: 'text', icon: 'type', required: true, maxLength: 150 },
      { key: 'description', label: 'Descripción', type: 'textarea', icon: 'align-left', maxLength: 255 },
    ],
    row: (item) => ({ title: item.title, subtitle: item.name }),
  },
  roles: {
    key: 'roles',
    service: RolesService,
    perm: 'authorization.roles.',
    path: '/roles',
    auditPath: '/authorization/roles',
    title: 'Roles',
    singular: 'Rol',
    icon: 'shield',
    initial: { column: 'title', dir: 'asc' },
    noTrash: true,
    row: (item) => ({ title: item.title ?? item.name, subtitle: `${item.name} · ${(item.permissions ?? []).length} permisos` }),
  },
  countries: {
    key: 'countries',
    service: CountriesService,
    perm: 'countries.',
    path: '/countries',
    title: 'Países',
    singular: 'País',
    icon: 'globe',
    initial: { column: 'name', dir: 'asc' },
    sorts: [...SORT_NAME, { column: 'iso2', label: 'Código' }],
    searchPlaceholder: 'Buscar país o código...',
    children: { label: 'Gestionar departamentos', icon: 'map', path: '/departments', perm: 'departments.all', params: (row) => ({ country_id: row.id, country_name: row.name }) },
    fields: [
      { key: 'name', label: 'Nombre', type: 'text', icon: 'type', required: true, maxLength: 100, placeholder: 'Colombia' },
      { key: 'iso2', label: 'Código ISO (2 letras)', type: 'text', icon: 'flag', maxLength: 2, placeholder: 'CO' },
    ],
    row: (item) => ({
      title: item.name,
      flag: item.emoji,
      subtitle: [item.iso2 ? String(item.iso2).toUpperCase() : null, item.phone_code ? `+${item.phone_code}` : null, item.currency].filter(Boolean).join(' · ') || null,
      badges: item.departments_count != null ? [{ label: plural(item.departments_count, 'departamento', 'departamentos') }] : [],
    }),
  },
  departments: {
    key: 'departments',
    service: DepartmentsService,
    perm: 'departments.',
    path: '/departments',
    title: 'Departamentos',
    singular: 'Departamento',
    icon: 'map',
    initial: { column: 'name', dir: 'asc' },
    sorts: SORT_NAME,
    parent: { key: 'country_id', param: 'country_id', trail: (params) => [params.country_name] },
    children: {
      label: 'Gestionar ciudades',
      icon: 'map-pin',
      path: '/cities',
      perm: 'cities.all',
      params: (row) => ({ department_id: row.id, department_name: row.name, country_name: row.country?.name }),
    },
    fields: [
      { key: 'country_id', label: 'País', type: 'select', icon: 'globe', required: true, options: () => ({ url: '/geo/countries', paged: false, label: (c) => c.name }) },
      { key: 'name', label: 'Nombre', type: 'text', icon: 'type', required: true, maxLength: 100, placeholder: 'Norte de Santander' },
    ],
    row: (item) => ({
      title: item.name,
      subtitle: item.country?.name,
      badges: item.cities_count != null ? [{ label: plural(item.cities_count, 'ciudad', 'ciudades') }] : [],
    }),
  },
  cities: {
    key: 'cities',
    service: CitiesService,
    perm: 'cities.',
    path: '/cities',
    title: 'Ciudades',
    singular: 'Ciudad',
    icon: 'map-pin',
    initial: { column: 'name', dir: 'asc' },
    sorts: SORT_NAME,
    parent: { key: 'department_id', param: 'department_id', trail: (params) => [params.country_name, params.department_name] },
    children: {
      label: 'Gestionar barrios',
      icon: 'home',
      path: '/neighborhoods',
      perm: 'neighborhoods.all',
      params: (row) => ({
        city_id: row.id,
        city_name: row.name,
        department_name: row.department?.name,
        country_name: row.department?.country?.name,
        city_lat: row.latitude ?? undefined,
        city_lng: row.longitude ?? undefined,
      }),
    },
    fields: [
      {
        key: 'department_id',
        label: 'Departamento',
        type: 'select',
        icon: 'map',
        required: true,
        options: () => ({ url: '/geo/departments', paged: false, label: (d) => place(d.name, d.country?.name) }),
      },
      { key: 'name', label: 'Nombre', type: 'text', icon: 'type', required: true, maxLength: 100, placeholder: 'Cúcuta' },
      { key: 'latitude', label: 'Latitud (opcional)', type: 'decimal', icon: 'navigation', placeholder: '7.8939' },
      { key: 'longitude', label: 'Longitud (opcional)', type: 'decimal', icon: 'navigation', placeholder: '-72.5078' },
    ],
    row: (item) => ({
      title: item.name,
      subtitle: place(item.department?.name, item.department?.country?.name),
      located: item.latitude != null,
      badges: item.neighborhoods_count != null ? [{ label: plural(item.neighborhoods_count, 'barrio', 'barrios') }] : [],
    }),
  },
  neighborhoods: {
    key: 'neighborhoods',
    service: NeighborhoodsService,
    perm: 'neighborhoods.',
    path: '/neighborhoods',
    viewPath: '/neighborhoods/view',
    viewLabel: 'Ver mapa y manzanas',
    title: 'Barrios',
    singular: 'Barrio',
    icon: 'home',
    initial: { column: 'name', dir: 'asc' },
    sorts: SORT_NAME,
    findParams: { with_geometry: 1 },
    parent: {
      key: 'city_id',
      param: 'city_id',
      trail: (params) => [params.country_name, params.department_name, params.city_name],
      // El campo de ciudad guarda el objeto completo (CityField): con él se centra el mapa del contorno
      initial: (params) => ({ city: { id: Number(params.city_id), name: params.city_name, latitude: params.city_lat, longitude: params.city_lng } }),
    },
    fields: [
      { key: 'city', payloadKey: 'city_id', label: 'Ciudad', type: 'city', icon: 'map-pin', required: true },
      { key: 'name', label: 'Nombre', type: 'text', icon: 'type', required: true, maxLength: 150 },
      { key: 'color', label: 'Color en el mapa', type: 'color', default: '#64748b' },
      { key: 'notes', label: 'Notas', type: 'textarea', icon: 'file-text', maxLength: 1000 },
      { key: 'geometry', label: 'Contorno (opcional): toca el mapa para dibujarlo', type: 'polygon', icon: 'edit-2' },
    ],
    row: (item) => ({
      title: item.name,
      subtitle: place(item.city?.name, item.congregation?.name ?? (item.id ? 'Sin congregación' : null)),
      badges: item.blocks_count != null ? [{ label: plural(item.blocks_count, 'manzana', 'manzanas') }] : [],
    }),
  },
  blocks: {
    key: 'blocks',
    service: BlocksService,
    perm: 'blocks.',
    path: '/blocks',
    title: 'Manzanas',
    singular: 'Manzana',
    icon: 'grid',
    initial: { column: 'code', dir: 'asc' },
    sorts: [{ column: 'code', label: 'Código' }, { column: 'sort_order', label: 'Orden' }],
    prefill: ['neighborhood_id'],
    parent: { key: 'neighborhood_id', param: 'neighborhood_id', trail: (params) => [params.city_name, params.neighborhood_name] },
    fields: [
      {
        key: 'neighborhood_id',
        label: 'Barrio',
        type: 'select',
        icon: 'home',
        required: true,
        options: () => ({ url: '/neighborhoods/all', listKey: 'neighborhoods', params: { per_page: 500, column: 'name', dir: 'asc' }, label: (n) => place(n.name, n.city?.name) }),
      },
      { key: 'code', label: 'Código', type: 'text', icon: 'hash', required: true, maxLength: 30, placeholder: 'M-12-01' },
      { key: 'sort_order', label: 'Orden', type: 'number', icon: 'list' },
      { key: 'notes', label: 'Notas', type: 'textarea', icon: 'file-text', maxLength: 1000 },
    ],
    row: (item) => ({
      title: item.code,
      subtitle: place(item.neighborhood?.name, item.territory ? `Territorio ${item.territory.number}` : item.id ? 'Sin territorio' : null),
    }),
  },
  congregations: {
    key: 'congregations',
    service: CongregationsService,
    perm: 'congregations.',
    path: '/congregations',
    viewPath: '/congregations/view',
    title: 'Congregaciones',
    singular: 'Congregación',
    icon: 'users',
    initial: { column: 'name', dir: 'asc' },
    sorts: SORT_NAME,
    // Solo la administración global crea congregaciones
    canCreate: (auth) => auth.isGlobal,
    fields: [
      { key: 'code', label: 'Código (ej. AER)', type: 'text', icon: 'hash', required: true, maxLength: 20, placeholder: 'AER' },
      { key: 'name', label: 'Nombre', type: 'text', icon: 'type', required: true, maxLength: 100 },
      { key: 'city', payloadKey: 'city_id', label: 'Ciudad', type: 'city', icon: 'map-pin', required: true },
      {
        key: 'region',
        label: 'Departamento y país (según la ciudad)',
        type: 'info',
        icon: 'map',
        placeholder: 'Escoge primero la ciudad',
        value: (values) => place(values.city?.department?.name, values.city?.department?.country?.name),
      },
      { key: 'kingdom_hall_id', label: 'Salón del Reino', type: 'select', icon: 'home', clearable: true, options: () => ({ url: '/kingdom_halls/all', listKey: 'kingdom_halls', params: { per_page: 500, column: 'name', dir: 'asc' }, label: (h) => h.name }) },
      { key: 'weekday_meeting_day', label: 'Reunión entre semana: día', type: 'select', icon: 'calendar', clearable: true, choices: WEEKDAYS },
      { key: 'weekday_meeting_time', label: 'Reunión entre semana: hora', type: 'time', icon: 'clock' },
      { key: 'weekend_meeting_day', label: 'Reunión de fin de semana: día', type: 'select', icon: 'calendar', clearable: true, choices: WEEKDAYS },
      { key: 'weekend_meeting_time', label: 'Reunión de fin de semana: hora', type: 'time', icon: 'clock' },
    ],
    row: (item) => ({
      title: item.code ? `${item.code} · ${item.name}` : item.name,
      subtitle: place(item.city?.name, item.city?.department?.name, item.kingdomHall?.name ?? item.kingdom_hall?.name, weekday(item.weekday_meeting_day, item.weekday_meeting_time), weekday(item.weekend_meeting_day, item.weekend_meeting_time)),
      badges: [
        item.neighborhoods_count != null ? { label: plural(item.neighborhoods_count, 'barrio', 'barrios') } : null,
        item.territories_count != null ? { label: plural(item.territories_count, 'territorio', 'territorios'), tone: 'purple' } : null,
        item.users_count != null ? { label: plural(item.users_count, 'usuario', 'usuarios'), tone: 'gray' } : null,
      ],
    }),
  },
}

const CATALOG_SERVICES = {
  ranks: RanksService,
  assignments: AssignmentsService,
  person_types: PersonTypesService,
  document_types: DocumentTypesService,
  marital_statuses: MaritalStatusesService,
  genders: GendersService,
  kinships: KinshipsService,
}

const CATALOGS = [
  { name: 'ranks', title: 'Rangos', singular: 'Rango', icon: 'award', related: { key: 'assignments', label: 'Asignaciones del rango', source: 'assignments' } },
  { name: 'assignments', title: 'Asignaciones', singular: 'Asignación', icon: 'briefcase', related: { key: 'ranks', label: 'Rangos que la tienen', source: 'ranks' } },
  { name: 'person_types', title: 'Tipos de persona', singular: 'Tipo de persona', icon: 'users', inner: { title: 'Tipos de documento', path: '/document_types', perm: 'document_types.', icon: 'file-text' }, related: { key: 'documentTypes', label: 'Tipos de documento permitidos', source: 'document_types' } },
  { name: 'document_types', title: 'Tipos de documento', singular: 'Tipo de documento', icon: 'file-text', related: { key: 'personTypes', label: 'Tipos de persona', source: 'person_types' } },
  { name: 'marital_statuses', title: 'Estados civiles', singular: 'Estado civil', icon: 'heart' },
  { name: 'genders', title: 'Géneros', singular: 'Género', icon: 'user' },
  { name: 'kinships', title: 'Parentescos', singular: 'Parentesco', icon: 'link' },
]

CATALOGS.forEach(({ name, title, singular, icon, related, inner }) => {
  CRUDS[name] = {
    key: name,
    service: CATALOG_SERVICES[name],
    perm: `${name}.`,
    path: `/${name}`,
    inner,
    title,
    singular,
    icon,
    initial: { column: 'name', dir: 'asc' },
    sorts: SORT_NAME,
    fields: [
      { key: 'name', label: 'Nombre', type: 'text', icon: 'type', required: true, maxLength: 100 },
      { key: 'description', label: 'Descripción', type: 'textarea', icon: 'align-left', maxLength: 255 },
      ...(related
        ? [{
            key: 'related_ids',
            label: related.label,
            type: 'multiselect',
            icon: 'link',
            valueFrom: (record) => (record[related.key] ?? []).map((item) => item.id),
            options: catalogOptions(related.source),
          }]
        : []),
    ],
    row: (item) => ({
      title: item.name,
      subtitle: place(item.description, related && (item[related.key] ?? []).length ? (item[related.key] ?? []).map((x) => x.name).join(', ') : null),
    }),
  }
})

Object.assign(CRUDS, {
  people: {
    key: 'people',
    service: PeopleService,
    perm: 'people.',
    path: '/people',
    title: 'Personas',
    singular: 'Persona',
    icon: 'users',
    initial: { column: 'first_name', dir: 'asc' },
    sorts: [
      { column: 'first_name', label: 'Nombre' },
      { column: 'last_name', label: 'Apellido' },
      { column: 'birth_date', label: 'Fecha de nacimiento' },
      { column: 'created_at', label: 'Fecha de creación' },
    ],
    searchPlaceholder: 'Buscar por nombre, documento o correo...',
    fields: [
      congregationField,
      { key: 'first_name', label: 'Primer nombre', type: 'text', icon: 'user', required: true, maxLength: 80, autoCapitalize: 'words' },
      { key: 'middle_name', label: 'Segundo nombre', type: 'text', icon: 'user', maxLength: 80 },
      { key: 'last_name', label: 'Primer apellido', type: 'text', icon: 'user', required: true, maxLength: 80 },
      { key: 'second_last_name', label: 'Segundo apellido', type: 'text', icon: 'user', maxLength: 80 },
      { key: 'person_type_id', label: 'Tipo de persona', type: 'select', icon: 'users', clearable: true, options: catalogOptions('person_types') },
      { key: 'document_type_id', label: 'Tipo de documento', type: 'select', icon: 'file-text', clearable: true, options: catalogOptions('document_types') },
      { key: 'document', label: 'Documento', type: 'text', icon: 'hash', maxLength: 30 },
      { key: 'gender_id', label: 'Género', type: 'select', icon: 'user', clearable: true, options: catalogOptions('genders') },
      { key: 'marital_status_id', label: 'Estado civil', type: 'select', icon: 'heart', clearable: true, options: catalogOptions('marital_statuses') },
      { key: 'rank_id', label: 'Rango', type: 'select', icon: 'award', clearable: true, options: catalogOptions('ranks') },
      { key: 'assignment_ids', label: 'Asignaciones', type: 'multiselect', icon: 'briefcase', valueFrom: (record) => (record.assignments ?? []).map((item) => item.id), options: catalogOptions('assignments') },
      { key: 'birth_date', label: 'Fecha de nacimiento', type: 'date', icon: 'calendar', maxToday: true },
      { key: 'baptism_date', label: 'Fecha de bautismo', type: 'date', icon: 'calendar', maxToday: true },
      { key: 'email', label: 'Correo', type: 'text', icon: 'mail', maxLength: 150, keyboardType: 'email-address' },
      {
        key: 'dialing_country_id',
        label: 'País del teléfono',
        type: 'select',
        icon: 'globe',
        clearable: true,
        options: () => ({ url: '/geo/countries', paged: false, label: (c) => `${c.emoji ? `${c.emoji} ` : ''}${c.name}${c.phone_code ? ` +${String(c.phone_code).replace(/^\+/, '')}` : ''}` }),
      },
      { key: 'phone', label: 'Teléfono', type: 'text', icon: 'phone', maxLength: 30, keyboardType: 'phone-pad' },
      {
        key: 'nationality_id',
        label: 'Nacionalidad (país)',
        type: 'select',
        icon: 'flag',
        clearable: true,
        options: () => ({ url: '/geo/countries', paged: false, label: (c) => `${c.emoji ? `${c.emoji} ` : ''}${c.name}` }),
      },
      // Lugares polimórficos: país, departamento o ciudad (se guardan como tipo + id)
      { key: 'birth_place', idKey: 'birth_location_id', typeKey: 'birth_location_type', relation: 'birth_location', label: 'Lugar de nacimiento', type: 'place', icon: 'map-pin' },
      { key: 'residence_place', idKey: 'residence_location_id', typeKey: 'residence_location_type', relation: 'residence_location', label: 'Lugar de residencia', type: 'place', icon: 'map-pin' },
      {
        key: 'residence_neighborhood_id',
        label: 'Barrio de residencia',
        type: 'select',
        icon: 'home',
        clearable: true,
        options: () => ({ url: '/neighborhoods/all', listKey: 'neighborhoods', params: { per_page: 500, column: 'name', dir: 'asc' }, label: (n) => place(n.name, n.city?.name) }),
      },
      { key: 'address', label: 'Dirección', type: 'text', icon: 'navigation', maxLength: 255 },
      { key: 'location', label: 'Ubicación en el mapa', type: 'location' },
      {
        key: 'group_id',
        label: 'Grupo',
        type: 'select',
        icon: 'users',
        clearable: true,
        valueFrom: (record) => record.groups?.[0]?.id ?? null,
        options: () => ({ url: '/groups/all', listKey: 'groups', params: { per_page: 500, column: 'number', dir: 'asc' }, label: (g) => place(`Grupo ${g.number}`, g.name) }),
      },
      { key: 'relatives', label: 'Familiares', type: 'relatives', icon: 'users' },
    ],
    row: (item) => ({
      title: item.full_name ?? place(item.first_name, item.last_name),
      subtitle: place(item.document, item.rank?.name, item.groups?.[0] ? `Grupo ${item.groups[0].number}` : null, item.congregation?.name),
      located: item.latitude != null,
    }),
  },
  groups: {
    key: 'groups',
    service: GroupsService,
    perm: 'groups.',
    path: '/groups',
    prefill: ['congregation_id'],
    title: 'Grupos',
    singular: 'Grupo',
    icon: 'users',
    initial: { column: 'number', dir: 'asc' },
    sorts: [{ column: 'number', label: 'Número' }, { column: 'created_at', label: 'Fecha de creación' }],
    fields: [
      congregationField,
      { key: 'number', label: 'Número', type: 'number', icon: 'hash', required: true, maxLength: 3 },
      { key: 'name', label: 'Nombre (opcional)', type: 'text', icon: 'type', maxLength: 100 },
      { key: 'captain_id', label: 'Capitán', type: 'select', icon: 'user', clearable: true, options: () => PERSON_OPTIONS },
      { key: 'assistant_id', label: 'Subcapitán', type: 'select', icon: 'user', clearable: true, options: () => PERSON_OPTIONS },
      { key: 'person_ids', label: 'Miembros', type: 'multiselect', icon: 'users', valueFrom: (record) => (record.people ?? []).map((person) => person.id), options: () => PERSON_OPTIONS },
    ],
    row: (item) => ({
      title: place(`Grupo ${item.number}`, item.name),
      subtitle: place(item.captain?.full_name ? `Capitán: ${item.captain.full_name}` : null, item.congregation?.name),
      badges: item.people ? [{ label: plural(item.people.length, 'persona', 'personas'), tone: 'gray' }] : [],
    }),
  },
  kingdom_halls: {
    key: 'kingdom_halls',
    service: KingdomHallsService,
    perm: 'kingdom_halls.',
    path: '/kingdom_halls',
    title: 'Salones del Reino',
    singular: 'Salón del Reino',
    icon: 'home',
    initial: { column: 'name', dir: 'asc' },
    sorts: SORT_NAME,
    fields: [
      { key: 'name', label: 'Nombre', type: 'text', icon: 'type', required: true, maxLength: 150 },
      { key: 'neighborhood_id', label: 'Barrio', type: 'select', icon: 'home', required: true, options: () => ({ url: '/neighborhoods/all', listKey: 'neighborhoods', params: { per_page: 500, column: 'name', dir: 'asc' }, label: (n) => place(n.name, n.city?.name) }) },
      { key: 'address', label: 'Dirección', type: 'text', icon: 'navigation', maxLength: 255 },
      { key: 'location', label: 'Ubicación en el mapa', type: 'location' },
      { key: 'notes', label: 'Notas', type: 'textarea', icon: 'file-text', maxLength: 1000 },
    ],
    row: (item) => ({
      title: item.name,
      subtitle: place(item.address, item.neighborhood?.name, item.neighborhood?.city?.name, item.neighborhood?.city?.department?.name),
      located: item.latitude != null,
    }),
  },
})

// Claves de la respuesta: lista en data.<listKey> (= la clave del CRUD, en plural) y registro en data.<itemKey> (singular)
const ITEM_KEYS = {
  users: 'user', roles: 'role', permissions: 'permission', countries: 'country', departments: 'department', cities: 'city',
  neighborhoods: 'neighborhood', blocks: 'block', congregations: 'congregation', people: 'person',
  groups: 'group', kingdom_halls: 'kingdom_hall', ranks: 'rank', assignments: 'assignment', person_types: 'person_type',
  document_types: 'document_type', marital_statuses: 'marital_status', genders: 'gender', kinships: 'kinship',
}
Object.values(CRUDS).forEach((config) => {
  config.listKey = config.key
  config.itemKey = ITEM_KEYS[config.key]
})
