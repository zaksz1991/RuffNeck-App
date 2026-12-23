export type EmailTone = 'direct' | 'consultative' | 'warm' | 'executive';
export type CampaignStatus = 'active' | 'paused' | 'archived';
export type LeadStatus =
  | 'new'
  | 'qualified'
  | 'contacted'
  | 'replied'
  | 'converted'
  | 'unsubscribed';
export type EmailStatus = 'draft' | 'sent' | 'replied' | 'bounced';

export type SocialPlatform =
  | 'instagram'
  | 'linkedin'
  | 'facebook'
  | 'x'
  | 'tiktok'
  | 'youtube';

export type FlyerTheme =
  | 'ruffneck_navy'
  | 'clean_cobalt'
  | 'editorial_light'
  | 'obsidian_gold'
  | 'forest_pro';

export type FlyerAspect = 'square' | 'portrait' | 'landscape' | 'story';
export type SocialStatus = 'scheduled' | 'ready' | 'posted' | 'archived';
export type EbookStatus = 'outline' | 'writing' | 'complete';

export type WorkspaceTab =
  | 'overview'
  | 'ecosystem'
  | 'prospector'
  | 'leads'
  | 'campaigns'
  | 'studio'
  | 'social'
  | 'video'
  | 'growth'
  | 'office'
  | 'ebooks'
  | 'services'
  | 'intel'
  | 'telecom'
  | 'essentials'
  | 'payouts'
  | 'prodocs'
  | 'outbox'
  | 'hub'
  | 'settings';

export interface UserProfile {
  ownerId: string;
  senderName: string;
  companyName: string;
  senderRole: string;
  emailSignature: string;
  bookingUrl: string;
  valuePitch: string;
  websiteUrl?: string;
  whatsappNumber?: string;
  updatedAt?: Date | null;
}

