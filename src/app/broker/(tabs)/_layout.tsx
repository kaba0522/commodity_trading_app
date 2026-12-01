import { Tabs } from "expo-router";

/** Broker tabs: Browse + My Trades. The bottom bar is global in the root layout. */
export default function BrokerTabsLayout() {
  return (
    <Tabs
      initialRouteName="browse"
      screenOptions={{ headerShown: false, tabBarStyle: { display: "none" } }}
    >
      <Tabs.Screen name="browse" options={{ title: "Browse" }} />
      <Tabs.Screen name="trades" options={{ title: "My Trades" }} />
    </Tabs>
  );
}
