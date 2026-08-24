import { describe, expect, it } from "vitest";
import { createFrameReader, encodeFrame } from "../src/platform/framing";

const envelope = (seq: number) => ({
  v: 1,
  id: `m-${seq}`,
  from: "device-a",
  seq,
  sentAt: 1_700_000_000_000,
  sig: "deadbeef",
  body: { type: "ping" },
});

const collect = () => {
  const frames: string[] = [];
  return {
    frames,
    read: createFrameReader((raw) => {
      frames.push(raw);
    }),
  };
};

const seqOf = (raw: string | undefined): number => JSON.parse(raw ?? "{}").seq;

describe("createFrameReader", () => {
  it("reads a whole frame", async () => {
    const { frames, read } = collect();
    await read(encodeFrame(envelope(1)));
    expect(frames).toHaveLength(1);
    expect(seqOf(frames[0])).toBe(1);
  });

  it("reassembles a frame split across chunks, which is what TCP actually delivers", async () => {
    const { frames, read } = collect();
    const wire = encodeFrame(envelope(7));

    for (const character of wire) await read(character);

    expect(frames).toHaveLength(1);
    expect(seqOf(frames[0])).toBe(7);
  });

  it("splits several frames arriving in one chunk", async () => {
    const { frames, read } = collect();
    await read(encodeFrame(envelope(1)) + encodeFrame(envelope(2)) + encodeFrame(envelope(3)));
    expect(frames.map(seqOf)).toEqual([1, 2, 3]);
  });

  it("holds a partial frame back until its delimiter arrives", async () => {
    const { frames, read } = collect();
    const wire = encodeFrame(envelope(9));

    await read(wire.slice(0, 12));
    expect(frames).toHaveLength(0);

    await read(wire.slice(12));
    expect(frames).toHaveLength(1);
  });

  it("ignores empty lines rather than emitting unparseable frames", async () => {
    const { frames, read } = collect();
    await read("\n\n" + encodeFrame(envelope(4)));
    expect(frames).toHaveLength(1);
  });

  it("finishes one slow frame before starting the next, so a replay guard sees them in order", async () => {
    const order: number[] = [];
    const read = createFrameReader(async (raw) => {
      const seq = seqOf(raw);
      await new Promise((resolve) => setTimeout(resolve, seq === 1 ? 20 : 0));
      order.push(seq);
    });

    await read(encodeFrame(envelope(1)) + encodeFrame(envelope(2)));

    expect(order).toEqual([1, 2]);
  });
});

describe("encodeFrame", () => {
  it("never emits a raw newline inside a frame, which is what makes the delimiter safe", () => {
    const wire = encodeFrame({ ...envelope(1), body: { note: "line one\nline two\ttabbed" } });
    expect(wire.indexOf("\n")).toBe(wire.length - 1);
  });
});
