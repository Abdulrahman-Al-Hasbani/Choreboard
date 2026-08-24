import { useState } from "react";
import { Text, View } from "react-native";
import { appendEvents, clearEventLog, readJournalMode, replayEventLog } from "../platform/database";
import { describeError, logFail, logInfo, logPass, useSpikeLog } from "../platform/spikeLog";
import { ActionButton } from "../ui/ActionButton";
import { Field } from "../ui/Field";
import { SpikeScreen } from "../ui/SpikeScreen";
import { colors, spacing } from "../ui/theme";

const REPLAY_BUDGET_MS = 1000;

export const EventLogSpike = ({ onBack }: { onBack: () => void }) => {
  const reset = useSpikeLog((state) => state.reset);
  const [eventCount, setEventCount] = useState("10000");
  const [busy, setBusy] = useState(false);

  const parsedCount = Number.parseInt(eventCount, 10);
  const countIsValid = Number.isFinite(parsedCount) && parsedCount > 0;

  const guarded = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (error) {
      logFail(`threw: ${describeError(error)}`);
    } finally {
      setBusy(false);
    }
  };

  const runFullMeasurement = () =>
    guarded(async () => {
      reset();

      const journalMode = await readJournalMode();
      logInfo(`journal_mode is ${journalMode}`);
      if (journalMode.toLowerCase() !== "wal") {
        logFail("WAL is not enabled, the write numbers below are not the ones we care about");
        return;
      }

      await clearEventLog();
      logInfo("event log emptied");

      const writeMs = await appendEvents(parsedCount);
      logInfo(`wrote ${parsedCount} events in ${writeMs}ms, one transaction`);

      const { state, readMs } = await replayEventLog();
      logInfo(`replayed ${state.events} events in ${readMs}ms`);
      logInfo(`derived state: ${state.loads} loads, ${state.unloads} unloads`);

      if (state.events !== parsedCount) {
        logFail(`replay saw ${state.events} events but ${parsedCount} were written`);
        return;
      }

      if (readMs > REPLAY_BUDGET_MS) {
        logFail(`replay took ${readMs}ms, over the ${REPLAY_BUDGET_MS}ms budget for app start`);
        return;
      }

      logPass(`WAL on, ${parsedCount} events replayed in ${readMs}ms, inside the app start budget`);
    });

  return (
    <SpikeScreen
      id="S0-3"
      title="Event log replay stays fast"
      question="How long does writing and replaying ten thousand events take on this device?"
      onBack={onBack}
    >
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <Field
          label="Events"
          value={eventCount}
          onChangeText={setEventCount}
          keyboardType="numeric"
        />
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        <ActionButton
          label={busy ? "Working" : "Write and replay"}
          onPress={runFullMeasurement}
          disabled={busy || !countIsValid}
        />
        <ActionButton
          label="Replay only"
          tone="neutral"
          disabled={busy}
          onPress={() =>
            guarded(async () => {
              const { state, readMs } = await replayEventLog();
              logInfo(`replayed ${state.events} events in ${readMs}ms`);
            })
          }
        />
        <ActionButton
          label="Empty the log"
          tone="danger"
          disabled={busy}
          onPress={() =>
            guarded(async () => {
              await clearEventLog();
              logInfo("event log emptied");
            })
          }
        />
      </View>

      <Text style={{ color: colors.textMuted, fontSize: 12 }}>
        Replay is what the app does on every cold start, so the read number is the one that decides
        whether this architecture survives a year of history.
      </Text>
    </SpikeScreen>
  );
};
