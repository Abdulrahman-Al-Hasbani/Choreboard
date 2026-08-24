import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { connectSpikeClient, type SpikeClient } from "../client/spikeClient";
import { startSpikeServer, type SpikeServer } from "../host/spikeServer";
import { fromHex } from "../platform/bytes";
import { describeError, logFail, logInfo, useSpikeLog } from "../platform/spikeLog";
import { ActionButton } from "../ui/ActionButton";
import { Field } from "../ui/Field";
import { SpikeScreen } from "../ui/SpikeScreen";
import { colors, monospace, spacing } from "../ui/theme";

/** Both devices have to agree on this by hand. The real exchange is S3-10. */
const DEMO_SECRET_HEX = "1f8b3c5d7e9a0b2c4d6e8f0a1b3c5d7e9f8a6b4c2d0e1f3a5b7c9d0e2f4a6b8c";

const KEEP_AWAKE_TAG = "choreboard-spike";

const formatUptime = (ms: number) => {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours}h ${minutes}m ${seconds}s`;
};

export const TcpServerSpike = ({ onBack }: { onBack: () => void }) => {
  const reset = useSpikeLog((state) => state.reset);
  const server = useRef<SpikeServer | null>(null);
  const client = useRef<SpikeClient | null>(null);

  const [port, setPort] = useState("8737");
  const [hostAddress, setHostAddress] = useState("127.0.0.1");
  const [secretHex, setSecretHex] = useState(DEMO_SECRET_HEX);
  const [hosting, setHosting] = useState(false);
  const [connected, setConnected] = useState(false);
  const [keepAwake, setKeepAwake] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [uptime, setUptime] = useState(0);

  useEffect(() => {
    if (startedAt === null) return;
    const timer = setInterval(() => setUptime(Date.now() - startedAt), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);

  useEffect(
    () => () => {
      server.current?.stop();
      client.current?.disconnect();
    },
    [],
  );

  const groupSecret = () => fromHex(secretHex.trim());
  const rejectionLogger = (reason: string, detail: string) =>
    logInfo(`rejected: ${reason}, ${detail}`);

  const toggleKeepAwake = async () => {
    try {
      if (keepAwake) {
        await deactivateKeepAwake(KEEP_AWAKE_TAG);
        logInfo("screen may sleep again");
      } else {
        await activateKeepAwakeAsync(KEEP_AWAKE_TAG);
        logInfo("screen will stay on");
      }
      setKeepAwake(!keepAwake);
    } catch (error) {
      logFail(`keep awake threw: ${describeError(error)}`);
    }
  };

  const startHosting = async () => {
    reset();
    try {
      server.current = await startSpikeServer({
        port: Number.parseInt(port, 10),
        groupSecret: groupSecret(),
        deviceId: "host-tablet",
        onLog: logInfo,
        onReject: rejectionLogger,
      });
      setHosting(true);
      setStartedAt(Date.now());
    } catch (error) {
      logFail(`server failed to start: ${describeError(error)}`);
    }
  };

  const stopHosting = () => {
    server.current?.stop();
    server.current = null;
    setHosting(false);
    setStartedAt(null);
    logInfo("server stopped");
  };

  const connect = async () => {
    try {
      client.current = await connectSpikeClient({
        host: hostAddress.trim(),
        port: Number.parseInt(port, 10),
        groupSecret: groupSecret(),
        deviceId: "client-phone",
        onLog: logInfo,
        onReject: rejectionLogger,
      });
      setConnected(true);
      if (startedAt === null) setStartedAt(Date.now());
    } catch (error) {
      logFail(`could not connect: ${describeError(error)}`);
    }
  };

  const disconnect = () => {
    client.current?.disconnect();
    client.current = null;
    setConnected(false);
    logInfo("client disconnected");
  };

  return (
    <SpikeScreen
      id="S0-1"
      title="TCP server stays alive"
      question="Can a mounted tablet hold a socket open all day, and does react-native-tcp-socket work at all under the New Architecture?"
      onBack={onBack}
    >
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        <Field
          label="Port"
          value={port}
          onChangeText={setPort}
          keyboardType="numeric"
          editable={!hosting}
        />
        <Field
          label="Host address"
          value={hostAddress}
          onChangeText={setHostAddress}
          editable={!connected}
        />
      </View>

      <Field
        label="Group secret, hex, must match on both devices"
        value={secretHex}
        onChangeText={setSecretHex}
      />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        <ActionButton
          label={hosting ? "Stop hosting" : "Start hosting"}
          tone={hosting ? "danger" : "primary"}
          onPress={hosting ? stopHosting : startHosting}
        />
        <ActionButton
          label={keepAwake ? "Allow sleep" : "Keep screen on"}
          tone="neutral"
          onPress={toggleKeepAwake}
        />
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        <ActionButton
          label={connected ? "Disconnect" : "Connect as client"}
          tone={connected ? "danger" : "primary"}
          onPress={connected ? disconnect : connect}
        />
        <ActionButton
          label="Send ping"
          tone="neutral"
          disabled={!connected}
          onPress={() => void client.current?.sendPing()}
        />
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        <ActionButton
          label="Replay last frame"
          tone="neutral"
          disabled={!connected}
          onPress={() => void client.current?.replayLastFrame()}
        />
        <ActionButton
          label="Send tampered frame"
          tone="neutral"
          disabled={!connected}
          onPress={() => void client.current?.sendTamperedFrame()}
        />
      </View>

      {startedAt !== null && (
        <Text style={{ color: colors.text, fontFamily: monospace }}>
          up {formatUptime(uptime)} connections {server.current?.liveConnections() ?? 0} frames{" "}
          {server.current?.framesAccepted() ?? 0}
        </Text>
      )}

      <Text style={{ color: colors.textMuted, fontSize: 12 }}>
        Host on the tablet, connect from a phone on the same wifi. The host prints its own LAN
        address as soon as the first client connects. Leave it running overnight, plugged in, and
        read the uptime in the morning.
      </Text>
    </SpikeScreen>
  );
};
