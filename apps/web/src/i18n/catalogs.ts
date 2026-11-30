import enAuth from "./messages/en/auth.json";
import arAuth from "./messages/ar/auth.json";
import enDashboard from "./messages/en/dashboard.json";
import arDashboard from "./messages/ar/dashboard.json";
import enLanding from "./messages/en/landing.json";
import arLanding from "./messages/ar/landing.json";
import enCommerce from "./messages/en/commerce.json";
import arCommerce from "./messages/ar/commerce.json";
import enConnections from "./messages/en/connections.json";
import arConnections from "./messages/ar/connections.json";
import enOverview from "./messages/en/overview.json";
import arOverview from "./messages/ar/overview.json";
import enSettings from "./messages/en/settings.json";
import arSettings from "./messages/ar/settings.json";
import enTeam from "./messages/en/team.json";
import arTeam from "./messages/ar/team.json";
import enRoutes from "./messages/en/routes.json";
import arRoutes from "./messages/ar/routes.json";
import enCommon from "./messages/en/common.json";
import arCommon from "./messages/ar/common.json";
import enAds from "./messages/en/ads.json";
import arAds from "./messages/ar/ads.json";
import enAdsCampaigns from "./messages/en/ads-campaigns.json";
import arAdsCampaigns from "./messages/ar/ads-campaigns.json";

const english = { ...enAuth, ...enDashboard, Landing: enLanding, Ads: enAds.Ads, AdsCampaigns: enAdsCampaigns.AdsCampaigns, Commerce: enCommerce, Connections: enConnections, Overview: enOverview, Settings: enSettings, Team: enTeam, Routes: enRoutes, Common: enCommon, LocaleSwitcher: { label: "Language" }, Metadata: { description: "Commerce insights for your Salla store." } };

export const catalogs = {
  en: english,
  ar: { ...arAuth, ...arDashboard, Landing: arLanding, Ads: arAds.Ads, AdsCampaigns: arAdsCampaigns.AdsCampaigns, Commerce: arCommerce, Connections: arConnections, Overview: arOverview, Settings: arSettings, Team: arTeam, Routes: arRoutes, Common: arCommon, LocaleSwitcher: { label: "اللغة" }, Metadata: { description: "رؤى تجارية لمتجرك على سلة." } },
} satisfies Record<"en" | "ar", typeof english>;
