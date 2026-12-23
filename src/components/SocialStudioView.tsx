import { apiFetch } from '../apiClient';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Wand2,
  Loader2,
  Copy,
  Check,
  Trash2,
  ExternalLink,
  Calendar,
  AlertCircle,
  Plus,
  Send,
  Link2,
  Unlink,
  Zap,
  Play,
  Square,
  Film,
  Download,
  Volume2,
  Sparkles,
} from 'lucide-react';
import {
  ALL_RUFFNECK_ITEMS,
  FLYER_ASPECT_DIMS,
  FLYER_THEMES,
  RUFFNECK_BRAND,
  type RuffNeckServiceItem,
} from '../brand';
import type {
  FlyerAspect,
  FlyerTheme,
  SocialConnectionsResponse,
  SocialPlatform,
  SocialPost,
  SocialStatus,
  UserProfile,
} from '../types';
import { isSafeExternalUrl, isTrustedOAuthOrigin } from '../lib/oauthOrigin';
import { capitalize, statusTextColor } from '../utils';
import { FlyerCanvas, renderCommercialGraphic } from './FlyerCanvas';
import { SmartSuggestBar } from './SmartSuggestBar';

interface SocialStudioViewProps {
  posts: SocialPost[];
  profile: UserProfile | null;
  initialService?: { service: RuffNeckServiceItem; nonce: number } | null;
  onOpenVideoStudio?: () => void;
  onCreatePosts: (
    items: Array<Omit<SocialPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>,
  ) => Promise<string[]>;
  onUpdatePost: (id: string, patch: Partial<SocialPost>) => Promise<void>;
  onDeletePost: (id: string) => Promise<void>;
}

const PLATFORMS: Array<{ id: SocialPlatform; label: string; url: string }> = [
  { id: 'instagram', label: 'Instagram', url: RUFFNECK_BRAND.socials.instagram },
  { id: 'linkedin', label: 'LinkedIn', url: RUFFNECK_BRAND.socials.linkedin },
  { id: 'facebook', label: 'Facebook', url: RUFFNECK_BRAND.socials.facebook },
  { id: 'x', label: 'X', url: RUFFNECK_BRAND.socials.x },
  { id: 'tiktok', label: 'TikTok', url: RUFFNECK_BRAND.socials.tiktok },
  { id: 'youtube', label: 'YouTube', url: RUFFNECK_BRAND.socials.youtube },
];

const OAUTH_META: Record<
  'youtube' | 'linkedin' | 'x' | 'meta',
  { label: string; covers: string; envHint: string }
> = {
  youtube: {
    label: 'YouTube',
    covers: 'Auto-uploads clipped videos & Shorts',
    envHint: 'YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET',
  },
  linkedin: {
    label: 'LinkedIn',
    covers: 'Auto-posts text + PNG flyer',
    envHint: 'LINKEDIN_CLIENT_ID / LINKEDIN_CLIENT_SECRET',
  },
  x: {
    label: 'X (Twitter)',
    covers: 'Auto-posts tweets via API v2',
    envHint: 'X_CLIENT_ID / X_CLIENT_SECRET',
  },
  meta: {
    label: 'Meta (Facebook Page)',
    covers: 'Auto-posts flyer + caption to Page',
    envHint: 'META_APP_ID / META_APP_SECRET',
  },
};

function renderPostFlyerPngDataUrl(
  post: SocialPost,
  brandName: string,
  whatsapp: string,
  website: string,
): string {
  const canvas = document.createElement('canvas');
  renderCommercialGraphic(canvas, {
    brandName,
    serviceTag: post.serviceTag,
    headline: post.flyerHeadline,
    subheadline: post.flyerSubheadline,
    points: [post.flyerPoint1, post.flyerPoint2, post.flyerPoint3],
    cta: post.flyerCta,
    whatsapp,
    website,
    theme: post.flyerTheme,
    aspect: post.flyerAspect,
  });
  return canvas.toDataURL('image/png');
}

