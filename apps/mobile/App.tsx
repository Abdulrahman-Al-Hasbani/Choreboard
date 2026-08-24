import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { EventLogSpike } from "./src/spikes/EventLogSpike";
import { NotificationSpike } from "./src/spikes/NotificationSpike";
import type { SpikeId } from "./src/spikes/registry";
import { SignedFrameSpike } from "./src/spikes/SignedFrameSpike";
import { SpikeListScreen } from "./src/spikes/SpikeListScreen";
import { TcpServerSpike } from "./src/spikes/TcpServerSpike";
import { colors } from "./src/ui/theme";

type Route = { name: "list" } | { name: "spike"; id: SpikeId };

const CurrentScreen = ({
  route,
  onBack,
  onOpen,
}: {
  route: Route;
  onBack: () => void;
  onOpen: (id: SpikeId) => void;
}) => {
  if (route.name === "list") return <SpikeListScreen onOpen={onOpen} />;

  switch (route.id) {
    case "S0-1":
      return <TcpServerSpike onBack={onBack} />;
    case "S0-2":
      return <NotificationSpike onBack={onBack} />;
    case "S0-3":
      return <EventLogSpike onBack={onBack} />;
    case "S0-4":
      return <SignedFrameSpike onBack={onBack} />;
  }
};

export default function App() {
  const [route, setRoute] = useState<Route>({ name: "list" });

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <StatusBar style="light" />
        <View style={{ flex: 1 }}>
          <CurrentScreen
            route={route}
            onBack={() => setRoute({ name: "list" })}
            onOpen={(id) => setRoute({ name: "spike", id })}
          />
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
