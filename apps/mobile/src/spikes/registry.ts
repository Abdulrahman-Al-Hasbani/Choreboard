export type SpikeId = "S0-1" | "S0-2" | "S0-3" | "S0-4";

export type SpikeDefinition = {
  id: SpikeId;
  title: string;
  question: string;
};

export const spikes: readonly SpikeDefinition[] = [
  {
    id: "S0-1",
    title: "TCP server stays alive",
    question:
      "Can a mounted tablet hold a socket open all day, and does react-native-tcp-socket work at all under the New Architecture?",
  },
  {
    id: "S0-2",
    title: "Notifications fire on time",
    question: "Does a reminder scheduled hours ahead arrive within seconds of its target?",
  },
  {
    id: "S0-3",
    title: "Event log replay stays fast",
    question: "How long does writing and replaying ten thousand events take on this device?",
  },
  {
    id: "S0-4",
    title: "Signed frames survive tampering",
    question:
      "Can expo-crypto build a working HMAC, and does the envelope reject tampering and replays?",
  },
] as const;
