import { routeMetadata } from "../../_route-metadata";

import { CommerceDataPage } from "@/components/features/commerce/CommerceDataPage";
export function generateMetadata({ params }: PageProps<"/[locale]/orders">) {
  return routeMetadata(params, "orders");
}
export default function OrdersRoute() { return <CommerceDataPage resource="orders" />; }
