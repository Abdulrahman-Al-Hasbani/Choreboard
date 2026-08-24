import { PROTOCOL_VERSION, type Envelope } from "@choreboard/protocol";
import { View } from "react-native";
import { toHex, type Bytes } from "../platform/bytes";
import { GROUP_SECRET_BYTES, randomBytes } from "../platform/crypto";
import { createSequenceGuard, signEnvelope, verifyFrame } from "../platform/envelope";
import { describeError, logFail, logInfo, logPass, useSpikeLog } from "../platform/spikeLog";
import { ActionButton } from "../ui/ActionButton";
import { SpikeScreen } from "../ui/SpikeScreen";
import { spacing } from "../ui/theme";

const SENDER = "device-under-test";

const expectRejection = async (
  description: string,
  frame: string,
  secret: Bytes,
  expected: string,
): Promise<boolean> => {
  const verdict = await verifyFrame(frame, secret, createSequenceGuard());

  if (verdict.kind === "accepted") {
    logFail(`${description}: accepted, it should have been rejected as ${expected}`);
    return false;
  }
  if (verdict.reason !== expected) {
    logFail(`${description}: rejected as ${verdict.reason}, expected ${expected}`);
    return false;
  }

  logInfo(`${description}: rejected as ${verdict.reason}`);
  return true;
};

const runChecks = async () => {
  const secret = randomBytes(GROUP_SECRET_BYTES);
  logInfo(`group secret is ${secret.length} bytes from expo-crypto`);

  const signingStartedAt = Date.now();
  const signed = await signEnvelope(
    {
      v: PROTOCOL_VERSION,
      id: "message-1",
      from: SENDER,
      seq: 1,
      sentAt: Date.now(),
      body: { type: "block.loaded", cycleEndsAt: 1_700_000_100_000 },
    },
    secret,
  );
  logInfo(`HMAC-SHA-256 built from expo-crypto digests in ${Date.now() - signingStartedAt}ms`);
  logInfo(`signature is ${signed.sig.length} hex characters`);

  const guard = createSequenceGuard();
  const honest = await verifyFrame(JSON.stringify(signed), secret, guard);
  if (honest.kind !== "accepted") {
    logFail(`an honest frame was rejected as ${honest.reason}: ${honest.detail}`);
    return;
  }
  logInfo("honest frame accepted");

  const replayed = await verifyFrame(JSON.stringify(signed), secret, guard);
  if (replayed.kind === "accepted" || replayed.reason !== "replayed") {
    logFail("a captured frame was accepted a second time, replay protection is not working");
    return;
  }
  logInfo("the same frame sent twice was dropped as a replay");

  const tamperedBody: Envelope = { ...signed, body: { type: "block.unloaded" } };
  const tamperedSeq: Envelope = { ...signed, seq: signed.seq + 1 };
  const tamperedVersion: Envelope = { ...signed, v: PROTOCOL_VERSION + 1 };

  const outcomes = [
    await expectRejection(
      "body swapped after signing",
      JSON.stringify(tamperedBody),
      secret,
      "bad-signature",
    ),
    await expectRejection(
      "sequence rewritten in flight",
      JSON.stringify(tamperedSeq),
      secret,
      "bad-signature",
    ),
    await expectRejection(
      "signed with the wrong secret",
      JSON.stringify(signed),
      randomBytes(GROUP_SECRET_BYTES),
      "bad-signature",
    ),
    await expectRejection(
      "frame from a newer protocol",
      JSON.stringify(tamperedVersion),
      secret,
      "unsupported-version",
    ),
    await expectRejection("not JSON at all", "{definitely not json", secret, "unparseable"),
    await expectRejection("missing required fields", JSON.stringify({ v: 1 }), secret, "malformed"),
  ];

  if (outcomes.every(Boolean)) {
    logPass(
      "HMAC works from expo-crypto digests, and every tampered or replayed frame was refused",
    );
  }
};

export const SignedFrameSpike = ({ onBack }: { onBack: () => void }) => {
  const reset = useSpikeLog((state) => state.reset);

  const run = async () => {
    reset();
    try {
      await runChecks();
    } catch (error) {
      logFail(`threw: ${describeError(error)}`);
    }
  };

  return (
    <SpikeScreen
      id="S0-4"
      title="Signed frames survive tampering"
      question="Can expo-crypto build a working HMAC, and does the envelope reject tampering and replays?"
      onBack={onBack}
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        <ActionButton label="Run all checks" onPress={run} />
        <ActionButton
          label="Show a secret"
          tone="neutral"
          onPress={() => logInfo(`random 32 bytes: ${toHex(randomBytes(GROUP_SECRET_BYTES))}`)}
        />
      </View>
    </SpikeScreen>
  );
};
