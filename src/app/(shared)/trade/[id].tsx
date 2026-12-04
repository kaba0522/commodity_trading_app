import { useLocalSearchParams } from "expo-router";
import { stringParam } from "@/features/negotiation/utils";
import { TradeDetailsScreen } from "@/features/notifications/screens/TradeDetailsScreen";

export default function TradeDetailsRoute() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  return <TradeDetailsScreen tradeId={stringParam(params.id)} />;
}
