import { routeMetadata } from "../../_route-metadata";

import { TeamPage } from "@/components/features/team/TeamPage";
export function generateMetadata({ params }: PageProps<"/[locale]/team">) {
  return routeMetadata(params, "team");
}
export default function TeamRoute() { return <TeamPage />; }
