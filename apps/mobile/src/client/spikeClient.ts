import type { Envelope } from "@choreboard/protocol";
import TcpSocket from "react-native-tcp-socket";
import type { Bytes } from "../platform/bytes";
import { createSequenceGuard, verifyFrame } from "../platform/envelope";
import { createFrameSender } from "../platform/frameSender";
import { createFrameReader, encodeFrame } from "../platform/framing";

export type SpikeClientOptions = {
  host: string;
  port: number;
  groupSecret: Bytes;
  deviceId: string;
  onLog: (message: string) => void;
  onReject: (reason: string, detail: string) => void;
};

export type SpikeClient = {
  sendPing: () => Promise<void>;
  replayLastFrame: () => Promise<void>;
  sendTamperedFrame: () => Promise<void>;
  disconnect: () => void;
};

export const connectSpikeClient = ({
  host,
  port,
  groupSecret,
  deviceId,
  onLog,
  onReject,
}: SpikeClientOptions): Promise<SpikeClient> =>
  new Promise((resolve, reject) => {
    const guard = createSequenceGuard();
    const sender = createFrameSender(deviceId, groupSecret);
    let lastSent: Envelope | null = null;

    const socket = TcpSocket.createConnection({ host, port }, () => {
      onLog(`connected to ${host}:${port}`);

      resolve({
        sendPing: async () => {
          const envelope = await sender.sign({ type: "ping" });
          onLog(`sending seq ${envelope.seq}`);
          lastSent = envelope;
          socket.write(encodeFrame(envelope));
        },

        replayLastFrame: async () => {
          if (!lastSent) {
            onLog("nothing sent yet, send a ping first");
            return;
          }
          onLog(`replaying the captured frame with seq ${lastSent.seq}, the host should drop it`);
          socket.write(encodeFrame(lastSent));
        },

        sendTamperedFrame: async () => {
          const envelope = await sender.sign({ type: "ping" });
          const tampered = { ...envelope, body: { type: "block.loaded" } };
          onLog("sending a frame whose body was swapped after signing");
          socket.write(encodeFrame(tampered));
        },

        disconnect: () => socket.destroy(),
      });
    });

    const readFrames = createFrameReader(async (raw) => {
      const verdict = await verifyFrame(raw, groupSecret, guard);
      if (verdict.kind === "rejected") {
        onReject(verdict.reason, verdict.detail);
        return;
      }
      onLog(`host replied, seq ${verdict.envelope.seq}`);
    });

    socket.on("data", (chunk) => void readFrames(chunk.toString()));

    socket.on("error", (error) => {
      onLog(`connection error: ${error.message}`);
      reject(error);
    });

    socket.on("close", () => onLog("connection closed"));
  });
