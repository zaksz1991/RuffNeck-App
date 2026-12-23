import { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Building2,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileAudio,
  FileImage,
  FileVideo,
  Globe,
  Layers,
  Loader2,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  Plus,
  Radar,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '../apiClient';
import { RUFFNECK_ASSETS } from '../brand';
import type {
  GroundedSource,
  Lead,
  MarketAudienceType,
  MarketInsight,
  MarketInsightStatus,
  MarketMediaType,
  MarketSetting,
  MarketUrgency,
  WorkspaceTab,
} from '../types';
import { formatDateTime } from '../utils';

interface DiscoveredInsight {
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
  saved?: boolean;
}

interface MarketIntelViewProps {
  insights: MarketInsight[];
  onCreateInsight: (
    data: Omit<MarketInsight, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<string>;
  onUpdateInsight: (
    id: string,
    patch: Partial<
      Pick<
        MarketInsight,
        'status' | 'notes' | 'productOrServiceIdea' | 'actionPlan' | 'priceEstimate' | 'matchedOffering'
      >
    >,
  ) => Promise<void>;
  onDeleteInsight: (id: string) => Promise<void>;
  onQuickSaveLead: (
    data: Omit<Lead, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

type IntelSubTab = 'radar' | 'analyze' | 'board';

const SETTINGS_LIST: Array<'All' | MarketSetting> = ['All', 'Rural', 'Local', 'Suburban', 'Urban'];
const AUDIENCES_LIST: Array<'All' | MarketAudienceType> = [
  'All',
  'Individuals',
  'Groups & Cooperatives',
  'Organizations & NGOs',
  'Businesses & SMEs',
];
const CHANNELS_LIST = [
  'All Channels',
  'Search Engines & Websites',
  'Social Posts & Comments',
  'Carousels & Threads',
  'Audio / Podcasts / Voice',
  'Video / Reels / YouTube',
] as const;

const PRESET_SCANS: Array<{
  label: string;
  query: string;
  setting: MarketSetting | 'All';
  audienceType: MarketAudienceType | 'All';
  channelFocus: (typeof CHANNELS_LIST)[number];
  region: string;
}> = [
  {
    label: 'Rural Digital & Agro Support',
    query: 'rural farmers cooperatives digital records airtime data POS training needs Nigeria',
    setting: 'Rural',
    audienceType: 'Groups & Cooperatives',
    channelFocus: 'All Channels',
    region: 'Kano & Northern Nigeria rural areas',
  },
  {
    label: 'Local Shops & Market Vendors',
    query: 'local traders market shops WhatsApp business customer support flyer branding problems',
    setting: 'Local',
    audienceType: 'Businesses & SMEs',
    channelFocus: 'Social Posts & Comments',
    region: 'Kano & Nigeria local markets',
  },
  {
    label: 'Suburban Schools & NGOs',
    query: 'suburban private schools NGOs AI literacy IT setup website data reporting challenges',
    setting: 'Suburban',
    audienceType: 'Organizations & NGOs',
    channelFocus: 'Search Engines & Websites',
    region: 'Suburban Nigeria & West Africa',
  },
  {
    label: 'Urban Graduates & Career Help',
    query: 'ATS CV cover letter LinkedIn remote job interview help Nigeria comments',
    setting: 'Urban',
    audienceType: 'Individuals',
    channelFocus: 'Social Posts & Comments',
    region: 'Urban Nigeria (Kano, Lagos, Abuja)',
  },
  {
    label: 'SME Customer Service & AI',
    query: 'small business customer support automation virtual assistant complaints YouTube TikTok',
    setting: 'Urban',
    audienceType: 'Businesses & SMEs',
    channelFocus: 'Video / Reels / YouTube',
    region: 'Nigeria & Africa',
  },
  {
    label: 'Podcasts & Audio Tech Needs',
    query: 'African startup business productivity data analytics digital skills podcast discussion',
    setting: 'All',
    audienceType: 'All',
    channelFocus: 'Audio / Podcasts / Voice',
    region: 'Africa & Global',
  },
];

function urgencyBadgeClass(urgency: MarketUrgency): string {
  if (urgency === 'Critical') return 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]';
  if (urgency === 'High') return 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]';
  return 'bg-[#DBEAFE] text-[#1E40AF] border-[#BFDBFE]';
}

function statusBadgeClass(status: MarketInsightStatus): string {
  switch (status) {
    case 'launched':
    case 'resolved':
      return 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]';
    case 'building':
      return 'bg-[#DBEAFE] text-[#1E40AF] border-[#BFDBFE]';
    case 'planned':
      return 'bg-[#F3E8FF] text-[#6B21A8] border-[#E9D5FF]';
    default:
      return 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]';
  }
}

