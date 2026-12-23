import { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  LayoutDashboard,
  Search,
  Users,
  Layers,
  Mail,
  Inbox,
  Settings,
  LogOut,
  Menu,
  X,
  Calendar,
  BookOpen,
  Megaphone,
  Film,
  FileSpreadsheet,
  Globe,
  Briefcase,
  GraduationCap,
  Gamepad2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Radar,
  Zap,
  FileText,
  Wallet,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  toDateSafe,
} from './firebase';
import {
  RUFFNECK_ASSETS,
  RUFFNECK_BRAND,
  RUFFNECK_ECOSYSTEM_PLATFORMS,
  type RuffNeckServiceItem,
} from './brand';
import type {
  ActivityLog,
  AirtimeToCashOrder,
  BiReport,
  BrandAsset,
  BuyerSignal,
  Campaign,
  ClientProject,
  DataOrder,
  DiscoveredProspect,
  Ebook,
  EmailRecord,
  EmailTone,
  EssentialOrder,
  GrowthAsset,
  Lead,
  MarketInsight,
  PlatformItem,
  ProDocument,
  ServiceRequest,
  SocialPost,
  TeamMember,
  UserProfile,
  WorkspaceTab,
} from './types';
import { clampStr, makeId } from './utils';
import { LandingAuth } from './components/LandingAuth';
import { OverviewView } from './components/OverviewView';
import { ProspectorView } from './components/ProspectorView';
import { LeadsView } from './components/LeadsView';
import { CampaignsView } from './components/CampaignsView';
import { EmailStudioView } from './components/EmailStudioView';
import { SocialStudioView } from './components/SocialStudioView';
import { GrowthStudioView } from './components/GrowthStudioView';
import { EbookStudioView } from './components/EbookStudioView';
import { VideoStudioView } from './components/VideoStudioView';
import { OfficeStudioView } from './components/OfficeStudioView';
import { OutboxView, SettingsView } from './components/OutboxSettingsViews';
import { PlatformWorkspaceView } from './components/PlatformWorkspaceView';
import { OperationsHubView } from './components/OperationsHubView';
import { TelecomExchangeView } from './components/TelecomExchangeView';
import { NigerianEssentialsView } from './components/NigerianEssentialsView';
import { ProDocsStudioView } from './components/ProDocsStudioView';
import { RevenuePayoutsView } from './components/RevenuePayoutsView';
import { ServicesShowcaseView } from './components/ServicesShowcaseView';
import { MarketIntelView } from './components/MarketIntelView';

const NAV_GROUPS: Array<{
  label: string;
  items: Array<{ id: WorkspaceTab; label: string; icon: typeof LayoutDashboard }>;
}> = [
  {
    label: 'Command',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'ecosystem', label: 'Ecosystem Apps', icon: Globe },
      { id: 'services', label: 'Services & Flyers', icon: Sparkles },
      { id: 'prodocs', label: 'CV, LinkedIn & Plans', icon: FileText },
      { id: 'intel', label: 'Needs Radar', icon: Radar },
      { id: 'telecom', label: 'Airtime & Data', icon: Smartphone },
      { id: 'essentials', label: 'Nigeria Essentials', icon: Zap },
      { id: 'payouts', label: 'Payouts & Delivery', icon: Wallet },
      { id: 'prospector', label: 'Customer Finder', icon: Search },
      { id: 'leads', label: 'Leads', icon: Users },
      { id: 'campaigns', label: 'Campaigns', icon: Layers },
    ],
  },
  {
    label: 'Automation Studios',
    items: [
      { id: 'social', label: 'Social Studio', icon: Calendar },
      { id: 'video', label: 'Video & YouTube', icon: Film },
      { id: 'growth', label: 'Ads, SEO & AEO', icon: Megaphone },
      { id: 'office', label: 'Office & Data', icon: FileSpreadsheet },
      { id: 'ebooks', label: 'eBook Studio', icon: BookOpen },
      { id: 'studio', label: 'Email Studio', icon: Mail },
      { id: 'outbox', label: 'Outbox', icon: Inbox },
    ],
  },
  {
    label: 'Workspace',
    items: [
      { id: 'hub', label: 'Operations Hub', icon: ShieldCheck },
      { id: 'settings', label: 'Brand Profile', icon: Settings },
    ],
  },
];

