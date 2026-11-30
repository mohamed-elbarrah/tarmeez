import { OverviewPage } from "@/components/features/dashboard/OverviewPage";
import { routeMetadata } from "../../_route-metadata";

export function generateMetadata({ params }: PageProps<"/[locale]/dashboard">) {
  return routeMetadata(params, "overview");
}

export default function MerchantOverviewRoute() {
  return <OverviewPage />;
}
