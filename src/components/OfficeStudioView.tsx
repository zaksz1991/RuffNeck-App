import { apiFetch } from '../apiClient';
import { useEffect, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Presentation,
  Mic,
  Upload,
  Loader2,
  Download,
  Copy,
  Check,
  AlertCircle,
  Volume2,
  Square,
  Printer,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { RUFFNECK_BRAND, type RuffNeckServiceItem } from '../brand';
import type { BiReport, UserProfile } from '../types';
import { SmartSuggestBar } from './SmartSuggestBar';
import { DeepAnalyticsPanel } from './DeepAnalyticsPanel';

interface OfficeStudioViewProps {
  profile: UserProfile | null;
  initialService?: { service: RuffNeckServiceItem; nonce: number } | null;
  savedBiReports?: BiReport[];
  onSaveBiReport?: (
    data: Omit<BiReport, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onDeleteBiReport?: (id: string) => Promise<void>;
}

type OfficeTab = 'excel' | 'word' | 'ppt' | 'speech';

interface ExcelDashboard {
  dashboardTitle: string;
  executiveSummary: string;
  kpis: Array<{ label: string; value: string; note: string }>;
  chartData: {
    title: string;
    xKey: string;
    yKey: string;
    points: Array<{ label: string; value: number }>;
  };
  secondaryChartData?: {
    title: string;
    points: Array<{ label: string; value: number }>;
  };
  detailedBreakdown: Array<{ heading: string; explanation: string }>;
  recommendations: string[];
  stats: Array<{ column: string; count: number; sum: number; avg: number; min: number; max: number }>;
  categories: Array<{ column: string; topValues: Array<{ label: string; count: number; sharePct: number }> }>;
  columns: string[];
  totalRows: number;
  sheetNames: string[];
  sampleRows: Array<Record<string, string | number>>;
}

interface OfficeDoc {
  title: string;
  subtitle: string;
  documentType: string;
  executiveSummary: string;
  sections: Array<{ heading: string; body: string; bullets: string[] }>;
  conclusion: string;
}

interface SlideDeck {
  title: string;
  subtitle: string;
  author: string;
  brandName: string;
  slides: Array<{
    slideNumber: number;
    title: string;
    bullets: string[];
    kpiLabel?: string;
    kpiValue?: string;
    speakerNotes: string;
  }>;
}

interface SpeechData {
  title: string;
  occasion: string;
  audience: string;
  durationMinutes: number;
  estimatedWords: number;
  openingHook: string;
  fullScript: string;
  keyTakeaways: string[];
  deliveryNotes: string[];
}

const CHART_COLORS = ['#1D4ED8', '#00B4D8', '#0B1E3A', '#15803D', '#D97706', '#6366F1'];

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function printHtmlDocument(title: string, bodyHtml: string) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
      body{font-family:Calibri,Arial,sans-serif;color:#111827;margin:40px;line-height:1.6}
      h1{color:#0B1E3A;font-size:26px;margin:0 0 6px}
      h2{color:#0B1E3A;font-size:17px;border-bottom:2px solid #00B4D8;padding-bottom:4px;margin-top:24px}
      .sub{color:#525866;font-style:italic;margin-bottom:20px}
      ul{padding-left:20px}
      li{margin-bottom:6px}
      table{border-collapse:collapse;width:100%;margin-top:12px;font-size:12px}
      th,td{border:1px solid #CBD5E1;padding:6px 8px;text-align:left}
      th{background:#F1F5F9;color:#0B1E3A}
      .meta{font-size:11px;color:#727988;margin-top:32px;border-top:1px solid #E2E6EC;padding-top:10px}
    </style></head><body>${bodyHtml}</body></html>`;
  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      iframe.remove();
      return;
    }
    win.focus();
    win.print();
    window.setTimeout(() => iframe.remove(), 500);
  };
  document.body.appendChild(iframe);
}

export function OfficeStudioView({
  profile,
  initialService,
  savedBiReports = [],
  onSaveBiReport,
  onDeleteBiReport,
}: OfficeStudioViewProps) {
  const [tab, setTab] = useState<OfficeTab>('excel');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const brandName = profile?.companyName || RUFFNECK_BRAND.brandName;
  const authorName = profile?.senderName || RUFFNECK_BRAND.founderName;

  // --- Excel State ---
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [excelGoal, setExcelGoal] = useState('');
  const [activeSheetName, setActiveSheetName] = useState('');
  const [excelLoading, setExcelLoading] = useState(false);
  const [excelExporting, setExcelExporting] = useState(false);
  const [dashboard, setDashboard] = useState<ExcelDashboard | null>(null);
  const [rawRows, setRawRows] = useState<Array<Record<string, string | number>>>([]);
  const excelInputRef = useRef<HTMLInputElement | null>(null);

  // --- Word State ---
  const [wordFile, setWordFile] = useState<File | null>(null);
  const [wordTopic, setWordTopic] = useState('');
  const [wordType, setWordType] = useState('Executive Business Report');
  const [wordAudience, setWordAudience] = useState('Clients & Management');
  const [wordNotes, setWordNotes] = useState('');
  const [wordLoading, setWordLoading] = useState(false);
  const [wordExporting, setWordExporting] = useState(false);
  const [wordDoc, setWordDoc] = useState<OfficeDoc | null>(null);
  const wordInputRef = useRef<HTMLInputElement | null>(null);

  // --- PowerPoint State ---
  const [pptTopic, setPptTopic] = useState('');
  const [pptSlideCount, setPptSlideCount] = useState(8);
  const [pptAudience, setPptAudience] = useState('Decision Makers & Clients');
  const [pptNotes, setPptNotes] = useState('');
  const [pptLoading, setPptLoading] = useState(false);
  const [pptExporting, setPptExporting] = useState(false);
  const [deck, setDeck] = useState<SlideDeck | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);

  // --- Speech State ---
  const [speechTopic, setSpeechTopic] = useState('');
  const [speechOccasion, setSpeechOccasion] = useState('Keynote / Business Event');
  const [speechAudience, setSpeechAudience] = useState('Entrepreneurs & Young Professionals');

  useEffect(() => {
    if (!initialService) return;
    const svc = initialService.service;
    setWordTopic(svc.wordTopic);
    setWordAudience(svc.idealAudience);
    setPptTopic(svc.pptTopic);
    setPptAudience(svc.idealAudience);
    setSpeechTopic(svc.speechTopic);
    setSpeechAudience(svc.idealAudience);
    setTab('ppt');
    setNotice(`Pre-filled Word, PowerPoint & Speech for "${svc.name}". Pick a tab and click Generate.`);
  }, [initialService?.nonce]);
  const [speechTone, setSpeechTone] = useState('Confident, warm & inspiring');
  const [speechDuration, setSpeechDuration] = useState(5);
  const [speechLoading, setSpeechLoading] = useState(false);
  const [speech, setSpeech] = useState<SpeechData | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [teleprompter, setTeleprompter] = useState(false);

  const copyText = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // --- Excel Handlers ---
  const runExcelAnalysis = async (fileToAnalyze: File, preferredSheet?: string) => {
    setExcelLoading(true);
    setError(null);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append('file', fileToAnalyze);
      fd.append('goalNote', excelGoal.trim());
      if (preferredSheet) fd.append('sheetName', preferredSheet);
      const resp = await apiFetch('/api/office/excel/analyze', { method: 'POST', body: fd });
      const data = (await resp.json()) as {
        dashboard?: ExcelDashboard;
        rawRows?: Array<Record<string, string | number>>;
        error?: string;
      };
      if (!resp.ok || !data.dashboard) throw new Error(data.error || 'Analysis failed.');
      setDashboard(data.dashboard);
      setRawRows(data.rawRows || []);
      setActiveSheetName(preferredSheet || data.dashboard.sheetNames[0] || '');
      setNotice(`Analyzed ${data.dashboard.totalRows} rows and built your interactive dashboard.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze spreadsheet.');
    } finally {
      setExcelLoading(false);
    }
  };

  const handleAnalyzeExcel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!excelFile) {
      setError('Upload an Excel (.xlsx / .xls) or .csv file first.');
      return;
    }
    await runExcelAnalysis(excelFile);
  };

  const handleLoadSampleSheet = async () => {
    const csv = [
      'Month,Service,Region,Orders,RevenueNGN,ExpensesNGN',
      'Jan,CV & Career Services,Kano,28,420000,110000',
      'Jan,Design & Branding,Lagos,14,560000,180000',
      'Feb,CV & Career Services,Kano,35,525000,125000',
      'Feb,Website Development,Abuja,6,900000,310000',
      'Mar,Practical AI Support,Remote Global,22,770000,140000',
      'Mar,Design & Branding,Lagos,19,760000,210000',
      'Apr,CV & Career Services,Kano,44,660000,150000',
      'Apr,Website Development,Lagos,8,1280000,420000',
    ].join('\n');
    const sampleFile = new File([csv], 'ruffneck-sample-revenue.csv', { type: 'text/csv' });
    setExcelFile(sampleFile);
    await runExcelAnalysis(sampleFile);
  };

  const handleExportExcel = async () => {
    if (!dashboard) return;
    setExcelExporting(true);
    setError(null);
    try {
      const resp = await apiFetch('/api/office/excel/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dashboard, rawRows }),
      });
      if (!resp.ok) throw new Error('Could not export Excel workbook.');
      const blob = await resp.blob();
      triggerBlobDownload(blob, 'dashboard-analysis.xlsx');
      setNotice('Downloaded multi-sheet Excel dashboard (.xlsx).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Excel export failed.');
    } finally {
      setExcelExporting(false);
    }
  };

  const handleConvertDashboardToWord = () => {
    if (!dashboard) return;
    setWordTopic(dashboard.dashboardTitle);
    setWordType('Executive Data Analysis Report');
    setWordNotes(
      [
        dashboard.executiveSummary,
        ...dashboard.detailedBreakdown.map((b) => `${b.heading}: ${b.explanation}`),
        `Recommendations: ${dashboard.recommendations.join('; ')}`,
      ].join('\n\n'),
    );
    setTab('word');
  };

  const handleConvertDashboardToPpt = () => {
    if (!dashboard) return;
    setPptTopic(dashboard.dashboardTitle);
    setPptNotes(
      [
        `KPIs: ${dashboard.kpis.map((k) => `${k.label} = ${k.value}`).join(', ')}`,
        dashboard.executiveSummary,
        ...dashboard.detailedBreakdown.map((b) => `${b.heading}: ${b.explanation}`),
        `Recommendations: ${dashboard.recommendations.join('; ')}`,
      ].join('\n\n'),
    );
    setTab('ppt');
  };

  // --- Word Handlers ---
  const handleGenerateWord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wordTopic.trim() && !wordFile) {
      setError('Enter a document topic or upload a .docx/.txt file.');
      return;
    }
    setWordLoading(true);
    setError(null);
    setNotice(null);
    try {
      const fd = new FormData();
      if (wordFile) fd.append('file', wordFile);
      fd.append('topic', wordTopic.trim());
      fd.append('docType', wordType);
      fd.append('audience', wordAudience);
      fd.append('sourceText', wordNotes);
      fd.append('brandName', brandName);
      const resp = await apiFetch('/api/office/word/generate', { method: 'POST', body: fd });
      const data = (await resp.json()) as { document?: OfficeDoc; error?: string };
      if (!resp.ok || !data.document) throw new Error(data.error || 'Document generation failed.');
      setWordDoc(data.document);
      setNotice('Commercial Word document generated and ready to export.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate document.');
    } finally {
      setWordLoading(false);
    }
  };

  const handleExportWordBlob = async (docData: OfficeDoc, fileName = 'commercial-document.docx') => {
    setWordExporting(true);
    setError(null);
    try {
      const resp = await apiFetch('/api/office/word/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document: docData, brandName }),
      });
      if (!resp.ok) throw new Error('Could not export Word document.');
      const blob = await resp.blob();
      triggerBlobDownload(blob, fileName);
      setNotice(`Downloaded ${fileName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Word export failed.');
    } finally {
      setWordExporting(false);
    }
  };

  // --- PowerPoint Handlers ---
  const handleGeneratePpt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pptTopic.trim()) {
      setError('Enter a presentation topic.');
      return;
    }
    setPptLoading(true);
    setError(null);
    setNotice(null);
    try {
      const resp = await apiFetch('/api/office/ppt/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: pptTopic.trim(),
          slideCount: pptSlideCount,
          audience: pptAudience,
          sourceText: pptNotes,
          brandName,
          author: authorName,
        }),
      });
      const data = (await resp.json()) as { deck?: SlideDeck; error?: string };
      if (!resp.ok || !data.deck) throw new Error(data.error || 'Presentation generation failed.');
      setDeck(data.deck);
      setSlideIdx(0);
      setNotice(`Built a ${data.deck.slides.length}-slide deck with presenter speaker notes.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate presentation.');
    } finally {
      setPptLoading(false);
    }
  };

  const handleExportPpt = async () => {
    if (!deck) return;
    setPptExporting(true);
    setError(null);
    try {
      const resp = await apiFetch('/api/office/ppt/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deck }),
      });
      if (!resp.ok) throw new Error('Could not export PowerPoint deck.');
      const blob = await resp.blob();
      triggerBlobDownload(blob, 'presentation-deck.pptx');
      setNotice('Downloaded 16:9 PowerPoint presentation (.pptx).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PowerPoint export failed.');
    } finally {
      setPptExporting(false);
    }
  };

  // --- Speech Handlers ---
  const handleGenerateSpeech = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!speechTopic.trim()) {
      setError('Enter a speech topic.');
      return;
    }
    window.speechSynthesis?.cancel();
    setSpeaking(false);
    setSpeechLoading(true);
    setError(null);
    setNotice(null);
    try {
      const resp = await apiFetch('/api/office/speech/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: speechTopic.trim(),
          occasion: speechOccasion,
          audience: speechAudience,
          tone: speechTone,
          durationMinutes: speechDuration,
          brandName,
          speakerName: authorName,
        }),
      });
      const data = (await resp.json()) as { speech?: SpeechData; error?: string };
      if (!resp.ok || !data.speech) throw new Error(data.error || 'Speech generation failed.');
      setSpeech(data.speech);
      setNotice(`Prepared ${data.speech.durationMinutes}-minute speech (~${data.speech.estimatedWords} words).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate speech.');
    } finally {
      setSpeechLoading(false);
    }
  };

  const handleToggleSpeak = () => {
    if (!speech || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setError('Browser audio rehearsal is not supported in this browser.');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const clean = speech.fullScript.replace(/\[[^\]]+\]/g, ', ');
    const utter = new SpeechSynthesisUtterance(clean);
    utter.rate = 0.96;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const currentSlide = deck?.slides[slideIdx] || null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
          Office, Data &amp; Speech Studio
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Upload Excel/CSV files for instant dashboards &amp; multi-sheet .xlsx exports, craft commercial Word (.docx) reports, build 16:9 PowerPoint (.pptx) decks with speaker notes, and rehearse executive speeches — 100% free inside the app.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2 border-b border-[#E4E8F0] pb-3">
        {(
          [
            { id: 'excel', label: 'Excel Dashboard', icon: FileSpreadsheet },
            { id: 'word', label: 'Word Document', icon: FileText },
            { id: 'ppt', label: 'PowerPoint Deck', icon: Presentation },
            { id: 'speech', label: 'Speech & Script', icon: Mic },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setError(null);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1D4ED8] text-white'
                  : 'bg-white border border-[#E4E8F0] text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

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

      {/* TAB 1: EXCEL DASHBOARD */}
      {tab === 'excel' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAnalyzeExcel}
            className="surface-card p-5 space-y-4"
          >
            <SmartSuggestBar
              studio="excel"
              brandName={brandName}
              title="Pick an analysis focus angle for your spreadsheet"
              onPickService={(svc) => {
                setExcelGoal(`Analyze performance, top drivers & bottlenecks for ${svc.name}`);
              }}
              onPickSuggestion={(sug) => {
                setExcelGoal(sug.value);
              }}
            />
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-5">
                <span className="text-xs font-medium text-[#475569]">
                  Upload spreadsheet (.xlsx, .xls, .csv · max 15 MB)
                </span>
                <div
                  onClick={() => excelInputRef.current?.click()}
                  className="mt-1 flex items-center gap-2.5 px-3 py-2 border border-dashed border-[#CBD5E1] hover:border-[#1D4ED8] rounded-md bg-[#F8FAFC] cursor-pointer text-sm"
                >
                  <Upload className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                  <span className="truncate text-[#0F172A]">
                    {excelFile ? excelFile.name : 'Choose Excel or CSV file...'}
                  </span>
                </div>
                <input
                  ref={excelInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => setExcelFile(e.target.files?.[0] || null)}
                />
              </div>
              <label className="md:col-span-5 block">
                <span className="text-xs font-medium text-[#475569]">
                  Analysis focus (optional)
                </span>
                <input
                  type="text"
                  value={excelGoal}
                  onChange={(e) => setExcelGoal(e.target.value)}
                  placeholder="e.g. Find top revenue branches and cost leaks"
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white"
                />
              </label>
              <button
                type="submit"
                disabled={excelLoading || !excelFile}
                className="md:col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm btn-primary-modern font-semibold disabled:opacity-50 rounded-xl cursor-pointer"
              >
                {excelLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
                <span>{excelLoading ? 'Analyzing...' : 'Build'}</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F1F5F9] text-xs">
              <span className="text-[#64748B]">
                No spreadsheet handy? Test the full dashboard, charts &amp; .xlsx export in one click.
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {dashboard && dashboard.sheetNames.length > 1 && excelFile && (
                  <select
                    aria-label="Switch Excel sheet"
                    value={activeSheetName}
                    onChange={(e) => {
                      const next = e.target.value;
                      setActiveSheetName(next);
                      void runExcelAnalysis(excelFile, next);
                    }}
                    className="px-2.5 py-1 text-xs border border-[#E4E8F0] rounded bg-[#F8FAFC] text-[#0F172A]"
                  >
                    {dashboard.sheetNames.map((sn) => (
                      <option key={sn} value={sn}>
                        Sheet: {sn}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  disabled={excelLoading}
                  onClick={handleLoadSampleSheet}
                  className="px-3 py-1 font-medium text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded cursor-pointer disabled:opacity-50"
                >
                  Try sample sales sheet
                </button>
              </div>
            </div>
          </form>

          {dashboard && (
            <div className="space-y-5">
              <div className="surface-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-[#0F172A]">
                    {dashboard.dashboardTitle}
                  </h2>
                  <p className="mt-1 text-sm text-[#475569] leading-relaxed">
                    {dashboard.executiveSummary}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={excelExporting}
                    onClick={handleExportExcel}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-50 rounded-md cursor-pointer"
                  >
                    {excelExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    <span>Export Excel (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleConvertDashboardToWord}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#CDD3DD] rounded-md cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Word Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleConvertDashboardToPpt}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#CDD3DD] rounded-md cursor-pointer"
                  >
                    <Presentation className="w-3.5 h-3.5" />
                    <span>Slide Deck</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      printHtmlDocument(
                        dashboard.dashboardTitle,
                        `<h1>${escapeHtml(dashboard.dashboardTitle)}</h1>
                         <p class="sub">${escapeHtml(brandName)} · ${dashboard.totalRows} rows analyzed</p>
                         <h2>Executive Summary</h2><p>${escapeHtml(dashboard.executiveSummary)}</p>
                         <h2>KPIs</h2><ul>${dashboard.kpis.map((k) => `<li><strong>${escapeHtml(k.label)}:</strong> ${escapeHtml(k.value)} — ${escapeHtml(k.note)}</li>`).join('')}</ul>
                         <h2>Detailed Breakdown</h2>${dashboard.detailedBreakdown.map((b) => `<h3>${escapeHtml(b.heading)}</h3><p>${escapeHtml(b.explanation)}</p>`).join('')}
                         <h2>Recommendations</h2><ul>${dashboard.recommendations.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] hover:border-[#CDD3DD] rounded-md cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>
                </div>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {dashboard.kpis.map((k, idx) => (
                  <div key={idx} className="surface-card p-4">
                    <p className="text-xs font-medium text-[#64748B] uppercase tracking-wider">
                      {k.label}
                    </p>
                    <p className="mt-1.5 text-2xl font-semibold text-[#0F172A] font-mono tabular-nums">
                      {k.value}
                    </p>
                    <p className="mt-1 text-xs text-[#475569]">{k.note}</p>
                  </div>
                ))}
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-8 surface-card p-5">
                  <h3 className="text-sm font-semibold text-[#0F172A] mb-4">
                    {dashboard.chartData.title}
                  </h3>
                  <div className="h-[280px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dashboard.chartData.points}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EC" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#525866' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#525866' }} />
                        <Tooltip />
                        <Bar dataKey="value" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {dashboard.secondaryChartData && dashboard.secondaryChartData.points.length > 0 && (
                  <div className="lg:col-span-4 surface-card p-5">
                    <h3 className="text-sm font-semibold text-[#0F172A] mb-4">
                      {dashboard.secondaryChartData.title}
                    </h3>
                    <div className="h-[280px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={dashboard.secondaryChartData.points}
                            dataKey="value"
                            nameKey="label"
                            cx="50%"
                            cy="50%"
                            innerRadius={52}
                            outerRadius={88}
                          >
                            {dashboard.secondaryChartData.points.map((_, i) => (
                              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>

              {/* Detailed Breakdown & Recommendations */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-8 surface-card p-5 space-y-4">
                  <h3 className="text-sm font-semibold text-[#0F172A]">Detailed Analyst Breakdown</h3>
                  <div className="space-y-3">
                    {dashboard.detailedBreakdown.map((item, i) => (
                      <div key={i} className="pb-3 border-b border-[#F1F5F9] last:border-b-0 last:pb-0">
                        <p className="text-sm font-medium text-[#0F172A]">{item.heading}</p>
                        <p className="mt-1 text-xs text-[#475569] leading-relaxed">
                          {item.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="lg:col-span-4 surface-card p-5 space-y-3">
                  <h3 className="text-sm font-semibold text-[#0F172A]">Actionable Recommendations</h3>
                  <ul className="space-y-2 text-xs text-[#475569] leading-relaxed list-disc pl-4">
                    {dashboard.recommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Data Preview Table */}
              {dashboard.sampleRows.length > 0 && (
                <div className="surface-card overflow-hidden">
                  <div className="px-5 py-3 border-b border-[#E4E8F0] flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      Source Data Preview (first {dashboard.sampleRows.length} of {dashboard.totalRows} rows)
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-xs">
                      <thead className="bg-[#F8FAFC] border-b border-[#E4E8F0]">
                        <tr>
                          {dashboard.columns.slice(0, 8).map((c) => (
                            <th
                              key={c}
                              className="px-3 py-2 text-left font-medium text-[#475569] whitespace-nowrap"
                            >
                              {c}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {dashboard.sampleRows.slice(0, 12).map((row, rIdx) => (
                          <tr key={rIdx}>
                            {dashboard.columns.slice(0, 8).map((c) => (
                              <td
                                key={c}
                                className="px-3 py-2 text-[#0F172A] whitespace-nowrap max-w-[200px] truncate tabular-nums"
                              >
                                {String(row[c] ?? '')}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {(dashboard || savedBiReports.length > 0) && (
            <DeepAnalyticsPanel
              dashboardTitle={dashboard?.dashboardTitle || 'Saved BI & Data Science Analysis'}
              executiveSummary={
                dashboard?.executiveSummary ||
                'Review your saved Business Intelligence reports below, or upload a spreadsheet to run new correlation, anomaly, and forecasting analysis.'
              }
              sourceFileName={excelFile?.name || 'dataset.xlsx'}
              totalRows={dashboard?.totalRows || rawRows.length}
              rows={rawRows}
              columns={dashboard?.columns || []}
              savedReports={savedBiReports}
              onSaveBiReport={onSaveBiReport}
              onDeleteBiReport={onDeleteBiReport}
            />
          )}
        </div>
      )}

      {/* TAB 2: WORD DOCUMENT */}
      {tab === 'word' && (
        <div className="space-y-6">
          <form
            onSubmit={handleGenerateWord}
            className="surface-card p-5 space-y-4"
          >
            <SmartSuggestBar
              studio="word"
              brandName={brandName}
              title="Pick a ready-made Word proposal, SOP, or report idea"
              onPickService={(svc) => {
                setWordTopic(svc.wordTopic);
                setWordAudience(svc.idealAudience);
              }}
              onPickSuggestion={(sug) => {
                setWordTopic(sug.value);
                if (sug.audience) setWordAudience(sug.audience);
              }}
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="block md:col-span-2">
                <span className="text-xs font-medium text-[#475569]">Document topic or title</span>
                <input
                  type="text"
                  value={wordTopic}
                  onChange={(e) => setWordTopic(e.target.value)}
                  placeholder="e.g. Digital Transformation Proposal for SMEs in Kano"
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Document type</span>
                <select
                  value={wordType}
                  onChange={(e) => setWordType(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white"
                >
                  <option>Executive Business Report</option>
                  <option>Client Proposal</option>
                  <option>Company Profile</option>
                  <option>Standard Operating Procedure (SOP)</option>
                  <option>Professional CV &amp; Cover Letter</option>
                  <option>Policy / Research Whitepaper</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Target audience</span>
                <input
                  type="text"
                  value={wordAudience}
                  onChange={(e) => setWordAudience(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>
              <div>
                <span className="text-xs font-medium text-[#475569]">
                  Optional: upload existing .docx / .txt to upgrade or rewrite
                </span>
                <div
                  onClick={() => wordInputRef.current?.click()}
                  className="mt-1 flex items-center gap-2 px-3 py-2 border border-dashed border-[#CBD5E1] rounded-md bg-[#F8FAFC] text-sm cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                  <span className="truncate text-[#0F172A]">
                    {wordFile ? wordFile.name : 'Upload .docx or .txt (optional)'}
                  </span>
                </div>
                <input
                  ref={wordInputRef}
                  type="file"
                  accept=".docx,.txt,.md"
                  className="hidden"
                  onChange={(e) => setWordFile(e.target.files?.[0] || null)}
                />
              </div>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-[#475569]">Notes, facts, or pasted draft (optional)</span>
              <textarea
                rows={4}
                value={wordNotes}
                onChange={(e) => setWordNotes(e.target.value)}
                placeholder="Paste bullet points, numbers, or draft text to include..."
                className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
              />
            </label>

            <button
              type="submit"
              disabled={wordLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm btn-primary-modern font-semibold disabled:opacity-50 rounded-xl cursor-pointer"
            >
              {wordLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
              <span>{wordLoading ? 'Writing document...' : 'Generate Word Document'}</span>
            </button>
          </form>

          {wordDoc && (
            <section className="surface-card p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#E4E8F0]">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
                    {wordDoc.documentType}
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-[#0B1E3A]">{wordDoc.title}</h2>
                  <p className="mt-0.5 text-sm text-[#475569] italic">{wordDoc.subtitle}</p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={wordExporting}
                    onClick={() => handleExportWordBlob(wordDoc)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs btn-primary-modern font-semibold disabled:opacity-50 rounded-xl cursor-pointer"
                  >
                    {wordExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    <span>Download .docx</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      printHtmlDocument(
                        wordDoc.title,
                        `<h1>${escapeHtml(wordDoc.title)}</h1>
                         <p class="sub">${escapeHtml(wordDoc.subtitle)}</p>
                         <h2>Executive Summary</h2><p>${escapeHtml(wordDoc.executiveSummary)}</p>
                         ${wordDoc.sections
                           .map(
                             (s) =>
                               `<h2>${escapeHtml(s.heading)}</h2><p>${escapeHtml(s.body)}</p>${
                                 s.bullets.length
                                   ? `<ul>${s.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
                                   : ''
                               }`,
                           )
                           .join('')}
                         <h2>Conclusion</h2><p>${escapeHtml(wordDoc.conclusion)}</p>
                         <div class="meta">${escapeHtml(brandName)} · ruffneck-entertainment.vercel.app · +234 803 380 7856</div>`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] rounded-md cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print / PDF</span>
                  </button>
                </div>
              </div>

              <div className="space-y-4 text-sm text-[#1F2937] leading-relaxed">
                <div>
                  <h3 className="text-sm font-semibold text-[#0B1E3A]">Executive Summary</h3>
                  <p className="mt-1">{wordDoc.executiveSummary}</p>
                </div>
                {wordDoc.sections.map((s, i) => (
                  <div key={i}>
                    <h3 className="text-sm font-semibold text-[#0B1E3A]">{s.heading}</h3>
                    <p className="mt-1">{s.body}</p>
                    {s.bullets.length > 0 && (
                      <ul className="mt-2 list-disc pl-5 space-y-1 text-[#334155]">
                        {s.bullets.map((b, bi) => (
                          <li key={bi}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
                <div>
                  <h3 className="text-sm font-semibold text-[#0B1E3A]">Conclusion &amp; Next Steps</h3>
                  <p className="mt-1">{wordDoc.conclusion}</p>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 3: POWERPOINT DECK */}
      {tab === 'ppt' && (
        <div className="space-y-6">
          <form
            onSubmit={handleGeneratePpt}
            className="surface-card p-5 space-y-4"
          >
            <SmartSuggestBar
              studio="ppt"
              brandName={brandName}
              title="Pick a ready-made PowerPoint pitch deck or training deck"
              onPickService={(svc) => {
                setPptTopic(svc.pptTopic);
                setPptAudience(svc.idealAudience);
              }}
              onPickSuggestion={(sug) => {
                setPptTopic(sug.value);
                if (sug.audience) setPptAudience(sug.audience);
              }}
            />
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <label className="md:col-span-6 block">
                <span className="text-xs font-medium text-[#475569]">Presentation topic</span>
                <input
                  type="text"
                  value={pptTopic}
                  onChange={(e) => setPptTopic(e.target.value)}
                  placeholder="e.g. AI Productivity & Brand Growth Pitch Deck"
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>
              <label className="md:col-span-3 block">
                <span className="text-xs font-medium text-[#475569]">Audience</span>
                <input
                  type="text"
                  value={pptAudience}
                  onChange={(e) => setPptAudience(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>
              <label className="md:col-span-3 block">
                <span className="text-xs font-medium text-[#475569]">Content slides</span>
                <select
                  value={pptSlideCount}
                  onChange={(e) => setPptSlideCount(Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white tabular-nums"
                >
                  {[5, 6, 8, 10, 12].map((n) => (
                    <option key={n} value={n}>
                      {n} slides (+ cover &amp; CTA)
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-medium text-[#475569]">Data, outline, or notes (optional)</span>
              <textarea
                rows={3}
                value={pptNotes}
                onChange={(e) => setPptNotes(e.target.value)}
                placeholder="Paste key facts, metrics, or Excel insights to turn into slides..."
                className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
              />
            </label>
            <button
              type="submit"
              disabled={pptLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm btn-primary-modern font-semibold disabled:opacity-50 rounded-xl cursor-pointer"
            >
              {pptLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Presentation className="w-4 h-4" />}
              <span>{pptLoading ? 'Designing deck...' : 'Generate PowerPoint Deck'}</span>
            </button>
          </form>

          {deck && currentSlide && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 surface-card px-5 py-3">
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">{deck.title}</p>
                  <p className="text-xs text-[#64748B]">{deck.subtitle}</p>
                </div>
                <button
                  type="button"
                  disabled={pptExporting}
                  onClick={handleExportPpt}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#15803D] hover:bg-[#166534] disabled:opacity-50 rounded-md cursor-pointer"
                >
                  {pptExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  <span>Download PowerPoint (.pptx)</span>
                </button>
              </div>

              {/* 16:9 Live Slide Preview */}
              <div className="bg-[#0B1E3A] rounded-lg p-3 sm:p-6">
                <div className="max-w-4xl mx-auto aspect-video bg-[#F8FAFC] rounded-md p-6 sm:p-10 flex flex-col justify-between border-t-8 border-[#0B1E3A]">
                  <div>
                    <p className="text-xs font-mono font-semibold text-[#1D4ED8] tracking-wider">
                      SLIDE {currentSlide.slideNumber} / {deck.slides.length}
                    </p>
                    <h3 className="mt-1 text-xl sm:text-3xl font-semibold text-[#0B1E3A]">
                      {currentSlide.title}
                    </h3>
                    <div className="mt-2 h-1 w-16 bg-[#00B4D8]" />

                    <div className="mt-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                      <ul
                        className={`${
                          currentSlide.kpiValue ? 'md:col-span-8' : 'md:col-span-12'
                        } space-y-2.5 text-sm sm:text-base text-[#0F172A] list-disc pl-5`}
                      >
                        {currentSlide.bullets.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                      {currentSlide.kpiValue && (
                        <div className="md:col-span-4 bg-[#0B1E3A] text-white rounded-md p-5 text-center">
                          <p className="text-[10px] font-semibold uppercase tracking-widest text-[#00B4D8]">
                            {currentSlide.kpiLabel || 'KEY METRIC'}
                          </p>
                          <p className="mt-2 text-2xl sm:text-3xl font-semibold font-mono tabular-nums">
                            {currentSlide.kpiValue}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                    <span>{deck.brandName}</span>
                    <span>{deck.author}</span>
                  </div>
                </div>
              </div>

              {/* Navigation + Speaker Notes */}
              <div className="surface-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    disabled={slideIdx === 0}
                    onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#E4E8F0] rounded disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>
                  <span className="text-xs font-mono text-[#475569] tabular-nums">
                    Slide {slideIdx + 1} of {deck.slides.length}
                  </span>
                  <button
                    type="button"
                    disabled={slideIdx >= deck.slides.length - 1}
                    onClick={() => setSlideIdx((i) => Math.min(deck.slides.length - 1, i + 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-[#E4E8F0] rounded disabled:opacity-40 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="p-3 bg-[#F8FAFC] border border-[#E4E8F0] rounded text-xs text-[#475569] leading-relaxed">
                  <strong className="text-[#0F172A]">Presenter speaker notes: </strong>
                  {currentSlide.speakerNotes}
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 4: SPEECH & SCRIPT */}
      {tab === 'speech' && (
        <div className="space-y-6">
          <form
            onSubmit={handleGenerateSpeech}
            className="surface-card p-5 space-y-4"
          >
            <SmartSuggestBar
              studio="speech"
              brandName={brandName}
              title="Pick a ready-made keynote, pitch, or webinar speech topic"
              onPickService={(svc) => {
                setSpeechTopic(svc.speechTopic);
                setSpeechAudience(svc.idealAudience);
              }}
              onPickSuggestion={(sug) => {
                setSpeechTopic(sug.value);
                if (sug.secondary) setSpeechOccasion(sug.secondary);
                if (sug.audience) setSpeechAudience(sug.audience);
              }}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Speech topic</span>
                <input
                  type="text"
                  value={speechTopic}
                  onChange={(e) => setSpeechTopic(e.target.value)}
                  placeholder="e.g. Empowering African Youth Through Practical AI Skills"
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Occasion / format</span>
                <input
                  type="text"
                  value={speechOccasion}
                  onChange={(e) => setSpeechOccasion(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Audience</span>
                <input
                  type="text"
                  value={speechAudience}
                  onChange={(e) => setSpeechAudience(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Tone</span>
                <input
                  type="text"
                  value={speechTone}
                  onChange={(e) => setSpeechTone(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#475569]">Duration</span>
                <select
                  value={speechDuration}
                  onChange={(e) => setSpeechDuration(Number(e.target.value))}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white tabular-nums"
                >
                  {[2, 3, 5, 8, 10, 15, 20].map((m) => (
                    <option key={m} value={m}>
                      {m} minutes (~{m * 130} words)
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <button
              type="submit"
              disabled={speechLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm btn-primary-modern font-semibold disabled:opacity-50 rounded-xl cursor-pointer"
            >
              {speechLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
              <span>{speechLoading ? 'Writing speech...' : 'Prepare Speech'}</span>
            </button>
          </form>

          {speech && (
            <section className="space-y-4">
              <div className="surface-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-[#0F172A]">{speech.title}</h2>
                  <p className="text-xs text-[#64748B] font-mono tabular-nums">
                    {speech.durationMinutes} min · {speech.estimatedWords} words · {speech.occasion}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleSpeak}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md cursor-pointer ${
                      speaking
                        ? 'bg-[#DC2626] text-white'
                        : 'bg-[#111827] text-white hover:bg-[#1F2937]'
                    }`}
                  >
                    {speaking ? <Square className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>{speaking ? 'Stop audio' : 'Read aloud'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTeleprompter((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] rounded-md cursor-pointer"
                  >
                    {teleprompter ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    <span>{teleprompter ? 'Normal view' : 'Teleprompter'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(speech.fullScript, 'speech')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] rounded-md cursor-pointer"
                  >
                    {copiedKey === 'speech' ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'speech' ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={wordExporting}
                    onClick={() =>
                      handleExportWordBlob(
                        {
                          title: speech.title,
                          subtitle: `${speech.occasion} · ${speech.durationMinutes} min (~${speech.estimatedWords} words)`,
                          documentType: 'Prepared Speech',
                          executiveSummary: `Opening Hook: ${speech.openingHook}`,
                          sections: [
                            {
                              heading: 'Full Script',
                              body: speech.fullScript,
                              bullets: [],
                            },
                            {
                              heading: 'Key Takeaways',
                              body: '',
                              bullets: speech.keyTakeaways,
                            },
                          ],
                          conclusion: speech.deliveryNotes.join(' · '),
                        },
                        'prepared-speech.docx',
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs btn-primary-modern font-semibold rounded-xl cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export .docx</span>
                  </button>
                </div>
              </div>

              <div
                className={
                  teleprompter
                    ? 'bg-[#0B1E3A] text-white rounded-lg p-8 sm:p-12 text-xl sm:text-2xl leading-[1.8] max-h-[70vh] overflow-y-auto whitespace-pre-wrap'
                    : 'surface-card p-6 text-sm text-[#1F2937] leading-[1.9] whitespace-pre-wrap'
                }
              >
                {speech.fullScript}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="surface-card p-5">
                  <h3 className="text-sm font-semibold text-[#0F172A] mb-2">Key Takeaways</h3>
                  <ul className="list-disc pl-4 space-y-1.5 text-xs text-[#475569]">
                    {speech.keyTakeaways.map((k, i) => (
                      <li key={i}>{k}</li>
                    ))}
                  </ul>
                </div>
                <div className="surface-card p-5">
                  <h3 className="text-sm font-semibold text-[#0F172A] mb-2">Stage &amp; Delivery Coaching</h3>
                  <ul className="list-disc pl-4 space-y-1.5 text-xs text-[#475569]">
                    {speech.deliveryNotes.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
