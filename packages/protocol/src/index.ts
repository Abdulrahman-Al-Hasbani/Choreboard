import { z } from "zod";

/** Bumped only when a change makes an older build unable to read the wire format. */
export const PROTOCOL_VERSION = 1;

/**
 * A plain number, never a literal. A frame from another version has to parse far
 * enough for us to answer "update the app" instead of failing as unreadable
 * noise, which is the only thing that makes version negotiation possible.
 */
const version = z.number().int().positive();

export const isSupportedVersion = (v: number): boolean => v === PROTOCOL_VERSION;

/**
 * Payload encoded in the QR code the host tablet displays. The group secret is
 * deliberately absent: the client trades `inviteToken` for it during the
 * handshake, so a photo of the QR does not grant permanent signing capability.
 */
export const JoinPayload = z.object({
  v: version,
  host: z.string().min(1),
  port: z.number().int().positive().max(65535),
  groupId: z.string().min(1),
  inviteToken: z.string().min(1),
});
export type JoinPayload = z.infer<typeof JoinPayload>;

/**
 * Every frame on the socket.
 *
 * `sig` covers every other field, so `v`, `from` and `seq` cannot be rewritten
 * in flight. `from` plus `seq` is what defeats replay: a receiver drops any
 * frame whose seq it has already seen from that sender, so a captured "loaded"
 * frame cannot be pushed back onto the LAN an hour later. Integrity and
 * freshness, no confidentiality, which is the V1 threat model.
 */
export const Envelope = z.object({
  v: version,
  /** Correlates a reply with its request. Unique per sender, not ordered. */
  id: z.string().min(1),
  /** Device id of the sender. */
  from: z.string().min(1),
  /** Strictly increasing per sender, and persisted across restarts. */
  seq: z.number().int().nonnegative(),
  /** Host epoch ms as the sender believes it to be. Advisory: never the authority for anything in the event log. */
  sentAt: z.number().int().nonnegative(),
  sig: z.string().min(1),
  body: z.unknown(),
});
export type Envelope = z.infer<typeof Envelope>;

/** An envelope before it has been signed. */
export type UnsignedEnvelope = Omit<Envelope, "sig">;

/**
 * Canonical JSON. Both ends have to build byte-identical input or every
 * signature fails, so key order cannot be left to insertion order.
 */
const canonical = (value: unknown): string => {
  if (value === undefined) return "null";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;

  const entries = Object.entries(value)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : 1));

  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
};

/**
 * The exact string that gets HMAC signed with the group secret: the whole
 * envelope except `sig`. Signing only `body` would leave everything around it
 * open to tampering. The HMAC itself belongs in the platform layer, protocol
 * stays free of crypto and I/O.
 */
export const signingInput = (envelope: UnsignedEnvelope): string => canonical(envelope);
