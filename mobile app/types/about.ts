export interface AppFeatureOverviewItem {
  id: string;
  titleEn: string;
  titleTa: string;
  descriptionEn: string;
  descriptionTa: string;
  statusEn: string;
  statusTa: string;
  iconName: 'leaf' | 'cow' | 'chart' | 'cloud' | 'bell' | 'shield';
}

export interface ReleaseHighlightItem {
  id: string;
  versionLabel: string;
  stageLabelEn: string;
  stageLabelTa: string;
  titleEn: string;
  titleTa: string;
  bulletsEn: string[];
  bulletsTa: string[];
}

export interface OpenSourceLicenseItem {
  name: string;
  version: string;
  license: string;
  purposeEn: string;
  purposeTa: string;
  repositoryUrl?: string;
}

export interface ContactSupportChannel {
  id: string;
  titleEn: string;
  titleTa: string;
  detailEn: string;
  detailTa: string;
  statusEn: string;
  statusTa: string;
  actionType: 'route_help' | 'route_feedback' | 'info_only';
  targetRoute?: string;
}
