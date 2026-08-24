import type { Envelope } from "@choreboard/protocol";

/**
 * Newline delimited JSON. TCP is a byte stream with no message boundaries, and
 * JSON.stringify never emits a raw newline, so the delimiter cannot collide with
 * frame content. See the framing OPEN item in documentation/architecture/protocol.md.
 */
export const FRAME_DELIMITER = "\n";

export const encodeFrame = (envelope: Envelope): string =>
  JSON.stringify(envelope) + FRAME_DELIMITER;

/**
 * Frames are handled one at a time even when several arrive in the same chunk.
 * Verifying concurrently would let the replay guard record sequence numbers out
 * of order, which is the very thing it exists to prevent.
 */
export const createFrameReader = (onFrame: (raw: string) => void | Promise<void>) => {
  let pending = "";
  let handled: Promise<void> = Promise.resolve();

  return (chunk: string): Promise<void> => {
    pending += chunk;

    let boundary = pending.indexOf(FRAME_DELIMITER);
    while (boundary >= 0) {
      const raw = pending.slice(0, boundary);
      pending = pending.slice(boundary + FRAME_DELIMITER.length);
      if (raw.length > 0) handled = handled.then(() => onFrame(raw));
      boundary = pending.indexOf(FRAME_DELIMITER);
    }

    return handled;
  };
};
