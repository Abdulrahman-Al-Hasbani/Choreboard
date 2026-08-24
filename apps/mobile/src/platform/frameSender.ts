import { PROTOCOL_VERSION, type Envelope } from "@choreboard/protocol";
import * as Crypto from "expo-crypto";
import type { Bytes } from "./bytes";
import { signEnvelope } from "./envelope";

export const createFrameSender = (from: string, key: Bytes) => {
  let nextSeq = 0;

  return {
    sign: (body: unknown): Promise<Envelope> =>
      signEnvelope(
        {
          v: PROTOCOL_VERSION,
          id: Crypto.randomUUID(),
          from,
          seq: nextSeq++,
          sentAt: Date.now(),
          body,
        },
        key,
      ),
  };
};

export type FrameSender = ReturnType<typeof createFrameSender>;
