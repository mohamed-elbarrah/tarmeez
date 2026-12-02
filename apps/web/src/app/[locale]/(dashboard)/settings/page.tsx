import { routeMetadata } from "../../_route-metadata";

import { SettingsPage } from "@/components/features/settings/SettingsPage";
export function generateMetadata({ params }: PageProps<"/[locale]/settings">) {
  return routeMetadata(params, "settings");
}
export default function SettingsRoute() { return <SettingsPage />; }
