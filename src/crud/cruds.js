import CountriesService from '../services/countries.service'
import DepartmentsService from '../services/departments.service'
import CitiesService from '../services/cities.service'
import NeighborhoodsService from '../services/neighborhoods.service'
import BlocksService from '../services/blocks.service'
import MeetingPointsService from '../services/meeting_points.service'
import CongregationsService from '../services/congregations.service'
import UsersService from '../services/users.service'
import RolesService from '../services/roles.service'
import PermissionsService from '../services/permissions.service'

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

export const CRUDS = {
  users: {
    key: 'users',
    service: UsersService,
    perm: 'users.',
    path: '/users',
    title: 'Usuarios',
    singular: 'Usuario',
    icon: 'users',
    initial: { column: 'name', dir: 'asc' },
    sorts: [{ column: 'name', label: 'Nombre' }, { column: 'username', label: 'Usuario' }, { column: 'created_at', label: 'Fecha de creación' }],
    fields: [
      { key: 'name', label: 'Nombre completo', type: 'text', icon: 'user', required: true, maxLength: 100 },
      { key: 'username', label: 'Usuario', type: 'text', icon: 'at-sign', required: true, maxLength: 50, placeholder: 'juan_perez' },
      { key: 'email', label: 'Correo', type: 'text', icon: 'mail', maxLength: 100, keyboardType: 'email-address' },
      { key: 'phone', label: 'Teléfono', type: 'text', icon: 'phone', maxLength: 30, keyboardType: 'phone-pad' },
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
        options: () => ({ url: '/congregations/all', params: { per_page: 500, column: 'name', dir: 'asc' }, label: (c) => c.name }),
      },
      { key: 'active', label: 'Usuario activo (puede iniciar sesión)', type: 'switch', icon: 'check-circle', default: true },
      {
        key: 'role_ids',
        label: 'Roles',
        type: 'multiselect',
        icon: 'shield',
        valueFrom: (record) => (record.roles ?? []).map((role) => role.id),
        options: () => ({ url: '/authorization/roles/all', params: { per_page: 200, column: 'title', dir: 'asc' }, label: (role) => role.title ?? role.name }),
      },
      {
        key: 'permission_ids',
        label: 'Permisos directos (además de los del rol)',
        type: 'multiselect',
        icon: 'key',
        valueFrom: (record) => (record.permissions ?? []).map((permission) => permission.id),
        options: () => ({ url: '/authorization/permissions/all', params: { per_page: 1000, column: 'name', dir: 'asc' }, label: (permission) => `${permission.title} (${permission.name})` }),
      },
    ],
    row: (item) => ({
      title: item.name,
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
        options: () => ({ url: '/neighborhoods/all', params: { per_page: 500, column: 'name', dir: 'asc' }, label: (n) => place(n.name, n.city?.name) }),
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
    ],
    row: (item) => ({
      title: item.name,
      subtitle: place(item.city?.name, item.city?.department?.name, item.city?.department?.country?.name),
      badges: [
        item.neighborhoods_count != null ? { label: plural(item.neighborhoods_count, 'barrio', 'barrios') } : null,
        item.territories_count != null ? { label: plural(item.territories_count, 'territorio', 'territorios'), tone: 'purple' } : null,
        item.users_count != null ? { label: plural(item.users_count, 'usuario', 'usuarios'), tone: 'gray' } : null,
      ],
    }),
  },
  meeting_points: {
    key: 'meeting_points',
    service: MeetingPointsService,
    perm: 'meeting_points.',
    path: '/meeting_points',
    title: 'Puntos de encuentro',
    singular: 'Punto de encuentro',
    icon: 'map-pin',
    initial: { column: 'name', dir: 'asc' },
    sorts: SORT_NAME,
    fields: [
      {
        key: 'congregation_id',
        label: 'Congregación',
        type: 'select',
        icon: 'home',
        // Al crear: obligatorio para la administración global; si el usuario tiene varias, escoge cuál (vacío = la activa)
        required: (auth) => auth.isGlobal,
        clearable: true,
        hidden: (auth, { editing }) => editing || (!auth.isGlobal && (auth.congregations ?? []).length <= 1),
        options: () => ({ url: '/congregations/all', params: { per_page: 500, column: 'name', dir: 'asc' }, label: (c) => c.name }),
      },
      { key: 'name', label: 'Nombre', type: 'text', icon: 'type', required: true, maxLength: 100 },
      { key: 'address', label: 'Dirección', type: 'text', icon: 'navigation', maxLength: 255 },
      { key: 'location', label: 'Ubicación en el mapa', type: 'location' },
      { key: 'notes', label: 'Notas', type: 'textarea', icon: 'file-text', maxLength: 1000 },
    ],
    row: (item) => ({ title: item.name, subtitle: place(item.address, item.congregation?.name), located: item.latitude != null }),
  },
}
