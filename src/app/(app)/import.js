import { useState } from 'react'
import { Platform, ScrollView, Text, View } from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import { File } from 'expo-file-system'
import { useRouteParams } from '../../navigation/params'
import useRemoteOptions from '../../hooks/useRemoteOptions'
import { useConfirm } from '../../context/ConfirmContext'
import { useToast } from '../../context/ToastContext'
import { usePageAction } from '../../context/ChromeContext'
import { post } from '../../api/call'
import { useStyles } from '../../theme/ThemeContext'
import { font } from '../../theme/fonts'
import { cardShadow, radius, NAV_SPACE } from '../../theme/layout'
import Button from '../../components/Button'
import { InputField, SelectField } from '../../components/forms'
import PageCard from '../../components/PageCard'
import StatTile from '../../components/StatTile'
import StatusPill from '../../components/StatusPill'

/**
 * Importar territorios: se pega el GeoJSON o se escoge un archivo (.geojson / .json con expo-document-picker) y se envía
 * con POST /territories/import. Muestra el resumen (territorios, barrios, manzanas, omitidos) y los errores por elemento.
 */
const makeStyles = (t) => ({
  scroll: { paddingHorizontal: 12, paddingBottom: 36 + NAV_SPACE, gap: 14 },
  card: { backgroundColor: t.surface, borderRadius: radius.card, padding: 16, gap: 12, ...cardShadow },
  help: { fontFamily: font.inter, fontSize: 13, lineHeight: 19, color: t.text },
  code: { fontFamily: font.montserratBold, fontSize: 12, color: t.navyText },
  mono: { fontFamily: font.inter, fontSize: 12, color: t.text, backgroundColor: t.surfaceAlt, borderRadius: radius.input, padding: 10 },
  stats: { flexDirection: 'row', gap: 10 },
  error: { fontFamily: font.inter, fontSize: 12, color: t.dangerDark, backgroundColor: t.dangerSoft, borderRadius: radius.sm, padding: 8 },
})

const EXAMPLE = `{ "type": "FeatureCollection", "features": [
  { "type": "Feature", "properties": { "kind": "territory", "number": "T-12", "name": "Norte" }, "geometry": {...} },
  { "type": "Feature", "properties": { "kind": "block", "territory": "T-12", "code": "M-01", "neighborhood": "Barrio 1" }, "geometry": {...} }
]}`

const readPickedFile = async (asset) => {
  if (Platform.OS === 'web') return asset.file ? await asset.file.text() : await (await fetch(asset.uri)).text()
  return new File(asset.uri).text()
}

