export type HelpCategoryId =
  | 'getting_started'
  | 'crop_care'
  | 'livestock_dairy'
  | 'market_prices'
  | 'offline_sync'
  | 'account_security';

export interface HelpCategory {
  id: HelpCategoryId;
  titleEn: string;
  titleTa: string;
  subtitleEn: string;
  subtitleTa: string;
  accentColor: string;
  softBg: string;
  iconName: 'sprout' | 'leaf' | 'cow' | 'chart' | 'cloud' | 'shield';
}

export interface HelpArticle {
  id: string;
  categoryId: HelpCategoryId;
  titleEn: string;
  titleTa: string;
  summaryEn: string;
  summaryTa: string;
  readMinutes: number;
  stepsEn: string[];
  stepsTa: string[];
  tipsEn: string[];
  tipsTa: string[];
  relatedIds: string[];
  popular?: boolean;
}

export interface HelpFaqItem {
  id: string;
  categoryId: HelpCategoryId;
  questionEn: string;
  questionTa: string;
  answerEn: string;
  answerTa: string;
}

export interface HelpHelpfulVoteMap {
  [articleId: string]: 'yes' | 'no';
}
