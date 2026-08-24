import { Pressable, Text } from "react-native";
import { colors, radius, spacing } from "./theme";

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: "primary" | "neutral" | "danger";
};

const toneColors: Record<NonNullable<ActionButtonProps["tone"]>, string> = {
  primary: colors.accent,
  neutral: colors.border,
  danger: colors.fail,
};

export const ActionButton = ({
  label,
  onPress,
  disabled = false,
  tone = "primary",
}: ActionButtonProps) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    style={{
      backgroundColor: toneColors[tone],
      opacity: disabled ? 0.4 : 1,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.md,
      borderRadius: radius.sm,
      alignItems: "center",
      flexGrow: 1,
      flexBasis: 140,
    }}
  >
    <Text style={{ color: colors.text, fontWeight: "600" }}>{label}</Text>
  </Pressable>
);
