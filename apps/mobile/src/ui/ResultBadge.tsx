import { Text, View } from "react-native";
import type { SpikeOutcome } from "../platform/spikeLog";
import { colors, radius, spacing } from "./theme";

const outcomeColors: Record<SpikeOutcome, string> = {
  pending: colors.pending,
  pass: colors.pass,
  fail: colors.fail,
};

const outcomeLabels: Record<SpikeOutcome, string> = {
  pending: "not run",
  pass: "pass",
  fail: "fail",
};

export const ResultBadge = ({ outcome }: { outcome: SpikeOutcome }) => (
  <View
    style={{
      backgroundColor: outcomeColors[outcome],
      paddingVertical: spacing.xs / 2,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.sm,
      alignSelf: "flex-start",
    }}
  >
    <Text style={{ color: colors.background, fontSize: 12, fontWeight: "700" }}>
      {outcomeLabels[outcome]}
    </Text>
  </View>
);
