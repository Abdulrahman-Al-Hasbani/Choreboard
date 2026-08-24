import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const ANDROID_CHANNEL_ID = "choreboard-spike";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export const prepareNotifications = async (): Promise<boolean> => {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: "Choreboard spikes",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }

  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;

  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
};

/**
 * Takes an absolute epoch millisecond target rather than a delay, so a scheduled
 * reminder means the same thing on every device regardless of clock drift.
 */
export const scheduleReminderAt = async (firesAt: number, body: string): Promise<string> =>
  Notifications.scheduleNotificationAsync({
    content: { title: "Choreboard spike", body, data: { firesAt } },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: firesAt,
      channelId: ANDROID_CHANNEL_ID,
    },
  });

export const cancelAllReminders = () => Notifications.cancelAllScheduledNotificationsAsync();

export const countScheduledReminders = async (): Promise<number> =>
  (await Notifications.getAllScheduledNotificationsAsync()).length;

export const onNotificationReceived = (listener: (firesAt: number | null) => void) => {
  const subscription = Notifications.addNotificationReceivedListener((notification) => {
    const target = notification.request.content.data?.["firesAt"];
    listener(typeof target === "number" ? target : null);
  });
  return () => subscription.remove();
};
