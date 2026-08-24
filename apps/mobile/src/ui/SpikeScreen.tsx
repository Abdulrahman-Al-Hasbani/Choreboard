import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { useSpikeLog } from "../platform/spikeLog";
import { ActionButton } from "./ActionButton";
import { LogPanel } from "./LogPanel";
import { ResultBadge } from "./ResultBadge";
import { colors, spacing } from "./theme";

type SpikeScreenProps = {
  id: string;
  title: string;
  question: string;
  onBack: () => void;
  children: ReactNode;
};

export const SpikeScreen = ({ id, title, question, onBack, children }: SpikeScreenProps) => {
  const lines = useSpikeLog((state) => state.lines);
  const outcome = useSpikeLog((state) => state.outcome);
  const reset = useSpikeLog((state) => state.reset);

  return (
    <View style={{ flex: 1, padding: spacing.md, gap: spacing.md }}>
      <View style={{ gap: spacing.xs }}>
        <Pressable onPress={onBack}>
          <Text style={{ color: colors.accent }}>Back to all spikes</Text>
        </Pressable>
        <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700" }}>
          {id} {title}
        </Text>
        <Text style={{ color: colors.textMuted }}>{question}</Text>
        <ResultBadge outcome={outcome} />
      </View>

      <View style={{ gap: spacing.sm }}>{children}</View>

      <LogPanel lines={lines} />

      <ActionButton label="Clear log" onPress={reset} tone="neutral" />
    </View>
  );
};