function escapeCsvCell(val: string): string {
  const safe = /^[=@+\-]/.test(val) ? `'${val}` : val;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function MarketIntelView({
  insights,
  onCreateInsight,
  onUpdateInsight,
  onDeleteInsight,
  onQuickSaveLead,
  onNavigateTab,
}: MarketIntelViewProps) {
  const [subTab, setSubTab] = useState<IntelSubTab>('radar');

  // Radar search state
  const [query, setQuery] = useState('');
  const [setting, setSetting] = useState<'All' | MarketSetting>('All');
  const [audienceType, setAudienceType] = useState<'All' | MarketAudienceType>('All');
  const [channelFocus, setChannelFocus] = useState<(typeof CHANNELS_LIST)[number]>('All Channels');
  const [region, setRegion] = useState('Nigeria (Kano, Lagos, Abuja & Rural/Suburban)');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [marketSummary, setMarketSummary] = useState('');
  const [discovered, setDiscovered] = useState<DiscoveredInsight[]>([]);
  const [sources, setSources] = useState<GroundedSource[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Multimodal analyzer state
  const [pastedText, setPastedText] = useState('');
  const [inputChannel, setInputChannel] = useState('Social Post / Comment');
  const [inputMediaType, setInputMediaType] = useState<MarketMediaType>('Social Post / Comment');
  const [inputSourceUrl, setInputSourceUrl] = useState('');
  const [inputSetting, setInputSetting] = useState<'All' | MarketSetting>('All');
  const [inputAudience, setInputAudience] = useState<'All' | MarketAudienceType>('All');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [analyzeSummary, setAnalyzeSummary] = useState('');
  const [analyzedInsights, setAnalyzedInsights] = useState<DiscoveredInsight[]>([]);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // Board filter state
  const [boardSetting, setBoardSetting] = useState<'All' | MarketSetting>('All');
  const [boardAudience, setBoardAudience] = useState<'All' | MarketAudienceType>('All');
  const [boardStatus, setBoardStatus] = useState<'All' | MarketInsightStatus>('All');
  const [boardSearch, setBoardSearch] = useState('');

  const flashToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleCopy = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const runRadarSearch = async (override?: (typeof PRESET_SCANS)[number]) => {
    const q = (override ? override.query : query).trim();
    if (q.length < 2) {
      setSearchError('Enter a topic or click one of the smart presets above.');
      return;
    }
    if (override) {
      setQuery(override.query);
      setSetting(override.setting);
      setAudienceType(override.audienceType);
      setChannelFocus(override.channelFocus);
      setRegion(override.region);
    }
    setSearching(true);
    setSearchError(null);
    setMarketSummary('');
    setDiscovered([]);
    setSources([]);
    try {
      const res = await apiFetch('/api/ai/intel/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          setting: override ? override.setting : setting,
          audienceType: override ? override.audienceType : audienceType,
          channelFocus: override ? override.channelFocus : channelFocus,
          region: override ? override.region : region,
          count: 6,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSearchError(data.error || 'Live market scan failed.');
        return;
      }
      setMarketSummary(String(data.marketSummary || ''));
      setDiscovered(Array.isArray(data.insights) ? data.insights : []);
      setSources(Array.isArray(data.sources) ? data.sources : []);
    } catch {
      setSearchError('Network error while scanning. Please retry.');
    } finally {
      setSearching(false);
    }
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    if (!files.length) return;
    setSelectedFiles((prev) => [...prev, ...files].slice(0, 4));
    e.target.value = '';
  };

  const toggleVoiceRecord = async () => {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const file = new File([blob], `field-voice-note-${Date.now()}.webm`, {
          type: blob.type || 'audio/webm',
        });
        setSelectedFiles((prev) => [...prev, file].slice(0, 4));
        setInputChannel('Field Voice / Audio Note');
        setInputMediaType('Audio / Podcast');
        stream.getTracks().forEach((t) => t.stop());
      };
      recorderRef.current = mr;
      mr.start();
      setRecording(true);
    } catch {
      setAnalyzeError('Microphone access was blocked. You can still upload an audio file instead.');
    }
  };

  const handleAnalyzeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pastedText.trim() && selectedFiles.length === 0) {
      setAnalyzeError('Paste comments/post text or attach a carousel image, audio, or video file.');
      return;
    }
    setAnalyzing(true);
    setAnalyzeError(null);
    setAnalyzeSummary('');
    setAnalyzedInsights([]);
    try {
      const form = new FormData();
      form.append('text', pastedText);
      form.append('sourceChannel', inputChannel);
      form.append('mediaType', inputMediaType);
      form.append('sourceUrl', inputSourceUrl);
      form.append('setting', inputSetting);
      form.append('audienceType', inputAudience);
      selectedFiles.forEach((f) => form.append('files', f));

      const res = await apiFetch('/api/ai/intel/analyze-input', {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setAnalyzeError(data.error || 'Could not analyze this input.');
        return;
      }
      setAnalyzeSummary(String(data.transcriptOrSummary || ''));
      setAnalyzedInsights(Array.isArray(data.insights) ? data.insights : []);
    } catch {
      setAnalyzeError('Upload or analysis failed. Please check file size (max 18 MB) and retry.');
    } finally {
      setAnalyzing(false);
    }
  };

  const saveDiscoveredItem = async (
    item: DiscoveredInsight,
    listSetter: React.Dispatch<React.SetStateAction<DiscoveredInsight[]>>,
    idx: number,
  ) => {
    await onCreateInsight({
      title: item.title,
      problemSummary: item.problemSummary,
      quoteSnippet: item.quoteSnippet,
      setting: item.setting,
      audienceType: item.audienceType,
      sourceChannel: item.sourceChannel,
      mediaType: item.mediaType,
      sourceUrl: item.sourceUrl,
      location: item.location,
      urgency: item.urgency,
      productOrServiceIdea: item.productOrServiceIdea,
      matchedOffering: item.matchedOffering,
      actionPlan: item.actionPlan,
      suggestedOutreach: item.suggestedOutreach,
      priceEstimate: item.priceEstimate,
      status: 'new',
      notes: '',
    });
    listSetter((prev) => prev.map((it, i) => (i === idx ? { ...it, saved: true } : it)));
    flashToast(`Saved "${item.title.slice(0, 42)}" to Opportunity Board.`);
  };

  const convertToLead = async (item: DiscoveredInsight | MarketInsight) => {
    await onQuickSaveLead({
      campaignId: '',
      firstName: item.audienceType.split(' ')[0] || 'Prospect',
      lastName: item.setting,
      fullName: `${item.sourceChannel} (${item.setting} ${item.audienceType})`,
      email: '',
      company: item.title.slice(0, 140),
      website: item.sourceUrl || '',
      role: item.audienceType,
      industry: item.matchedOffering || 'RuffNeck Solution',
      location: item.location || item.setting,
      companySize: '',
      linkedinUrl: '',
      triggerNote: item.problemSummary.slice(0, 900),
      researchSummary: `Offer: ${item.productOrServiceIdea}\nAction Plan: ${item.actionPlan}\nSuggested Reply: ${item.suggestedOutreach}`.slice(0, 2400),
      sourceUrl: item.sourceUrl || '',
      status: 'new',
    });
    flashToast('Added opportunity to your Leads pipeline.');
  };

  const filteredBoard = useMemo(() => {
    const term = boardSearch.trim().toLowerCase();
    return insights.filter((it) => {
      if (boardSetting !== 'All' && it.setting !== boardSetting) return false;
      if (boardAudience !== 'All' && it.audienceType !== boardAudience) return false;
      if (boardStatus !== 'All' && it.status !== boardStatus) return false;
      if (term) {
        const hay = `${it.title} ${it.problemSummary} ${it.productOrServiceIdea} ${it.matchedOffering} ${it.sourceChannel} ${it.location}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [insights, boardSetting, boardAudience, boardStatus, boardSearch]);

  const settingChartData = useMemo(() => {
    const counts: Record<MarketSetting, number> = { Rural: 0, Local: 0, Suburban: 0, Urban: 0 };
    for (const it of insights) {
      if (it.setting in counts) counts[it.setting] += 1;
    }
    return (['Rural', 'Local', 'Suburban', 'Urban'] as MarketSetting[]).map((k) => ({
      name: k,
      Needs: counts[k],
    }));
  }, [insights]);

  const exportCsv = () => {
    const headers = [
      'Title',
      'Setting',
      'Audience',
      'Channel',
      'Media',
      'Urgency',
      'Status',
      'Matched Offering',
      'Product/Service Idea',
      'Price Estimate',
      'Location',
      'Source URL',
    ];
    const rows = filteredBoard.map((i) =>
      [
        i.title,
        i.setting,
        i.audienceType,
        i.sourceChannel,
        i.mediaType,
        i.urgency,
        i.status,
        i.matchedOffering,
        i.productOrServiceIdea,
        i.priceEstimate,
        i.location,
        i.sourceUrl,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ruffneck-market-needs-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderResultCard = (
    item: DiscoveredInsight,
    idx: number,
    listSetter: React.Dispatch<React.SetStateAction<DiscoveredInsight[]>>,
    prefix: string,
  ) => (
    <article key={`${prefix}-${idx}`} className="surface-card p-5 space-y-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 text-[11px] font-semibold rounded-md bg-[#0B1220] text-[#38BDF8]">
              {item.setting}
            </span>
            <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
              {item.audienceType}
            </span>
            <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-[#F8FAFC] text-[#475569] border border-[#E4E8F0]">
              {item.sourceChannel} · {item.mediaType}
            </span>
            <span
              className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border ${urgencyBadgeClass(item.urgency)}`}
            >
              {item.urgency}
            </span>
          </div>
          <h3 className="text-base font-semibold text-[#0F172A] leading-snug">{item.title}</h3>
        </div>
        {item.priceEstimate && (
          <span className="text-xs font-semibold text-[#166534] bg-[#DCFCE7] border border-[#BBF7D0] px-2.5 py-1 rounded-lg whitespace-nowrap">
            {item.priceEstimate}
          </span>
        )}
      </div>

      <p className="text-sm text-[#334155] leading-relaxed">{item.problemSummary}</p>

      {item.quoteSnippet && (
        <blockquote className="pl-3 border-l-2 border-[#00B4FF] text-xs text-[#64748B] italic">
          “{item.quoteSnippet}”
        </blockquote>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#F8FAFC] border border-[#E4E8F0] rounded-xl p-3.5 text-xs">
        <div className="space-y-1">
          <p className="font-semibold text-[#0B1220] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" />
            <span>RuffNeck Solution: {item.matchedOffering}</span>
          </p>
          <p className="text-[#475569] leading-relaxed">{item.productOrServiceIdea}</p>
        </div>
        <div className="space-y-1">
          <p className="font-semibold text-[#0B1220]">Delivery &amp; Execution Plan</p>
          <p className="text-[#475569] leading-relaxed">{item.actionPlan}</p>
        </div>
      </div>

      {item.suggestedOutreach && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#EFF6FF]/60 border border-[#DBEAFE] rounded-xl p-3 text-xs">
          <p className="text-[#1E3A8A] leading-relaxed flex-1">
            <strong>Ready reply / pitch:</strong> {item.suggestedOutreach}
          </p>
          <button
            type="button"
            onClick={() => void handleCopy(item.suggestedOutreach, `${prefix}-pitch-${idx}`)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#BFDBFE] text-[#1D4ED8] font-medium hover:bg-blue-50 cursor-pointer shrink-0 w-fit"
          >
            {copiedKey === `${prefix}-pitch-${idx}` ? (
              <Check className="w-3.5 h-3.5 text-[#16A34A]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedKey === `${prefix}-pitch-${idx}` ? 'Copied' : 'Copy pitch'}</span>
          </button>
        </div>
      )}

      <div className="pt-2 border-t border-[#E4E8F0] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs text-[#64748B]">
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" />
            {item.location}
          </span>
          {item.sourceUrl && /^https?:\/\//i.test(item.sourceUrl) && (
            <a
              href={item.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-medium"
            >
              <span>View source</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void convertToLead(item)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#BFDBFE] rounded-lg cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#1D4ED8]" />
            <span>Add to Leads</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('services')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#BFDBFE] rounded-lg cursor-pointer"
          >
            <span>Render Service</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={item.saved}
            onClick={() => void saveDiscoveredItem(item, listSetter, idx)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
              item.saved
                ? 'bg-[#DCFCE7] text-[#166534] border border-[#BBF7D0]'
                : 'btn-primary-modern'
            }`}
          >
            {item.saved ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{item.saved ? 'Saved to Board' : 'Save Opportunity'}</span>
          </button>
        </div>
      </div>
    </article>
  );

  return (
    <div className="space-y-6 animate-view-in">
      {/* Hero Header */}
      <section className="rounded-2xl bg-gradient-to-br from-[#020B1C] via-[#0B1E3A] to-[#1D4ED8] text-white p-6 shadow-[0_14px_36px_-14px_rgba(2,11,28,0.45)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4 max-w-[70ch]">
            <img
              src={RUFFNECK_ASSETS.logo}
              alt="RuffNeck Entertainment"
              className="w-12 h-12 rounded-2xl object-cover ring-1 ring-[#00B4FF]/50 shrink-0"
            />
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#38BDF8]">
                Omnichannel Needs Radar · Rural · Local · Suburban · Urban
              </p>
              <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight">
                Market Needs &amp; Input Intelligence
              </h1>
              <p className="mt-1.5 text-sm text-white/80 leading-relaxed">
                Pull real ideas and unmet needs from search engines, websites, social posts, comments, carousels, audio notes, and videos — then convert them directly into RuffNeck services, products, flyers, and leads.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
            {(['Rural', 'Local', 'Suburban', 'Urban'] as MarketSetting[]).map((st) => {
              const count = insights.filter((i) => i.setting === st).length;
              return (
                <div
                  key={st}
                  className="px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-center"
                >
                  <p className="text-lg font-bold tabular-nums text-white">{count}</p>
                  <p className="text-[10px] text-cyan-200 uppercase tracking-wide">{st}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Sub-Tab Bar */}
        <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('radar')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer transition-all ${
              subTab === 'radar'
                ? 'bg-[#FACC15] text-[#020B1C] shadow-sm'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <Radar className="w-3.5 h-3.5" />
            <span>Live Web &amp; Social Radar</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('analyze')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer transition-all ${
              subTab === 'analyze'
                ? 'bg-[#FACC15] text-[#020B1C] shadow-sm'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Analyze Posts, Carousels, Audio &amp; Video</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('board')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer transition-all ${
              subTab === 'board'
                ? 'bg-[#FACC15] text-[#020B1C] shadow-sm'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Opportunity Board ({insights.length})</span>
          </button>
        </div>
      </section>

      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-[#0B1220] text-[#FACC15] text-xs font-medium shadow-lg flex items-center gap-2">
          <Check className="w-4 h-4 text-[#38BDF8]" />
          <span>{toast}</span>
        </div>
      )}

      {/* SUB-TAB 1: LIVE WEB & SOCIAL RADAR */}
      {subTab === 'radar' && (
        <div className="space-y-5">
          {/* One-Click Preset Scans */}
          <section className="surface-card p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                One-Click Demand Scans (no typing needed)
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Tap any market segment to search live public websites, forums, social posts, podcasts, and videos immediately.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {PRESET_SCANS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  disabled={searching}
                  onClick={() => void runRadarSearch(p)}
                  className="text-left p-3 rounded-xl border border-[#E4E8F0] hover:border-[#1D4ED8] hover:bg-[#EFF6FF]/60 transition-all cursor-pointer disabled:opacity-60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F172A]">{p.label}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0B1220] text-[#38BDF8]">
                      {p.setting}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#64748B] truncate">
                    {p.audienceType} · {p.channelFocus}
                  </p>
                </button>
              ))}
            </div>

            {/* Custom Filters */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runRadarSearch();
              }}
              className="pt-4 border-t border-[#E4E8F0] grid grid-cols-1 md:grid-cols-12 gap-3"
            >
              <label className="md:col-span-5 block">
                <span className="text-xs font-medium text-[#475569]">Topic / keyword / problem</span>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g. SME bookkeeping, POS network issue, ATS CV, NGO data..."
                  className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[#E4E8F0] rounded-xl"
                />
              </label>
              <label className="md:col-span-2 block">
                <span className="text-xs font-medium text-[#475569]">Setting</span>
                <select
                  value={setting}
                  onChange={(e) => setSetting(e.target.value as 'All' | MarketSetting)}
                  className="mt-1 w-full px-2.5 py-2 text-sm bg-white border border-[#E4E8F0] rounded-xl"
                >
                  {SETTINGS_LIST.map((s) => (
                    <option key={s} value={s}>
                      {s === 'All' ? 'All settings' : s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="md:col-span-2 block">
                <span className="text-xs font-medium text-[#475569]">Audience</span>
                <select
                  value={audienceType}
                  onChange={(e) => setAudienceType(e.target.value as 'All' | MarketAudienceType)}
                  className="mt-1 w-full px-2.5 py-2 text-sm bg-white border border-[#E4E8F0] rounded-xl"
                >
                  {AUDIENCES_LIST.map((a) => (
                    <option key={a} value={a}>
                      {a === 'All' ? 'All audiences' : a}
                    </option>
                  ))}
                </select>
              </label>
              <label className="md:col-span-3 block">
                <span className="text-xs font-medium text-[#475569]">Channel / format</span>
                <select
                  value={channelFocus}
                  onChange={(e) =>
                    setChannelFocus(e.target.value as (typeof CHANNELS_LIST)[number])
                  }
                  className="mt-1 w-full px-2.5 py-2 text-sm bg-white border border-[#E4E8F0] rounded-xl"
                >
                  {CHANNELS_LIST.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="md:col-span-9 block">
                <span className="text-xs font-medium text-[#475569]">Location / region</span>
                <input
                  type="text"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="Kano, Northern Nigeria, Lagos, West Africa, Global..."
                  className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[#E4E8F0] rounded-xl"
                />
              </label>
              <div className="md:col-span-3 flex items-end">
                <button
                  type="submit"
                  disabled={searching}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl btn-primary-modern cursor-pointer disabled:opacity-60"
                >
                  {searching ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                  <span>{searching ? 'Scanning web...' : 'Scan Live Demand'}</span>
                </button>
              </div>
            </form>

            {searchError && (
              <p className="text-xs text-[#991B1B] bg-[#FEE2E2] border border-[#FECACA] px-3 py-2 rounded-lg">
                {searchError}
              </p>
            )}
          </section>

          {marketSummary && (
            <section className="surface-card p-5 bg-[#EFF6FF]/60 border-[#BFDBFE] space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
                <Globe className="w-4 h-4" />
                <span>Live Market Synthesis</span>
              </div>
              <p className="text-sm text-[#0F172A] leading-relaxed">{marketSummary}</p>
              {sources.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {sources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] bg-white border border-[#BFDBFE] rounded-lg text-[#1D4ED8] hover:underline max-w-[260px] truncate"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span className="truncate">{src.title}</span>
                    </a>
                  ))}
                </div>
              )}
            </section>
          )}

          {discovered.length > 0 && (
            <div className="space-y-4">
              {discovered.map((item, idx) => renderResultCard(item, idx, setDiscovered, 'radar'))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: MULTIMODAL INPUT ANALYZER */}
      {subTab === 'analyze' && (
        <div className="space-y-5">
          <form onSubmit={handleAnalyzeSubmit} className="surface-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Extract Needs From Any Source
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Paste social posts, comment threads, website text, or upload carousel slides (PNG/JPG/WEBP), audio voice notes (MP3/WAV/M4A/WEBM), or short videos (MP4/MOV/WEBM, max 18 MB).
                </p>
              </div>
              <button
                type="button"
                onClick={() => void toggleVoiceRecord()}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer shrink-0 ${
                  recording
                    ? 'bg-[#DC2626] text-white animate-pulse'
                    : 'bg-[#0B1220] text-[#38BDF8] hover:bg-[#1E293B]'
                }`}
              >
                {recording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{recording ? 'Stop Recording' : 'Record Voice Note'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Source channel</span>
                <input
                  type="text"
                  value={inputChannel}
                  onChange={(e) => setInputChannel(e.target.value)}
                  placeholder="Instagram Comments, WhatsApp, Nairaland..."
                  className="mt-1 w-full px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Media format</span>
                <select
                  value={inputMediaType}
                  onChange={(e) => setInputMediaType(e.target.value as MarketMediaType)}
                  className="mt-1 w-full px-2.5 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
                >
                  <option>Social Post / Comment</option>
                  <option>Carousel / Thread</option>
                  <option>Website / Article</option>
                  <option>Search Query</option>
                  <option>Audio / Podcast</option>
                  <option>Video / Reel</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Setting hint</span>
                <select
                  value={inputSetting}
                  onChange={(e) => setInputSetting(e.target.value as 'All' | MarketSetting)}
                  className="mt-1 w-full px-2.5 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
                >
                  {SETTINGS_LIST.map((s) => (
                    <option key={s} value={s}>
                      {s === 'All' ? 'Auto-detect' : s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Audience hint</span>
                <select
                  value={inputAudience}
                  onChange={(e) => setInputAudience(e.target.value as 'All' | MarketAudienceType)}
                  className="mt-1 w-full px-2.5 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
                >
                  {AUDIENCES_LIST.map((a) => (
                    <option key={a} value={a}>
                      {a === 'All' ? 'Auto-detect' : a}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-[#475569]">
                Paste social post, comment thread, carousel text, or notes
              </span>
              <textarea
                rows={4}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste real comments from Instagram, Facebook, TikTok, LinkedIn, X, YouTube, WhatsApp groups, or local community meetings..."
                className="mt-1 w-full px-3 py-2.5 text-sm bg-white border border-[#E4E8F0] rounded-xl"
              />
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Source URL (optional)</span>
                <input
                  type="url"
                  value={inputSourceUrl}
                  onChange={(e) => setInputSourceUrl(e.target.value)}
                  placeholder="https://..."
                  className="mt-1 w-full px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
                />
              </label>

              <label className="flex items-center justify-center gap-2 px-4 py-2.5 border-2 border-dashed border-[#BFDBFE] bg-[#EFF6FF]/40 hover:bg-[#EFF6FF] rounded-xl cursor-pointer text-xs font-medium text-[#1D4ED8] transition-colors">
                <Upload className="w-4 h-4" />
                <span>Attach Carousel Images, Audio, or Video (up to 4 files)</span>
                <input
                  type="file"
                  multiple
                  accept="image/*,audio/*,video/*"
                  onChange={handleFilePick}
                  className="hidden"
                />
              </label>
            </div>

            {selectedFiles.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {selectedFiles.map((f, i) => {
                  const Icon = f.type.startsWith('image/')
                    ? FileImage
                    : f.type.startsWith('audio/')
                      ? FileAudio
                      : FileVideo;
                  return (
                    <span
                      key={`${f.name}-${i}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#F8FAFC] border border-[#E4E8F0] rounded-lg text-xs text-[#0F172A]"
                    >
                      <Icon className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      <span className="max-w-[180px] truncate">{f.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedFiles((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        className="text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                        aria-label="Remove file"
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            {analyzeError && (
              <p className="text-xs text-[#991B1B] bg-[#FEE2E2] border border-[#FECACA] px-3 py-2 rounded-lg">
                {analyzeError}
              </p>
            )}

            <button
              type="submit"
              disabled={analyzing}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl btn-primary-modern cursor-pointer disabled:opacity-60"
            >
              {analyzing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{analyzing ? 'Analyzing input...' : 'Extract Needs & Solutions'}</span>
            </button>
          </form>

          {analyzeSummary && (
            <section className="surface-card p-4 bg-[#F8FAFC] text-sm text-[#334155]">
              <strong className="text-[#0F172A]">Summary &amp; Key Highlights: </strong>
              {analyzeSummary}
            </section>
          )}

          {analyzedInsights.length > 0 && (
            <div className="space-y-4">
              {analyzedInsights.map((item, idx) =>
                renderResultCard(item, idx, setAnalyzedInsights, 'input'),
              )}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: OPPORTUNITY & SOLUTION BOARD */}
      {subTab === 'board' && (
        <div className="space-y-5">
          {/* Analytics Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-7 surface-card p-5">
              <h2 className="text-sm font-semibold text-[#0F172A] mb-3">
                Captured Needs by Geographic Setting
              </h2>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={settingChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <Bar dataKey="Needs" fill="#1D4ED8" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="lg:col-span-5 surface-card p-5 flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A]">Audience Breakdown</h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Across individuals, cooperatives, organizations, and SMEs
                </p>
                <div className="mt-4 space-y-2.5">
                  {(
                    [
                      ['Individuals', Users],
                      ['Groups & Cooperatives', Layers],
                      ['Organizations & NGOs', Building2],
                      ['Businesses & SMEs', MessageSquare],
                    ] as const
                  ).map(([aud, Icon]) => {
                    const count = insights.filter((i) => i.audienceType === aud).length;
                    const pct = insights.length ? Math.round((count / insights.length) * 100) : 0;
                    return (
                      <div key={aud} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 text-[#334155] font-medium">
                            <Icon className="w-3.5 h-3.5 text-[#1D4ED8]" />
                            {aud}
                          </span>
                          <span className="font-mono text-[#0F172A] tabular-nums">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 bg-[#EEF2F7] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#1D4ED8] to-[#00B4FF] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                disabled={filteredBoard.length === 0}
                onClick={exportCsv}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border border-[#E4E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-[#1D4ED8]" />
                <span>Export Filtered CSV ({filteredBoard.length})</span>
              </button>
            </section>
          </div>

          {/* Filters */}
          <section className="surface-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              value={boardSearch}
              onChange={(e) => setBoardSearch(e.target.value)}
              placeholder="Search saved opportunities..."
              className="px-3 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
            />
            <select
              value={boardSetting}
              onChange={(e) => setBoardSetting(e.target.value as 'All' | MarketSetting)}
              className="px-2.5 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
            >
              {SETTINGS_LIST.map((s) => (
                <option key={s} value={s}>
                  {s === 'All' ? 'All settings' : s}
                </option>
              ))}
            </select>
            <select
              value={boardAudience}
              onChange={(e) => setBoardAudience(e.target.value as 'All' | MarketAudienceType)}
              className="px-2.5 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
            >
              {AUDIENCES_LIST.map((a) => (
                <option key={a} value={a}>
                  {a === 'All' ? 'All audiences' : a}
                </option>
              ))}
            </select>
            <select
              value={boardStatus}
              onChange={(e) => setBoardStatus(e.target.value as 'All' | MarketInsightStatus)}
              className="px-2.5 py-2 text-xs bg-white border border-[#E4E8F0] rounded-lg"
            >
              <option value="All">All statuses</option>
              <option value="new">New</option>
              <option value="planned">Planned</option>
              <option value="building">Building</option>
              <option value="launched">Launched</option>
              <option value="resolved">Resolved</option>
            </select>
          </section>

          {filteredBoard.length === 0 ? (
            <div className="surface-card p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-[#0F172A]">No saved opportunities yet</p>
              <p className="text-xs text-[#64748B]">
                Run a scan on the Live Web &amp; Social Radar or upload a comment, carousel, audio, or video to start building your solution pipeline.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredBoard.map((item) => (
                <article key={item.id} className="surface-card p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-[#0B1220] text-[#38BDF8]">
                          {item.setting}
                        </span>
                        <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-[#EFF6FF] text-[#1D4ED8]">
                          {item.audienceType}
                        </span>
                        <span className="px-2 py-0.5 text-[10px] font-medium rounded bg-[#F8FAFC] text-[#475569] border border-[#E4E8F0]">
                          {item.sourceChannel} · {item.mediaType}
                        </span>
                        <span
                          className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${urgencyBadgeClass(item.urgency)}`}
                        >
                          {item.urgency}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-[#0F172A]">{item.title}</h3>
                      <p className="text-xs text-[#475569]">{item.problemSummary}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={item.status}
                        onChange={(e) =>
                          void onUpdateInsight(item.id, {
                            status: e.target.value as MarketInsightStatus,
                          })
                        }
                        className={`px-2.5 py-1 text-xs font-semibold rounded-lg border cursor-pointer ${statusBadgeClass(item.status)}`}
                      >
                        <option value="new">New</option>
                        <option value="planned">Planned</option>
                        <option value="building">Building</option>
                        <option value="launched">Launched</option>
                        <option value="resolved">Resolved</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void onDeleteInsight(item.id)}
                        className="p-1.5 text-[#64748B] hover:text-[#DC2626] rounded-lg cursor-pointer"
                        aria-label="Delete opportunity"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E4E8F0] text-xs text-[#64748B]">
                    <span>
                      <strong className="text-[#0F172A]">{item.matchedOffering}</strong> ·{' '}
                      {item.productOrServiceIdea}
                    </span>
                    <div className="flex items-center gap-2">
                      <span>{formatDateTime(item.createdAt)}</span>
                      <button
                        type="button"
                        onClick={() => void convertToLead(item)}
                        className="text-[#1D4ED8] font-medium hover:underline cursor-pointer"
                      >
                        + Add to Leads
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
