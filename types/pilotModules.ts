/** Feature gates for phased marketplace capabilities (persisted via ConfigContext). */
export const PILOT_MODULE_KEYS = [
  'recurringPlans',
  'smartScheduling',
  'multiAddress',
  'corpBilling',
  'ratingBreakdown',
  'shopChatMedia',
  'garmentTracking',
  'wishlistBundles',
  'smbTemplates',
  'vatReceipts',
  'voiceSearch',
  'walletPayLayers',
  'driverLabs',
  'adminOpsLabs',
  'aiLabs',
  'platformLabs',
  'trustLabs',
] as const;

export type PilotModuleKey = (typeof PILOT_MODULE_KEYS)[number];

export type PilotModules = Record<PilotModuleKey, boolean>;
