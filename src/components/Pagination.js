import { useState } from 'react'
import { Pressable, Text, useWindowDimensions, View } from 'react-native'
import Feather from '@expo/vector-icons/Feather'
import { useStyles, useTheme } from '../theme/ThemeContext'
import { font } from '../theme/fonts'
import DropdownMenu, { MenuItem } from './DropdownMenu'

/**
 * Paginación como la de la web: "Ver [10] registros por página" y los botones « ‹ … 1 2 3 … › » con
 * máximo 5 números alrededor de la página actual. El activo va en #5856d6.
 *
 * @param {number} current - Página actual (empieza en 1)
 * @param {number} last - Última página
 * @param {number} perPage
 * @param {number} total - Total de registros (se muestra al final)
 */
const PER_PAGE = [10, 50, 100]

const makeStyles = (t) => ({
  wrap: { marginTop: 8, gap: 12 },
  perPageRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  muted: { fontFamily: font.poppins, fontSize: 13, color: t.textMuted },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: t.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: t.surface,
  },
  selectText: { fontFamily: font.poppins, fontSize: 14, color: t.text },
  // Una sola línea: en pantallas angostas se muestran menos números (antes "»" saltaba a una segunda línea)
  pages: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 4, flexWrap: 'nowrap' },
  summary: { fontFamily: font.poppins, fontSize: 12, color: t.textMuted, textAlign: 'center' },
  page: {
    minWidth: 38,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: t.border,
    backgroundColor: t.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  pageActive: { backgroundColor: t.primary, borderColor: t.primary },
  pageDisabled: { backgroundColor: t.secondaryBg },
  pageText: { fontFamily: font.poppins, fontSize: 14, color: t.primary },
  pageTextActive: { color: t.onBrand, fontFamily: font.poppinsSemi },
})

// Botón de navegación (« ‹ › »)
const Nav = ({ icon, target, disabled, onPage }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  return (
    <Pressable
      onPress={() => onPage(target)}
      disabled={disabled}
      style={[styles.page, disabled && styles.pageDisabled]}
      accessibilityRole="button"
    >
      <Feather name={icon} size={14} color={disabled ? theme.textMuted : theme.primary} />
    </Pressable>
  )
}

const Pagination = ({ current = 1, last = 1, perPage = 10, total, onPage, onPerPage }) => {
  const styles = useStyles(makeStyles)
  const { theme } = useTheme()
  const [menu, setMenu] = useState(false)
  const { width } = useWindowDimensions()

  // Números centrados en la página actual: 5 si caben, 3 en teléfonos angostos (4 flechas + números + "…" en una línea)
  const span = width >= 430 ? 5 : 3
  const half = Math.floor(span / 2)
  const start = Math.max(1, Math.min(current - half, last - span + 1))
  const end = Math.min(last, start + span - 1)
  const from = total ? (current - 1) * perPage + 1 : 0
  const to = total ? Math.min(total, current * perPage) : 0
  const numbers = []
  for (let page = start; page <= end; page += 1) numbers.push(page)

  return (
    <View style={styles.wrap}>
      <View style={styles.perPageRow}>
        <Text style={styles.muted}>Ver</Text>
        <Pressable style={styles.select} onPress={() => setMenu(true)}>
          <Text style={styles.selectText}>{perPage}</Text>
          <Feather name="chevron-down" size={14} color={theme.gray500} />
        </Pressable>
        <Text style={styles.muted}>registros por página</Text>
        {total != null ? <Text style={styles.muted}>· {total} en total</Text> : null}
      </View>

      <View style={styles.pages}>
        <Nav icon="chevrons-left" target={1} disabled={current <= 1} onPage={onPage} />
        <Nav icon="chevron-left" target={current - 1} disabled={current <= 1} onPage={onPage} />
        {start > 1 ? <Text style={[styles.muted, { alignSelf: 'center' }]}>…</Text> : null}
        {numbers.map((page) => (
          <Pressable
            key={page}
            onPress={() => onPage(page)}
            style={[styles.page, page === current && styles.pageActive]}
            accessibilityRole="button"
          >
            <Text style={[styles.pageText, page === current && styles.pageTextActive]}>{page}</Text>
          </Pressable>
        ))}
        {end < last ? <Text style={[styles.muted, { alignSelf: 'center' }]}>…</Text> : null}
        <Nav icon="chevron-right" target={current + 1} disabled={current >= last} onPage={onPage} />
        <Nav icon="chevrons-right" target={last} disabled={current >= last} onPage={onPage} />
      </View>

      {total != null && total > 0 ? (
        <Text style={styles.summary}>
          Mostrando {from}–{to} de {total} · Página {current} de {Math.max(1, last)}
        </Text>
      ) : null}

      <DropdownMenu visible={menu} onClose={() => setMenu(false)}>
        {PER_PAGE.map((value) => (
          <MenuItem
            key={value}
            label={String(value)}
            active={value === perPage}
            onPress={() => {
              setMenu(false)
              onPerPage(value)
            }}
          />
        ))}
      </DropdownMenu>
    </View>
  )
}

export default Pagination
