import { apiFetch } from '../apiClient';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Film,
  Upload,
  Loader2,
  Download,
  Archive,
  Copy,
  Check,
  Youtube,
  Link2,
  Unlink,
  AlertCircle,
  ExternalLink,
  Scissors,
  Volume2,
  Type,
} from 'lucide-react';
import { RUFFNECK_BRAND, type RuffNeckServiceItem } from '../brand';
import type { SocialConnectionsResponse, UserProfile } from '../types';
import { isSafeExternalUrl, isTrustedOAuthOrigin } from '../lib/oauthOrigin';
import { SmartSuggestBar } from './SmartSuggestBar';

interface VideoStudioViewProps {
  profile: UserProfile | null;
  initialService?: { service: RuffNeckServiceItem; nonce: number } | null;
}

interface ClipItem {
  index: number;
  fileName: string;
  title: string;
  hookText: string;
  description: string;
  tags: string[];
  startSec: number;
  endSec: number;
  durationSec: number;
  sizeBytes: number;
  downloadUrl: string;
  youtubeUrl?: string;
}

interface VideoJob {
  id: string;
  originalName: string;
  aspect: 'vertical' | 'landscape';
  burnTitle: boolean;
  normalizeAudio: boolean;
  createdAt: number;
  sourceDurationSec: number;
  width: number;
  height: number;
  clips: ClipItem[];
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function VideoStudioView({ profile, initialService }: VideoStudioViewProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [topic, setTopic] = useState('');

  useEffect(() => {
    if (!initialService) return;
    setTopic(initialService.service.videoTopic);
  }, [initialService?.nonce]);
  const [clipCount, setClipCount] = useState(10);
  const [clipLengthSec, setClipLengthSec] = useState(30);
  const [aspect, setAspect] = useState<'vertical' | 'landscape'>('vertical');
  const [burnTitle, setBurnTitle] = useState(true);
  const [normalizeAudio, setNormalizeAudio] = useState(true);
  const [privacyStatus, setPrivacyStatus] = useState<'public' | 'unlisted' | 'private'>('public');

  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [jobs, setJobs] = useState<VideoJob[]>([]);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Direct YouTube OAuth state
  const [connStatus, setConnStatus] = useState<SocialConnectionsResponse | null>(null);
  const [connectingYt, setConnectingYt] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [uploadingAll, setUploadingAll] = useState(false);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const brandName = profile?.companyName || RUFFNECK_BRAND.brandName;

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    try {
      const resp = await apiFetch('/api/social/status', { credentials: 'include' });
      if (resp.ok) {
        const data = (await resp.json()) as SocialConnectionsResponse;
        setConnStatus(data);
      }
    } catch {
      // Ignore transient failure
    }
  }, []);

  const refreshJobs = useCallback(async () => {
    try {
      const resp = await apiFetch('/api/video/jobs');
      if (resp.ok) {
        const data = (await resp.json()) as { jobs?: VideoJob[] };
        const list = data.jobs || [];
        setJobs(list);
        if (list.length > 0) {
          setActiveJobId((prev) => prev || list[0].id);
        }
      }
    } catch {
      // Ignore transient failure
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
    void refreshJobs();
  }, [refreshStatus, refreshJobs]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnectingYt(false);
        setError(null);
        setNotice('YouTube channel connected for direct one-click uploads.');
        void refreshStatus();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnectingYt(false);
        setError(event.data.error || 'Could not connect YouTube channel.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [refreshStatus, stopPolling]);

  const ytStatus = connStatus?.providers.find((p) => p.provider === 'youtube');
  const callbackUrl = connStatus?.callbackUrl || `${window.location.origin}/auth/callback`;
  const activeJob = jobs.find((j) => j.id === activeJobId) || jobs[0] || null;

  const handleConnectYouTube = async () => {
    setError(null);
    setNotice(null);
    setConnectingYt(true);
    try {
      const resp = await apiFetch('/api/auth/url?provider=youtube', { credentials: 'include' });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) {
        setConnectingYt(false);
        setShowSetup(true);
        throw new Error(data.error || 'Add YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET in Settings > Secrets.');
      }
      const popup = window.open(data.url, 'oauth_popup', 'width=600,height=700');
      if (!popup) {
        setConnectingYt(false);
        setError('Popup blocked. Allow popups for this site and click Connect YouTube again.');
        return;
      }
      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(() => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnectingYt(false);
        void refreshStatus();
      }, 500);
    } catch (err) {
      setConnectingYt(false);
      setError(err instanceof Error ? err.message : 'Unable to start YouTube OAuth.');
    }
  };

  const handleDisconnectYouTube = async () => {
    try {
      await apiFetch('/api/social/disconnect', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'youtube' }),
      });
      setNotice('Disconnected YouTube channel.');
      await refreshStatus();
    } catch {
      setError('Failed to disconnect YouTube.');
    }
  };

  const handleClipSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please select a video file (.mp4, .mov, .webm, or .mkv) first.');
      return;
    }
    setProcessing(true);
    setError(null);
    setNotice(null);

    const fd = new FormData();
    fd.append('video', selectedFile);
    fd.append('topic', topic.trim() || selectedFile.name.replace(/\.[^.]+$/, ''));
    fd.append('brandName', brandName);
    fd.append('clipCount', String(clipCount));
    fd.append('clipLengthSec', String(clipLengthSec));
    fd.append('aspect', aspect);
    fd.append('burnTitle', String(burnTitle));
    fd.append('normalizeAudio', String(normalizeAudio));

    try {
      const resp = await apiFetch('/api/video/clip', {
        method: 'POST',
        body: fd,
      });
      const data = (await resp.json()) as { job?: VideoJob; error?: string };
      if (!resp.ok || !data.job) {
        throw new Error(data.error || 'Video clipping failed.');
      }
      setJobs((prev) => [data.job!, ...prev.filter((j) => j.id !== data.job!.id)]);
      setActiveJobId(data.job.id);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setNotice(
        `Rendered ${data.job.clips.length} commercial ${data.job.aspect === 'vertical' ? '9:16 Shorts/Reels' : '16:9 YouTube'} clips ready to download or publish.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process video.');
    } finally {
      setProcessing(false);
    }
  };

  const updateClipLocal = (jobId: string, fileName: string, patch: Partial<ClipItem>) => {
    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId
          ? {
              ...j,
              clips: j.clips.map((c) => (c.fileName === fileName ? { ...c, ...patch } : c)),
            }
          : j,
      ),
    );
  };

  const handleUploadClipToYouTube = async (job: VideoJob, clip: ClipItem): Promise<boolean> => {
    const key = `${job.id}:${clip.fileName}`;
    setUploadingKey(key);
    setError(null);
    try {
      const resp = await apiFetch(
        `/api/video/jobs/${encodeURIComponent(job.id)}/clips/${encodeURIComponent(clip.fileName)}/youtube`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: clip.title,
            description: clip.description,
            tags: clip.tags,
            privacyStatus,
          }),
        },
      );
      const data = (await resp.json()) as { ok?: boolean; url?: string; error?: string };
      if (!resp.ok || !data.ok || !data.url) {
        throw new Error(data.error || 'YouTube upload failed.');
      }
      updateClipLocal(job.id, clip.fileName, { youtubeUrl: data.url });
      setNotice(`Uploaded "${clip.title}" to YouTube.`);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'YouTube upload failed.');
      return false;
    } finally {
      setUploadingKey(null);
    }
  };

  const handleUploadAllToYouTube = async (job: VideoJob) => {
    if (!ytStatus?.connected) {
      setError('Connect your YouTube channel first to run batch uploads.');
      return;
    }
    const pending = job.clips.filter((c) => !c.youtubeUrl);
    if (pending.length === 0) return;
    setUploadingAll(true);
    let success = 0;
    try {
      for (const clip of pending) {
        const ok = await handleUploadClipToYouTube(job, clip);
        if (ok) success++;
        else break;
      }
      if (success > 0) {
        setNotice(`Batch uploaded ${success} of ${pending.length} clips directly to YouTube.`);
      }
    } finally {
      setUploadingAll(false);
    }
  };

  const handleCopyMeta = async (clip: ClipItem, jobId: string) => {
    const text = `${clip.title}\n\n${clip.description}\n\nTags: ${clip.tags.join(', ')}`;
    await navigator.clipboard.writeText(text);
    const key = `${jobId}:${clip.fileName}`;
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Video Clipper &amp; YouTube Automation
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Upload any long video (10+ min), cut it into commercial Shorts/Reels or 16:9 clips with real FFmpeg rendering, burned-in hook banners, loudness mastering, and direct YouTube uploads.
          </p>
        </div>
      </div>

      {/* Direct YouTube Channel Connection */}
      <section className="surface-card p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Youtube className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Direct YouTube Channel Connection
              </h2>
              <p className="text-xs text-[#475569]">
                {ytStatus?.connected
                  ? `Connected to ${ytStatus.accountName || 'YouTube Channel'} — click Upload on any clip or Upload All.`
                  : ytStatus?.configured
                    ? 'Ready to authorize via Google OAuth 2.0 (free YouTube Data API v3 quota).'
                    : 'Clipping & .zip export work 100% free right now. For direct auto-upload to YouTube, add free Google OAuth credentials in Secrets.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="YouTube upload privacy"
              value={privacyStatus}
              onChange={(e) => setPrivacyStatus(e.target.value as 'public' | 'unlisted' | 'private')}
              className="px-2.5 py-1.5 text-xs border border-[#E4E8F0] rounded-md bg-white text-[#0F172A]"
            >
              <option value="public">Public</option>
              <option value="unlisted">Unlisted</option>
              <option value="private">Private</option>
            </select>
            <button
              type="button"
              onClick={() => setShowSetup((v) => !v)}
              className="px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
            >
              {showSetup ? 'Hide setup' : 'OAuth setup URL'}
            </button>
            {ytStatus?.connected ? (
              <button
                type="button"
                onClick={handleDisconnectYouTube}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#B91C1C] bg-white border border-[#FECACA] rounded-md cursor-pointer"
              >
                <Unlink className="w-3.5 h-3.5" />
                <span>Disconnect</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={connectingYt}
                onClick={handleConnectYouTube}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#111827] hover:bg-[#1F2937] disabled:opacity-60 rounded-md cursor-pointer"
              >
                {connectingYt ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" />}
                <span>{connectingYt ? 'Waiting...' : 'Connect YouTube'}</span>
              </button>
            )}
          </div>
        </div>

        {showSetup && (
          <div className="p-3.5 bg-[#F8FAFC] border border-[#E4E8F0] rounded-md space-y-2 text-xs text-[#475569]">
            <p className="font-semibold text-[#0F172A]">
              Google Cloud OAuth 2.0 Callback URL (YouTube Data API v3 — Free Tier):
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
              Enable <strong>YouTube Data API v3</strong> in your free Google Cloud Console project, add the redirect URL above, then save{' '}
              <code className="font-mono">YOUTUBE_CLIENT_ID</code> and{' '}
              <code className="font-mono">YOUTUBE_CLIENT_SECRET</code> in <strong>Settings &rarr; Secrets</strong>.
            </p>
          </div>
        )}
      </section>

      {error && (
        <div className="flex items-start gap-2.5 p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-xs text-[#991B1B]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-start gap-2.5 p-3.5 bg-[#F0FDF4] border border-[#BBF7D0] rounded-md text-xs text-[#166534]">
          <Check className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {/* Upload & FFmpeg Clipping Controls */}
      <form
        onSubmit={handleClipSubmit}
        className="surface-card p-5 space-y-5"
      >
        <SmartSuggestBar
          studio="video"
          brandName={brandName}
          title="Pick a viral YouTube Shorts / promo series title in one click"
          onPickService={(svc) => {
            setTopic(svc.videoTopic);
          }}
          onPickSuggestion={(sug) => {
            setTopic(sug.value);
          }}
        />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5">
            <label className="block">
              <span className="text-xs font-semibold text-[#0F172A] uppercase tracking-wider">
                Source Video (.mp4, .mov, .webm, .mkv · max 250 MB)
              </span>
              <div
                onClick={() => fileInputRef.current?.click()}
                className="mt-2 border-2 border-dashed border-[#CBD5E1] hover:border-[#1D4ED8] bg-[#F8FAFC] rounded-lg p-6 text-center cursor-pointer transition-colors"
              >
                <Upload className="w-6 h-6 text-[#1D4ED8] mx-auto mb-2" strokeWidth={1.75} />
                {selectedFile ? (
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-[#0F172A] truncate">{selectedFile.name}</p>
                    <p className="text-xs font-mono text-[#475569] tabular-nums">
                      {formatBytes(selectedFile.size)}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-[#0F172A]">
                      Click to choose a long video
                    </p>
                    <p className="text-xs text-[#64748B]">
                      e.g. a 10-minute podcast, tutorial, sermon, event, or promo
                    </p>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".mp4,.mov,.webm,.mkv,video/*"
                  className="hidden"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                />
              </div>
            </label>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <label className="block">
              <span className="text-xs font-medium text-[#475569]">
                Series / topic title (used for AI hooks, YouTube titles &amp; SEO tags)
              </span>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. How to Write an ATS-Winning CV in Nigeria"
                className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Number of clips</span>
                <select
                  value={clipCount}
                  onChange={(e) => setClipCount(Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white tabular-nums"
                >
                  {[3, 5, 8, 10, 12, 15].map((n) => (
                    <option key={n} value={n}>
                      {n} clips
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Clip length</span>
                <select
                  value={clipLengthSec}
                  onChange={(e) => setClipLengthSec(Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white tabular-nums"
                >
                  {[15, 30, 45, 60].map((s) => (
                    <option key={s} value={s}>
                      {s} seconds
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Output format</span>
                <select
                  value={aspect}
                  onChange={(e) => setAspect(e.target.value as 'vertical' | 'landscape')}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white"
                >
                  <option value="vertical">9:16 Vertical (Shorts/Reels)</option>
                  <option value="landscape">16:9 Landscape (YouTube)</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-[#0F172A]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={burnTitle}
                  onChange={(e) => setBurnTitle(e.target.checked)}
                  className="rounded border-[#CBD5E1]"
                />
                <Type className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>Burn-in hook title banner</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={normalizeAudio}
                  onChange={(e) => setNormalizeAudio(e.target.checked)}
                  className="rounded border-[#CBD5E1]"
                />
                <Volume2 className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>Broadcast audio mastering (-14 LUFS)</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={processing || !selectedFile}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm btn-primary-modern font-semibold disabled:opacity-50 rounded-xl cursor-pointer"
              >
                {processing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Rendering {clipCount} clips with FFmpeg...</span>
                  </>
                ) : (
                  <>
                    <Scissors className="w-4 h-4" />
                    <span>Clip &amp; Automate Video</span>
                  </>
                )}
              </button>
              {processing ? (
                <span className="text-xs text-[#64748B]">
                  Real H.264 video slicing &amp; audio mastering in progress — keep this tab open.
                </span>
              ) : (
                <span className="text-xs text-[#64748B]">
                  Clips are kept temporarily for 2 hours — download .zip or upload to YouTube right after rendering.
                </span>
              )}
            </div>
          </div>
        </div>
      </form>

      {/* Job Switcher & Rendered Clips Gallery */}
      {activeJob ? (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 surface-card px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              {jobs.length > 1 && (
                <select
                  aria-label="Select rendered video batch"
                  value={activeJob.id}
                  onChange={(e) => setActiveJobId(e.target.value)}
                  className="px-2.5 py-1.5 text-xs border border-[#E4E8F0] rounded bg-[#F8FAFC] text-[#0F172A]"
                >
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.originalName} ({j.clips.length} clips)
                    </option>
                  ))}
                </select>
              )}
              <div className="text-xs text-[#475569] font-mono tabular-nums">
                <span className="font-semibold text-[#0F172A] font-sans">{activeJob.originalName}</span>
                {' · '}
                {formatTime(activeJob.sourceDurationSec)} source · {activeJob.clips.length} clips ·{' '}
                {activeJob.aspect === 'vertical' ? '720×1280 (9:16)' : '1280×720 (16:9)'}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={`/api/video/jobs/${encodeURIComponent(activeJob.id)}/zip`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#CDD3DD] rounded-md"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>Download All (.zip)</span>
              </a>
              <button
                type="button"
                disabled={uploadingAll || !ytStatus?.connected}
                onClick={() => handleUploadAllToYouTube(activeJob)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 rounded-md cursor-pointer"
              >
                {uploadingAll ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Youtube className="w-3.5 h-3.5" />
                )}
                <span>{uploadingAll ? 'Uploading batch...' : 'Upload All to YouTube'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {activeJob.clips.map((clip) => {
              const key = `${activeJob.id}:${clip.fileName}`;
              const isUploading = uploadingKey === key;
              return (
                <article
                  key={clip.fileName}
                  className="surface-card overflow-hidden flex flex-col"
                >
                  <div className="bg-[#0B1E3A] flex items-center justify-center">
                    <video
                      controls
                      preload="metadata"
                      src={clip.downloadUrl}
                      className={`w-full ${
                        activeJob.aspect === 'vertical' ? 'max-h-[380px] object-contain' : 'aspect-video object-contain'
                      }`}
                    />
                  </div>
                  <div className="p-4 space-y-3 flex-1 flex flex-col">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B] tabular-nums">
                      <span>
                        CLIP {String(clip.index).padStart(2, '0')} · {formatTime(clip.startSec)}–{formatTime(clip.endSec)}
                      </span>
                      <span>{formatBytes(clip.sizeBytes)}</span>
                    </div>

                    <input
                      type="text"
                      value={clip.title}
                      onChange={(e) =>
                        updateClipLocal(activeJob.id, clip.fileName, { title: e.target.value })
                      }
                      aria-label={`Clip ${clip.index} YouTube title`}
                      className="w-full px-2.5 py-1.5 text-sm font-medium border border-[#E4E8F0] rounded bg-[#FAFBFC] text-[#0F172A]"
                    />

                    <textarea
                      rows={3}
                      value={clip.description}
                      onChange={(e) =>
                        updateClipLocal(activeJob.id, clip.fileName, { description: e.target.value })
                      }
                      aria-label={`Clip ${clip.index} YouTube description`}
                      className="w-full px-2.5 py-1.5 text-xs border border-[#E4E8F0] rounded bg-[#FAFBFC] text-[#475569] leading-relaxed"
                    />

                    <p className="text-[11px] font-mono text-[#64748B] truncate">
                      {clip.tags.join(', ')}
                    </p>

                    <div className="mt-auto pt-2 border-t border-[#E4E8F0] flex flex-wrap items-center gap-2">
                      <a
                        href={clip.downloadUrl}
                        download={clip.fileName}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#CDD3DD] rounded"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>MP4</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopyMeta(clip, activeJob.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#CDD3DD] rounded cursor-pointer"
                      >
                        {copiedKey === key ? (
                          <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedKey === key ? 'Copied' : 'SEO'}</span>
                      </button>

                      {clip.youtubeUrl && isSafeExternalUrl(clip.youtubeUrl) ? (
                        <a
                          href={clip.youtubeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Live on YouTube</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled={isUploading || uploadingAll}
                          onClick={() => handleUploadClipToYouTube(activeJob, clip)}
                          className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 rounded cursor-pointer"
                        >
                          {isUploading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Youtube className="w-3.5 h-3.5" />
                          )}
                          <span>{isUploading ? 'Uploading...' : 'Upload'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="surface-card p-10 text-center">
          <Film className="w-7 h-7 text-[#94A3B8] mx-auto mb-3" strokeWidth={1.5} />
          <h2 className="text-sm font-semibold text-[#0F172A]">No clipped videos yet</h2>
          <p className="mt-1 text-xs text-[#64748B] max-w-md mx-auto">
            Upload any video above to slice it into up to 15 vertical Shorts/Reels or landscape YouTube videos with burned-in hooks, mastered audio, AI SEO metadata, and batch download.
          </p>
        </section>
      )}
    </div>
  );
}
