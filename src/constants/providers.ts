export type ProviderTypeKey =
  | "PHOTOGRAPHER"
  | "VIDEOGRAPHER"
  | "CINEMATOGRAPHER"
  | "FREELANCER"
  | "STUDIO"
  | "EQUIPMENT_RENTAL"
  | "VIDEO_EDITOR"
  | "PRODUCTION_PROFESSIONAL";

export const PROVIDER_TYPE_LABELS: Readonly<Record<ProviderTypeKey, string>> = {
  PHOTOGRAPHER: "Photographer",
  VIDEOGRAPHER: "Videographer",
  CINEMATOGRAPHER: "Cinematographer",
  FREELANCER: "Freelancer",
  STUDIO: "Studio",
  EQUIPMENT_RENTAL: "Equipment rental",
  VIDEO_EDITOR: "Video editor",
  PRODUCTION_PROFESSIONAL: "Production professional",
};
