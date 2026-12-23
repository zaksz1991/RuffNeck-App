import { useMemo, useState } from 'react';
import {
  Award,
  BookMarked,
  Briefcase,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Edit3,
  Eye,
  FileDown,
  FileText,
  FolderOpen,
  HandCoins,
  Handshake,
  Linkedin,
  Loader2,
  Megaphone,
  Mic,
  Presentation,
  Printer,
  Scale,
  Search,
  Send,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { apiFetch } from '../apiClient';
import { CustomerDispatchModal } from './CustomerDispatchModal';
import {
  formatProDocMarkdown,
  PRO_DOC_CURRENCIES,
  PRO_DOC_DEPTHS,
  PRO_DOC_REGIONS,
  PRO_DOC_STUDIO_BY_ID,
  PRO_DOC_STUDIOS,
  PRO_DOC_TONES,
  type GeneratedProDocContent,
  type ProDocGroup,
  type ProDocStudioId,
} from '../proDocsCatalog';
import type { ProDocument } from '../types';
import { formatDateTime } from '../utils';

interface ProDocsStudioViewProps {
  documents: ProDocument[];
  onSaveDocument: (
    data: Omit<ProDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<string>;
  onUpdateDocument: (
    id: string,
    patch: Partial<Pick<ProDocument, 'title' | 'subtitle' | 'contentJson'>>,
  ) => Promise<void>;
  onDeleteDocument: (id: string) => Promise<void>;
}

function getStudioIcon(id: ProDocStudioId) {
  switch (id) {
    case 'ats_cv':
      return FileText;
    case 'cover_letter':
      return ClipboardCheck;
    case 'linkedin_az':
      return Linkedin;
    case 'business_plan':
      return Briefcase;
    case 'pitch_deck':
      return Presentation;
    case 'grant_proposal':
      return HandCoins;
    case 'project_proposal':
      return Handshake;
    case 'sop_manual':
      return BookMarked;
    case 'company_profile':
      return Award;
    case 'contract_nda':
      return Scale;
    case 'marketing_playbook':
      return Megaphone;
    case 'interview_bio':
      return Mic;
  }
}

export function ProDocsStudioView({
  documents,
  onSaveDocument,
  onUpdateDocument,
  onDeleteDocument,
}: ProDocsStudioViewProps) {
  const [viewMode, setViewMode] = useState<'create' | 'library'>('create');
  const [groupFilter, setGroupFilter] = useState<'all' | ProDocGroup>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [studioId, setStudioId] = useState<ProDocStudioId>('ats_cv');

  const studio = PRO_DOC_STUDIO_BY_ID[studioId];
  const [templateId, setTemplateId] = useState<string>(studio.templates[0].id);
  const [tone, setTone] = useState<string>(PRO_DOC_TONES[0]);
  const [region, setRegion] = useState<string>(PRO_DOC_REGIONS[0]);
  const [currency, setCurrency] = useState<string>(PRO_DOC_CURRENCIES[0]);
  const [depth, setDepth] = useState<'concise' | 'standard' | 'comprehensive'>('comprehensive');
  const [includeBrandFooter, setIncludeBrandFooter] = useState(true);

  // User unique info
  const [subject, setSubject] = useState('');
  const [context, setContext] = useState('');
  const [goals, setGoals] = useState('');
  const [selectedSuggestions, setSelectedSuggestions] = useState<string[]>([]);

  // Output state
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [activeDoc, setActiveDoc] = useState<GeneratedProDocContent | null>(null);
  const [activeSavedId, setActiveSavedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [dispatchOpen, setDispatchOpen] = useState(false);

  // Library filter
  const [libFilter, setLibFilter] = useState<'all' | ProDocStudioId>('all');

  const filteredStudios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PRO_DOC_STUDIOS.filter((s) => {
      if (groupFilter !== 'all' && s.group !== groupFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.shortTitle.toLowerCase().includes(q) ||
        s.tagline.toLowerCase().includes(q) ||
        s.badgeText.toLowerCase().includes(q)
      );
    });
  }, [groupFilter, searchQuery]);

  const filteredLibrary = useMemo(() => {
    if (libFilter === 'all') return documents;
    return documents.filter((d) => d.studioId === libFilter);
  }, [documents, libFilter]);

  const selectStudio = (nextId: ProDocStudioId) => {
    setStudioId(nextId);
    const meta = PRO_DOC_STUDIO_BY_ID[nextId];
    setTemplateId(meta.templates[0].id);
    setSelectedSuggestions([]);
    setGenError(null);
    setEditMode(false);
  };

  const applySamplePreset = () => {
    setSubject(studio.samplePreset.subject);
    setContext(studio.samplePreset.context);
    setGoals(studio.samplePreset.goals);
    setSelectedSuggestions(studio.suggestions.slice(0, 2));
    setGenError(null);
  };

  const toggleSuggestion = (text: string) => {
    setSelectedSuggestions((prev) =>
      prev.includes(text) ? prev.filter((item) => item !== text) : [...prev, text],
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenError(null);
    if (subject.trim().length < 2) {
      setGenError(`Please enter your ${studio.subjectLabel.toLowerCase()}.`);
      return;
    }
    if (context.trim().length < 10) {
      setGenError('Add at least a brief summary of your background/details so the output is tailored to you.');
      return;
    }
    setGenerating(true);
    setActiveSavedId(null);
    setEditMode(false);
    try {
      const resp = await apiFetch('/api/ai/pro-docs/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studioId,
          templateId,
          tone,
          region,
          currency,
          depth,
          subject: subject.trim(),
          context: context.trim(),
          goals: goals.trim(),
          selectedSuggestions,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        document?: GeneratedProDocContent;
        error?: string;
      };
      if (!resp.ok || !json.document) {
        throw new Error(json.error || 'Could not generate document. Please try again.');
      }
      setActiveDoc(json.document);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Generation failed. Please retry.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!activeDoc) return;
    setSaving(true);
    setGenError(null);
    try {
      const contentJson = JSON.stringify(activeDoc);
      if (contentJson.length > 23500) {
        throw new Error('This document is very large for cloud saving. Export PDF or Word (.docx) right away.');
      }
      if (activeSavedId) {
        await onUpdateDocument(activeSavedId, {
          title: activeDoc.title,
          subtitle: activeDoc.subtitle,
          contentJson,
        });
      } else {
        const savedId = await onSaveDocument({
          studioId,
          templateId,
          title: activeDoc.title,
          subtitle: activeDoc.subtitle,
          scoreLabel: activeDoc.scoreLabel,
          scoreValue: activeDoc.scoreValue,
          region,
          currency,
          contentJson,
        });
        setActiveSavedId(savedId);
      }
      setCopiedKey('saved');
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Could not save document.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportPdf = () => {
    if (!activeDoc) return;
    setEditMode(false);
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  const handleExportDocx = async () => {
    if (!activeDoc) return;
    setExportingDocx(true);
    setGenError(null);
    try {
      const resp = await apiFetch('/api/pro-docs/export-docx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...activeDoc,
          includeBrandFooter,
        }),
      });
      if (!resp.ok) {
        const err = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Word export failed.');
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const slug = activeDoc.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48);
      a.href = url;
      a.download = `${slug || 'ruffneck-document'}.docx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Could not export Word (.docx) file.');
    } finally {
      setExportingDocx(false);
    }
  };

  const handleDownloadMarkdown = () => {
    if (!activeDoc) return;
    const tplLabel = studio.templates.find((t) => t.id === templateId)?.label;
    const md = formatProDocMarkdown(activeDoc, {
      studioTitle: studio.title,
      templateLabel: tplLabel,
      brandFooter: includeBrandFooter,
    });
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${studioId}-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyAll = () => {
    if (!activeDoc) return;
    const tplLabel = studio.templates.find((t) => t.id === templateId)?.label;
    const md = formatProDocMarkdown(activeDoc, {
      studioTitle: studio.title,
      templateLabel: tplLabel,
      brandFooter: includeBrandFooter,
    });
    navigator.clipboard.writeText(md).catch(() => {});
    setCopiedKey('copy');
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const openSavedDoc = (docRec: ProDocument) => {
    try {
      const parsed = JSON.parse(docRec.contentJson) as GeneratedProDocContent;
      if (PRO_DOC_STUDIO_BY_ID[docRec.studioId as ProDocStudioId]) {
        setStudioId(docRec.studioId as ProDocStudioId);
      }
      setTemplateId(docRec.templateId);
      setRegion(docRec.region || PRO_DOC_REGIONS[0]);
      setCurrency(docRec.currency || PRO_DOC_CURRENCIES[0]);
      setActiveDoc(parsed);
      setActiveSavedId(docRec.id);
      setEditMode(false);
      setViewMode('create');
    } catch {
      setGenError('Could not load saved document content.');
    }
  };

  const updateSectionField = (index: number, field: 'heading' | 'body', value: string) => {
    setActiveDoc((prev) => {
      if (!prev) return prev;
      const nextSections = prev.sections.map((sec, i) =>
        i === index ? { ...sec, [field]: value } : sec,
      );
      return { ...prev, sections: nextSections };
    });
  };

  return (
    <div className="space-y-6">
      {/* Executive Dark Hero Header */}
      <section className="pro-doc-no-print relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1220] via-[#101E38] to-[#0E2A47] p-6 sm:p-7 text-white border border-slate-800/70">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#38BDF8] mb-2">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>12 Commercial Document &amp; Career Studios</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              ATS CV, LinkedIn A–Z &amp; Business Plan Studio
            </h2>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              Enter your unique information once to generate tailored, commercial-grade ATS CVs,
              Cover Letters, full A–Z LinkedIn overhauls, detailed Business Plans with financial
              tables, Pitch Decks, Grants, Proposals, SOPs, Contracts &amp; more — ready to export
              as crisp PDF or Word (.docx).
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="rounded-xl bg-white/[0.06] border border-white/10 px-4 py-3">
              <div className="text-[11px] text-slate-400">Studios</div>
              <div className="text-lg font-bold tabular-nums text-sky-300 mt-0.5">12</div>
            </div>
            <div className="rounded-xl bg-white/[0.06] border border-white/10 px-4 py-3">
              <div className="text-[11px] text-slate-400">Templates</div>
              <div className="text-lg font-bold tabular-nums text-emerald-300 mt-0.5">
                {PRO_DOC_STUDIOS.reduce((acc, s) => acc + s.templates.length, 0)}
              </div>
            </div>
            <div className="rounded-xl bg-white/[0.06] border border-white/10 px-4 py-3">
              <div className="text-[11px] text-slate-400">Saved Docs</div>
              <div className="text-lg font-bold tabular-nums text-amber-300 mt-0.5">
                {documents.length}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mode Switcher */}
      <div className="pro-doc-no-print flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-white border border-[#E4E8F0] shadow-xs">
          <button
            type="button"
            onClick={() => setViewMode('create')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-[13px] font-semibold rounded-lg transition-all cursor-pointer ${
              viewMode === 'create'
                ? 'bg-gradient-to-r from-[#1D4ED8] to-[#0284C7] text-white shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
            }`}
          >
            <Wand2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Create Document (12)</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('library')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-[13px] font-semibold rounded-lg transition-all cursor-pointer ${
              viewMode === 'library'
                ? 'bg-gradient-to-r from-[#1D4ED8] to-[#0284C7] text-white shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
            }`}
          >
            <FolderOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Saved Library ({documents.length})</span>
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#475569] cursor-pointer">
          <input
            type="checkbox"
            checked={includeBrandFooter}
            onChange={(e) => setIncludeBrandFooter(e.target.checked)}
            className="rounded border-[#CBD5E1] text-[#1D4ED8]"
          />
          <span>Include RuffNeck footer on exports</span>
        </label>
      </div>

      {viewMode === 'create' ? (
        <>
          {/* Filter + Search */}
          <div className="pro-doc-no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all' as const, label: 'All 12 Studios' },
                { id: 'career' as const, label: 'Career & LinkedIn (4)' },
                { id: 'business' as const, label: 'Business & Funding (6)' },
                { id: 'operations' as const, label: 'SOP & Legal (2)' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setGroupFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    groupFilter === f.id
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white text-[#475569] border-[#E4E8F0] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search
                className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search CV, LinkedIn, Plan, SOP..."
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#E4E8F0] bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </div>
          </div>

          {/* 12 Studio Selector Grid */}
          <div className="pro-doc-no-print grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2.5">
            {filteredStudios.map((s) => {
              const Icon = getStudioIcon(s.id);
              const active = studioId === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => selectStudio(s.id)}
                  className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer ${
                    active
                      ? 'border-[#1D4ED8] bg-[#EFF6FF]/70 shadow-sm'
                      : 'border-[#E4E8F0] bg-white hover:border-[#CBD5E1]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center ${s.softBg} ${s.textHex}`}
                    >
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-[10px] font-bold text-[#64748B] tabular-nums">
                      #{String(s.number).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-[#0F172A] leading-tight">
                    {s.shortTitle}
                  </div>
                  <div className="text-[10px] font-medium text-[#64748B] mt-1 truncate">
                    {s.badgeText}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Main Workspace Split */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* LEFT INPUT & TEMPLATES COLUMN */}
            <form onSubmit={handleGenerate} className="pro-doc-no-print xl:col-span-5 space-y-4">
              <div className="surface-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">{studio.title}</h3>
                    <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{studio.tagline}</p>
                  </div>
                  <button
                    type="button"
                    onClick={applySamplePreset}
                    className="px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Try Sample
                  </button>
                </div>

                {/* Template Options */}
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-2">
                    1. Choose Template Style
                  </label>
                  <div className="space-y-1.5">
                    {studio.templates.map((tpl) => {
                      const active = templateId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => setTemplateId(tpl.id)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                            active
                              ? 'border-[#1D4ED8] bg-[#EFF6FF]/70'
                              : 'border-[#E4E8F0] bg-white hover:border-[#CBD5E1]'
                          }`}
                        >
                          <div className="text-xs font-bold text-[#0F172A]">{tpl.label}</div>
                          <div className="text-[11px] text-[#64748B] mt-0.5">{tpl.description}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Formatting & Market Options */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                      Tone
                    </label>
                    <select
                      value={tone}
                      onChange={(e) => setTone(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white"
                    >
                      {PRO_DOC_TONES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                      Market / Region
                    </label>
                    <select
                      value={region}
                      onChange={(e) => setRegion(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white"
                    >
                      {PRO_DOC_REGIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                      Currency
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white"
                    >
                      {PRO_DOC_CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#334155] mb-1">
                      Document Depth
                    </label>
                    <select
                      value={depth}
                      onChange={(e) =>
                        setDepth(e.target.value as 'concise' | 'standard' | 'comprehensive')
                      }
                      className="w-full px-2.5 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white"
                    >
                      {PRO_DOC_DEPTHS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Unique User Information */}
              <div className="surface-card p-5 space-y-4">
                <div className="text-xs font-semibold text-[#334155]">
                  2. Provide Your Unique Information
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    {studio.subjectLabel}
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={studio.subjectPlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#CBD5E1] bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    {studio.contextLabel}
                  </label>
                  <textarea
                    rows={5}
                    value={context}
                    onChange={(e) => setContext(e.target.value)}
                    placeholder={studio.contextPlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#CBD5E1] bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#334155] mb-1">
                    {studio.goalsLabel}
                  </label>
                  <textarea
                    rows={2}
                    value={goals}
                    onChange={(e) => setGoals(e.target.value)}
                    placeholder={studio.goalsPlaceholder}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#CBD5E1] bg-white"
                  />
                </div>

                {/* Expert Suggestions */}
                <div>
                  <div className="text-[11px] font-semibold text-[#475569] mb-2">
                    3. Click Recommendations to Include
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {studio.suggestions.map((sug) => {
                      const active = selectedSuggestions.includes(sug);
                      return (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => toggleSuggestion(sug)}
                          className={`text-left px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#93C5FD]'
                              : 'bg-[#F8FAFC] text-[#475569] border-[#E4E8F0] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {sug}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {genError && (
                  <div className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-2.5 text-xs font-medium text-[#B91C1C]">
                    {genError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={generating}
                  className="w-full btn-primary-modern py-3 text-sm font-semibold rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {generating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Drafting Commercial Document…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Generate {studio.shortTitle}</span>
                    </>
                  )}
                </button>
                {studio.pricingNote && (
                  <p className="text-[11px] text-[#64748B] text-center">{studio.pricingNote}</p>
                )}
              </div>
            </form>

            {/* RIGHT DOCUMENT PREVIEW & EXPORT */}
            <div className="xl:col-span-7 space-y-4">
              {!activeDoc ? (
                <div className="pro-doc-no-print surface-card p-10 text-center space-y-3 border-dashed border-2 border-[#CBD5E1]">
                  <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center mx-auto">
                    <FileText className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[#0F172A]">
                    Your Commercial-Grade Document Appears Here
                  </h3>
                  <p className="text-xs text-[#64748B] max-w-md mx-auto leading-relaxed">
                    Pick any of the 12 studios on the left, choose a template style, enter your
                    unique details (or click <strong>Try Sample</strong>), and export crisp A4 PDF
                    or Word (.docx) in seconds.
                  </p>
                </div>
              ) : (
                <>
                  {/* Export Toolbar */}
                  <div className="pro-doc-no-print surface-card p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleExportPdf}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1220] hover:bg-[#1E293B] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Export PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExportDocx()}
                        disabled={exportingDocx}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {exportingDocx ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <FileDown className="w-3.5 h-3.5" />
                        )}
                        <span>Word (.docx)</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadMarkdown}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-semibold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>.md</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyAll}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-semibold cursor-pointer"
                      >
                        {copiedKey === 'copy' ? (
                          <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedKey === 'copy' ? 'Copied' : 'Copy'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDispatchOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4338CA] hover:bg-[#3730A3] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Send to Customer</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditMode((m) => !m)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                          editMode
                            ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                            : 'border-[#CBD5E1] bg-white text-[#334155]'
                        }`}
                      >
                        {editMode ? <Eye className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                        <span>{editMode ? 'Preview' : 'Edit'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSave()}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {saving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : copiedKey === 'saved' ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedKey === 'saved' ? 'Saved' : activeSavedId ? 'Update' : 'Save'}</span>
                      </button>
                    </div>
                  </div>

                  {/* PRINTABLE A4 DOCUMENT SHEET */}
                  <article className="pro-doc-print-area bg-white border border-[#E4E8F0] rounded-2xl shadow-sm p-6 sm:p-9 space-y-6 text-[#0F172A]">
                    {/* Document Header */}
                    <header className="border-b-2 border-[#0F172A] pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        {editMode ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={activeDoc.title}
                              onChange={(e) =>
                                setActiveDoc((p) => (p ? { ...p, title: e.target.value } : p))
                              }
                              className="w-full text-xl font-bold px-2.5 py-1.5 rounded-lg border border-[#CBD5E1]"
                            />
                            <input
                              type="text"
                              value={activeDoc.subtitle}
                              onChange={(e) =>
                                setActiveDoc((p) => (p ? { ...p, subtitle: e.target.value } : p))
                              }
                              className="w-full text-sm px-2.5 py-1 rounded-lg border border-[#CBD5E1] text-[#475569]"
                            />
                          </div>
                        ) : (
                          <>
                            <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] leading-tight">
                              {activeDoc.title}
                            </h1>
                            {activeDoc.subtitle && (
                              <p className="text-sm text-[#475569] mt-1">{activeDoc.subtitle}</p>
                            )}
                          </>
                        )}
                      </div>
                      <div className="pro-doc-no-print shrink-0 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] px-3.5 py-2 text-center">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#1E40AF]">
                          {activeDoc.scoreLabel}
                        </div>
                        <div className="text-xl font-extrabold text-[#1D4ED8] tabular-nums">
                          {activeDoc.scoreValue}/100
                        </div>
                      </div>
                    </header>

                    {/* Executive Overview */}
                    {activeDoc.summary && (
                      <section className="pro-doc-print-section space-y-2">
                        <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-[#1D4ED8]">
                          Executive Overview
                        </h2>
                        {editMode ? (
                          <textarea
                            rows={4}
                            value={activeDoc.summary}
                            onChange={(e) =>
                              setActiveDoc((p) => (p ? { ...p, summary: e.target.value } : p))
                            }
                            className="w-full text-sm leading-relaxed p-2.5 rounded-lg border border-[#CBD5E1]"
                          />
                        ) : (
                          <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-line">
                            {activeDoc.summary}
                          </p>
                        )}
                      </section>
                    )}

                    {/* Keywords */}
                    {activeDoc.keywords.length > 0 && (
                      <section className="pro-doc-print-section">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-1.5">
                          Target Keywords &amp; Core Terms
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {activeDoc.keywords.map((kw) => (
                            <span
                              key={kw}
                              className="px-2 py-0.5 rounded bg-[#F1F5F9] border border-[#E2E8F0] text-[11px] font-medium text-[#334155]"
                            >
                              {kw}
                            </span>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Structured Sections */}
                    <div className="space-y-6">
                      {activeDoc.sections.map((sec, idx) => (
                        <section key={`${sec.heading}-${idx}`} className="pro-doc-print-section space-y-2.5">
                          {editMode ? (
                            <input
                              type="text"
                              value={sec.heading}
                              onChange={(e) => updateSectionField(idx, 'heading', e.target.value)}
                              className="w-full text-base font-bold px-2.5 py-1 rounded-lg border border-[#CBD5E1]"
                            />
                          ) : (
                            <h2 className="text-base font-bold text-[#0F172A] border-b border-[#E2E8F0] pb-1">
                              {sec.heading}
                            </h2>
                          )}
                          {editMode ? (
                            <textarea
                              rows={4}
                              value={sec.body}
                              onChange={(e) => updateSectionField(idx, 'body', e.target.value)}
                              className="w-full text-sm leading-relaxed p-2.5 rounded-lg border border-[#CBD5E1]"
                            />
                          ) : (
                            sec.body && (
                              <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-line">
                                {sec.body}
                              </p>
                            )
                          )}
                          {sec.bullets.length > 0 && (
                            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#334155]">
                              {sec.bullets.map((b, bIdx) => (
                                <li key={bIdx} className="leading-relaxed">
                                  {b}
                                </li>
                              ))}
                            </ul>
                          )}
                          {sec.table && sec.table.headers.length > 0 && (
                            <div className="overflow-x-auto pt-1">
                              <table className="w-full text-xs border-collapse border border-[#CBD5E1]">
                                <thead className="bg-[#0F172A] text-white">
                                  <tr>
                                    {sec.table.headers.map((h, hIdx) => (
                                      <th
                                        key={hIdx}
                                        className="py-2 px-3 text-left font-semibold border border-[#334155]"
                                      >
                                        {h}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {sec.table.rows.map((row, rIdx) => (
                                    <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-[#F8FAFC]' : 'bg-white'}>
                                      {sec.table!.headers.map((_, cIdx) => (
                                        <td
                                          key={cIdx}
                                          className="py-2 px-3 text-[#334155] border border-[#E2E8F0] align-top"
                                        >
                                          {row[cIdx] ?? ''}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </section>
                      ))}
                    </div>

                    {/* Recommendations */}
                    {activeDoc.recommendations.length > 0 && (
                      <section className="pro-doc-print-section rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                          Expert Recommendations &amp; Upgrade Tips
                        </h3>
                        <ul className="list-disc pl-5 space-y-1 text-xs text-[#334155]">
                          {activeDoc.recommendations.map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {/* Next Steps */}
                    {activeDoc.nextSteps.length > 0 && (
                      <section className="pro-doc-print-section space-y-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                          Action Checklist
                        </h3>
                        <ul className="space-y-1.5 text-xs text-[#334155]">
                          {activeDoc.nextSteps.map((s, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="inline-block w-3.5 h-3.5 mt-0.5 rounded border border-[#94A3B8] shrink-0" />
                              <span>{s}</span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {includeBrandFooter && (
                      <footer className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#64748B]">
                        <span>Prepared with RuffNeck Entertainment App</span>
                        <span>https://ruffneck-entertainment.vercel.app</span>
                      </footer>
                    )}
                  </article>
                </>
              )}
            </div>
          </div>
        </>
      ) : (
        /* SAVED LIBRARY VIEW */
        <div className="surface-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Saved Documents Library ({filteredLibrary.length})
            </h3>
            <select
              value={libFilter}
              onChange={(e) => setLibFilter(e.target.value as 'all' | ProDocStudioId)}
              className="px-3 py-1.5 text-xs rounded-lg border border-[#CBD5E1] bg-white"
            >
              <option value="all">All 12 Studios</option>
              {PRO_DOC_STUDIOS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortTitle}
                </option>
              ))}
            </select>
          </div>

          {filteredLibrary.length === 0 ? (
            <div className="text-center py-12 text-sm text-[#64748B]">
              No saved documents yet. Generate your first CV, LinkedIn audit, or Business Plan and
              click Save.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredLibrary.map((docRec) => {
                const meta = PRO_DOC_STUDIO_BY_ID[docRec.studioId as ProDocStudioId];
                return (
                  <div
                    key={docRec.id}
                    className="rounded-xl border border-[#E4E8F0] bg-white p-4 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold ${meta?.softBg || 'bg-[#F1F5F9]'} ${meta?.textHex || 'text-[#334155]'}`}
                        >
                          {meta?.shortTitle || docRec.studioId}
                        </span>
                        <span className="text-[11px] font-bold text-[#1D4ED8] tabular-nums">
                          {docRec.scoreValue}/100
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-[#0F172A] line-clamp-2">
                        {docRec.title}
                      </h4>
                      <p className="text-xs text-[#64748B] line-clamp-1">{docRec.subtitle}</p>
                      <div className="text-[11px] text-[#94A3B8]">
                        {docRec.createdAt ? formatDateTime(docRec.createdAt) : 'Saved'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-[#F1F5F9]">
                      <button
                        type="button"
                        onClick={() => openSavedDoc(docRec)}
                        className="flex-1 py-1.5 px-3 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-xs font-semibold cursor-pointer"
                      >
                        Open &amp; Export
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteDocument(docRec.id)}
                        title="Delete Document"
                        className="p-1.5 rounded-lg bg-[#FEE2E2] text-[#991B1B] hover:bg-[#FECACA] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeDoc && (
        <CustomerDispatchModal
          isOpen={dispatchOpen}
          onClose={() => setDispatchOpen(false)}
          defaultTitle={`${studio.shortTitle}: ${activeDoc.title}`}
          defaultBody={formatProDocMarkdown(activeDoc, {
            studioTitle: studio.title,
            templateLabel: studio.templates.find((t) => t.id === templateId)?.label,
            brandFooter: includeBrandFooter,
          })}
          defaultAmountNgn={studioId === 'business_plan' || studioId === 'pitch_deck' || studioId === 'grant_proposal' ? 45000 : studioId === 'linkedin_az' ? 20000 : 15000}
          hintNote="Tip: Export PDF or Word (.docx) first if you want to attach the formatted file, or send the complete text + Paystack payment link directly to the customer's Email or WhatsApp inbox."
        />
      )}
    </div>
  );
}
