import { useCallback, useRef, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import Feather from '@expo/vector-icons/Feather'
import { useAuth } from '../context/AuthContext'
import { useConfirm } from '../context/ConfirmContext'
import { useToast } from '../context/ToastContext'
import { usePageAction } from '../context/ChromeContext'
import useCrudList from '../hooks/useCrudList'
import { open } from '../navigation/params'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import { cardShadow, radius, size, NAV_SPACE } from '../theme/layout'
import ActionSheet from '../components/ActionSheet'
import Button from '../components/Button'
import DropdownMenu, { MenuItem } from '../components/DropdownMenu'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import Fab from '../components/Fab'
import ListRow from '../components/ListRow'
import Pagination from '../components/Pagination'
import Reveal from '../components/Reveal'
import SearchInput from '../components/SearchInput'
import Spinner from '../components/Spinner'
import StatusPill from '../components/StatusPill'

/**
 * Listado genérico de un catálogo con el patrón de kanri: buscador (+ botón de orden si la config trae `sorts`), una
 * tarjeta por registro (los inactivos atenuados: siempre se piden con `with_trashed`), paginación del servidor y botón
 * flotante "+" para crear. Al tocar una tarjeta se abre la hoja de acciones: Ver hijos, Ver detalle, Editar,
 * Historial, Desactivar/Activar (cada una solo si `can('permiso')`).
 *
 * Anidamiento (drill-down): con `config.parent = { key, param, trail(params) }` la lista lee el id del padre de los
 * parámetros de la ruta, filtra por él, muestra las migas ("COLOMBIA › NORTE DE SANTANDER") y al crear lo prellena.
 * Con `config.children = { label, path, params(row), perm? }` cada fila ofrece bajar al nivel siguiente.
 * Sin parámetros (entrada desde el menú) se listan todos.
 *
 * @param {Object} config - entrada de CRUDS
 * @param {Object} [params] - parámetros de la ruta (useRouteParams)
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 130 + NAV_SPACE, gap: 12 },
  toolbar: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  sortButton: { width: size.input, height: size.input, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface, borderWidth: 1.5, borderColor: t.border },
  trail: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.surface, borderRadius: radius.card, paddingHorizontal: 14, paddingVertical: 12, ...cardShadow },
  trailBody: { flex: 1, gap: 2 },
  trailKicker: { fontFamily: font.inter, fontSize: 11, color: t.textMuted },
  trailText: { fontFamily: font.montserratBold, fontSize: 13, letterSpacing: 0.3, color: t.navyText },
  count: { fontFamily: font.inter, fontSize: 12, color: t.textMuted },
  stack: { gap: 10 },
})

const CrudList = ({ config, params = {} }) => {
  usePageAction(`Listar ${config.title}`)
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const auth = useAuth()
  const { can } = auth
  const scrollRef = useRef(null)
  const service = config.service
  const parent = config.parent
  const parentId = parent && params[parent.param] ? params[parent.param] : null
  const list = useCrudList(service.all, config.listKey, { ...(parentId ? { [parent.key]: parentId } : {}), ...(config.filters?.(auth) ?? {}) }, { with_trashed: config.noTrash ? undefined : true, ...config.initial })
  const [selected, setSelected] = useState(null)
  const [sortMenu, setSortMenu] = useState(false)

  // Al volver de crear o editar, se refresca el listado (la primera carga la hace useCrudList)
  const firstFocus = useRef(true)
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false
        return
      }
      list.reload()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  )

  // Lo que hereda una pantalla abierta desde aquí (crear/editar): el id del padre y sus nombres para las migas
  const parentParams = parentId ? Object.fromEntries(Object.entries(params).filter(([key]) => key !== 'crud' && key !== 'id')) : {}
  const trail = parentId ? (parent.trail?.(params) ?? []).filter(Boolean) : []

  const toggle = async (row) => {
    const trashed = !!row.deleted_at
    const summary = config.row(row).title
    const ok = await confirm({
      icon: 'warning',
      title: `${trashed ? 'Activar' : 'Desactivar'} ${config.singular}`,
      message: `Estás a punto de ${trashed ? 'activar' : 'desactivar'}`,
      emphasis: summary,
      question: '¿Deseas continuar?',
      confirmText: trashed ? 'Sí, activar' : 'Sí, desactivar',
      cancelText: 'No, cancelar',
      danger: !trashed,
    })
    if (!ok) return toast.info('Acción cancelada')
    try {
      const response = await (trashed ? service.restore(row.id) : service.remove(row.id))
      toast.success(response.message ?? 'Listo')
      list.reload()
    } catch (error) {
      toast.error(error?.error?.message ?? error?.message ?? 'No se pudo completar la acción')
    }
  }

  const actionsFor = (row) => {
    const trashed = !!row.deleted_at
    const actions = []
    const children = config.children
    if (children && !trashed && (!children.perm || can(children.perm))) actions.push({ label: children.label, icon: children.icon ?? 'chevrons-right', onPress: () => open(router, children.path, children.params(row)) })
    if (config.viewPath && !trashed) actions.push({ label: config.viewLabel ?? 'Ver detalle', icon: 'eye', onPress: () => open(router, config.viewPath, { id: row.id }) })
    if (can(`${config.perm}update`) && !trashed) actions.push({ label: 'Editar', icon: 'edit-2', onPress: () => open(router, `${config.path}/edit`, { ...parentParams, id: row.id }) })
    // `has_audits` viene en cada fila de la lista: sin cambios registrados no hay historial que abrir
    if (can(`${config.perm}audit`) && row.has_audits !== false) actions.push({ label: 'Historial', icon: 'clock', onPress: () => open(router, '/audit_timeline', { path: config.auditPath ?? config.path, permission: `${config.perm}audit`, id: row.id, title: config.row(row).title }) })
    if (!trashed && can(`${config.perm}delete`)) actions.push({ label: 'Desactivar', icon: 'slash', danger: true, onPress: () => toggle(row) })
    if (trashed && can(`${config.perm}restore`)) actions.push({ label: 'Activar', icon: 'rotate-ccw', success: true, onPress: () => toggle(row) })
    return actions
  }

  const create = () => open(router, `${config.path}/create`, parentParams)
  const canCreate = can(`${config.perm}store`) && (!config.canCreate || config.canCreate(auth))
  const scrollTop = () => scrollRef.current?.scrollTo?.({ y: 0, animated: false })

  const selectedActions = selected ? actionsFor(selected) : []
  const rowsInfo = list.rows.map((row) => ({ row, info: config.row(row) }))
  const sorts = config.sorts ?? []
  const activeSort = sorts.find((item) => item.column === list.params.column)
  const failed = !list.loading && !!list.error && list.rows.length === 0

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={theme.blue} colors={[theme.blue]} />}
      >
        {trail.length ? (
          <View style={styles.trail}>
            <Feather name="map" size={18} color={theme.navyText} />
            <View style={styles.trailBody}>
              <Text style={styles.trailKicker}>{config.title} de</Text>
              <Text style={styles.trailText}>{trail.map((item) => String(item).toUpperCase()).join('  ›  ')}</Text>
            </View>
          </View>
        ) : null}

        {config.inner && can(`${config.inner.perm}all`) ? (
          <Button variant="light" icon={config.inner.icon} title={config.inner.title} onPress={() => open(router, config.inner.path)} />
        ) : null}

        <View style={styles.toolbar}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <SearchInput placeholder={config.searchPlaceholder ?? `Buscar ${config.title.toLowerCase()}...`} onSearch={list.setSearch} />
          </View>
          {sorts.length ? (
            <Pressable style={styles.sortButton} onPress={() => setSortMenu(true)} accessibilityLabel="Ordenar">
              <Feather name="sliders" size={20} color={theme.gray700} />
            </Pressable>
          ) : null}
        </View>

        {!list.loading && !failed ? (
          <Text style={styles.count}>
            {list.pagination.total} {list.pagination.total === 1 ? 'registro' : 'registros'}
            {activeSort ? ` · orden por ${activeSort.label.toLowerCase()} ${list.params.dir === 'asc' ? '↑' : '↓'}` : ''}
          </Text>
        ) : null}

        {list.loading && list.rows.length === 0 ? (
          <Spinner screen>
            <Text style={{ fontFamily: font.montserratBold, fontSize: 12, letterSpacing: 1.5, color: theme.gray500 }}>CARGANDO DATOS...</Text>
          </Spinner>
        ) : failed ? (
          <ErrorState error={list.error} onRetry={list.reload} />
        ) : rowsInfo.length === 0 ? (
          <EmptyState
            icon={config.icon}
            title={`Sin ${config.title.toLowerCase()}`}
            text={list.params.search ? 'No hay resultados para tu búsqueda.' : `Todavía no hay ${config.title.toLowerCase()} registrados.`}
            actionLabel={canCreate ? `Crear ${config.singular.toLowerCase()}` : undefined}
            onAction={create}
          />
        ) : (
          <View style={styles.stack}>
            {rowsInfo.map(({ row, info }, index) => (
              <Reveal key={row.id} index={index}>
                <ListRow
                  icon={config.icon}
                  left={info.flag ? <Text style={{ fontSize: 30, width: 44, textAlign: 'center' }}>{info.flag}</Text> : undefined}
                  index={row.id}
                  title={info.title}
                  subtitle={info.subtitle}
                  style={row.deleted_at ? { opacity: 0.55 } : null}
                  right={
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      {row.deleted_at ? <StatusPill label="Inactivo" tone="gray" /> : null}
                      {!row.deleted_at && info.inactive ? <StatusPill label={info.inactiveLabel ?? 'Inactivo'} tone="gray" /> : null}
                      {!row.deleted_at && info.located ? <StatusPill label="Con mapa" tone="success" /> : null}
                      {(info.badges ?? []).filter(Boolean).map((badge) => (
                        <StatusPill key={badge.label} label={badge.label} tone={badge.tone ?? 'info'} dot={false} />
                      ))}
                    </View>
                  }
                  onPress={() => setSelected(row)}
                />
              </Reveal>
            ))}
          </View>
        )}

        {rowsInfo.length ? (
          <Pagination
            current={list.pagination.current_page}
            last={list.pagination.total_pages}
            perPage={list.pagination.per_page}
            total={list.pagination.total}
            onPage={(page) => {
              scrollTop()
              list.setPage(page)
            }}
            onPerPage={(perPage) => {
              scrollTop()
              list.setPerPage(perPage)
            }}
          />
        ) : null}
      </ScrollView>

      {canCreate ? <Fab label={`Crear ${config.singular}`} onPress={create} /> : null}

      <ActionSheet
        visible={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? config.row(selected).title : ''}
        subtitle={selected?.deleted_at ? 'Inactivo' : config.row(selected ?? {}).subtitle}
        actions={selectedActions.length ? selectedActions : [{ label: 'Sin acciones disponibles', icon: 'lock', disabled: true, onPress: () => {} }]}
      />

      <DropdownMenu visible={sortMenu} onClose={() => setSortMenu(false)}>
        {sorts.map((item) => {
          const active = item.column === list.params.column
          return (
            <MenuItem
              key={item.column}
              label={`${item.label}${active ? (list.params.dir === 'asc' ? '  ↑' : '  ↓') : ''}`}
              active={active}
              onPress={() => {
                setSortMenu(false)
                list.setSort(item.column, active && list.params.dir === 'asc' ? 'desc' : 'asc')
              }}
            />
          )
        })}
      </DropdownMenu>
    </View>
  )
}

export default CrudList
