import { Text, TextInput, View } from "react-native";
import { colors, monospace, radius, spacing } from "./theme";

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  keyboardType?: "default" | "numeric";
  editable?: boolean;
};

export const Field = ({
  label,
  value,
  onChangeText,
  keyboardType = "default",
  editable = true,
}: FieldProps) => (
  <View style={{ gap: spacing.xs, flexGrow: 1, flexBasis: 140 }}>
    <Text style={{ color: colors.textMuted, fontSize: 12 }}>{label}</Text>
    <TextInput
      value={value}
      onChangeText={onChangeText}
      keyboardType={keyboardType}
      editable={editable}
      autoCapitalize="none"
      autoCorrect={false}
      placeholderTextColor={colors.pending}
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: radius.sm,
        color: colors.text,
        fontFamily: monospace,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.sm,
      }}
    />
  </View>
);
