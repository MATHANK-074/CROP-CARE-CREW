export type FeedbackCategory =
  | 'bug_report'
  | 'feature_request'
  | 'crop_data_issue'
  | 'market_price_issue'
  | 'livestock_issue'
  | 'general_feedback';

export type FeedbackLocalStatus = 'draft' | 'saved_locally';

export interface FeedbackAttachmentMeta {
  uri: string;
  fileName: string;
  mimeType?: string;
  fileSize?: number;
}

export interface FeedbackDraft {
  category: FeedbackCategory;
  rating: number;
  subject: string;
  description: string;
  includeDeviceInfo: boolean;
  attachments: FeedbackAttachmentMeta[];
  updatedAt: string;
}

export interface LocalFeedbackRecord {
  localId: string;
  category: FeedbackCategory;
  rating: number;
  subject: string;
  description: string;
  includeDeviceInfo: boolean;
  attachments: FeedbackAttachmentMeta[];
  status: FeedbackLocalStatus;
  appVersion: string;
  platform: string;
  createdAt: string;
}
