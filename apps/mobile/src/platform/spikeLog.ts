import { create } from "zustand";

export type LogLevel = "info" | "pass" | "fail";

export type LogLine = {
  id: number;
  at: number;
  level: LogLevel;
  message: string;
};

export type SpikeOutcome = "pending" | "pass" | "fail";

type SpikeLogState = {
  lines: LogLine[];
  outcome: SpikeOutcome;
  append: (level: LogLevel, message: string) => void;
  settle: (outcome: SpikeOutcome) => void;
  reset: () => void;
};

let nextLineId = 0;

export const useSpikeLog = create<SpikeLogState>((set) => ({
  lines: [],
  outcome: "pending",
  append: (level, message) =>
    set((state) => ({
      lines: [...state.lines, { id: nextLineId++, at: Date.now(), level, message }],
    })),
  settle: (outcome) => set({ outcome }),
  reset: () => set({ lines: [], outcome: "pending" }),
}));

export const logInfo = (message: string) => useSpikeLog.getState().append("info", message);

export const logPass = (message: string) => {
  useSpikeLog.getState().append("pass", message);
  useSpikeLog.getState().settle("pass");
};

export const logFail = (message: string) => {
  useSpikeLog.getState().append("fail", message);
  useSpikeLog.getState().settle("fail");
};

export const describeError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);
