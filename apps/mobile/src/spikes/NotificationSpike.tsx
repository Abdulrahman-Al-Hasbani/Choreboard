import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import {
  cancelAllReminders,
  countScheduledReminders,
  onNotificationReceived,
  prepareNotifications,
  scheduleReminderAt,
} from "../platform/notifications";
import { describeError, logFail, logInfo, logPass, useSpikeLog } from "../platform/spikeLog";
import { ActionButton } from "../ui/ActionButton";
import { SpikeScreen } from "../ui/SpikeScreen";
import { colors, spacing } from "../ui/theme";

const ACCEPTABLE_DRIFT_MS = 5000;

const delays = [
  { label: "In 10 seconds", ms: 10_000 },
  { label: "In 1 minute", ms: 60_000 },
  { label: "In 3 hours", ms: 3 * 60 * 60 * 1000 },
];

export const NotificationSpike = ({ onBack }: { onBack: () => void }) => {
  const reset = useSpikeLog((state) => state.reset);
  const [permitted, setPermitted] = useState(false);

  useEffect(
    () =>
      onNotificationReceived((firesAt) => {
        if (firesAt === null) {
          logInfo("a notification arrived without a target timestamp");
          return;
        }

        const drift = Date.now() - firesAt;
        logInfo(`fired ${drift}ms from its target`);

        if (Math.abs(drift) <= ACCEPTABLE_DRIFT_MS) {
          logPass(`arrived within ${ACCEPTABLE_DRIFT_MS}ms of the host timestamp`);
        } else {
          logFail(`arrived ${drift}ms off target, too far out to drive a dishwasher timer`);
        }
      }),
    [],
  );

  const requestPermission = async () => {
    try {
      const granted = await prepareNotifications();
      setPermitted(granted);
      logInfo(granted ? "notification permission granted" : "notification permission refused");
    } catch (error) {
      logFail(`threw: ${describeError(error)}`);
    }
  };

  const schedule = async (delayMs: number, label: string) => {
    try {
      const firesAt = Date.now() + delayMs;
      await scheduleReminderAt(firesAt, `Scheduled ${label.toLowerCase()}`);
      logInfo(`scheduled for ${new Date(firesAt).toISOString()}`);
      logInfo(`${await countScheduledReminders()} reminders now pending`);
    } catch (error) {
      logFail(`threw: ${describeError(error)}`);
    }
  };

  return (
    <SpikeScreen
      id="S0-2"
      title="Notifications fire on time"
      question="Does a reminder scheduled hours ahead arrive within seconds of its target?"
      onBack={onBack}
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        <ActionButton
          label={permitted ? "Permission granted" : "Ask for permission"}
          onPress={requestPermission}
          disabled={permitted}
        />
        <ActionButton label="Cancel all" tone="danger" onPress={() => void cancelAllReminders()} />
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        {delays.map((delay) => (
          <ActionButton
            key={delay.ms}
            label={delay.label}
            tone="neutral"
            disabled={!permitted}
            onPress={() => {
              reset();
              void schedule(delay.ms, delay.label);
            }}
          />
        ))}
      </View>

      <Text style={{ color: colors.textMuted, fontSize: 12 }}>
        The reminder is scheduled against an absolute timestamp, never a delay. Background the app,
        or force quit it, then come back when it fires and read the drift above.
      </Text>
    </SpikeScreen>
  );
};