const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [socialPosts, setSocialPosts] = useState<SocialPost[]>([]);
  const [growthAssets, setGrowthAssets] = useState<GrowthAsset[]>([]);
  const [ebooks, setEbooks] = useState<Ebook[]>([]);
  const [biReports, setBiReports] = useState<BiReport[]>([]);
  const [brandAssets, setBrandAssets] = useState<BrandAsset[]>([]);
  const [clientProjects, setClientProjects] = useState<ClientProject[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [airtimeOrders, setAirtimeOrders] = useState<AirtimeToCashOrder[]>([]);
  const [dataOrders, setDataOrders] = useState<DataOrder[]>([]);
  const [essentialOrders, setEssentialOrders] = useState<EssentialOrder[]>([]);
  const [proDocuments, setProDocuments] = useState<ProDocument[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [marketInsights, setMarketInsights] = useState<MarketInsight[]>([]);
  const [platformItems, setPlatformItems] = useState<PlatformItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Cross-view selection state
  const [activeLead, setActiveLead] = useState<Lead | null>(null);
  const [studioLeadId, setStudioLeadId] = useState<string | undefined>(undefined);
  const [studioCampaignId, setStudioCampaignId] = useState<string | undefined>(undefined);
  const [studioDraft, setStudioDraft] = useState<EmailRecord | null>(null);
  const [prefillService, setPrefillService] = useState<{
    service: RuffNeckServiceItem;
    nonce: number;
  } | null>(null);
  const [activePlatformId, setActivePlatformId] = useState<string>(
    RUFFNECK_ECOSYSTEM_PLATFORMS[0].id,
  );

  const handleLaunchService = (service: RuffNeckServiceItem, targetTab: WorkspaceTab) => {
    setPrefillService({ service, nonce: Date.now() });
    setActiveTab(targetTab);
    setMobileMenuOpen(false);
  };

  const handleOpenPlatform = (platformId: string) => {
    setActivePlatformId(platformId);
    setActiveTab('ecosystem');
    setMobileMenuOpen(false);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      setProfile(null);
      setCampaigns([]);
      setLeads([]);
      setEmails([]);
      setSocialPosts([]);
      setGrowthAssets([]);
      setEbooks([]);
      return;
    }

    const uid = user.uid;
    setLoadingData(true);

    getDoc(doc(db, 'users', uid))
      .then((snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setProfile({
            ownerId: uid,
            senderName: String(d.senderName || RUFFNECK_BRAND.founderName),
            companyName: String(d.companyName || RUFFNECK_BRAND.brandName),
            senderRole: String(d.senderRole || RUFFNECK_BRAND.founderRole),
            emailSignature: String(d.emailSignature || ''),
            bookingUrl: String(d.bookingUrl || ''),
            valuePitch: String(d.valuePitch || RUFFNECK_BRAND.defaultPitch),
            websiteUrl: String(d.websiteUrl || RUFFNECK_BRAND.websiteUrl),
            whatsappNumber: String(d.whatsappNumber || RUFFNECK_BRAND.whatsappDisplay),
            updatedAt: toDateSafe(d.updatedAt),
          });
        } else {
          setProfile({
            ownerId: uid,
            senderName: user.displayName || RUFFNECK_BRAND.founderName,
            companyName: RUFFNECK_BRAND.brandName,
            senderRole: RUFFNECK_BRAND.founderRole,
            emailSignature: `Best,\n${user.displayName || RUFFNECK_BRAND.founderName}\n${RUFFNECK_BRAND.brandName} · ${RUFFNECK_BRAND.websiteDisplay}`,
            bookingUrl: '',
            valuePitch: RUFFNECK_BRAND.defaultPitch,
            websiteUrl: RUFFNECK_BRAND.websiteUrl,
            whatsappNumber: RUFFNECK_BRAND.whatsappDisplay,
            updatedAt: null,
          });
        }
      })
      .catch((error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`));

    const unsubCampaigns = onSnapshot(
      query(collection(db, 'campaigns'), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        setCampaigns(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              ownerId: String(d.ownerId),
              name: String(d.name || ''),
              targetIndustry: String(d.targetIndustry || ''),
              targetRole: String(d.targetRole || ''),
              targetRegion: String(d.targetRegion || ''),
              companySize: String(d.companySize || ''),
              valueProp: String(d.valueProp || ''),
              ctaGoal: String(d.ctaGoal || ''),
              tone: (d.tone as EmailTone) || 'direct',
              status: (d.status as Campaign['status']) || 'active',
              step1Subject: String(d.step1Subject || ''),
              step1Body: String(d.step1Body || ''),
              step2Subject: String(d.step2Subject || ''),
              step2Body: String(d.step2Body || ''),
              step3Subject: String(d.step3Subject || ''),
              step3Body: String(d.step3Body || ''),
              createdAt: toDateSafe(d.createdAt),
              updatedAt: toDateSafe(d.updatedAt),
            };
          }),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'campaigns'),
    );

    const unsubLeads = onSnapshot(
      query(collection(db, 'leads'), where('ownerId', '==', uid), limit(200)),
      (snap) => {
        setLeads(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              ownerId: String(d.ownerId),
              campaignId: String(d.campaignId || ''),
              firstName: String(d.firstName || ''),
              lastName: String(d.lastName || ''),
              fullName: String(d.fullName || ''),
              email: String(d.email || ''),
              company: String(d.company || ''),
              website: String(d.website || ''),
              role: String(d.role || ''),
              industry: String(d.industry || ''),
              location: String(d.location || ''),
              companySize: String(d.companySize || ''),
              linkedinUrl: String(d.linkedinUrl || ''),
              triggerNote: String(d.triggerNote || ''),
              researchSummary: String(d.researchSummary || ''),
              sourceUrl: String(d.sourceUrl || ''),
              status: (d.status as Lead['status']) || 'new',
              createdAt: toDateSafe(d.createdAt),
              updatedAt: toDateSafe(d.updatedAt),
            };
          }),
        );
        setLoadingData(false);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'leads'),
    );

    const unsubEmails = onSnapshot(
      query(collection(db, 'emails'), where('ownerId', '==', uid), limit(200)),
      (snap) => {
        setEmails(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              ownerId: String(d.ownerId),
              leadId: String(d.leadId || ''),
              campaignId: String(d.campaignId || ''),
              stepNumber: Number(d.stepNumber || 1),
              toEmail: String(d.toEmail || ''),
              toName: String(d.toName || ''),
              company: String(d.company || ''),
              subject: String(d.subject || ''),
              body: String(d.body || ''),
              openingHook: String(d.openingHook || ''),
              tone: (d.tone as EmailTone) || 'direct',
              status: (d.status as EmailRecord['status']) || 'draft',
              replyNotes: String(d.replyNotes || ''),
              createdAt: toDateSafe(d.createdAt),
              updatedAt: toDateSafe(d.updatedAt),
            };
          }),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'emails'),
    );

    const unsubSocial = onSnapshot(
      query(collection(db, 'socialPosts'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setSocialPosts(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              ownerId: String(d.ownerId),
              platform: (d.platform as SocialPost['platform']) || 'instagram',
              serviceTag: String(d.serviceTag || ''),
              contentPillar: String(d.contentPillar || ''),
              scheduledFor: String(d.scheduledFor || ''),
              caption: String(d.caption || ''),
              hashtags: String(d.hashtags || ''),
              flyerHeadline: String(d.flyerHeadline || ''),
              flyerSubheadline: String(d.flyerSubheadline || ''),
              flyerPoint1: String(d.flyerPoint1 || ''),
              flyerPoint2: String(d.flyerPoint2 || ''),
              flyerPoint3: String(d.flyerPoint3 || ''),
              flyerCta: String(d.flyerCta || ''),
              flyerTheme: (d.flyerTheme as SocialPost['flyerTheme']) || 'ruffneck_navy',
              flyerAspect: (d.flyerAspect as SocialPost['flyerAspect']) || 'square',
              status: (d.status as SocialPost['status']) || 'scheduled',
              publishedUrl: d.publishedUrl ? String(d.publishedUrl) : '',
              publishedVia: d.publishedVia ? String(d.publishedVia) : '',
              publishedAt: d.publishedAt ? String(d.publishedAt) : '',
              publishError: d.publishError ? String(d.publishError) : '',
              createdAt: toDateSafe(d.createdAt),
              updatedAt: toDateSafe(d.updatedAt),
            };
          }),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'socialPosts'),
    );

    const unsubEbooks = onSnapshot(
      query(collection(db, 'ebooks'), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        setEbooks(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              ownerId: String(d.ownerId),
              title: String(d.title || ''),
              subtitle: String(d.subtitle || ''),
              author: String(d.author || ''),
              brandName: String(d.brandName || ''),
              audience: String(d.audience || ''),
              priceLabel: String(d.priceLabel || ''),
              description: String(d.description || ''),
              salesCopy: String(d.salesCopy || ''),
              coverTheme: (d.coverTheme as Ebook['coverTheme']) || 'ruffneck_navy',
              chapterCount: Number(d.chapterCount || 5),
              status: (d.status as Ebook['status']) || 'outline',
              createdAt: toDateSafe(d.createdAt),
              updatedAt: toDateSafe(d.updatedAt),
            };
          }),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'ebooks'),
    );

    const unsubGrowth = onSnapshot(
      query(collection(db, 'growthAssets'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setGrowthAssets(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              ownerId: String(d.ownerId),
              assetType: (d.assetType as GrowthAsset['assetType']) || 'ads',
              title: String(d.title || ''),
              serviceFocus: String(d.serviceFocus || ''),
              channel: String(d.channel || ''),
              targetMarket: String(d.targetMarket || ''),
              contentJson: String(d.contentJson || '{}'),
              createdAt: toDateSafe(d.createdAt),
              updatedAt: toDateSafe(d.updatedAt),
            };
          }),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'growthAssets'),
    );

    const unsubBiReports = onSnapshot(
      query(collection(db, 'biReports'), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        setBiReports(
          snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                ownerId: String(d.ownerId),
                title: String(d.title || ''),
                summary: String(d.summary || ''),
                sourceFileName: String(d.sourceFileName || ''),
                totalRows: Number(d.totalRows || 0),
                insightsJson: String(d.insightsJson || '{}'),
                createdAt: toDateSafe(d.createdAt),
                updatedAt: toDateSafe(d.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'biReports'),
    );

    const unsubBrandAssets = onSnapshot(
      query(collection(db, 'brandAssets'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setBrandAssets(
          snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                ownerId: String(d.ownerId),
                kind: (d.kind as BrandAsset['kind']) || 'tagline',
                label: String(d.label || ''),
                value: String(d.value || ''),
                notes: String(d.notes || ''),
                createdAt: toDateSafe(d.createdAt),
                updatedAt: toDateSafe(d.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'brandAssets'),
    );

    const unsubProjects = onSnapshot(
      query(collection(db, 'clientProjects'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setClientProjects(
          snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                ownerId: String(d.ownerId),
                title: String(d.title || ''),
                clientName: String(d.clientName || ''),
                clientEmail: String(d.clientEmail || ''),
                serviceType: String(d.serviceType || ''),
                priceLabel: String(d.priceLabel || ''),
                deliverableUrl: String(d.deliverableUrl || ''),
                feedbackNote: String(d.feedbackNote || ''),
                status: (d.status as ClientProject['status']) || 'brief',
                createdAt: toDateSafe(d.createdAt),
                updatedAt: toDateSafe(d.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'clientProjects'),
    );

    const unsubTeam = onSnapshot(
      query(collection(db, 'teamMembers'), where('ownerId', '==', uid), limit(50)),
      (snap) => {
        setTeamMembers(
          snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                ownerId: String(d.ownerId),
                name: String(d.name || ''),
                email: String(d.email || ''),
                role: (d.role as TeamMember['role']) || 'viewer',
                approvalRequired: Boolean(d.approvalRequired),
                status: (d.status as TeamMember['status']) || 'invited',
                createdAt: toDateSafe(d.createdAt),
                updatedAt: toDateSafe(d.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'teamMembers'),
    );

    const unsubActivity = onSnapshot(
      query(collection(db, 'activityLogs'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setActivityLogs(
          snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                ownerId: String(d.ownerId),
                action: String(d.action || ''),
                resourceType: String(d.resourceType || ''),
                summary: String(d.summary || ''),
                actorEmail: String(d.actorEmail || ''),
                createdAt: toDateSafe(d.createdAt),
              };
            })
            .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'activityLogs'),
    );

    const unsubAirtime = onSnapshot(
      query(collection(db, 'airtimeToCashOrders'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setAirtimeOrders(
          snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                ownerId: String(d.ownerId),
                refCode: String(d.refCode || ''),
                network: (d.network as AirtimeToCashOrder['network']) || 'mtn',
                exchangeMethod:
                  (d.exchangeMethod as AirtimeToCashOrder['exchangeMethod']) || 'recharge_pin',
                amountNgn: Number(d.amountNgn || 0),
                feePercent: Number(d.feePercent || 0),
                feeAmountNgn: Number(d.feeAmountNgn || 0),
                payoutAmountNgn: Number(d.payoutAmountNgn || 0),
                tierLabel: String(d.tierLabel || ''),
                maskedPins: String(d.maskedPins || ''),
                senderPhone: String(d.senderPhone || ''),
                bankCode: String(d.bankCode || ''),
                bankName: String(d.bankName || ''),
                accountNumber: String(d.accountNumber || ''),
                accountName: String(d.accountName || ''),
                status: (d.status as AirtimeToCashOrder['status']) || 'pending',
                adminNote: String(d.adminNote || ''),
                createdAt: toDateSafe(d.createdAt),
                updatedAt: toDateSafe(d.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'airtimeToCashOrders'),
    );

    const unsubDataOrders = onSnapshot(
      query(collection(db, 'dataOrders'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setDataOrders(
          snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                ownerId: String(d.ownerId),
                refCode: String(d.refCode || ''),
                network: (d.network as DataOrder['network']) || 'mtn',
                planId: String(d.planId || ''),
                planName: String(d.planName || ''),
                dataSize: String(d.dataSize || ''),
                validity: String(d.validity || ''),
                priceNgn: Number(d.priceNgn || 0),
                recipientPhone: String(d.recipientPhone || ''),
                paymentMethod: (d.paymentMethod as DataOrder['paymentMethod']) || 'whatsapp',
                providerRef: String(d.providerRef || ''),
                status: (d.status as DataOrder['status']) || 'pending_payment',
                createdAt: toDateSafe(d.createdAt),
                updatedAt: toDateSafe(d.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'dataOrders'),
    );

    const unsubEssentialOrders = onSnapshot(
      query(collection(db, 'essentialOrders'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setEssentialOrders(
          snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                ownerId: String(d.ownerId),
                refCode: String(d.refCode || ''),
                category: String(d.category || 'electricity'),
                providerId: String(d.providerId || ''),
                providerName: String(d.providerName || ''),
                planId: String(d.planId || ''),
                planName: String(d.planName || ''),
                customerRef: String(d.customerRef || ''),
                recipientPhone: String(d.recipientPhone || ''),
                amountNgn: Number(d.amountNgn || 0),
                feeOrDiscountNgn: Number(d.feeOrDiscountNgn || 0),
                totalNgn: Number(d.totalNgn || 0),
                paymentMethod: (d.paymentMethod as EssentialOrder['paymentMethod']) || 'whatsapp',
                providerRef: String(d.providerRef || ''),
                tokenCode: String(d.tokenCode || ''),
                notes: String(d.notes || ''),
                status: (d.status as EssentialOrder['status']) || 'pending_payment',
                createdAt: toDateSafe(d.createdAt),
                updatedAt: toDateSafe(d.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'essentialOrders'),
    );

    const unsubProDocuments = onSnapshot(
      query(collection(db, 'proDocuments'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setProDocuments(
          snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                ownerId: String(d.ownerId),
                studioId: String(d.studioId || 'ats_cv'),
                templateId: String(d.templateId || 'classic_ats'),
                title: String(d.title || 'Untitled Document'),
                subtitle: String(d.subtitle || ''),
                scoreLabel: String(d.scoreLabel || 'Score'),
                scoreValue: Number(d.scoreValue || 0),
                region: String(d.region || ''),
                currency: String(d.currency || ''),
                contentJson: String(d.contentJson || '{}'),
                createdAt: toDateSafe(d.createdAt),
                updatedAt: toDateSafe(d.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'proDocuments'),
    );

    const unsubServiceRequests = onSnapshot(
      query(collection(db, 'serviceRequests'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setServiceRequests(
          snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                ownerId: String(d.ownerId),
                refCode: String(d.refCode || ''),
                serviceId: String(d.serviceId || ''),
                serviceTitle: String(d.serviceTitle || ''),
                packageName: String(d.packageName || ''),
                priceLabel: String(d.priceLabel || ''),
                clientName: String(d.clientName || ''),
                clientPhone: String(d.clientPhone || ''),
                clientEmail: String(d.clientEmail || ''),
                deliveryMode: String(d.deliveryMode || 'Remote'),
                notes: String(d.notes || ''),
                status: (d.status as ServiceRequest['status']) || 'new',
                createdAt: toDateSafe(d.createdAt),
                updatedAt: toDateSafe(d.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'serviceRequests'),
    );

    const unsubMarketInsights = onSnapshot(
      query(collection(db, 'marketInsights'), where('ownerId', '==', uid), limit(150)),
      (snap) => {
        setMarketInsights(
          snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                ownerId: String(d.ownerId),
                title: String(d.title || ''),
                problemSummary: String(d.problemSummary || ''),
                quoteSnippet: String(d.quoteSnippet || ''),
                setting: (d.setting as MarketInsight['setting']) || 'Urban',
                audienceType: (d.audienceType as MarketInsight['audienceType']) || 'Businesses & SMEs',
                sourceChannel: String(d.sourceChannel || 'Web Search'),
                mediaType: (d.mediaType as MarketInsight['mediaType']) || 'Website / Article',
                sourceUrl: String(d.sourceUrl || ''),
                location: String(d.location || ''),
                urgency: (d.urgency as MarketInsight['urgency']) || 'High',
                productOrServiceIdea: String(d.productOrServiceIdea || ''),
                matchedOffering: String(d.matchedOffering || ''),
                actionPlan: String(d.actionPlan || ''),
                suggestedOutreach: String(d.suggestedOutreach || ''),
                priceEstimate: String(d.priceEstimate || ''),
                status: (d.status as MarketInsight['status']) || 'new',
                notes: String(d.notes || ''),
                createdAt: toDateSafe(d.createdAt),
                updatedAt: toDateSafe(d.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'marketInsights'),
    );

    const unsubPlatformItems = onSnapshot(
      query(collection(db, 'platformItems'), where('ownerId', '==', uid), limit(200)),
      (snap) => {
        setPlatformItems(
          snap.docs
            .map((docSnap) => {
              const d = docSnap.data();
              return {
                id: docSnap.id,
                ownerId: String(d.ownerId),
                platformId: String(d.platformId || ''),
                itemType: (d.itemType as PlatformItem['itemType']) || 'post',
                title: String(d.title || ''),
                subtitle: String(d.subtitle || ''),
                category: String(d.category || ''),
                status: String(d.status || 'Active'),
                metricValue: Number(d.metricValue || 0),
                dataJson: String(d.dataJson || '{}'),
                createdAt: toDateSafe(d.createdAt),
                updatedAt: toDateSafe(d.updatedAt),
              };
            })
            .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0)),
        );
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'platformItems'),
    );

    return () => {
      unsubCampaigns();
      unsubLeads();
      unsubEmails();
      unsubSocial();
      unsubEbooks();
      unsubGrowth();
      unsubBiReports();
      unsubBrandAssets();
      unsubProjects();
      unsubTeam();
      unsubActivity();
      unsubAirtime();
      unsubDataOrders();
      unsubEssentialOrders();
      unsubProDocuments();
      unsubServiceRequests();
      unsubMarketInsights();
      unsubPlatformItems();
    };
  }, [authReady, user]);

  // --- Auth Handlers ---
  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  // --- Profile ---
  const handleSaveProfile = async (
    data: Omit<UserProfile, 'ownerId' | 'updatedAt'>,
  ) => {
    if (!user) return;
    const uid = user.uid;
    const payload = {
      ownerId: uid,
      senderName: clampStr(data.senderName, 120),
      companyName: clampStr(data.companyName, 120),
      senderRole: clampStr(data.senderRole, 120),
      emailSignature: clampStr(data.emailSignature, 600),
      bookingUrl: clampStr(data.bookingUrl, 300),
      valuePitch: clampStr(data.valuePitch, 1000),
      websiteUrl: clampStr(data.websiteUrl, 300),
      whatsappNumber: clampStr(data.whatsappNumber, 60),
      updatedAt: serverTimestamp(),
    };
    try {
      const ref = doc(db, 'users', uid);
      const existing = await getDoc(ref);
      if (existing.exists()) {
        await updateDoc(ref, {
          senderName: payload.senderName,
          companyName: payload.companyName,
          senderRole: payload.senderRole,
          emailSignature: payload.emailSignature,
          bookingUrl: payload.bookingUrl,
          valuePitch: payload.valuePitch,
          websiteUrl: payload.websiteUrl,
          whatsappNumber: payload.whatsappNumber,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, payload);
      }
      setProfile({
        ownerId: uid,
        senderName: payload.senderName,
        companyName: payload.companyName,
        senderRole: payload.senderRole,
        emailSignature: payload.emailSignature,
        bookingUrl: payload.bookingUrl,
        valuePitch: payload.valuePitch,
        websiteUrl: payload.websiteUrl,
        whatsappNumber: payload.whatsappNumber,
        updatedAt: new Date(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  };

  // --- Campaigns CRUD ---
  const handleCreateCampaign = async (
    data: Omit<Campaign, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (!user) return;
    const id = makeId();
    try {
      await setDoc(doc(db, 'campaigns', id), {
        ownerId: user.uid,
        name: clampStr(data.name, 140),
        targetIndustry: clampStr(data.targetIndustry, 120),
        targetRole: clampStr(data.targetRole, 120),
        targetRegion: clampStr(data.targetRegion, 120),
        companySize: clampStr(data.companySize, 60),
        valueProp: clampStr(data.valueProp, 1500),
        ctaGoal: clampStr(data.ctaGoal, 240),
        tone: data.tone,
        status: data.status,
        step1Subject: clampStr(data.step1Subject, 200),
        step1Body: clampStr(data.step1Body, 3000),
        step2Subject: clampStr(data.step2Subject, 200),
        step2Body: clampStr(data.step2Body, 3000),
        step3Subject: clampStr(data.step3Subject, 200),
        step3Body: clampStr(data.step3Body, 3000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `campaigns/${id}`);
    }
  };

  const handleUpdateCampaign = async (id: string, patch: Partial<Campaign>) => {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.name !== undefined) clean.name = clampStr(patch.name, 140);
    if (patch.targetIndustry !== undefined) clean.targetIndustry = clampStr(patch.targetIndustry, 120);
    if (patch.targetRole !== undefined) clean.targetRole = clampStr(patch.targetRole, 120);
    if (patch.targetRegion !== undefined) clean.targetRegion = clampStr(patch.targetRegion, 120);
    if (patch.companySize !== undefined) clean.companySize = clampStr(patch.companySize, 60);
    if (patch.valueProp !== undefined) clean.valueProp = clampStr(patch.valueProp, 1500);
    if (patch.ctaGoal !== undefined) clean.ctaGoal = clampStr(patch.ctaGoal, 240);
    if (patch.tone !== undefined) clean.tone = patch.tone;
    if (patch.status !== undefined) clean.status = patch.status;
    if (patch.step1Subject !== undefined) clean.step1Subject = clampStr(patch.step1Subject, 200);
    if (patch.step1Body !== undefined) clean.step1Body = clampStr(patch.step1Body, 3000);
    if (patch.step2Subject !== undefined) clean.step2Subject = clampStr(patch.step2Subject, 200);
    if (patch.step2Body !== undefined) clean.step2Body = clampStr(patch.step2Body, 3000);
    if (patch.step3Subject !== undefined) clean.step3Subject = clampStr(patch.step3Subject, 200);
    if (patch.step3Body !== undefined) clean.step3Body = clampStr(patch.step3Body, 3000);
    try {
      await updateDoc(doc(db, 'campaigns', id), clean);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `campaigns/${id}`);
    }
  };

  const handleDeleteCampaign = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'campaigns', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `campaigns/${id}`);
    }
  };

  // --- Leads CRUD ---
  const handleCreateLead = async (
    data: Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ): Promise<string> => {
    if (!user) throw new Error('Not signed in');
    const id = makeId();
    try {
      await setDoc(doc(db, 'leads', id), {
        ownerId: user.uid,
        campaignId: clampStr(data.campaignId, 128),
        firstName: clampStr(data.firstName, 80),
        lastName: clampStr(data.lastName, 80),
        fullName: clampStr(data.fullName, 160),
        email: clampStr(data.email, 200),
        company: clampStr(data.company, 160),
        website: clampStr(data.website, 300),
        role: clampStr(data.role, 140),
        industry: clampStr(data.industry, 120),
        location: clampStr(data.location, 120),
        companySize: clampStr(data.companySize, 60),
        linkedinUrl: clampStr(data.linkedinUrl, 300),
        triggerNote: clampStr(data.triggerNote, 1000),
        researchSummary: clampStr(data.researchSummary, 2500),
        sourceUrl: clampStr(data.sourceUrl, 400),
        status: data.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `leads/${id}`);
    }
  };

  const handleSaveProspects = async (prospects: DiscoveredProspect[], campaignId: string) => {
    if (!user) return;
    const batch = writeBatch(db);
    for (const p of prospects) {
      const id = makeId();
      const fullName = p.contactName.trim() || `${p.company} (${p.contactRole || 'Buyer'})`;
      const parts = fullName.split(/\s+/);
      batch.set(doc(db, 'leads', id), {
        ownerId: user.uid,
        campaignId: clampStr(campaignId, 128),
        firstName: clampStr(parts[0], 80),
        lastName: clampStr(parts.slice(1).join(' '), 80),
        fullName: clampStr(fullName, 160),
        email: clampStr(p.contactEmail, 200),
        company: clampStr(p.company, 160),
        website: clampStr(p.website, 300),
        role: clampStr(p.contactRole, 140),
        industry: clampStr(p.industry, 120),
        location: clampStr(p.location, 120),
        companySize: clampStr(p.companySize, 60),
        linkedinUrl: '',
        triggerNote: clampStr(p.triggerNote, 1000),
        researchSummary: clampStr(p.researchSummary, 2500),
        sourceUrl: clampStr(p.sourceUrl, 400),
        status: 'new',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'leads');
    }
  };

  const handleSaveBuyerSignalAsLead = async (
    signal: BuyerSignal,
    kw: string,
    campaignId: string,
  ) => {
    await handleCreateLead({
      campaignId,
      firstName: signal.authorName.split(/\s+/)[0] || '',
      lastName: signal.authorName.split(/\s+/).slice(1).join(' '),
      fullName: signal.authorName,
      email: '',
      company: `${signal.platform} Buyer (${kw})`,
      website: signal.postUrl,
      role: signal.intentLevel,
      industry: kw,
      location: signal.location,
      companySize: '',
      linkedinUrl: signal.platform.toLowerCase().includes('linkedin') ? signal.postUrl : '',
      triggerNote: signal.needSummary,
      researchSummary: `${signal.quoteSnippet}\n\nSuggested reply:\n${signal.suggestedReply}`,
      sourceUrl: signal.postUrl,
      status: 'qualified',
    });
  };

  const handleBulkCreateLeads = async (rows: Array<Partial<Lead>>, campaignId: string) => {
    if (!user) return;
    const batch = writeBatch(db);
    for (const row of rows.slice(0, 50)) {
      if (!row.fullName || !row.company) continue;
      const id = makeId();
      batch.set(doc(db, 'leads', id), {
        ownerId: user.uid,
        campaignId: clampStr(campaignId, 128),
        firstName: clampStr(row.firstName, 80),
        lastName: clampStr(row.lastName, 80),
        fullName: clampStr(row.fullName, 160),
        email: clampStr(row.email, 200),
        company: clampStr(row.company, 160),
        website: clampStr(row.website, 300),
        role: clampStr(row.role, 140),
        industry: clampStr(row.industry, 120),
        location: clampStr(row.location, 120),
        companySize: clampStr(row.companySize, 60),
        linkedinUrl: '',
        triggerNote: clampStr(row.triggerNote, 1000),
        researchSummary: '',
        sourceUrl: '',
        status: 'new',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'leads');
    }
  };

  const handleUpdateLead = async (id: string, patch: Partial<Lead>) => {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    const allowed: Array<keyof Lead> = [
      'campaignId', 'firstName', 'lastName', 'fullName', 'email', 'company',
      'website', 'role', 'industry', 'location', 'companySize', 'linkedinUrl',
      'triggerNote', 'researchSummary', 'sourceUrl', 'status',
    ];
    for (const key of allowed) {
      if (patch[key] !== undefined) {
        const val = String(patch[key] ?? '');
        const maxMap: Record<string, number> = {
          campaignId: 128, firstName: 80, lastName: 80, fullName: 160,
          email: 200, company: 160, website: 300, role: 140, industry: 120,
          location: 120, companySize: 60, linkedinUrl: 300,
          triggerNote: 1000, researchSummary: 2500, sourceUrl: 400,
        };
        clean[key] = key === 'status' ? val : clampStr(val, maxMap[key] || 300);
      }
    }
    try {
      await updateDoc(doc(db, 'leads', id), clean);
      setActiveLead((prev) => (prev && prev.id === id ? { ...prev, ...patch } : prev));
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `leads/${id}`);
    }
  };

  const handleDeleteLead = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'leads', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `leads/${id}`);
    }
  };

  // --- Emails CRUD ---
  const handleSaveEmail = async (data: {
    id?: string;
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
    status: 'draft' | 'sent';
  }): Promise<string> => {
    if (!user) throw new Error('Not signed in');
    const id = data.id || makeId();
    try {
      if (data.id) {
        await updateDoc(doc(db, 'emails', id), {
          leadId: clampStr(data.leadId, 128),
          campaignId: clampStr(data.campaignId, 128),
          stepNumber: data.stepNumber,
          toEmail: clampStr(data.toEmail, 200),
          toName: clampStr(data.toName, 160),
          company: clampStr(data.company, 160),
          subject: clampStr(data.subject, 240),
          body: clampStr(data.body, 6000),
          openingHook: clampStr(data.openingHook, 600),
          tone: data.tone,
          status: data.status,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'emails', id), {
          ownerId: user.uid,
          leadId: clampStr(data.leadId, 128),
          campaignId: clampStr(data.campaignId, 128),
          stepNumber: data.stepNumber,
          toEmail: clampStr(data.toEmail, 200),
          toName: clampStr(data.toName, 160),
          company: clampStr(data.company, 160),
          subject: clampStr(data.subject, 240),
          body: clampStr(data.body, 6000),
          openingHook: clampStr(data.openingHook, 600),
          tone: data.tone,
          status: data.status,
          replyNotes: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (data.status === 'sent' && data.leadId) {
        const leadRef = leads.find((l) => l.id === data.leadId);
        if (leadRef && (leadRef.status === 'new' || leadRef.status === 'qualified')) {
          await updateDoc(doc(db, 'leads', data.leadId), {
            status: 'contacted',
            updatedAt: serverTimestamp(),
          });
        }
      }
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `emails/${id}`);
    }
  };

  const handleUpdateEmailStatus = async (
    email: EmailRecord,
    status: 'replied' | 'bounced',
    replyNotes: string,
  ) => {
    try {
      await updateDoc(doc(db, 'emails', email.id), {
        status,
        replyNotes: clampStr(replyNotes, 2000),
        updatedAt: serverTimestamp(),
      });
      if (status === 'replied' && email.leadId) {
        await updateDoc(doc(db, 'leads', email.leadId), {
          status: 'replied',
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `emails/${email.id}`);
    }
  };

  const handleDeleteEmail = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'emails', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `emails/${id}`);
    }
  };

  // --- Social Posts CRUD ---
  const handleCreateSocialPosts = async (
    items: Array<Omit<SocialPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
  ): Promise<string[]> => {
    if (!user) return [];
    const batch = writeBatch(db);
    const ids: string[] = [];
    for (const p of items) {
      const id = makeId();
      ids.push(id);
      batch.set(doc(db, 'socialPosts', id), {
        ownerId: user.uid,
        platform: p.platform,
        serviceTag: clampStr(p.serviceTag, 120),
        contentPillar: clampStr(p.contentPillar, 120),
        scheduledFor: clampStr(p.scheduledFor, 40) || new Date().toISOString().slice(0, 16),
        caption: clampStr(p.caption, 3500) || 'New post',
        hashtags: clampStr(p.hashtags, 500),
        flyerHeadline: clampStr(p.flyerHeadline, 140) || 'RuffNeck Entertainment',
        flyerSubheadline: clampStr(p.flyerSubheadline, 240),
        flyerPoint1: clampStr(p.flyerPoint1, 160),
        flyerPoint2: clampStr(p.flyerPoint2, 160),
        flyerPoint3: clampStr(p.flyerPoint3, 160),
        flyerCta: clampStr(p.flyerCta, 80),
        flyerTheme: p.flyerTheme,
        flyerAspect: p.flyerAspect,
        status: p.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      return ids;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'socialPosts');
    }
  };

  const handleUpdateSocialPost = async (id: string, patch: Partial<SocialPost>) => {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    const maxMap: Record<string, number> = {
      serviceTag: 120, contentPillar: 120, scheduledFor: 40, caption: 3500,
      hashtags: 500, flyerHeadline: 140, flyerSubheadline: 240,
      flyerPoint1: 160, flyerPoint2: 160, flyerPoint3: 160, flyerCta: 80,
      publishedUrl: 400, publishedVia: 80, publishedAt: 40, publishError: 400,
    };
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || k === 'id' || k === 'ownerId' || k === 'createdAt') continue;
      clean[k] = maxMap[k] ? clampStr(String(v), maxMap[k]) : v;
    }
    try {
      await updateDoc(doc(db, 'socialPosts', id), clean);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `socialPosts/${id}`);
    }
  };

  const handleDeleteSocialPost = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'socialPosts', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `socialPosts/${id}`);
    }
  };

  // --- Growth Assets (Ads / SEO / AEO) CRUD ---
  const handleCreateGrowthAsset = async (
    data: Omit<GrowthAsset, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ): Promise<string> => {
    if (!user) throw new Error('Not signed in');
    const id = makeId();
    try {
      await setDoc(doc(db, 'growthAssets', id), {
        ownerId: user.uid,
        assetType: data.assetType,
        title: clampStr(data.title, 180) || 'Growth Asset',
        serviceFocus: clampStr(data.serviceFocus, 140),
        channel: clampStr(data.channel, 80),
        targetMarket: clampStr(data.targetMarket, 140),
        contentJson: clampStr(data.contentJson, 24000) || '{}',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `growthAssets/${id}`);
    }
  };

  const handleDeleteGrowthAsset = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'growthAssets', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `growthAssets/${id}`);
    }
  };

  // --- eBooks CRUD ---
  const handleCreateEbook = async (
    data: Omit<Ebook, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    outline: Array<{ chapterNumber: number; title: string; summary: string }>,
  ): Promise<string> => {
    if (!user) throw new Error('Not signed in');
    const bookId = makeId();
    try {
      await setDoc(doc(db, 'ebooks', bookId), {
        ownerId: user.uid,
        title: clampStr(data.title, 180),
        subtitle: clampStr(data.subtitle, 260),
        author: clampStr(data.author, 140),
        brandName: clampStr(data.brandName, 140),
        audience: clampStr(data.audience, 260),
        priceLabel: clampStr(data.priceLabel, 60),
        description: clampStr(data.description, 2000),
        salesCopy: clampStr(data.salesCopy, 4000),
        coverTheme: data.coverTheme,
        chapterCount: outline.length,
        status: data.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const batch = writeBatch(db);
      for (const ch of outline) {
        const chId = `ch-${ch.chapterNumber}-${makeId().slice(0, 8)}`;
        batch.set(doc(db, 'ebooks', bookId, 'chapters', chId), {
          ownerId: user.uid,
          chapterNumber: ch.chapterNumber,
          title: clampStr(ch.title, 180),
          summary: clampStr(ch.summary, 600),
          content: '',
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      return bookId;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `ebooks/${bookId}`);
    }
  };

  const handleUpdateEbook = async (id: string, patch: Partial<Ebook>) => {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    const maxMap: Record<string, number> = {
      title: 180, subtitle: 260, author: 140, brandName: 140,
      audience: 260, priceLabel: 60, description: 2000, salesCopy: 4000,
    };
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || k === 'id' || k === 'ownerId' || k === 'createdAt') continue;
      clean[k] = maxMap[k] ? clampStr(String(v), maxMap[k]) : v;
    }
    try {
      await updateDoc(doc(db, 'ebooks', id), clean);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `ebooks/${id}`);
    }
  };

  const handleDeleteEbook = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'ebooks', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `ebooks/${id}`);
    }
  };

  // --- Immutable Audit Log Helper ---
  const logActivity = async (action: string, resourceType: string, summary: string) => {
    if (!user) return;
    const id = makeId();
    try {
      await setDoc(doc(db, 'activityLogs', id), {
        ownerId: user.uid,
        action: clampStr(action, 80) || 'updated',
        resourceType: clampStr(resourceType, 60) || 'workspace',
        summary: clampStr(summary, 400) || 'Workspace event recorded',
        actorEmail: clampStr(user.email || '', 200),
        createdAt: serverTimestamp(),
      });
    } catch {
      // Non-blocking audit write
    }
  };

  // --- BI Reports CRUD ---
  const handleSaveBiReport = async (
    data: Omit<BiReport, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (!user) return;
    const id = makeId();
    try {
      await setDoc(doc(db, 'biReports', id), {
        ownerId: user.uid,
        title: clampStr(data.title, 180) || 'BI Report',
        summary: clampStr(data.summary, 2000),
        sourceFileName: clampStr(data.sourceFileName, 160),
        totalRows: Math.max(0, Math.min(1000000, Math.round(Number(data.totalRows) || 0))),
        insightsJson: clampStr(data.insightsJson, 24000) || '{}',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity('created', 'biReport', `Saved BI report "${clampStr(data.title, 120)}"`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `biReports/${id}`);
    }
  };

  const handleDeleteBiReport = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'biReports', id));
      void logActivity('deleted', 'biReport', `Removed BI report ${id.slice(0, 8)}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `biReports/${id}`);
    }
  };

  // --- Brand Assets CRUD ---
  const handleCreateBrandAsset = async (
    data: Omit<BrandAsset, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (!user) return;
    const id = makeId();
    try {
      await setDoc(doc(db, 'brandAssets', id), {
        ownerId: user.uid,
        kind: data.kind,
        label: clampStr(data.label, 120) || 'Brand Asset',
        value: clampStr(data.value, 1000) || '-',
        notes: clampStr(data.notes, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity('created', 'brandAsset', `Added ${data.kind} asset "${clampStr(data.label, 80)}"`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `brandAssets/${id}`);
    }
  };

  const handleDeleteBrandAsset = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'brandAssets', id));
      void logActivity('deleted', 'brandAsset', `Removed brand asset ${id.slice(0, 8)}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `brandAssets/${id}`);
    }
  };

  // --- Client Projects CRUD ---
  const handleCreateProject = async (
    data: Omit<ClientProject, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (!user) return;
    const id = makeId();
    try {
      await setDoc(doc(db, 'clientProjects', id), {
        ownerId: user.uid,
        title: clampStr(data.title, 160) || 'Client Deliverable',
        clientName: clampStr(data.clientName, 140) || 'Client',
        clientEmail: clampStr(data.clientEmail, 200),
        serviceType: clampStr(data.serviceType, 120),
        priceLabel: clampStr(data.priceLabel, 60),
        deliverableUrl: clampStr(data.deliverableUrl, 400),
        feedbackNote: clampStr(data.feedbackNote, 1200),
        status: data.status || 'brief',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity(
        'created',
        'clientProject',
        `Created client project "${clampStr(data.title, 100)}" for ${clampStr(data.clientName, 60)}`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `clientProjects/${id}`);
    }
  };

  const handleUpdateProject = async (
    id: string,
    patch: Partial<Pick<ClientProject, 'status' | 'feedbackNote' | 'deliverableUrl'>>,
  ) => {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.status !== undefined) clean.status = patch.status;
    if (patch.feedbackNote !== undefined) clean.feedbackNote = clampStr(patch.feedbackNote, 1200);
    if (patch.deliverableUrl !== undefined) clean.deliverableUrl = clampStr(patch.deliverableUrl, 400);
    try {
      await updateDoc(doc(db, 'clientProjects', id), clean);
      void logActivity(
        'updated',
        'clientProject',
        `Updated project ${id.slice(0, 8)}${patch.status ? ` → ${patch.status}` : ''}`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `clientProjects/${id}`);
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'clientProjects', id));
      void logActivity('deleted', 'clientProject', `Deleted client project ${id.slice(0, 8)}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `clientProjects/${id}`);
    }
  };

  // --- Team Members CRUD ---
  const handleCreateTeamMember = async (
    data: Omit<TeamMember, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (!user) return;
    const id = makeId();
    try {
      await setDoc(doc(db, 'teamMembers', id), {
        ownerId: user.uid,
        name: clampStr(data.name, 120) || 'Team Member',
        email: clampStr(data.email, 200),
        role: data.role || 'viewer',
        approvalRequired: Boolean(data.approvalRequired),
        status: data.status || 'invited',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity(
        'invited',
        'teamMember',
        `Added ${clampStr(data.name, 60)} (${data.role}) to workspace team`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `teamMembers/${id}`);
    }
  };

  const handleUpdateTeamMember = async (
    id: string,
    patch: Partial<Pick<TeamMember, 'role' | 'approvalRequired' | 'status'>>,
  ) => {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.role !== undefined) clean.role = patch.role;
    if (patch.approvalRequired !== undefined) clean.approvalRequired = Boolean(patch.approvalRequired);
    if (patch.status !== undefined) clean.status = patch.status;
    try {
      await updateDoc(doc(db, 'teamMembers', id), clean);
      void logActivity(
        'updated',
        'teamMember',
        `Updated team role/status for member ${id.slice(0, 8)}`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `teamMembers/${id}`);
    }
  };

  const handleDeleteTeamMember = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'teamMembers', id));
      void logActivity('removed', 'teamMember', `Removed team member ${id.slice(0, 8)}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `teamMembers/${id}`);
    }
  };

  // --- Airtime-to-Cash & Data Orders CRUD ---
  const handleCreateAirtimeOrder = async (
    data: Omit<AirtimeToCashOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ): Promise<string> => {
    if (!user) throw new Error('Please sign in first.');
    const id = makeId();
    const amountNgn = Math.round(data.amountNgn);
    const feeAmountNgn = Math.round(data.feeAmountNgn);
    const payoutAmountNgn = amountNgn - feeAmountNgn;
    try {
      await setDoc(doc(db, 'airtimeToCashOrders', id), {
        ownerId: user.uid,
        refCode: clampStr(data.refCode, 40),
        network: data.network,
        exchangeMethod: data.exchangeMethod,
        amountNgn,
        feePercent: Number(data.feePercent),
        feeAmountNgn,
        payoutAmountNgn,
        tierLabel: clampStr(data.tierLabel, 40),
        maskedPins: clampStr(data.maskedPins, 400),
        senderPhone: clampStr(data.senderPhone, 25),
        bankCode: clampStr(data.bankCode, 16),
        bankName: clampStr(data.bankName, 100),
        accountNumber: clampStr(data.accountNumber, 10),
        accountName: clampStr(data.accountName, 140),
        status: 'pending',
        adminNote: clampStr(data.adminNote, 400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity(
        'created',
        'airtimeToCash',
        `${data.refCode}: ${data.network.toUpperCase()} ₦${amountNgn.toLocaleString('en-NG')} → ₦${payoutAmountNgn.toLocaleString('en-NG')} (${data.bankName})`,
      );
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `airtimeToCashOrders/${id}`);
      throw error;
    }
  };

  const handleUpdateAirtimeOrder = async (
    id: string,
    patch: Partial<Pick<AirtimeToCashOrder, 'status' | 'adminNote'>>,
  ) => {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.status !== undefined) clean.status = patch.status;
    if (patch.adminNote !== undefined) clean.adminNote = clampStr(patch.adminNote, 400);
    try {
      await updateDoc(doc(db, 'airtimeToCashOrders', id), clean);
      void logActivity(
        'updated',
        'airtimeToCash',
        `Exchange ${id.slice(0, 8)} status → ${patch.status || 'updated'}`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `airtimeToCashOrders/${id}`);
    }
  };

  const handleDeleteAirtimeOrder = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'airtimeToCashOrders', id));
      void logActivity('deleted', 'airtimeToCash', `Removed exchange order ${id.slice(0, 8)}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `airtimeToCashOrders/${id}`);
    }
  };

  const handleCreateDataOrder = async (
    data: Omit<DataOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ): Promise<string> => {
    if (!user) throw new Error('Please sign in first.');
    const id = makeId();
    const priceNgn = Math.round(data.priceNgn);
    try {
      await setDoc(doc(db, 'dataOrders', id), {
        ownerId: user.uid,
        refCode: clampStr(data.refCode, 40),
        network: data.network,
        planId: clampStr(data.planId, 60),
        planName: clampStr(data.planName, 100),
        dataSize: clampStr(data.dataSize, 30),
        validity: clampStr(data.validity, 40),
        priceNgn,
        recipientPhone: clampStr(data.recipientPhone, 20),
        paymentMethod: data.paymentMethod,
        providerRef: clampStr(data.providerRef, 120),
        status: data.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity(
        'created',
        'dataOrder',
        `${data.refCode}: ${data.planName} (₦${priceNgn.toLocaleString('en-NG')}) to ${data.recipientPhone}`,
      );
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `dataOrders/${id}`);
      throw error;
    }
  };

  const handleUpdateDataOrder = async (
    id: string,
    patch: Partial<Pick<DataOrder, 'status' | 'providerRef'>>,
  ) => {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.status !== undefined) clean.status = patch.status;
    if (patch.providerRef !== undefined) clean.providerRef = clampStr(patch.providerRef, 120);
    try {
      await updateDoc(doc(db, 'dataOrders', id), clean);
      void logActivity(
        'updated',
        'dataOrder',
        `Data order ${id.slice(0, 8)} status → ${patch.status || 'updated'}`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `dataOrders/${id}`);
    }
  };

  const handleDeleteDataOrder = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'dataOrders', id));
      void logActivity('deleted', 'dataOrder', `Removed data order ${id.slice(0, 8)}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `dataOrders/${id}`);
    }
  };

  const handleCreateEssentialOrder = async (
    data: Omit<EssentialOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ): Promise<string> => {
    if (!user) throw new Error('Please sign in first.');
    const id = makeId();
    const amountNgn = Math.round(data.amountNgn);
    const feeOrDiscountNgn = Math.round(data.feeOrDiscountNgn);
    const totalNgn = amountNgn + feeOrDiscountNgn;
    try {
      await setDoc(doc(db, 'essentialOrders', id), {
        ownerId: user.uid,
        refCode: clampStr(data.refCode, 40),
        category: clampStr(data.category, 40),
        providerId: clampStr(data.providerId, 60),
        providerName: clampStr(data.providerName, 120),
        planId: clampStr(data.planId, 80),
        planName: clampStr(data.planName, 120),
        customerRef: clampStr(data.customerRef, 140),
        recipientPhone: clampStr(data.recipientPhone, 25),
        amountNgn,
        feeOrDiscountNgn,
        totalNgn,
        paymentMethod: data.paymentMethod,
        providerRef: clampStr(data.providerRef, 120),
        tokenCode: clampStr(data.tokenCode, 120),
        notes: clampStr(data.notes, 500),
        status: data.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity(
        'created',
        'essentialOrder',
        `${data.refCode}: ${data.planName} (₦${totalNgn.toLocaleString('en-NG')})`,
      );
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `essentialOrders/${id}`);
      throw error;
    }
  };

  const handleUpdateEssentialOrder = async (
    id: string,
    patch: Partial<Pick<EssentialOrder, 'status' | 'providerRef' | 'tokenCode' | 'notes'>>,
  ) => {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.status !== undefined) clean.status = patch.status;
    if (patch.providerRef !== undefined) clean.providerRef = clampStr(patch.providerRef, 120);
    if (patch.tokenCode !== undefined) clean.tokenCode = clampStr(patch.tokenCode, 120);
    if (patch.notes !== undefined) clean.notes = clampStr(patch.notes, 500);
    try {
      await updateDoc(doc(db, 'essentialOrders', id), clean);
      void logActivity(
        'updated',
        'essentialOrder',
        `Essential order ${id.slice(0, 8)} status → ${patch.status || 'updated'}`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `essentialOrders/${id}`);
    }
  };

  const handleDeleteEssentialOrder = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'essentialOrders', id));
      void logActivity('deleted', 'essentialOrder', `Removed essential order ${id.slice(0, 8)}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `essentialOrders/${id}`);
    }
  };

  const handleSaveProDocument = async (
    data: Omit<ProDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ): Promise<string> => {
    if (!user) throw new Error('Please sign in first.');
    const id = makeId();
    const scoreValue = Math.max(0, Math.min(100, Math.round(data.scoreValue)));
    try {
      await setDoc(doc(db, 'proDocuments', id), {
        ownerId: user.uid,
        studioId: clampStr(data.studioId, 40),
        templateId: clampStr(data.templateId, 60),
        title: clampStr(data.title, 200),
        subtitle: clampStr(data.subtitle, 260),
        scoreLabel: clampStr(data.scoreLabel, 60),
        scoreValue,
        region: clampStr(data.region, 100),
        currency: clampStr(data.currency, 20),
        contentJson: clampStr(data.contentJson, 24000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity('created', 'proDocument', `Saved ${data.studioId}: ${clampStr(data.title, 80)}`);
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `proDocuments/${id}`);
      throw error;
    }
  };

  const handleUpdateProDocument = async (
    id: string,
    patch: Partial<Pick<ProDocument, 'title' | 'subtitle' | 'contentJson'>>,
  ) => {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.title !== undefined) clean.title = clampStr(patch.title, 200);
    if (patch.subtitle !== undefined) clean.subtitle = clampStr(patch.subtitle, 260);
    if (patch.contentJson !== undefined) clean.contentJson = clampStr(patch.contentJson, 24000);
    try {
      await updateDoc(doc(db, 'proDocuments', id), clean);
      void logActivity('updated', 'proDocument', `Updated document ${id.slice(0, 8)}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `proDocuments/${id}`);
    }
  };

  const handleDeleteProDocument = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'proDocuments', id));
      void logActivity('deleted', 'proDocument', `Removed document ${id.slice(0, 8)}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `proDocuments/${id}`);
    }
  };

  const handleCreateServiceRequest = async (
    data: Omit<ServiceRequest, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ): Promise<string> => {
    if (!user) throw new Error('Please sign in first.');
    const id = makeId();
    try {
      await setDoc(doc(db, 'serviceRequests', id), {
        ownerId: user.uid,
        refCode: clampStr(data.refCode, 40),
        serviceId: clampStr(data.serviceId, 80),
        serviceTitle: clampStr(data.serviceTitle, 140),
        packageName: clampStr(data.packageName, 120),
        priceLabel: clampStr(data.priceLabel, 80),
        clientName: clampStr(data.clientName, 120),
        clientPhone: clampStr(data.clientPhone, 40),
        clientEmail: clampStr(data.clientEmail, 160),
        deliveryMode: clampStr(data.deliveryMode, 40),
        notes: clampStr(data.notes, 2000),
        status: 'new',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity(
        'created',
        'serviceRequest',
        `${data.refCode}: ${clampStr(data.serviceTitle, 80)} for ${clampStr(data.clientName, 60)}`,
      );
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `serviceRequests/${id}`);
      throw error;
    }
  };

  const handleUpdateServiceRequest = async (
    id: string,
    patch: Partial<Pick<ServiceRequest, 'status' | 'notes' | 'priceLabel'>>,
  ) => {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.status !== undefined) clean.status = patch.status;
    if (patch.notes !== undefined) clean.notes = clampStr(patch.notes, 2000);
    if (patch.priceLabel !== undefined) clean.priceLabel = clampStr(patch.priceLabel, 80);
    try {
      await updateDoc(doc(db, 'serviceRequests', id), clean);
      void logActivity(
        'updated',
        'serviceRequest',
        `Service booking ${id.slice(0, 8)} status → ${patch.status || 'updated'}`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `serviceRequests/${id}`);
    }
  };

  const handleDeleteServiceRequest = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'serviceRequests', id));
      void logActivity('deleted', 'serviceRequest', `Removed service booking ${id.slice(0, 8)}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `serviceRequests/${id}`);
    }
  };

  const handleCreateMarketInsight = async (
    data: Omit<MarketInsight, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ): Promise<string> => {
    if (!user) throw new Error('Please sign in first.');
    const id = makeId();
    try {
      await setDoc(doc(db, 'marketInsights', id), {
        ownerId: user.uid,
        title: clampStr(data.title, 140),
        problemSummary: clampStr(data.problemSummary, 600),
        quoteSnippet: clampStr(data.quoteSnippet, 400),
        setting: data.setting,
        audienceType: data.audienceType,
        sourceChannel: clampStr(data.sourceChannel, 60),
        mediaType: data.mediaType,
        sourceUrl: clampStr(data.sourceUrl, 400),
        location: clampStr(data.location, 100),
        urgency: data.urgency,
        productOrServiceIdea: clampStr(data.productOrServiceIdea, 450),
        matchedOffering: clampStr(data.matchedOffering, 120),
        actionPlan: clampStr(data.actionPlan, 600),
        suggestedOutreach: clampStr(data.suggestedOutreach, 500),
        priceEstimate: clampStr(data.priceEstimate, 80),
        status: 'new',
        notes: clampStr(data.notes, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void logActivity('created', 'marketInsight', `Saved ${data.setting} need: ${clampStr(data.title, 70)}`);
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `marketInsights/${id}`);
      throw error;
    }
  };

  const handleUpdateMarketInsight = async (
    id: string,
    patch: Partial<
      Pick<
        MarketInsight,
        'status' | 'notes' | 'productOrServiceIdea' | 'actionPlan' | 'priceEstimate' | 'matchedOffering'
      >
    >,
  ) => {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.status !== undefined) clean.status = patch.status;
    if (patch.notes !== undefined) clean.notes = clampStr(patch.notes, 1000);
    if (patch.productOrServiceIdea !== undefined) {
      clean.productOrServiceIdea = clampStr(patch.productOrServiceIdea, 450);
    }
    if (patch.actionPlan !== undefined) clean.actionPlan = clampStr(patch.actionPlan, 600);
    if (patch.priceEstimate !== undefined) clean.priceEstimate = clampStr(patch.priceEstimate, 80);
    if (patch.matchedOffering !== undefined) clean.matchedOffering = clampStr(patch.matchedOffering, 120);
    try {
      await updateDoc(doc(db, 'marketInsights', id), clean);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `marketInsights/${id}`);
    }
  };

  const handleDeleteMarketInsight = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'marketInsights', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `marketInsights/${id}`);
    }
  };

  const handleCreatePlatformItem = async (
    data: Omit<PlatformItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ): Promise<string> => {
    if (!user) throw new Error('Please sign in first.');
    const id = makeId();
    const safeMetric = Number.isFinite(data.metricValue)
      ? Math.max(0, Math.min(100_000_000, data.metricValue))
      : 0;
    try {
      await setDoc(doc(db, 'platformItems', id), {
        ownerId: user.uid,
        platformId: data.platformId,
        itemType: data.itemType,
        title: clampStr(data.title, 160),
        subtitle: clampStr(data.subtitle, 240),
        category: clampStr(data.category, 80),
        status: clampStr(data.status || 'Active', 40),
        metricValue: safeMetric,
        dataJson: clampStr(data.dataJson || '{}', 16000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `platformItems/${id}`);
      throw error;
    }
  };

  const handleUpdatePlatformItem = async (
    id: string,
    patch: Partial<Pick<PlatformItem, 'title' | 'subtitle' | 'category' | 'status' | 'metricValue' | 'dataJson'>>,
  ) => {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.title !== undefined) clean.title = clampStr(patch.title, 160);
    if (patch.subtitle !== undefined) clean.subtitle = clampStr(patch.subtitle, 240);
    if (patch.category !== undefined) clean.category = clampStr(patch.category, 80);
    if (patch.status !== undefined) clean.status = clampStr(patch.status, 40);
    if (patch.metricValue !== undefined && Number.isFinite(patch.metricValue)) {
      clean.metricValue = Math.max(0, Math.min(100_000_000, patch.metricValue));
    }
    if (patch.dataJson !== undefined) clean.dataJson = clampStr(patch.dataJson, 16000);
    try {
      await updateDoc(doc(db, 'platformItems', id), clean);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `platformItems/${id}`);
    }
  };

  const handleDeletePlatformItem = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'platformItems', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `platformItems/${id}`);
    }
  };

  // --- Starter Campaign Sample Seed (user-triggered) ---
  const handleSeedStarterData = async () => {
    if (!user || seeding) return;
    setSeeding(true);
    try {
      const uid = user.uid;
      const campId = makeId();
      await setDoc(doc(db, 'campaigns', campId), {
        ownerId: uid,
        name: 'RuffNeck CV & Career Outreach',
        targetIndustry: 'Career Services & Job Seekers',
        targetRole: 'Graduates & Mid-Career Professionals',
        targetRegion: 'Nigeria & Global Remote',
        companySize: 'Individuals & SMEs',
        valueProp:
          'We craft modern, ATS-ready CVs, cover letters, and LinkedIn profiles built to win interviews in Nigeria and remote global roles.',
        ctaGoal: 'Message us on WhatsApp (+234 803 380 7856) or reply for a free quick CV review.',
        tone: 'warm',
        status: 'active',
        step1Subject: 'quick note on your CV search',
        step1Body:
          'Hi {{firstName}},\n\nSaw your post looking for CV help ({{trigger}}).\n\nAt RuffNeck Entertainment, we rewrite CVs into clean, ATS-friendly documents tailored to your target role so recruiters respond faster.\n\nHappy to share a quick sample or review yours — send a message anytime.',
        step2Subject: 're: quick note on your CV search',
        step2Body:
          'Hi {{firstName}},\n\nJust following up in case you still need your CV polished for upcoming applications. We deliver fast turnaround and LinkedIn alignment too.',
        step3Subject: 'closing the loop',
        step3Body:
          'Hi {{firstName}},\n\nNo worries if you already got your CV sorted — reach out anytime at ruffneck-entertainment.vercel.app if you need career or AI support.',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'campaigns');
    } finally {
      setSeeding(false);
    }
  };

  const navigateTo = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    if (tab !== 'leads') setActiveLead(null);
  };

  const handleComposeForLead = (lead: Lead) => {
    setStudioDraft(null);
    setStudioLeadId(lead.id);
    setStudioCampaignId(lead.campaignId || undefined);
    setActiveLead(null);
    setActiveTab('studio');
  };

  const handleComposeForProspect = async (prospect: DiscoveredProspect, campaignId: string) => {
    const fullName =
      prospect.contactName.trim() || `${prospect.company} (${prospect.contactRole || 'Buyer'})`;
    const parts = fullName.split(/\s+/);
    const id = await handleCreateLead({
      campaignId,
      firstName: parts[0] || '',
      lastName: parts.slice(1).join(' '),
      fullName,
      email: prospect.contactEmail,
      company: prospect.company,
      website: prospect.website,
      role: prospect.contactRole,
      industry: prospect.industry,
      location: prospect.location,
      companySize: prospect.companySize,
      linkedinUrl: '',
      triggerNote: prospect.triggerNote,
      researchSummary: prospect.researchSummary,
      sourceUrl: prospect.sourceUrl,
      status: 'new',
    });
    setStudioDraft(null);
    setStudioLeadId(id);
    setStudioCampaignId(campaignId || undefined);
    setActiveTab('studio');
  };

  const handleOpenEmailInStudio = (email: EmailRecord) => {
    setStudioDraft(email);
    setStudioLeadId(email.leadId || undefined);
    setStudioCampaignId(email.campaignId || undefined);
    setActiveTab('studio');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center">
        <p className="text-sm text-[#525866]">Loading workspace...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <LandingAuth
        onSignIn={handleSignIn}
        signingIn={signingIn}
        authError={authError}
      />
    );
  }

  const activeNavLabel =
    activeTab === 'ecosystem'
      ? RUFFNECK_ECOSYSTEM_PLATFORMS.find((p) => p.id === activePlatformId)?.name || 'Ecosystem Apps'
      : NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Overview';

  const getSidebarPlatformIcon = (cat: RuffNeckServiceItem['category']) => {
    if (cat === 'Learning & Development') return GraduationCap;
    if (cat === 'Gaming & Simulation') return Gamepad2;
    return Briefcase;
  };

  const renderSidebarNav = () => (
    <div className="space-y-5">
      {NAV_GROUPS.slice(0, 2).map((group) => (
        <div key={group.label} className="space-y-1">
          <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400/80 mb-1.5">
            {group.label}
          </p>
          {group.items.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-[13px] font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#1D4ED8] to-[#0284C7] text-white shadow-[0_6px_16px_-6px_rgba(29,78,216,0.7)]'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'ecosystem' && (
                  <span
                    className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                      active ? 'bg-white/20 text-white' : 'bg-white/10 text-cyan-300'
                    }`}
                  >
                    8
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}

      {/* Direct Live RuffNeck Ecosystem Apps Launcher */}
      <div className="space-y-1">
        <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400/80 mb-1.5">
          Live Platforms (8)
        </p>
        {RUFFNECK_ECOSYSTEM_PLATFORMS.map((plat) => {
          const PIcon = getSidebarPlatformIcon(plat.category);
          const isCurrent = activeTab === 'ecosystem' && activePlatformId === plat.id;
          return (
            <button
              key={plat.id}
              type="button"
              onClick={() => handleOpenPlatform(plat.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-[12.5px] font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                isCurrent
                  ? 'bg-white/12 text-[#38BDF8] ring-1 ring-white/15'
                  : 'text-slate-300/90 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <PIcon className="w-3.5 h-3.5 shrink-0 opacity-85" strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate">{plat.name.replace('RuffNeck ', '')}</span>
            </button>
          );
        })}
      </div>

      <div className="space-y-1">
        {NAV_GROUPS[2].items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-[#1D4ED8] to-[#0284C7] text-white'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F3F5F9] text-[#0F172A] flex">
      {/* Modern Obsidian-Navy Desktop Sidebar */}
      <aside className="hidden lg:flex w-[256px] shrink-0 bg-[#0B1220] text-white flex-col justify-between border-r border-slate-800/80 sticky top-0 h-screen">
        <div className="flex flex-col min-h-0 flex-1">
          <div className="h-16 px-5 flex items-center justify-between border-b border-white/[0.08] shrink-0">
            <button
              type="button"
              onClick={() => navigateTo('overview')}
              className="flex items-center gap-2.5 text-left cursor-pointer group"
            >
              <img
                src={RUFFNECK_ASSETS.logo}
                alt="RuffNeck Entertainment"
                className="w-8 h-8 rounded-xl object-cover ring-1 ring-[#00B4FF]/45 shrink-0"
              />
              <span className="leading-tight">
                <span
                  className="block text-[14px] font-semibold tracking-tight text-white"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  RuffNeck Entertainment
                </span>
                <span className="block text-[10px] text-slate-400 font-mono">
                  CAC 3770977 · Kano
                </span>
              </span>
            </button>
          </div>
          <nav
            className="p-3 overflow-y-auto dark-scroll flex-1"
            aria-label="Workspace navigation"
          >
            {renderSidebarNav()}
          </nav>
        </div>

        <div className="p-4 border-t border-white/[0.08] bg-white/[0.02] space-y-2.5 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">
              {profile?.companyName || RUFFNECK_BRAND.brandName}
            </p>
            <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Obsidian Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-slate-950/60 backdrop-blur-xs flex">
          <div className="w-72 bg-[#0B1220] text-white h-full border-r border-white/10 flex flex-col justify-between shadow-2xl">
            <div className="flex flex-col min-h-0 flex-1">
              <div className="h-16 px-5 flex items-center justify-between border-b border-white/[0.08] shrink-0">
                <div className="flex items-center gap-2.5">
                  <img
                    src={RUFFNECK_ASSETS.logo}
                    alt="RuffNeck Entertainment"
                    className="w-8 h-8 rounded-xl object-cover ring-1 ring-[#00B4FF]/45 shrink-0"
                  />
                  <span className="leading-tight">
                    <span
                      className="block text-sm font-semibold text-white"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      RuffNeck Entertainment
                    </span>
                    <span className="block text-[10px] text-slate-400 font-mono">
                      CAC 3770977 · Kano
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 text-slate-300 hover:text-white rounded-lg"
                  aria-label="Close navigation menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="p-3 overflow-y-auto dark-scroll flex-1">
                {renderSidebarNav()}
              </nav>
            </div>
            <div className="p-4 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-slate-300 hover:text-white"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-[#E4E8F0] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-[#475569] hover:text-[#0F172A] hover:bg-[#EEF2F7] rounded-lg"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-[#64748B] truncate whitespace-nowrap flex items-center gap-2">
              <span className="hidden sm:inline">{profile?.companyName || 'RuffNeck'}</span>
              <span className="hidden sm:inline text-[#CBD5E1]">/</span>
              <span className="font-semibold text-[#0F172A]">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 text-xs">
            <span className="hidden xl:inline text-[#64748B] tabular-nums font-mono mr-2">
              {leads.length} leads · {socialPosts.length} posts · {growthAssets.length} SEO/ads · {ebooks.length} eBooks
            </span>
            <button
              type="button"
              onClick={() => navigateTo('ecosystem')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#BFDBFE] rounded-lg transition-all whitespace-nowrap cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
              <span>Ecosystem (8)</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('prospector')}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg btn-primary-modern whitespace-nowrap shrink-0 cursor-pointer"
            >
              Find buyers
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-7 max-w-[1380px] w-full mx-auto">
          {loadingData && leads.length === 0 && campaigns.length === 0 ? (
            <div className="space-y-4">
              <div className="h-32 w-full bg-[#E6EBF2] rounded-2xl animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="h-24 bg-[#E6EBF2] rounded-xl animate-pulse" />
                <div className="h-24 bg-[#E6EBF2] rounded-xl animate-pulse" />
                <div className="h-24 bg-[#E6EBF2] rounded-xl animate-pulse" />
                <div className="h-24 bg-[#E6EBF2] rounded-xl animate-pulse" />
              </div>
              <div className="h-64 w-full bg-[#E6EBF2] rounded-2xl animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  leads={leads}
                  campaigns={campaigns}
                  emails={emails}
                  socialCount={socialPosts.length}
                  ebookCount={ebooks.length}
                  growthCount={growthAssets.length}
                  onNavigate={navigateTo}
                  onLaunchService={handleLaunchService}
                  onOpenPlatform={handleOpenPlatform}
                  onOpenEmail={handleOpenEmailInStudio}
                  onOpenLead={(lead) => {
                    setActiveLead(lead);
                    setActiveTab('leads');
                  }}
                  onSeedStarterData={handleSeedStarterData}
                  seeding={seeding}
                />
              )}
              {activeTab === 'ecosystem' && (
                <PlatformWorkspaceView
                  activePlatformId={activePlatformId}
                  onSelectPlatform={setActivePlatformId}
                  onLaunchStudio={handleLaunchService}
                  onQuickSaveLead={async (leadData) => {
                    await handleCreateLead(leadData);
                  }}
                  leads={leads}
                  campaigns={campaigns}
                  platformItems={platformItems}
                  onCreatePlatformItem={handleCreatePlatformItem}
                  onUpdatePlatformItem={handleUpdatePlatformItem}
                  onDeletePlatformItem={handleDeletePlatformItem}
                  onUpdateLeadStatus={async (id, status) => {
                    await handleUpdateLead(id, { status });
                  }}
                  onNavigateTab={navigateTo}
                />
              )}
              {activeTab === 'intel' && (
                <MarketIntelView
                  insights={marketInsights}
                  onCreateInsight={handleCreateMarketInsight}
                  onUpdateInsight={handleUpdateMarketInsight}
                  onDeleteInsight={handleDeleteMarketInsight}
                  onQuickSaveLead={async (leadData) => {
                    await handleCreateLead(leadData);
                  }}
                  onNavigateTab={navigateTo}
                />
              )}
              {activeTab === 'prospector' && (
                <ProspectorView
                  campaigns={campaigns}
                  profile={profile}
                  initialService={prefillService}
                  onSaveProspects={handleSaveProspects}
                  onSaveBuyerSignalAsLead={handleSaveBuyerSignalAsLead}
                  onComposeForProspect={handleComposeForProspect}
                />
              )}
              {activeTab === 'leads' && (
                <LeadsView
                  leads={leads}
                  campaigns={campaigns}
                  activeLead={activeLead}
                  onSelectLead={setActiveLead}
                  onCreateLead={async (l) => {
                    await handleCreateLead(l);
                  }}
                  onBulkCreateLeads={handleBulkCreateLeads}
                  onUpdateLead={handleUpdateLead}
                  onDeleteLead={handleDeleteLead}
                  onComposeForLead={handleComposeForLead}
                />
              )}
              {activeTab === 'campaigns' && (
                <CampaignsView
                  campaigns={campaigns}
                  leads={leads}
                  emails={emails}
                  onCreateCampaign={handleCreateCampaign}
                  onUpdateCampaign={handleUpdateCampaign}
                  onDeleteCampaign={handleDeleteCampaign}
                  onOpenStudioWithCampaign={(camp) => {
                    setStudioDraft(null);
                    setStudioCampaignId(camp.id);
                    setActiveTab('studio');
                  }}
                />
              )}
              {activeTab === 'studio' && (
                <EmailStudioView
                  leads={leads}
                  campaigns={campaigns}
                  profile={profile}
                  initialLeadId={studioLeadId}
                  initialCampaignId={studioCampaignId}
                  initialDraft={studioDraft}
                  onSaveEmail={handleSaveEmail}
                />
              )}
              {activeTab === 'social' && (
                <SocialStudioView
                  posts={socialPosts}
                  profile={profile}
                  initialService={prefillService}
                  onOpenVideoStudio={() => navigateTo('video')}
                  onCreatePosts={handleCreateSocialPosts}
                  onUpdatePost={handleUpdateSocialPost}
                  onDeletePost={handleDeleteSocialPost}
                />
              )}
              {activeTab === 'video' && (
                <VideoStudioView profile={profile} initialService={prefillService} />
              )}
              {activeTab === 'growth' && (
                <GrowthStudioView
                  assets={growthAssets}
                  profile={profile}
                  initialService={prefillService}
                  onCreateAsset={handleCreateGrowthAsset}
                  onDeleteAsset={handleDeleteGrowthAsset}
                  onSendAdToSocial={async (post) => {
                    await handleCreateSocialPosts([post]);
                    setActiveTab('social');
                  }}
                />
              )}
              {activeTab === 'office' && (
                <OfficeStudioView
                  profile={profile}
                  initialService={prefillService}
                  savedBiReports={biReports}
                  onSaveBiReport={handleSaveBiReport}
                  onDeleteBiReport={handleDeleteBiReport}
                />
              )}
              {activeTab === 'ebooks' && (
                <EbookStudioView
                  uid={user.uid}
                  ebooks={ebooks}
                  profile={profile}
                  initialService={prefillService}
                  onCreateEbook={handleCreateEbook}
                  onUpdateEbook={handleUpdateEbook}
                  onDeleteEbook={handleDeleteEbook}
                />
              )}
              {activeTab === 'outbox' && (
                <OutboxView
                  emails={emails}
                  onEditDraft={handleOpenEmailInStudio}
                  onUpdateEmailStatus={handleUpdateEmailStatus}
                  onDeleteEmail={handleDeleteEmail}
                />
              )}
              {activeTab === 'services' && (
                <ServicesShowcaseView
                  userEmail={user.email || ''}
                  defaultName={profile?.senderName || ''}
                  serviceRequests={serviceRequests}
                  onCreateRequest={handleCreateServiceRequest}
                  onUpdateRequest={handleUpdateServiceRequest}
                  onDeleteRequest={handleDeleteServiceRequest}
                  onNavigateTab={navigateTo}
                />
              )}
              {activeTab === 'telecom' && (
                <TelecomExchangeView
                  userEmail={user.email || ''}
                  airtimeOrders={airtimeOrders}
                  dataOrders={dataOrders}
                  onCreateAirtimeOrder={handleCreateAirtimeOrder}
                  onUpdateAirtimeOrder={handleUpdateAirtimeOrder}
                  onDeleteAirtimeOrder={handleDeleteAirtimeOrder}
                  onCreateDataOrder={handleCreateDataOrder}
                  onUpdateDataOrder={handleUpdateDataOrder}
                  onDeleteDataOrder={handleDeleteDataOrder}
                />
              )}
              {activeTab === 'essentials' && (
                <NigerianEssentialsView
                  userEmail={user.email || ''}
                  orders={essentialOrders}
                  onCreateOrder={handleCreateEssentialOrder}
                  onUpdateOrder={handleUpdateEssentialOrder}
                  onDeleteOrder={handleDeleteEssentialOrder}
                  onNavigate={navigateTo}
                />
              )}
              {activeTab === 'payouts' && (
                <RevenuePayoutsView
                  airtimeOrders={airtimeOrders}
                  dataOrders={dataOrders}
                  essentialOrders={essentialOrders}
                  serviceRequests={serviceRequests}
                  proDocuments={proDocuments}
                  onNavigate={navigateTo}
                />
              )}
              {activeTab === 'prodocs' && (
                <ProDocsStudioView
                  documents={proDocuments}
                  onSaveDocument={handleSaveProDocument}
                  onUpdateDocument={handleUpdateProDocument}
                  onDeleteDocument={handleDeleteProDocument}
                />
              )}
              {activeTab === 'hub' && (
                <OperationsHubView
                  brandAssets={brandAssets}
                  clientProjects={clientProjects}
                  teamMembers={teamMembers}
                  activityLogs={activityLogs}
                  onCreateBrandAsset={handleCreateBrandAsset}
                  onDeleteBrandAsset={handleDeleteBrandAsset}
                  onCreateProject={handleCreateProject}
                  onUpdateProject={handleUpdateProject}
                  onDeleteProject={handleDeleteProject}
                  onCreateTeamMember={handleCreateTeamMember}
                  onUpdateTeamMember={handleUpdateTeamMember}
                  onDeleteTeamMember={handleDeleteTeamMember}
                />
              )}
              {activeTab === 'settings' && (
                <SettingsView
                  profile={profile}
                  userEmail={user.email || ''}
                  onSaveProfile={handleSaveProfile}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
