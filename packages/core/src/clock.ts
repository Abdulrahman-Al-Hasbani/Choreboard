/** Injected so core stays pure and testable. */

export type Clock = {
  /** Epoch milliseconds, host authoritative. */
  now(): number;
};

export const fixedClock = (at: number): Clock => ({ now: () => at });
