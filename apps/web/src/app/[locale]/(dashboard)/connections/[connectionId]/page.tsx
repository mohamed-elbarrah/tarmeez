import { routeMetadata } from "../../../_route-metadata";

import { ConnectionDetailPage } from "@/components/features/connections/ConnectionDetailPage";

export function generateMetadata({ params }: PageProps<"/[locale]/connections/[connectionId]">) {
  return routeMetadata(params, "connectionDetail");
}

export default function ConnectionDetailRoute() { return <ConnectionDetailPage />; }
