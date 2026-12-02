import { routeMetadata } from "../../_route-metadata";

import { CommerceDataPage } from "@/components/features/commerce/CommerceDataPage";
export function generateMetadata({ params }: PageProps<"/[locale]/products">) {
  return routeMetadata(params, "products");
}
export default function ProductsRoute() { return <CommerceDataPage resource="products" />; }
