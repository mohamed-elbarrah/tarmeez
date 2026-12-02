export type AdPlatformName = "Meta" | "Google" | "TikTok" | "Snapchat";

export const platformPalette: Record<AdPlatformName, string> = {
  Meta: "light-dark(#0866ff, #5896ff)",
  Google: "light-dark(#25823d, #34a853)",
  TikTok: "#fe2c55",
  Snapchat: "oklch(0.828 0.189 84.429)",
};
