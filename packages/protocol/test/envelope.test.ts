import { describe, expect, it } from "vitest";
import {
  Envelope,
  JoinPayload,
  PROTOCOL_VERSION,
  isSupportedVersion,
  signingInput,
  type UnsignedEnvelope,
} from "../src/index";

const unsigned: UnsignedEnvelope = {
  v: PROTOCOL_VERSION,
  id: "m-1",
  from: "device-a",
  seq: 7,
  sentAt: 1_700_000_000_000,
  body: { type: "block.loaded", cycleEndsAt: 1_700_000_100_000 },
};

const signed = { ...unsigned, sig: "deadbeef" };

describe("version negotiation", () => {
  it("parses a frame from an unsupported version so we can answer it", () => {
    const parsed = Envelope.safeParse({ ...signed, v: 99 });

    expect(parsed.success).toBe(true);
    expect(parsed.success && isSupportedVersion(parsed.data.v)).toBe(false);
  });

  it("parses a QR payload from an unsupported version so we can say update the app", () => {
    const parsed = JoinPayload.safeParse({
      v: 99,
      host: "192.168.1.20",
      port: 8737,
      groupId: "g-1",
      inviteToken: "t-1",
    });

    expect(parsed.success).toBe(true);
    expect(parsed.success && isSupportedVersion(parsed.data.v)).toBe(false);
  });

  it("accepts only the current version", () => {
    expect(isSupportedVersion(PROTOCOL_VERSION)).toBe(true);
    expect(isSupportedVersion(PROTOCOL_VERSION + 1)).toBe(false);
  });
});

describe("signingInput", () => {
  it("does not depend on key order", () => {
    const reordered: UnsignedEnvelope = {
      body: { cycleEndsAt: 1_700_000_100_000, type: "block.loaded" },
      sentAt: unsigned.sentAt,
      seq: unsigned.seq,
      from: unsigned.from,
      id: unsigned.id,
      v: unsigned.v,
    };

    expect(signingInput(reordered)).toBe(signingInput(unsigned));
  });

  it("covers every field outside the signature, not just the body", () => {
    const baseline = signingInput(unsigned);

    expect(signingInput({ ...unsigned, v: 2 })).not.toBe(baseline);
    expect(signingInput({ ...unsigned, id: "m-2" })).not.toBe(baseline);
    expect(signingInput({ ...unsigned, from: "device-b" })).not.toBe(baseline);
    expect(signingInput({ ...unsigned, seq: 8 })).not.toBe(baseline);
    expect(signingInput({ ...unsigned, sentAt: 1 })).not.toBe(baseline);
    expect(signingInput({ ...unsigned, body: { type: "block.unloaded" } })).not.toBe(baseline);
  });

  it("ignores the signature itself, so a receiver can verify what a sender signed", () => {
    const { sig: _sig, ...received } = signed;

    expect(signingInput(received)).toBe(signingInput(unsigned));
  });

  it("distinguishes nested structures that stringify alike", () => {
    expect(signingInput({ ...unsigned, body: { a: [1, 2] } })).not.toBe(
      signingInput({ ...unsigned, body: { a: [1, 2, 3] } }),
    );
  });
});
