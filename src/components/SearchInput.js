import { useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { useStyles, useTheme } from "../theme/ThemeContext";
import { font } from "../theme/fonts";
import { radius, size } from "../theme/layout";

/**
 * Buscador del listado (campo redondeado con relleno suave, como el de las apps de referencia). Igual que la web,
 * espera 500 ms después de escribir antes de pedir los datos.
 * También como la web (y el middleware RejectUnsafeInput del backend): si el texto trae etiquetas HTML o scripts no se
 * busca y se avisa bajo el campo "No se permiten etiquetas HTML ni scripts.".
 */
// Misma expresión que el backend usa para rechazar etiquetas (<b>, </script>, <!-- …)
const UNSAFE = /<\s*\/?\s*[a-z!][^>]*>?/i;
export const UNSAFE_MESSAGE = "No se permiten etiquetas HTML ni scripts.";
export const isUnsafeSearch = (text) => UNSAFE.test(text ?? "");

const makeStyles = (t) => ({
  box: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: t.surface,
    borderWidth: 1.5,
    borderColor: t.border,
    borderRadius: radius.button,
    paddingHorizontal: 14,
    minHeight: size.input,
    gap: 10,
  },
  focused: { borderColor: t.focus },
  // Versión baja para pantallas con poco espacio (p. ej. la vista de permisos de un rol)
  boxCompact: { minHeight: 40, paddingHorizontal: 12, gap: 8 },
  // minWidth 0: en el navegador un campo de texto no se encoge por debajo de su ancho natural y empujaba la X detrás del botón de al lado
  input: {
    flex: 1,
    minWidth: 0,
    fontFamily: font.inter,
    fontSize: 15,
    color: t.textEmphasis,
    paddingVertical: 10,
  },
  error: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6, paddingHorizontal: 4 },
  errorText: { flexShrink: 1, fontFamily: font.inter, fontSize: 12, color: t.danger },
  clear: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.tertiaryBg,
  },
});

const SearchInput = ({ placeholder = "Buscar...", onSearch, delay = 500, compact = false }) => {
  const styles = useStyles(makeStyles);
  const { theme } = useTheme();
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const first = useRef(true);
  const callback = useRef(onSearch);
  useEffect(() => {
    callback.current = onSearch;
  });

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // Con etiquetas HTML no se busca: queda el último resultado y el aviso bajo el campo
    if (isUnsafeSearch(value)) return;
    const timer = setTimeout(() => callback.current?.(value.trim()), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  const unsafe = isUnsafeSearch(value);

  return (
    <View>
      <View style={[styles.box, compact && styles.boxCompact, focused && styles.focused, unsafe && { borderColor: theme.danger }]}>
        <Feather
          name="search"
          size={compact ? 16 : 18}
          color={focused ? theme.focus : theme.gray500}
        />
        <TextInput
          value={value}
          onChangeText={(text) => setValue(text.toUpperCase())}
          placeholder={placeholder}
          placeholderTextColor={theme.gray400}
          style={[styles.input, compact && { fontSize: 14, paddingVertical: 6 }]}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="characters"
        />
        {value ? (
          <Pressable
            onPress={() => setValue("")}
            hitSlop={10}
            accessibilityLabel="Limpiar búsqueda"
            style={styles.clear}
          >
            <Feather name="x" size={15} color={theme.gray600} />
          </Pressable>
        ) : null}
      </View>
      {unsafe ? (
        <View style={styles.error} accessibilityLiveRegion="polite">
          <Feather name="alert-circle" size={13} color={theme.danger} />
          <Text style={styles.errorText}>{UNSAFE_MESSAGE}</Text>
        </View>
      ) : null}
    </View>
  );
};

export default SearchInput;