export interface Campaign {
  id: string;
  ownerId: string;
  name: string;
  targetIndustry: string;
  targetRole: string;
  targetRegion: string;
  companySize: string;
  valueProp: string;
  ctaGoal: string;
  tone: EmailTone;
  status: CampaignStatus;
  step1Subject: string;
  step1Body: string;
  step2Subject: string;
  step2Body: string;
  step3Subject: string;
  step3Body: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface Lead {
  id: string;
  ownerId: string;
  campaignId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  company: string;
  website: string;
  role: string;
  industry: string;
  location: string;
  companySize: string;
  linkedinUrl: string;
  triggerNote: string;
  researchSummary: string;
  sourceUrl: string;
  status: LeadStatus;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface EmailRecord {
  id: string;
  ownerId: string;
  leadId: string;
  campaignId: string;
  stepNumber: number;
  toEmail: string;
  toName: string;
  company: string;
  subject: string;
  body: string;
  openingHook: string;
  tone: EmailTone;
  status: EmailStatus;
  replyNotes: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface DiscoveredProspect {
  id: string;
  company: string;
  website: string;
  industry: string;
  location: string;
  companySize: string;
  contactName: string;
  contactRole: string;
  contactEmail: string;
  triggerNote: string;
  researchSummary: string;
  sourceUrl: string;
  saved?: boolean;
}

export interface BuyerSignal {
  id: string;
  platform: string;
  authorName: string;
  needSummary: string;
  quoteSnippet: string;
  intentLevel: 'High intent' | 'Active request' | 'Recommendation needed';
  location: string;
  postUrl: string;
  suggestedReply: string;
  saved?: boolean;
}

export interface SocialPost {
  id: string;
  ownerId: string;
  platform: SocialPlatform;
  serviceTag: string;
  contentPillar: string;
  scheduledFor: string;
  caption: string;
  hashtags: string;
  flyerHeadline: string;
  flyerSubheadline: string;
  flyerPoint1: string;
  flyerPoint2: string;
  flyerPoint3: string;
  flyerCta: string;
  flyerTheme: FlyerTheme;
  flyerAspect: FlyerAspect;
  status: SocialStatus;
  publishedUrl?: string;
  publishedVia?: string;
  publishedAt?: string;
  publishError?: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export type GrowthAssetType = 'ads' | 'seo' | 'aeo';

export interface GrowthAsset {
  id: string;
  ownerId: string;
  assetType: GrowthAssetType;
  title: string;
  serviceFocus: string;
  channel: string;
  targetMarket: string;
  contentJson: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface SocialProviderStatus {
  provider: 'youtube' | 'linkedin' | 'x' | 'meta';
  configured: boolean;
  connected: boolean;
  accountName?: string;
  pageName?: string;
  igLinked?: boolean;
}

export interface SocialConnectionsResponse {
  providers: SocialProviderStatus[];
  callbackUrl: string;
}

export interface Ebook {
  id: string;
  ownerId: string;
  title: string;
  subtitle: string;
  author: string;
  brandName: string;
  audience: string;
  priceLabel: string;
  description: string;
  salesCopy: string;
  coverTheme: FlyerTheme;
  chapterCount: number;
  status: EbookStatus;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface EbookChapter {
  id: string;
  ownerId: string;
  chapterNumber: number;
  title: string;
  summary: string;
  content: string;
  updatedAt?: Date | null;
}

export interface GroundedSource {
  url: string;
  title: string;
}

export interface SpamAuditResult {
  score: 'Clean' | 'Review' | 'Risky';
  wordCount: number;
  warnings: string[];
}

export interface BiReport {
  id: string;
  ownerId: string;
  title: string;
  summary: string;
  sourceFileName: string;
  totalRows: number;
  insightsJson: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export type BrandAssetKind = 'color' | 'font' | 'logo_url' | 'cta' | 'tagline' | 'testimonial';

export interface BrandAsset {
  id: string;
  ownerId: string;
  kind: BrandAssetKind;
  label: string;
  value: string;
  notes: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export type ClientProjectStatus = 'brief' | 'in_progress' | 'review' | 'approved' | 'delivered';

export interface ClientProject {
  id: string;
  ownerId: string;
  title: string;
  clientName: string;
  clientEmail: string;
  serviceType: string;
  priceLabel: string;
  deliverableUrl: string;
  feedbackNote: string;
  status: ClientProjectStatus;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export type TeamRole = 'owner' | 'analyst' | 'creative' | 'sales' | 'viewer';

export interface TeamMember {
  id: string;
  ownerId: string;
  name: string;
  email: string;
  role: TeamRole;
  approvalRequired: boolean;
  status: 'invited' | 'active' | 'paused';
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface ActivityLog {
  id: string;
  ownerId: string;
  action: string;
  resourceType: string;
  summary: string;
  actorEmail: string;
  createdAt?: Date | null;
}

export type AirtimeOrderStatus = 'pending' | 'verifying' | 'paid' | 'rejected';

export interface AirtimeToCashOrder {
  id: string;
  ownerId: string;
  refCode: string;
  network: 'mtn' | 'airtel' | 'glo' | '9mobile';
  exchangeMethod: 'recharge_pin' | 'airtime_transfer';
  amountNgn: number;
  feePercent: number;
  feeAmountNgn: number;
  payoutAmountNgn: number;
  tierLabel: string;
  maskedPins: string;
  senderPhone: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  status: AirtimeOrderStatus;
  adminNote: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export type DataOrderStatus = 'pending_payment' | 'processing' | 'delivered' | 'failed';

export interface DataOrder {
  id: string;
  ownerId: string;
  refCode: string;
  network: 'mtn' | 'airtel' | 'glo' | '9mobile';
  planId: string;
  planName: string;
  dataSize: string;
  validity: string;
  priceNgn: number;
  recipientPhone: string;
  paymentMethod: 'paystack' | 'whatsapp' | 'wallet';
  providerRef: string;
  status: DataOrderStatus;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export type ServiceRequestStatus = 'new' | 'quoted' | 'in_progress' | 'completed' | 'cancelled';

export interface ServiceRequest {
  id: string;
  ownerId: string;
  refCode: string;
  serviceId: string;
  serviceTitle: string;
  packageName: string;
  priceLabel: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  deliveryMode: string;
  notes: string;
  status: ServiceRequestStatus;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export type MarketSetting = 'Rural' | 'Local' | 'Suburban' | 'Urban';
export type MarketAudienceType =
  | 'Individuals'
  | 'Groups & Cooperatives'
  | 'Organizations & NGOs'
  | 'Businesses & SMEs';
export type MarketMediaType =
  | 'Website / Article'
  | 'Search Query'
  | 'Social Post / Comment'
  | 'Carousel / Thread'
  | 'Audio / Podcast'
  | 'Video / Reel';
export type MarketUrgency = 'Critical' | 'High' | 'Emerging';
export type MarketInsightStatus = 'new' | 'planned' | 'building' | 'launched' | 'resolved';

export interface MarketInsight {
  id: string;
  ownerId: string;
  title: string;
  problemSummary: string;
  quoteSnippet: string;
  setting: MarketSetting;
  audienceType: MarketAudienceType;
  sourceChannel: string;
  mediaType: MarketMediaType;
  sourceUrl: string;
  location: string;
  urgency: MarketUrgency;
  productOrServiceIdea: string;
  matchedOffering: string;
  actionPlan: string;
  suggestedOutreach: string;
  priceEstimate: string;
  status: MarketInsightStatus;
  notes: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export type PlatformItemType =
  | 'listing'
  | 'contact'
  | 'post'
  | 'course'
  | 'sim_score'
  | 'game_score';

export interface PlatformItem {
  id: string;
  ownerId: string;
  platformId: string;
  itemType: PlatformItemType;
  title: string;
  subtitle: string;
  category: string;
  status: string;
  metricValue: number;
  dataJson: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export type EssentialOrderStatus =
  | 'pending_payment'
  | 'processing'
  | 'completed'
  | 'cancelled';

export interface EssentialOrder {
  id: string;
  ownerId: string;
  refCode: string;
  category: string;
  providerId: string;
  providerName: string;
  planId: string;
  planName: string;
  customerRef: string;
  recipientPhone: string;
  amountNgn: number;
  feeOrDiscountNgn: number;
  totalNgn: number;
  paymentMethod: 'paystack' | 'whatsapp' | 'wallet';
  providerRef: string;
  tokenCode: string;
  notes: string;
  status: EssentialOrderStatus;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface ProDocument {
  id: string;
  ownerId: string;
  studioId: string;
  templateId: string;
  title: string;
  subtitle: string;
  scoreLabel: string;
  scoreValue: number;
  region: string;
  currency: string;
  contentJson: string;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

