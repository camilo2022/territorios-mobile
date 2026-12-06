import { useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { useConfirm } from '../../../context/ConfirmContext'
import { useToast } from '../../../context/ToastContext'
import { usePageAction } from '../../../context/ChromeContext'
import BlocksService from '../../../services/blocks.service'
import NeighborhoodsService from '../../../services/neighborhoods.service'
import { useDirty } from '../../../hooks/useDiscardGuard'
import { useRouteParams } from '../../../navigation/params'
import { useStyles } from '../../../theme/ThemeContext'
import { cardShadow, radius } from '../../../theme/layout'
import { errorMessage } from '../../../utils/errors'
import { LOCKED_FALLBACK_COLOR, featuresToPolygons, pointsToPolygon } from '../../../utils/geo'
import Button from '../../../components/Button'
import CitySearch from '../../../components/CitySearch'
import FormScreen, { FormFooter, FormScroll } from '../../../components/FormScreen'
import { InputField } from '../../../components/forms'
import PolygonDrawer from '../../../components/PolygonDrawer'

/**
 * Dibujar una manzana nueva en un barrio: se tocan los vértices en el mapa (mínimo 3), se le pone un código y se guarda
 * con POST /blocks/store { neighborhood_id, code, geometry } (Polygon con el anillo cerrado [lng, lat]).
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, gap: 12 },
  card: { backgroundColor: t.surface, borderRadius: radius.card, padding: 16, gap: 10, ...cardShadow },
})

const DrawBlock = () => {
  const { neighborhoodId } = useRouteParams(['neighborhoodId'])
  usePageAction('Dibujar manzana')
  const router = useRouter()
  const toast = useToast()
  const confirm = useConfirm()
  const styles = useStyles(makeStyles)
  const [code, setCode] = useState('')
  const [points, setPoints] = useState([])
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [context, setContext] = useState([])
  const [center, setCenter] = useState(undefined)
  const [focus, setFocus] = useState(null)
  const dirty = useDirty({ code, points })

  useEffect(() => {
    let active = true
    NeighborhoodsService.map(neighborhoodId)
      .then((response) => {
        if (!active) return
        const hood = response.data?.neighborhood
        if (hood?.center_lat != null) setCenter({ latitude: Number(hood.center_lat), longitude: Number(hood.center_lng) })
        else if (hood?.city?.latitude != null) setCenter({ latitude: Number(hood.city.latitude), longitude: Number(hood.city.longitude) })
        setContext(featuresToPolygons(response.data?.blocks, (feature) => feature.properties?.code).map((polygon) => (polygon.props.assigned ? { ...polygon, color: polygon.props.territory_color ?? LOCKED_FALLBACK_COLOR, fillAlpha: '24', strokeWidth: 1.5 } : { ...polygon, tone: 'free' })))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [neighborhoodId])
  const background = useMemo(() => context, [context])

  const save = async () => {
    if (saving) return
    if (!code.trim()) return setErrors({ code: ['El código es obligatorio.'] })
    if (points.length < 3) return toast.error('Marca al menos 3 vértices en el mapa.')
    const ok = await confirm({ icon: 'question', title: 'Crear manzana', message: `Se guardará la manzana ${code.trim()} en el barrio.`, question: '¿Deseas continuar?', confirmText: 'Sí, crear', cancelText: 'Cancelar' })
    if (!ok) return
    setSaving(true)
    try {
      const response = await BlocksService.store({ neighborhood_id: Number(neighborhoodId), code: code.trim(), geometry: pointsToPolygon(points) })
      toast.success(response.message ?? 'Manzana creada')
      router.back()
    } catch (e) {
      setSaving(false)
      if (e?.errors) setErrors(e.errors)
      toast.error(errorMessage(e))
    }
  }

  return (
    <FormScreen dirty={dirty && !saving}>
      <FormScroll contentContainerStyle={styles.scroll}>
        <View style={styles.card}>
          <InputField icon="hash" label="Código de la manzana" required value={code} onChangeText={(text) => { setCode(text); setErrors({}) }} errors={errors.code ?? errors.geometry} maxLength={30} placeholder="M-13-01" />
          <CitySearch onSelect={setFocus} />
          <PolygonDrawer value={points} onChange={setPoints} context={background} focus={focus} center={center} height={400} />
        </View>
      </FormScroll>
      <FormFooter>
        <View>
          <Button variant="save" icon="save" title="Guardar manzana" loading={saving} onPress={save} />
        </View>
      </FormFooter>
    </FormScreen>
  )
}

export default DrawBlock
