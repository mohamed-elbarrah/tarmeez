import { routeMetadata } from "../../_route-metadata";

import { CommerceDataPage } from "@/components/features/commerce/CommerceDataPage";
export function generateMetadata({ params }: PageProps<"/[locale]/customers">) {
  return routeMetadata(params, "customers");
}
export default function CustomersRoute() { return <CommerceDataPage resource="customers" />; }