export function SocialStudioView({
  posts,
  profile,
  initialService,
  onOpenVideoStudio,
  onCreatePosts,
  onUpdatePost,
  onDeletePost,
}: SocialStudioViewProps) {
  const [serviceFocus, setServiceFocus] = useState('CV & Career Services');
  const [goal, setGoal] = useState('WhatsApp inquiries and CV bookings');
  const [chosenPlatforms, setChosenPlatforms] = useState<SocialPlatform[]>([
    'linkedin',
    'facebook',
    'instagram',
    'x',
  ]);
  const [batchCount, setBatchCount] = useState(5);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [defaultTheme, setDefaultTheme] = useState<FlyerTheme>('ruffneck_navy');
  const [defaultAspect, setDefaultAspect] = useState<FlyerAspect>('square');

  const [generating, setGenerating] = useState(false);
  const [tryingSample, setTryingSample] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | SocialStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(posts[0]?.id || null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Short promo MP4 video generation state (free local FFmpeg)
  const [videoAspect, setVideoAspect] = useState<'vertical' | 'landscape'>('vertical');
  const [videoDurationSec, setVideoDurationSec] = useState<number>(8);
  const [includeMusic, setIncludeMusic] = useState(true);
  const [renderingVideoId, setRenderingVideoId] = useState<string | null>(null);
  const [promoVideos, setPromoVideos] = useState<
    Record<string, { url: string; sizeBytes: number; durationSec: number; aspect: 'vertical' | 'landscape'; jobId: string }>
  >({});

  // Direct OAuth Automation state (zero Zapier/Make.com)
  const [connStatus, setConnStatus] = useState<SocialConnectionsResponse | null>(null);
  const [connectingProvider, setConnectingProvider] = useState<
    'youtube' | 'linkedin' | 'x' | 'meta' | null
  >(null);
  const [showSetup, setShowSetup] = useState(false);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [autoPilotOn, setAutoPilotOn] = useState(false);
  const [runningDue, setRunningDue] = useState(false);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const autoPilotBusyRef = useRef(false);

  useEffect(() => {
    if (!initialService) return;
    const svc = initialService.service;
    setServiceFocus(svc.name);
    setGoal(svc.defaultGoal);
    setChosenPlatforms(svc.recommendedPlatforms);
    setDefaultTheme(svc.recommendedTheme);
    setNotice(`Loaded "${svc.name}" — click Auto-generate week or Try Sample Post + Flyer + Video.`);
  }, [initialService?.nonce]);

  const brandName = profile?.companyName || RUFFNECK_BRAND.brandName;
  const whatsapp = profile?.whatsappNumber || RUFFNECK_BRAND.whatsappDisplay;
  const website = profile?.websiteUrl || RUFFNECK_BRAND.websiteUrl;

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const refreshConnectionStatus = useCallback(async () => {
    try {
      const resp = await apiFetch('/api/social/status', { credentials: 'include' });
      if (resp.ok) {
        const data = (await resp.json()) as SocialConnectionsResponse;
        setConnStatus(data);
      }
    } catch {
      // Transient fetch failure ignored
    }
  }, []);

  useEffect(() => {
    void refreshConnectionStatus();
  }, [refreshConnectionStatus]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        setError(null);
        setNotice(`${capitalize(event.data.provider || 'Account')} connected for auto-publishing.`);
        void refreshConnectionStatus();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        setError(event.data.error || 'Could not connect social account.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [refreshConnectionStatus, stopPolling]);

  const handleConnectProvider = async (provider: 'youtube' | 'linkedin' | 'x' | 'meta') => {
    setError(null);
    setNotice(null);
    setConnectingProvider(provider);
    try {
      const resp = await apiFetch(`/api/auth/url?provider=${encodeURIComponent(provider)}`, {
        credentials: 'include',
      });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) {
        setConnectingProvider(null);
        setShowSetup(true);
        throw new Error(data.error || 'Provider credentials are not configured yet.');
      }

      const popup = window.open(data.url, 'oauth_popup', 'width=600,height=700');
      if (!popup) {
        setConnectingProvider(null);
        setError('Popups are blocked. Allow popups for this site and click Connect again.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(() => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnectingProvider(null);
        void refreshConnectionStatus();
      }, 500);
    } catch (err) {
      setConnectingProvider(null);
      setError(err instanceof Error ? err.message : 'Unable to start account connection.');
    }
  };

  const handleDisconnectProvider = async (provider: 'youtube' | 'linkedin' | 'x' | 'meta') => {
    try {
      await apiFetch('/api/social/disconnect', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider }),
      });
      setNotice(`Disconnected ${OAUTH_META[provider].label}.`);
      await refreshConnectionStatus();
    } catch {
      setError('Failed to disconnect account.');
    }
  };

  const selectedPost = useMemo(
    () => posts.find((p) => p.id === selectedId) || posts[0] || null,
    [posts, selectedId],
  );

  const filteredPosts = useMemo(
    () =>
      [...posts]
        .filter((p) => (statusFilter === 'all' ? true : p.status === statusFilter))
        .sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor)),
    [posts, statusFilter],
  );

  const duePosts = useMemo(() => {
    const nowIso = new Date().toISOString().slice(0, 16);
    return posts.filter(
      (p) => (p.status === 'scheduled' || p.status === 'ready') && p.scheduledFor <= nowIso,
    );
  }, [posts]);

  const publishSinglePost = useCallback(
    async (post: SocialPost): Promise<boolean> => {
      setPublishingId(post.id);
      setError(null);
      try {
        const flyerBase64Png = renderPostFlyerPngDataUrl(post, brandName, whatsapp, website);
        const resp = await apiFetch('/api/social/publish', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            platform: post.platform,
            caption: post.caption,
            hashtags: post.hashtags,
            flyerHeadline: post.flyerHeadline,
            serviceTag: post.serviceTag,
            scheduledFor: post.scheduledFor,
            flyerBase64Png,
            brandName,
            website,
            whatsapp,
          }),
        });
        const data = (await resp.json()) as {
          ok?: boolean;
          via?: string;
          postUrl?: string;
          message?: string;
          error?: string;
        };
        if (!resp.ok || !data.ok) {
          const msg = data.error || 'Auto-publish failed.';
          await onUpdatePost(post.id, { publishError: msg });
          setError(msg);
          return false;
        }
        await onUpdatePost(post.id, {
          status: 'posted',
          publishedVia: data.via || 'Auto-Publish',
          publishedUrl: data.postUrl || '',
          publishedAt: new Date().toISOString().slice(0, 16),
          publishError: '',
        });
        setNotice(data.message || `Published ${post.flyerHeadline} to ${capitalize(post.platform)}.`);
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to publish post.';
        await onUpdatePost(post.id, { publishError: msg });
        setError(msg);
        return false;
      } finally {
        setPublishingId(null);
      }
    },
    [brandName, onUpdatePost, website, whatsapp],
  );

  const handleRunDueNow = useCallback(async () => {
    if (autoPilotBusyRef.current || duePosts.length === 0) return;
    autoPilotBusyRef.current = true;
    setRunningDue(true);
    let sent = 0;
    try {
      for (const post of duePosts) {
        const ok = await publishSinglePost(post);
        if (ok) sent++;
      }
      if (sent > 0) {
        setNotice(`Auto-Pilot dispatched ${sent} of ${duePosts.length} due post(s).`);
      }
    } finally {
      autoPilotBusyRef.current = false;
      setRunningDue(false);
    }
  }, [duePosts, publishSinglePost]);

  // Active Auto-Pilot scheduler loop while workspace is open
  useEffect(() => {
    if (!autoPilotOn) return;
    void handleRunDueNow();
    const timer = window.setInterval(() => {
      void handleRunDueNow();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [autoPilotOn, handleRunDueNow]);

  const togglePlatform = (plat: SocialPlatform) => {
    setChosenPlatforms((prev) =>
      prev.includes(plat)
        ? prev.length > 1
          ? prev.filter((x) => x !== plat)
          : prev
        : [...prev, plat],
    );
  };

  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceFocus.trim()) return;
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch('/api/ai/social-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceFocus: serviceFocus.trim(),
          goal: goal.trim(),
          platforms: chosenPlatforms,
          count: batchCount,
          startDate,
          brandName,
          audience: 'Nigerian professionals, job seekers, SMEs, and remote global clients',
          whatsapp,
          website,
          theme: defaultTheme,
          aspect: defaultAspect,
        }),
      });
      const data = (await res.json()) as {
        posts?: Array<Omit<SocialPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>>;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Failed to generate content calendar.');
      if (!data.posts || data.posts.length === 0) {
        throw new Error('No posts returned. Please retry.');
      }
      const ids = await onCreatePosts(data.posts);
      if (ids[0]) setSelectedId(ids[0]);
      setNotice(`Scheduled ${data.posts.length} posts with custom flyers.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate social plan.');
    } finally {
      setGenerating(false);
    }
  };

  const generatePromoVideoForPost = useCallback(
    async (
      postId: string,
      postData: Omit<SocialPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
      aspectOverride?: 'vertical' | 'landscape',
    ) => {
      setRenderingVideoId(postId);
      setError(null);
      try {
        const tempPost = {
          ...postData,
          id: postId,
          ownerId: '',
          createdAt: null,
          updatedAt: null,
        } as SocialPost;
        const flyerBase64Png = renderPostFlyerPngDataUrl(tempPost, brandName, whatsapp, website);
        const resp = await apiFetch('/api/video/promo-from-flyer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            flyerBase64Png,
            headline: postData.flyerHeadline,
            subheadline: postData.flyerSubheadline,
            cta: postData.flyerCta,
            brandName,
            serviceTag: postData.serviceTag,
            durationSec: videoDurationSec,
            aspect: aspectOverride || videoAspect,
            includeMusic,
          }),
        });
        const data = (await resp.json()) as {
          ok?: boolean;
          videoUrl?: string;
          sizeBytes?: number;
          durationSec?: number;
          aspect?: 'vertical' | 'landscape';
          jobId?: string;
          error?: string;
        };
        if (!resp.ok || !data.ok || !data.videoUrl || !data.jobId) {
          throw new Error(data.error || 'Could not generate short promo video.');
        }
        setPromoVideos((prev) => ({
          ...prev,
          [postId]: {
            url: data.videoUrl!,
            sizeBytes: Number(data.sizeBytes || 0),
            durationSec: Number(data.durationSec || videoDurationSec),
            aspect: data.aspect || videoAspect,
            jobId: data.jobId!,
          },
        }));
        setNotice(
          `Short promo video ready (${data.durationSec || videoDurationSec}s ${data.aspect === 'landscape' ? '16:9' : '9:16'} MP4 with ${includeMusic ? 'audio bed' : 'silent track'}). Download it below or open it in Video & YouTube Studio.`,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to generate short promo video.');
      } finally {
        setRenderingVideoId(null);
      }
    },
    [brandName, includeMusic, videoAspect, videoDurationSec, website, whatsapp],
  );

  const handleTrySampleWithVideo = async () => {
    setTryingSample(true);
    setError(null);
    setNotice(null);
    try {
      const matched =
        ALL_RUFFNECK_ITEMS.find(
          (s) => s.name.toLowerCase() === serviceFocus.trim().toLowerCase(),
        ) || ALL_RUFFNECK_ITEMS[0];

      const samplePost: Omit<SocialPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
        platform: matched.recommendedPlatforms[0] || 'instagram',
        serviceTag: matched.name,
        contentPillar: 'Offer & Proof',
        scheduledFor: new Date().toISOString().slice(0, 16),
        caption: matched.samplePost.caption,
        hashtags: matched.samplePost.hashtags,
        flyerHeadline: matched.samplePost.headline,
        flyerSubheadline: matched.samplePost.subheadline,
        flyerPoint1: matched.samplePost.points[0],
        flyerPoint2: matched.samplePost.points[1],
        flyerPoint3: matched.samplePost.points[2],
        flyerCta: matched.ctaLabel,
        flyerTheme: matched.recommendedTheme,
        flyerAspect: defaultAspect,
        status: 'ready',
      };

      const ids = await onCreatePosts([samplePost]);
      const newId = ids[0];
      if (!newId) {
        throw new Error('Could not save sample post.');
      }
      setSelectedId(newId);
      setServiceFocus(matched.name);
      setGoal(matched.defaultGoal);
      await generatePromoVideoForPost(newId, samplePost, 'vertical');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create sample post & video.');
    } finally {
      setTryingSample(false);
    }
  };

  const handleCreateBlankPost = async () => {
    const ids = await onCreatePosts([
      {
        platform: chosenPlatforms[0] || 'linkedin',
        serviceTag: serviceFocus,
        contentPillar: 'Offer & CTA',
        scheduledFor: new Date().toISOString().slice(0, 16),
        caption: `Upgrade your ${serviceFocus.toLowerCase()} with ${brandName}.\n\nMessage us on WhatsApp: ${whatsapp}\nWebsite: ${website}`,
        hashtags: '#RuffNeckEntertainment #NigeriaBusiness #PracticalAI #CareerGrowth',
        flyerHeadline: `Need ${serviceFocus}?`,
        flyerSubheadline: 'Fast, professional delivery from Kano to Nigeria & worldwide.',
        flyerPoint1: 'Tailored to your exact goals',
        flyerPoint2: 'Modern, ready-to-use deliverables',
        flyerPoint3: 'Direct WhatsApp consultation',
        flyerCta: 'Message Us Today',
        flyerTheme: defaultTheme,
        flyerAspect: defaultAspect,
        status: 'ready',
      },
    ]);
    if (ids[0]) setSelectedId(ids[0]);
  };

  const handleCopyCaption = async (post: SocialPost) => {
    const text = `${post.caption}\n\n${post.hashtags}`.trim();
    await navigator.clipboard.writeText(text);
    setCopiedId(post.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleFieldUpdate = async (patch: Partial<SocialPost>) => {
    if (!selectedPost) return;
    setSavingEdit(true);
    try {
      await onUpdatePost(selectedPost.id, patch);
    } finally {
      setSavingEdit(false);
    }
  };

  const callbackUrl = connStatus?.callbackUrl || `${window.location.origin}/auth/callback`;
  const anyConnected = Boolean(connStatus?.providers.some((p) => p.connected));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Social Automation Studio
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Connect your accounts, generate weekly posts with 1080px PNG flyers, and auto-publish straight to {brandName}&apos;s social channels.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={tryingSample}
            onClick={() => void handleTrySampleWithVideo()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm btn-primary-modern font-semibold disabled:opacity-60 rounded-xl whitespace-nowrap cursor-pointer"
          >
            {tryingSample ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {tryingSample ? 'Building flyer & video...' : 'Try sample post + flyer + video'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setAutoPilotOn((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-md border whitespace-nowrap cursor-pointer ${
              autoPilotOn
                ? 'bg-[#15803D] border-[#15803D] text-white'
                : 'bg-white border-[#E4E8F0] text-[#0F172A] hover:border-[#CDD3DD]'
            }`}
          >
            {autoPilotOn ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{autoPilotOn ? 'Auto-Pilot running' : 'Start Auto-Pilot'}</span>
          </button>
          <button
            type="button"
            onClick={handleCreateBlankPost}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#CDD3DD] rounded-md whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Blank flyer</span>
          </button>
        </div>
      </div>

      {/* Connected Auto-Publish Accounts */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Connected auto-publish accounts
            </h2>
            <p className="text-xs text-[#475569]">
              Direct built-in OAuth 2.0 connections to YouTube, LinkedIn, X, and Meta — zero third-party middleware required.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {duePosts.length > 0 && (
              <button
                type="button"
                disabled={runningDue || !anyConnected}
                onClick={handleRunDueNow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs btn-primary-modern font-semibold disabled:opacity-50 rounded-xl cursor-pointer"
              >
                {runningDue ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Zap className="w-3.5 h-3.5" />
                )}
                <span>Publish {duePosts.length} due now</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSetup((v) => !v)}
              className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer whitespace-nowrap"
            >
              {showSetup ? 'Hide setup details' : 'OAuth setup URL'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {(['youtube', 'linkedin', 'x', 'meta'] as const).map((provider) => {
            const st = connStatus?.providers.find((p) => p.provider === provider);
            const meta = OAUTH_META[provider];
            const isConnecting = connectingProvider === provider;
            return (
              <div
                key={provider}
                className="border border-[#E4E8F0] rounded-md p-3.5 flex items-center justify-between gap-3 bg-[#FAFBFC]"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A]">{meta.label}</p>
                  <p className="text-xs text-[#475569] truncate">
                    {st?.connected
                      ? `Connected: ${st.pageName || st.accountName}`
                      : st?.configured
                        ? meta.covers
                        : 'Add API keys in Secrets'}
                  </p>
                </div>
                {st?.connected ? (
                  <button
                    type="button"
                    onClick={() => handleDisconnectProvider(provider)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] bg-white border border-[#FECACA] rounded cursor-pointer shrink-0"
                  >
                    <Unlink className="w-3 h-3" />
                    <span>Disconnect</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isConnecting}
                    onClick={() => handleConnectProvider(provider)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#111827] hover:bg-[#1F2937] disabled:opacity-60 rounded cursor-pointer shrink-0"
                  >
                    {isConnecting ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Link2 className="w-3 h-3" />
                    )}
                    <span>{isConnecting ? 'Waiting...' : 'Connect'}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {showSetup && (
          <div className="p-3.5 bg-[#F8FAFC] border border-[#E4E8F0] rounded-md space-y-2 text-xs text-[#475569]">
            <p className="font-semibold text-[#0F172A]">
              Redirect / Callback URL for YouTube, LinkedIn, X, and Meta apps:
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-2.5 py-1.5 bg-white border border-[#E4E8F0] rounded font-mono text-[11px] text-[#0F172A] truncate">
                {callbackUrl}
              </code>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(callbackUrl);
                  setCopiedCallback(true);
                  setTimeout(() => setCopiedCallback(false), 2000);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-[#E4E8F0] rounded text-[#0F172A] cursor-pointer"
              >
                {copiedCallback ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCallback ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <p>
              Set free developer OAuth keys in <strong>Settings &rarr; Secrets</strong>:{' '}
              <code className="font-mono">YOUTUBE_CLIENT_ID</code>,{' '}
              <code className="font-mono">YOUTUBE_CLIENT_SECRET</code>,{' '}
              <code className="font-mono">LINKEDIN_CLIENT_ID</code>,{' '}
              <code className="font-mono">LINKEDIN_CLIENT_SECRET</code>,{' '}
              <code className="font-mono">X_CLIENT_ID</code>,{' '}
              <code className="font-mono">X_CLIENT_SECRET</code>,{' '}
              <code className="font-mono">META_APP_ID</code>,{' '}
              <code className="font-mono">META_APP_SECRET</code>.
            </p>
          </div>
        )}
      </section>

      {/* AI Batch Content Planner */}
      <form
        onSubmit={handleGeneratePlan}
        className="surface-card p-5 space-y-4"
      >
        <SmartSuggestBar
          studio="social"
          brandName={brandName}
          activeServiceName={serviceFocus}
          defaultKeyword={serviceFocus}
          title="Pick a RuffNeck service or click AI Suggest — zero typing needed"
          onPickService={(svc) => {
            setServiceFocus(svc.name);
            setGoal(svc.defaultGoal);
            setChosenPlatforms(svc.recommendedPlatforms);
            setDefaultTheme(svc.recommendedTheme);
          }}
          onPickSuggestion={(sug) => {
            setServiceFocus(sug.value);
            if (sug.secondary) setGoal(sug.secondary);
          }}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Service to promote</span>
            <input
              type="text"
              list="ruffneck-services"
              value={serviceFocus}
              onChange={(e) => setServiceFocus(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
            />
            <datalist id="ruffneck-services">
              {ALL_RUFFNECK_ITEMS.map((item) => (
                <option key={item.id} value={item.name} />
              ))}
            </datalist>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Campaign goal</span>
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#475569]">Start date</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md font-mono"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-xs font-medium text-[#475569]">Posts</span>
              <select
                value={batchCount}
                onChange={(e) => setBatchCount(Number(e.target.value))}
                className="mt-1 w-full px-2.5 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white font-mono"
              >
                <option value={3}>3</option>
                <option value={5}>5</option>
                <option value={7}>7</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#475569]">Flyer size</span>
              <select
                value={defaultAspect}
                onChange={(e) => setDefaultAspect(e.target.value as FlyerAspect)}
                className="mt-1 w-full px-2 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white"
              >
                <option value="square">1:1</option>
                <option value="portrait">4:5</option>
                <option value="landscape">Wide</option>
                <option value="story">Story</option>
              </select>
            </label>
          </div>
        </div>

        <div className="pt-3 border-t border-[#E4E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#64748B]">Channels:</span>
            {PLATFORMS.map((p) => {
              const active = chosenPlatforms.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => togglePlatform(p.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                      : 'bg-white border-[#E4E8F0] text-[#475569]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
            <select
              aria-label="Default flyer theme"
              value={defaultTheme}
              onChange={(e) => setDefaultTheme(e.target.value as FlyerTheme)}
              className="ml-2 px-2.5 py-1 text-xs border border-[#E4E8F0] rounded bg-white"
            >
              {Object.values(FLYER_THEMES).map((t) => (
                <option key={t.id} value={t.id}>
                  Theme: {t.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm btn-primary-modern font-semibold disabled:opacity-60 rounded-xl whitespace-nowrap cursor-pointer"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Building schedule &amp; flyers...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" aria-hidden="true" />
                <span>Auto-generate week</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Brand account links */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#475569]">
        <span className="font-medium text-[#0F172A]">{brandName} profiles:</span>
        {PLATFORMS.map((p) => (
          <a
            key={p.id}
            href={p.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline"
          >
            <span>{p.label}</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        ))}
      </div>

      {notice && (
        <div className="px-4 py-3 text-sm text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-md">
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 px-4 py-3 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Split Workspace: Queue + Flyer Designer + Auto-Publish */}
      {posts.length === 0 ? (
        <div className="surface-card px-6 py-14 text-center space-y-4">
          <Calendar className="w-6 h-6 text-[#94A3B8] mx-auto" strokeWidth={1.5} />
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">No scheduled posts yet</h2>
            <p className="mt-1 text-sm text-[#475569] max-w-md mx-auto">
              Test the full experience immediately with a sample <strong>{serviceFocus}</strong> post, custom 1080px flyer, and playable short promo MP4 video.
            </p>
          </div>
          <button
            type="button"
            disabled={tryingSample}
            onClick={() => void handleTrySampleWithVideo()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm btn-primary-modern font-semibold disabled:opacity-60 rounded-xl cursor-pointer"
          >
            {tryingSample ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {tryingSample ? 'Creating flyer & MP4 video...' : 'Try sample post + flyer + video'}
            </span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Scheduled Queue */}
          <section className="xl:col-span-5 surface-card overflow-hidden">
            <div className="p-3 border-b border-[#E4E8F0] flex items-center gap-1 overflow-x-auto bg-[#FAFBFC]">
              {(['all', 'scheduled', 'ready', 'posted'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                    statusFilter === st ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
                  }`}
                >
                  {capitalize(st)}
                </button>
              ))}
            </div>
            <div className="divide-y divide-[#EEF2F7] max-h-[720px] overflow-y-auto">
              {filteredPosts.map((post) => {
                const active = selectedPost?.id === post.id;
                return (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => setSelectedId(post.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      active ? 'bg-[#EFF6FF]/60' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#1D4ED8]">
                        {capitalize(post.platform)}
                      </span>
                      <span className={`font-medium ${statusTextColor(post.status)}`}>
                        {capitalize(post.status)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#0F172A] truncate">
                      {post.flyerHeadline}
                    </p>
                    <p className="mt-1 text-xs text-[#475569] line-clamp-2">{post.caption}</p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs font-mono tabular-nums text-[#64748B]">
                      <span>{post.scheduledFor.replace('T', ' · ')}</span>
                      {post.publishedVia && (
                        <span className="text-[#15803D] font-sans">{post.publishedVia}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Selected Post Editor + Live Flyer Canvas */}
          {selectedPost && (
            <section className="xl:col-span-7 surface-card p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E4E8F0]">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <select
                    value={selectedPost.platform}
                    onChange={(e) =>
                      handleFieldUpdate({ platform: e.target.value as SocialPlatform })
                    }
                    className="px-2.5 py-1.5 border border-[#E4E8F0] rounded bg-white font-medium"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="datetime-local"
                    value={selectedPost.scheduledFor}
                    onChange={(e) => handleFieldUpdate({ scheduledFor: e.target.value })}
                    className="px-2 py-1.5 border border-[#E4E8F0] rounded font-mono text-xs"
                  />
                  <select
                    value={selectedPost.status}
                    onChange={(e) =>
                      handleFieldUpdate({ status: e.target.value as SocialStatus })
                    }
                    className="px-2.5 py-1.5 border border-[#E4E8F0] rounded bg-white font-medium"
                  >
                    <option value="scheduled">Scheduled</option>
                    <option value="ready">Ready to post</option>
                    <option value="posted">Posted</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={publishingId === selectedPost.id}
                    onClick={() => publishSinglePost(selectedPost)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs btn-primary-modern font-semibold disabled:opacity-60 rounded-lg cursor-pointer"
                  >
                    {publishingId === selectedPost.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {publishingId === selectedPost.id ? 'Publishing...' : 'Publish now'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyCaption(selectedPost)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] border border-[#E4E8F0] rounded cursor-pointer"
                  >
                    {copiedId === selectedPost.id ? (
                      <Check className="w-3.5 h-3.5 text-[#15803D]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === selectedPost.id ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeletePost(selectedPost.id);
                      setSelectedId(null);
                    }}
                    className="p-1.5 text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                    aria-label="Delete post"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {(selectedPost.publishedUrl || selectedPost.publishError) && (
                <div className="text-xs px-3 py-2 rounded border bg-[#F8FAFC] border-[#E4E8F0] flex flex-wrap items-center justify-between gap-2">
                  {selectedPost.publishError ? (
                    <span className="text-[#B91C1C]">{selectedPost.publishError}</span>
                  ) : (
                    <span className="text-[#15803D]">
                      Published via {selectedPost.publishedVia || 'API'}
                      {selectedPost.publishedAt ? ` · ${selectedPost.publishedAt.replace('T', ' ')}` : ''}
                    </span>
                  )}
                  {selectedPost.publishedUrl && isSafeExternalUrl(selectedPost.publishedUrl) && (
                    <a
                      href={selectedPost.publishedUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-medium"
                    >
                      <span>View live post</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Live Flyer Preview */}
                <div className="lg:col-span-6 space-y-3">
                  <FlyerCanvas
                    brandName={brandName}
                    serviceTag={selectedPost.serviceTag}
                    headline={selectedPost.flyerHeadline}
                    subheadline={selectedPost.flyerSubheadline}
                    points={[
                      selectedPost.flyerPoint1,
                      selectedPost.flyerPoint2,
                      selectedPost.flyerPoint3,
                    ]}
                    cta={selectedPost.flyerCta}
                    whatsapp={whatsapp}
                    website={website}
                    theme={selectedPost.flyerTheme}
                    aspect={selectedPost.flyerAspect}
                    fileName={`${selectedPost.platform}-${selectedPost.flyerHeadline}`}
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label="Flyer color theme"
                      value={selectedPost.flyerTheme}
                      onChange={(e) =>
                        handleFieldUpdate({ flyerTheme: e.target.value as FlyerTheme })
                      }
                      className="px-2 py-1.5 text-xs border border-[#E4E8F0] rounded bg-white"
                    >
                      {Object.values(FLYER_THEMES).map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Flyer aspect ratio"
                      value={selectedPost.flyerAspect}
                      onChange={(e) =>
                        handleFieldUpdate({ flyerAspect: e.target.value as FlyerAspect })
                      }
                      className="px-2 py-1.5 text-xs border border-[#E4E8F0] rounded bg-white"
                    >
                      {Object.entries(FLYER_ASPECT_DIMS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Short Commercial Promo Video Generator (Free Local FFmpeg) */}
                  <div className="border border-[#E4E8F0] rounded-md p-3.5 bg-[#F8FAFC] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Film className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                        <span className="text-xs font-semibold text-[#0F172A]">
                          Supporting short promo video
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-[#64748B]">MP4 · Free</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <select
                        aria-label="Promo video format"
                        value={videoAspect}
                        onChange={(e) =>
                          setVideoAspect(e.target.value as 'vertical' | 'landscape')
                        }
                        className="px-2 py-1.5 border border-[#E4E8F0] rounded bg-white"
                      >
                        <option value="vertical">9:16 Reels / Shorts</option>
                        <option value="landscape">16:9 YouTube / LinkedIn</option>
                      </select>
                      <select
                        aria-label="Promo video duration"
                        value={videoDurationSec}
                        onChange={(e) => setVideoDurationSec(Number(e.target.value))}
                        className="px-2 py-1.5 border border-[#E4E8F0] rounded bg-white font-mono"
                      >
                        <option value={6}>6 seconds</option>
                        <option value={8}>8 seconds</option>
                        <option value={12}>12 seconds</option>
                      </select>
                    </div>

                    <label className="inline-flex items-center gap-2 text-xs text-[#475569] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeMusic}
                        onChange={(e) => setIncludeMusic(e.target.checked)}
                        className="accent-[#1D4ED8]"
                      />
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Include soft background music</span>
                    </label>

                    <button
                      type="button"
                      disabled={renderingVideoId === selectedPost.id}
                      onClick={() => void generatePromoVideoForPost(selectedPost.id, selectedPost)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#111827] hover:bg-[#1F2937] disabled:opacity-60 rounded cursor-pointer"
                    >
                      {renderingVideoId === selectedPost.id ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          <span>Rendering short video...</span>
                        </>
                      ) : (
                        <>
                          <Film className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {promoVideos[selectedPost.id]
                              ? 'Re-render promo video (MP4)'
                              : 'Generate short promo video (MP4)'}
                          </span>
                        </>
                      )}
                    </button>

                    {promoVideos[selectedPost.id] && (
                      <div className="space-y-2 pt-2 border-t border-[#E4E8F0]">
                        <video
                          controls
                          playsInline
                          src={promoVideos[selectedPost.id].url}
                          className={`w-full rounded border border-[#E4E8F0] bg-[#0B1E3A] ${
                            promoVideos[selectedPost.id].aspect === 'vertical'
                              ? 'max-h-[340px]'
                              : 'aspect-video'
                          }`}
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <a
                            href={promoVideos[selectedPost.id].url}
                            download={`ruffneck-promo-${selectedPost.platform}.mp4`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#1D4ED8] rounded"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              Download MP4 (
                              {Math.max(
                                1,
                                Math.round(promoVideos[selectedPost.id].sizeBytes / 1024),
                              )}{' '}
                              KB)
                            </span>
                          </a>
                          {onOpenVideoStudio && (
                            <button
                              type="button"
                              onClick={onOpenVideoStudio}
                              className="text-[#1D4ED8] hover:underline font-medium cursor-pointer"
                            >
                              Open in Video &amp; YouTube &rarr;
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Editable Flyer & Caption Fields */}
                <div className="lg:col-span-6 space-y-3">
                  <label className="block">
                    <span className="text-xs text-[#64748B]">Flyer headline</span>
                    <input
                      type="text"
                      defaultValue={selectedPost.flyerHeadline}
                      key={`hl-${selectedPost.id}`}
                      onBlur={(e) => handleFieldUpdate({ flyerHeadline: e.target.value })}
                      className="mt-1 w-full px-2.5 py-1.5 text-sm font-medium border border-[#E4E8F0] rounded"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-[#64748B]">Flyer subheadline</span>
                    <input
                      type="text"
                      defaultValue={selectedPost.flyerSubheadline}
                      key={`sub-${selectedPost.id}`}
                      onBlur={(e) => handleFieldUpdate({ flyerSubheadline: e.target.value })}
                      className="mt-1 w-full px-2.5 py-1.5 text-xs border border-[#E4E8F0] rounded"
                    />
                  </label>
                  <div className="space-y-1.5">
                    <span className="text-xs text-[#64748B]">3 key bullet points</span>
                    <input
                      type="text"
                      defaultValue={selectedPost.flyerPoint1}
                      key={`p1-${selectedPost.id}`}
                      onBlur={(e) => handleFieldUpdate({ flyerPoint1: e.target.value })}
                      className="w-full px-2.5 py-1 text-xs border border-[#E4E8F0] rounded"
                    />
                    <input
                      type="text"
                      defaultValue={selectedPost.flyerPoint2}
                      key={`p2-${selectedPost.id}`}
                      onBlur={(e) => handleFieldUpdate({ flyerPoint2: e.target.value })}
                      className="w-full px-2.5 py-1 text-xs border border-[#E4E8F0] rounded"
                    />
                    <input
                      type="text"
                      defaultValue={selectedPost.flyerPoint3}
                      key={`p3-${selectedPost.id}`}
                      onBlur={(e) => handleFieldUpdate({ flyerPoint3: e.target.value })}
                      className="w-full px-2.5 py-1 text-xs border border-[#E4E8F0] rounded"
                    />
                  </div>
                  <label className="block">
                    <span className="text-xs text-[#64748B]">CTA button label</span>
                    <input
                      type="text"
                      defaultValue={selectedPost.flyerCta}
                      key={`cta-${selectedPost.id}`}
                      onBlur={(e) => handleFieldUpdate({ flyerCta: e.target.value })}
                      className="mt-1 w-full px-2.5 py-1.5 text-xs border border-[#E4E8F0] rounded"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-[#64748B]">Post caption</span>
                    <textarea
                      rows={5}
                      defaultValue={selectedPost.caption}
                      key={`cap-${selectedPost.id}`}
                      onBlur={(e) => handleFieldUpdate({ caption: e.target.value })}
                      className="mt-1 w-full px-2.5 py-1.5 text-xs border border-[#E4E8F0] rounded leading-relaxed"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-[#64748B]">Hashtags</span>
                    <input
                      type="text"
                      defaultValue={selectedPost.hashtags}
                      key={`tag-${selectedPost.id}`}
                      onBlur={(e) => handleFieldUpdate({ hashtags: e.target.value })}
                      className="mt-1 w-full px-2.5 py-1.5 text-xs border border-[#E4E8F0] rounded font-mono"
                    />
                  </label>
                  {savingEdit && <p className="text-xs text-[#64748B]">Saving changes...</p>}
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
