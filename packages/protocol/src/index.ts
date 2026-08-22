import { z } from "zod";

export const PROTOCOL_VERSION = 1;

/** Payload encoded in the QR code the host tablet displays. */
export const JoinPayload = z.object({
  v: z.literal(PROTOCOL_VERSION),
  host: z.string(),
  port: z.number().int().positive(),
  groupId: z.string(),
  inviteToken: z.string(),
});
export type JoinPayload = z.infer<typeof JoinPayload>;

/** Envelope for every message on the socket. Signature covers `body`. */
export const Envelope = z.object({
  v: z.literal(PROTOCOL_VERSION),
  id: z.string(),
  sig: z.string(),
  body: z.unknown(),
});
export type Envelope = z.infer<typeof Envelope>;
