import { Pressable, ScrollView, Text, View } from "react-native";
import { colors, radius, spacing } from "../ui/theme";
import { spikes, type SpikeId } from "./registry";

export const SpikeListScreen = ({ onOpen }: { onOpen: (id: SpikeId) => void }) => (
  <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}>
    <View style={{ gap: spacing.xs }}>
      <Text style={{ color: colors.text, fontSize: 24, fontWeight: "700" }}>Choreboard spikes</Text>
      <Text style={{ color: colors.textMuted }}>
        Sprint 0. Each of these answers one question we are about to build on top of. A spike is
        done when the answer is written down, not when the code works.
      </Text>
    </View>

    {spikes.map((spike) => (
      <Pressable
        key={spike.id}
        onPress={() => onOpen(spike.id)}
        style={{
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius.md,
          padding: spacing.md,
          gap: spacing.xs,
        }}
      >
        <Text style={{ color: colors.accent, fontWeight: "700" }}>{spike.id}</Text>
        <Text style={{ color: colors.text, fontSize: 16, fontWeight: "600" }}>{spike.title}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 13 }}>{spike.question}</Text>
      </Pressable>
    ))}
  </ScrollView>
);
