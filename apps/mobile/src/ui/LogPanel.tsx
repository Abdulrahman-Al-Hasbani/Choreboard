import { ScrollView, Text, View } from "react-native";
import type { LogLevel, LogLine } from "../platform/spikeLog";
import { colors, monospace, radius, spacing } from "./theme";

const levelColors: Record<LogLevel, string> = {
  info: colors.textMuted,
  pass: colors.pass,
  fail: colors.fail,
};

const clockTime = (at: number) => new Date(at).toISOString().slice(11, 23);

export const LogPanel = ({ lines }: { lines: LogLine[] }) => (
  <View
    style={{
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: radius.md,
      padding: spacing.sm,
      flex: 1,
      minHeight: 160,
    }}
  >
    {lines.length === 0 ? (
      <Text style={{ color: colors.pending, fontFamily: monospace }}>
        Nothing logged yet. Run a step above.
      </Text>
    ) : (
      <ScrollView>
        {lines.map((line) => (
          <Text
            key={line.id}
            style={{ color: levelColors[line.level], fontFamily: monospace, fontSize: 12 }}
          >
            {clockTime(line.at)} {line.message}
          </Text>
        ))}
      </ScrollView>
    )}
  </View>
);
