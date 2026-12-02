import { routeMetadata } from "../../_route-metadata";

import { ConnectionsPage } from "@/components/features/connections/ConnectionsPage";

export function generateMetadata({ params }: PageProps<"/[locale]/connections">) {
  return routeMetadata(params, "connections");
}

export default function ConnectionsRoute() { return <ConnectionsPage />; }
