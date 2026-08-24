import TcpSocket from "react-native-tcp-socket";
import type { Bytes } from "../platform/bytes";
import { createSequenceGuard, verifyFrame } from "../platform/envelope";
import { createFrameSender } from "../platform/frameSender";
import { createFrameReader, encodeFrame } from "../platform/framing";

type ConnectedSocket = ReturnType<typeof TcpSocket.createConnection>;

export type SpikeServerOptions = {
  port: number;
  groupSecret: Bytes;
  deviceId: string;
  onLog: (message: string) => void;
  onReject: (reason: string, detail: string) => void;
};

export type SpikeServer = {
  stop: () => void;
  liveConnections: () => number;
  framesAccepted: () => number;
};

export const startSpikeServer = ({
  port,
  groupSecret,
  deviceId,
  onLog,
  onReject,
}: SpikeServerOptions): Promise<SpikeServer> =>
  new Promise((resolve, reject) => {
    const guard = createSequenceGuard();
    const sender = createFrameSender(deviceId, groupSecret);
    const sockets = new Set<ConnectedSocket>();
    let framesAccepted = 0;

    const server = TcpSocket.createServer((socket) => {
      sockets.add(socket);
      onLog(`client connected from ${socket.remoteAddress ?? "unknown"}`);
      onLog(`this host is reachable on ${socket.localAddress ?? "unknown"}:${port}`);

      const readFrames = createFrameReader(async (raw) => {
        const verdict = await verifyFrame(raw, groupSecret, guard);

        if (verdict.kind === "rejected") {
          onReject(verdict.reason, verdict.detail);
          return;
        }

        framesAccepted++;
        onLog(`accepted frame seq ${verdict.envelope.seq} from ${verdict.envelope.from}`);

        const reply = await sender.sign({ type: "pong", echoOf: verdict.envelope.id });
        socket.write(encodeFrame(reply));
      });

      socket.on("data", (chunk) => void readFrames(chunk.toString()));
      socket.on("error", (error) => onLog(`socket error: ${error.message}`));
      socket.on("close", () => {
        sockets.delete(socket);
        onLog("client disconnected");
      });
    });

    server.on("error", (error) => reject(error));

    server.listen({ port, host: "0.0.0.0", reuseAddress: true }, () => {
      onLog(`listening on port ${port}`);
      resolve({
        stop: () => {
          for (const socket of sockets) socket.destroy();
          sockets.clear();
          server.close();
        },
        liveConnections: () => sockets.size,
        framesAccepted: () => framesAccepted,
      });
    });
  });
