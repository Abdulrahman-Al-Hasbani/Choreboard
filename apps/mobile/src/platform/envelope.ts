import {
  Envelope,
  PROTOCOL_VERSION,
  isSupportedVersion,
  signingInput,
  type UnsignedEnvelope,
} from "@choreboard/protocol";
import { equalsInConstantTime, fromHex, toHex, type Bytes } from "./bytes";
import { hmacSha256OfText } from "./crypto";

export type VerifiedFrame = { kind: "accepted"; envelope: Envelope };

export type RejectedFrame = {
  kind: "rejected";
  reason: "unparseable" | "malformed" | "unsupported-version" | "bad-signature" | "replayed";
  detail: string;
};

export type FrameVerdict = VerifiedFrame | RejectedFrame;

export const signEnvelope = async (unsigned: UnsignedEnvelope, key: Bytes): Promise<Envelope> => ({
  ...unsigned,
  sig: toHex(await hmacSha256OfText(key, signingInput(unsigned))),
});

const signatureMatches = async (envelope: Envelope, key: Bytes): Promise<boolean> => {
  const { sig, ...unsigned } = envelope;
  const expected = await hmacSha256OfText(key, signingInput(unsigned));

  try {
    return equalsInConstantTime(fromHex(sig), expected);
  } catch {
    return false;
  }
};

/** Tracks the highest sequence number accepted per sender, which is what stops replays. */
export const createSequenceGuard = () => {
  const highestSeen = new Map<string, number>();

  return {
    isFresh: (from: string, seq: number) => seq > (highestSeen.get(from) ?? -1),
    record: (from: string, seq: number) => highestSeen.set(from, seq),
    forget: () => highestSeen.clear(),
  };
};

export type SequenceGuard = ReturnType<typeof createSequenceGuard>;

export const verifyFrame = async (
  raw: string,
  key: Bytes,
  guard: SequenceGuard,
): Promise<FrameVerdict> => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { kind: "rejected", reason: "unparseable", detail: "not JSON" };
  }

  const envelope = Envelope.safeParse(parsed);
  if (!envelope.success) {
    return {
      kind: "rejected",
      reason: "malformed",
      detail: envelope.error.issues[0]?.message ?? "",
    };
  }

  if (!isSupportedVersion(envelope.data.v)) {
    return {
      kind: "rejected",
      reason: "unsupported-version",
      detail: `frame is v${envelope.data.v}, this build speaks v${PROTOCOL_VERSION}`,
    };
  }

  if (!(await signatureMatches(envelope.data, key))) {
    return { kind: "rejected", reason: "bad-signature", detail: "HMAC does not match" };
  }

  const { from, seq } = envelope.data;
  if (!guard.isFresh(from, seq)) {
    return { kind: "rejected", reason: "replayed", detail: `seq ${seq} already seen from ${from}` };
  }
  guard.record(from, seq);

  return { kind: "accepted", envelope: envelope.data };
};
