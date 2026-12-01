import { Tabs } from "expo-router";

/**
 * Buyer tabs (Browse is first + default). The bottom bar is global in the
 * root layout, so the native tab bar is hidden here to avoid a duplicate.
 */
export default function BuyerTabsLayout() {
  return (
    <Tabs
      initialRouteName="browse"
      screenOptions={{ headerShown: false, tabBarStyle: { display: "none" } }}
    >
      <Tabs.Screen name="browse" options={{ title: "Browse" }} />
      <Tabs.Screen name="trades" options={{ title: "Trades" }} />
      <Tabs.Screen name="post-req" options={{ title: "Post req" }} />
      <Tabs.Screen name="freight" options={{ title: "Freight" }} />
    </Tabs>
  );
}
