import { Tabs } from "expo-router";

/**
 * Seller tabs. Browse (buyer requirements) is first + default.
 * The Add listing tab serves the My Listings dashboard
 * (`backHome` in the prototype); the form is a Stack screen above tabs
 * (`../add-listing-form`) so back navigation returns to the dashboard.
 * The bottom bar is global in the root layout, so the native tab bar is
 * hidden here to avoid a duplicate.
 */
export default function SellerTabsLayout() {
  return (
    <Tabs
      initialRouteName="requirements"
      screenOptions={{ headerShown: false, tabBarStyle: { display: "none" } }}
    >
      <Tabs.Screen name="requirements" options={{ title: "Browse" }} />
      <Tabs.Screen name="orders" options={{ title: "Trades" }} />
      <Tabs.Screen name="add-listing" options={{ title: "My Listings" }} />
      <Tabs.Screen name="transport" options={{ title: "Freight" }} />
      <Tabs.Screen name="seller-profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