const Import = () => {
  usePageAction('Importar territorios')
  const { neighborhood_id: presetNeighborhood } = useRouteParams()
  const [neighborhoodId, setNeighborhoodId] = useState(presetNeighborhood ? Number(presetNeighborhood) : null)
  const { options: neighborhoods } = useRemoteOptions({ url: '/neighborhoods/all', listKey: 'neighborhoods', params: { per_page: 500, column: 'name', dir: 'asc' }, label: (item) => [item.name, item.city?.name].filter(Boolean).join(' · ') })
  const toast = useToast()
  const confirm = useConfirm()
  const styles = useStyles(makeStyles)
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState(null)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  const pick = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({ type: ['application/geo+json', 'application/json', 'text/plain', '*/*'], copyToCacheDirectory: true })
      if (picked.canceled || !picked.assets?.length) return
      const asset = picked.assets[0]
      setText(await readPickedFile(asset))
      setFileName(asset.name)
      setResult(null)
      setError(null)
    } catch {
      toast.error('No se pudo leer el archivo.')
    }
  }

  const send = async () => {
    setError(null)
    setResult(null)
    if (!neighborhoodId) return setError('Escoge primero el barrio al que pertenecen las manzanas.')
    let geojson
    try {
      geojson = JSON.parse(text)
    } catch {
      return setError('El texto no es un JSON válido. Revisa que copiaste el GeoJSON completo.')
    }
    if (geojson?.type !== 'FeatureCollection') return setError('El GeoJSON debe ser de tipo FeatureCollection (el que exporta geojson.io).')
    const ok = await confirm({ icon: 'question', title: 'Importar territorios', message: `Se importarán ${geojson.features?.length ?? 0} elementos. Si ya existen, se actualizan.`, question: '¿Deseas continuar?', confirmText: 'Sí, importar', cancelText: 'Cancelar' })
    if (!ok) return
    setSending(true)
    try {
      const response = await post('/territories/import', { neighborhood_id: neighborhoodId, geojson }, { timeout: 90000 })
      setResult(response.data)
      toast.success(response.message ?? 'Importación completada.')
    } catch (e) {
      setError(e?.errors ? Object.values(e.errors).flat()[0] : (e?.error?.message ?? 'No se pudo importar'))
    } finally {
      setSending(false)
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      <PageCard title="Cómo preparar el archivo">
        <Text style={styles.help}>
          Escoge el barrio: todas las manzanas del archivo quedan en ese barrio. Dibuja los polígonos en geojson.io (o convierte tu mapa a GeoJSON) y guarda un FeatureCollection. Cada polígono lleva sus datos en <Text style={styles.code}>properties</Text>:
        </Text>
        <View style={{ gap: 6, marginTop: 8 }}>
          <Text style={styles.help}>
            <Text style={styles.code}>kind</Text>: «territory» (territorio), «neighborhood» (contorno del barrio) o «block» (manzana). Si falta, con <Text style={styles.code}>code</Text> es manzana y con <Text style={styles.code}>number</Text> es territorio.
          </Text>
          <Text style={styles.help}>
            <Text style={styles.code}>number</Text> y <Text style={styles.code}>name</Text>: del territorio (opcional <Text style={styles.code}>color</Text>).
          </Text>
          <Text style={styles.help}>
            <Text style={styles.code}>code</Text>: código de la manzana; <Text style={styles.code}>territory</Text>: número del territorio al que pertenece (si falta, la manzana queda libre en el barrio). Opcionales: <Text style={styles.code}>neighborhood</Text>, <Text style={styles.code}>order</Text>, <Text style={styles.code}>notes</Text>.
          </Text>
          <Text style={styles.help}>Importa primero los territorios y luego sus manzanas (en el mismo archivo van en orden automático). Reimportar actualiza lo existente.</Text>
        </View>
        <Text style={[styles.mono, { marginTop: 10 }]}>{EXAMPLE}</Text>
      </PageCard>

      <View style={styles.card}>
        <SelectField icon="home" label="Barrio" required value={neighborhoodId} onChange={setNeighborhoodId} options={neighborhoods} placeholder="Escoge el barrio donde se importa" />
        <Button variant="light" icon="folder" title={fileName ? `Archivo: ${fileName}` : 'Escoger archivo GeoJSON'} onPress={pick} />
        <InputField icon="code" label="O pega aquí el GeoJSON" value={text} onChangeText={(value) => { setText(value); setFileName(null) }} multiline placeholder='{"type":"FeatureCollection","features":[...]}' autoCorrect={false} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button variant="save" icon="upload" title="Importar" loading={sending} disabled={!text.trim()} onPress={send} />
      </View>

      {result ? (
        <PageCard title="Resultado de la importación">
          <View style={styles.stats}>
            <StatTile icon="layers" tint="blue" value={result.territories} label="Territorios" style={{ flex: 1 }} />
            <StatTile icon="home" tint="purple" value={result.neighborhoods} label="Barrios" style={{ flex: 1 }} />
            <StatTile icon="grid" tint="green" value={result.blocks} label="Manzanas" style={{ flex: 1 }} />
          </View>
          <View style={{ marginTop: 12, gap: 8 }}>
            <StatusPill label={`${result.skipped} omitidos`} tone={result.skipped ? 'warning' : 'success'} size="md" />
            {(result.errors ?? []).map((item, index) => (
              <Text key={index} style={styles.error}>
                {item}
              </Text>
            ))}
          </View>
        </PageCard>
      ) : null}
    </ScrollView>
  )
}

export default Import
