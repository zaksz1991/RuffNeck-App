import { apiFetch } from '../apiClient';
import { useEffect, useState } from 'react';
import {
  BookOpen,
  Wand2,
  Loader2,
  Printer,
  Download,
  Trash2,
  Copy,
  Check,
  AlertCircle,
} from 'lucide-react';
import { collection, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, toDateSafe } from '../firebase';
import { FLYER_THEMES, RUFFNECK_BRAND, type RuffNeckServiceItem } from '../brand';
import type { Ebook, EbookChapter, FlyerTheme, UserProfile } from '../types';
import { clampStr } from '../utils';
import { FlyerCanvas } from './FlyerCanvas';
import { SmartSuggestBar } from './SmartSuggestBar';

interface EbookStudioViewProps {
  uid: string;
  ebooks: Ebook[];
  profile: UserProfile | null;
  initialService?: { service: RuffNeckServiceItem; nonce: number } | null;
  onCreateEbook: (
    data: Omit<Ebook, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    outline: Array<{ chapterNumber: number; title: string; summary: string }>,
  ) => Promise<string>;
  onUpdateEbook: (id: string, patch: Partial<Ebook>) => Promise<void>;
  onDeleteEbook: (id: string) => Promise<void>;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function markdownToPrintHtml(md: string): string {
  const lines = md.split('\n');
  const out: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
  };

  const inlineFormat = (txt: string) =>
    escapeHtml(txt)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      closeList();
      continue;
    }
    if (line.startsWith('### ')) {
      closeList();
      out.push(`<h3>${inlineFormat(line.slice(4))}</h3>`);
    } else if (line.startsWith('## ')) {
      closeList();
      out.push(`<h2>${inlineFormat(line.slice(3))}</h2>`);
    } else if (line.startsWith('# ')) {
      closeList();
      out.push(`<h2>${inlineFormat(line.slice(2))}</h2>`);
    } else if (/^[-*]\s+/.test(line) || /^\[\s?[xX]?\s?\]\s+/.test(line)) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${inlineFormat(line.replace(/^[-*]\s+/, '').replace(/^\[[ xX]?\]\s*/, '☐ '))}</li>`);
    } else if (/^\d+\.\s+/.test(line)) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      out.push(`<li>${inlineFormat(line)}</li>`);
    } else {
      closeList();
      out.push(`<p>${inlineFormat(line)}</p>`);
    }
  }
  closeList();
  return out.join('\n');
}

export function EbookStudioView({
  uid,
  ebooks,
  profile,
  initialService,
  onCreateEbook,
  onUpdateEbook,
  onDeleteEbook,
}: EbookStudioViewProps) {
  const [topic, setTopic] = useState('The Practical CV & Interview Playbook for Nigerian Professionals');
  const [audience, setAudience] = useState('University graduates, job seekers, and mid-career professionals');
  const [priceLabel, setPriceLabel] = useState('₦5,000');
  const [chapterCount, setChapterCount] = useState(5);
  const [coverTheme, setCoverTheme] = useState<FlyerTheme>('ruffneck_navy');

  useEffect(() => {
    if (!initialService) return;
    setTopic(initialService.service.ebookTopic);
    setAudience(initialService.service.idealAudience);
    setCoverTheme(initialService.service.recommendedTheme);
  }, [initialService?.nonce]);

  const [selectedBookId, setSelectedBookId] = useState<string | null>(ebooks[0]?.id || null);
  const [chapters, setChapters] = useState<EbookChapter[]>([]);
  const [activeChapterNum, setActiveChapterNum] = useState<number>(1);
  const [viewMode, setViewMode] = useState<'write' | 'cover' | 'sales'>('write');

  const [creating, setCreating] = useState(false);
  const [writingChapter, setWritingChapter] = useState<number | null>(null);
  const [autoWritingAll, setAutoWritingAll] = useState(false);
  const [generatingSales, setGeneratingSales] = useState(false);
  const [copiedSales, setCopiedSales] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedBook = ebooks.find((b) => b.id === selectedBookId) || ebooks[0] || null;
  const activeChapter = chapters.find((c) => c.chapterNumber === activeChapterNum) || chapters[0] || null;

  useEffect(() => {
    if (!selectedBook) {
      setChapters([]);
      return;
    }
    const loadChapters = async () => {
      try {
        const q = query(
          collection(db, 'ebooks', selectedBook.id, 'chapters'),
          where('ownerId', '==', uid),
          limit(12),
        );
        const snap = await getDocs(q);
        const list: EbookChapter[] = snap.docs
          .map((d) => {
            const x = d.data();
            return {
              id: d.id,
              ownerId: String(x.ownerId),
              chapterNumber: Number(x.chapterNumber),
              title: String(x.title || ''),
              summary: String(x.summary || ''),
              content: String(x.content || ''),
              updatedAt: toDateSafe(x.updatedAt),
            };
          })
          .sort((a, b) => a.chapterNumber - b.chapterNumber);
        setChapters(list);
        if (list.length > 0 && !list.some((c) => c.chapterNumber === activeChapterNum)) {
          setActiveChapterNum(list[0].chapterNumber);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `ebooks/${selectedBook.id}/chapters`);
      }
    };
    void loadChapters();
  }, [selectedBook?.id, uid]);

  const handleGenerateOutline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await apiFetch('/api/ai/ebook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'outline',
          topic: topic.trim(),
          audience: audience.trim(),
          author: profile?.senderName || RUFFNECK_BRAND.founderName,
          brandName: profile?.companyName || RUFFNECK_BRAND.brandName,
          priceLabel: priceLabel.trim(),
          chapterCount,
        }),
      });
      const data = (await res.json()) as {
        title?: string;
        subtitle?: string;
        description?: string;
        chapters?: Array<{ chapterNumber: number; title: string; summary: string }>;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Could not generate book outline.');
      const outline = (data.chapters || []).slice(0, 12);
      if (outline.length === 0) throw new Error('No chapters generated. Please retry.');
      const id = await onCreateEbook(
        {
          title: clampStr(data.title || topic, 180),
          subtitle: clampStr(data.subtitle || '', 260),
          author: clampStr(profile?.senderName || RUFFNECK_BRAND.founderName, 140),
          brandName: clampStr(profile?.companyName || RUFFNECK_BRAND.brandName, 140),
          audience: clampStr(audience, 260),
          priceLabel: clampStr(priceLabel, 60),
          description: clampStr(data.description || '', 2000),
          salesCopy: '',
          coverTheme,
          chapterCount: outline.length,
          status: 'outline',
        },
        outline,
      );
      setSelectedBookId(id);
      setActiveChapterNum(1);
      setViewMode('write');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create eBook.');
    } finally {
      setCreating(false);
    }
  };

  const writeSingleChapter = async (book: Ebook, ch: EbookChapter): Promise<string> => {
    setWritingChapter(ch.chapterNumber);
    const res = await apiFetch('/api/ai/ebook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'chapter',
        bookTitle: book.title,
        bookSubtitle: book.subtitle,
        audience: book.audience,
        chapterNumber: ch.chapterNumber,
        chapterTitle: ch.title,
        chapterSummary: ch.summary,
        allChapterTitles: chapters.map((c) => c.title),
        brandName: book.brandName || RUFFNECK_BRAND.brandName,
      }),
    });
    const data = (await res.json()) as { content?: string; error?: string };
    if (!res.ok) throw new Error(data.error || `Failed to write Chapter ${ch.chapterNumber}`);
    const content = clampStr(data.content || '', 15500);
    await updateDoc(doc(db, 'ebooks', book.id, 'chapters', ch.id), {
      content,
      updatedAt: serverTimestamp(),
    });
    setChapters((prev) =>
      prev.map((item) => (item.id === ch.id ? { ...item, content } : item)),
    );
    setWritingChapter(null);
    return content;
  };

  const handleAutoWriteAll = async () => {
    if (!selectedBook || chapters.length === 0) return;
    setAutoWritingAll(true);
    setError(null);
    try {
      await onUpdateEbook(selectedBook.id, { status: 'writing' });
      for (const ch of chapters) {
        if (ch.content.trim().length < 150) {
          setActiveChapterNum(ch.chapterNumber);
          await writeSingleChapter(selectedBook, ch);
        }
      }
      await onUpdateEbook(selectedBook.id, { status: 'complete' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto-write interrupted.');
    } finally {
      setWritingChapter(null);
      setAutoWritingAll(false);
    }
  };

  const handleSaveChapterEdit = async (ch: EbookChapter, content: string) => {
    if (!selectedBook) return;
    const clamped = clampStr(content, 15500);
    try {
      const ref = doc(db, 'ebooks', selectedBook.id, 'chapters', ch.id);
      await setDoc(
        ref,
        {
          ownerId: uid,
          chapterNumber: ch.chapterNumber,
          title: ch.title,
          summary: ch.summary,
          content: clamped,
          updatedAt: serverTimestamp(),
        },
        { merge: false },
      );
      setChapters((prev) =>
        prev.map((item) => (item.id === ch.id ? { ...item, content: clamped } : item)),
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `ebooks/${selectedBook.id}/chapters/${ch.id}`);
    }
  };

  const handleGenerateSalesCopy = async () => {
    if (!selectedBook) return;
    setGeneratingSales(true);
    setError(null);
    try {
      const res = await apiFetch('/api/ai/ebook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'sales',
          bookTitle: selectedBook.title,
          bookSubtitle: selectedBook.subtitle,
          audience: selectedBook.audience,
          priceLabel: selectedBook.priceLabel,
          brandName: selectedBook.brandName || RUFFNECK_BRAND.brandName,
          chapterTitles: chapters.map((c) => c.title),
          ctaContact: `${profile?.whatsappNumber || RUFFNECK_BRAND.whatsappDisplay} · ${profile?.websiteUrl || RUFFNECK_BRAND.websiteUrl}`,
        }),
      });
      const data = (await res.json()) as { salesCopy?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Sales copy generation failed.');
      await onUpdateEbook(selectedBook.id, { salesCopy: clampStr(data.salesCopy || '', 3900) });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate sales copy.');
    } finally {
      setGeneratingSales(false);
    }
  };

  const handleExportMarkdown = () => {
    if (!selectedBook) return;
    const parts = [
      `# ${selectedBook.title}`,
      selectedBook.subtitle ? `### ${selectedBook.subtitle}` : '',
      `**By ${selectedBook.author} · ${selectedBook.brandName || RUFFNECK_BRAND.brandName}**`,
      '',
      selectedBook.description,
      '\n---\n',
      '## Table of Contents',
      ...chapters.map((c) => `${c.chapterNumber}. ${c.title}`),
      '\n---\n',
      ...chapters.map(
        (c) => `## Chapter ${c.chapterNumber}: ${c.title}\n\n${c.content || '[Draft pending]'}\n`,
      ),
      '---\n',
      `Published by ${selectedBook.brandName || RUFFNECK_BRAND.brandName} · ${profile?.websiteUrl || RUFFNECK_BRAND.websiteUrl} · WhatsApp: ${profile?.whatsappNumber || RUFFNECK_BRAND.whatsappDisplay}`,
    ];
    const blob = new Blob([parts.filter(Boolean).join('\n\n')], {
      type: 'text/markdown;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedBook.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Commercial Print-Ready PDF via hidden iframe (avoids popup blockers)
  const handlePrintCommercialPdf = () => {
    if (!selectedBook) return;
    const palette = FLYER_THEMES[selectedBook.coverTheme] || FLYER_THEMES.ruffneck_navy;
    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(selectedBook.title)}</title>
<style>
  @page { size: A4; margin: 22mm 20mm; }
  body { font-family: "Georgia", serif; color: #111827; line-height: 1.65; margin: 0; }
  .cover {
    background: ${palette.bg}; color: ${palette.ink};
    min-height: 92vh; padding: 64px 56px; display: flex; flex-direction: column;
    justify-content: space-between; page-break-after: always; box-sizing: border-box;
  }
  .cover-brand { font-family: system-ui, sans-serif; font-size: 13px; letter-spacing: 0.14em; text-transform: uppercase; color: ${palette.accent}; font-weight: 700; }
  .cover h1 { font-family: system-ui, sans-serif; font-size: 42px; line-height: 1.12; margin: 24px 0 18px; }
  .cover-sub { font-family: system-ui, sans-serif; font-size: 19px; color: ${palette.inkMuted}; max-width: 520px; }
  .cover-bar { width: 96px; height: 4px; background: ${palette.accent}; margin: 26px 0; }
  .cover-foot { font-family: system-ui, sans-serif; border-top: 1px solid ${palette.border}; padding-top: 20px; font-size: 15px; }
  .toc { page-break-after: always; padding-top: 40px; }
  .toc h2 { font-family: system-ui, sans-serif; font-size: 24px; border-bottom: 2px solid #111827; padding-bottom: 8px; }
  .toc-item { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #E5E7EB; font-family: system-ui, sans-serif; font-size: 14px; }
  .chapter { page-break-before: always; }
  .ch-kicker { font-family: system-ui, sans-serif; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #1D4ED8; font-weight: 700; }
  .chapter h1 { font-family: system-ui, sans-serif; font-size: 28px; margin: 6px 0 18px; line-height: 1.2; }
  .chapter h2 { font-family: system-ui, sans-serif; font-size: 18px; margin-top: 24px; }
  .chapter h3 { font-family: system-ui, sans-serif; font-size: 15px; margin-top: 20px; background: #F8F9FB; padding: 8px 12px; border: 1px solid #E2E6EC; }
  .chapter p { font-size: 12pt; margin: 12px 0; text-align: justify; }
  .chapter ul { padding-left: 22px; margin: 10px 0; }
  .chapter li { font-size: 11.5pt; margin: 6px 0; }
  .back { page-break-before: always; padding-top: 120px; text-align: center; font-family: system-ui, sans-serif; }
</style>
</head>
<body>
  <section class="cover">
    <div class="cover-brand">${escapeHtml(selectedBook.brandName || RUFFNECK_BRAND.brandName)}</div>
    <div>
      <h1>${escapeHtml(selectedBook.title)}</h1>
      <div class="cover-bar"></div>
      <div class="cover-sub">${escapeHtml(selectedBook.subtitle || '')}</div>
    </div>
    <div class="cover-foot">
      <strong>${escapeHtml(selectedBook.author)}</strong><br/>
      <span style="color:${palette.inkMuted};font-size:13px;">${escapeHtml(profile?.websiteUrl || RUFFNECK_BRAND.websiteDisplay)}</span>
    </div>
  </section>

  <section class="toc">
    <h2>Table of Contents</h2>
    <p style="font-size:12pt;color:#475569;margin-bottom:28px;">${escapeHtml(selectedBook.description || '')}</p>
    ${chapters.map((c) => `<div class="toc-item"><span><strong>Chapter ${c.chapterNumber}.</strong> ${escapeHtml(c.title)}</span><span>${escapeHtml(c.summary.slice(0, 48))}</span></div>`).join('')}
    <p style="margin-top:60px;font-size:10pt;color:#64748B;font-family:system-ui,sans-serif;">
      © ${new Date().getFullYear()} ${escapeHtml(selectedBook.brandName || RUFFNECK_BRAND.brandName)}. All rights reserved. Commercial digital edition.
    </p>
  </section>

  ${chapters
    .map(
      (c) => `
    <section class="chapter">
      <div class="ch-kicker">Chapter ${c.chapterNumber}</div>
      <h1>${escapeHtml(c.title)}</h1>
      ${markdownToPrintHtml(c.content || '_Chapter content pending._')}
    </section>`,
    )
    .join('')}

  <section class="back">
    <h2>Ready to put this playbook into action?</h2>
    <p style="color:#525866;max-width:460px;margin:14px auto 28px;font-size:14px;">
      Reach out to ${escapeHtml(selectedBook.brandName || RUFFNECK_BRAND.brandName)} for hands-on CV upgrades, practical AI training, websites, branding, and business automation.
    </p>
    <p style="font-size:14px;font-weight:600;">WhatsApp: ${escapeHtml(profile?.whatsappNumber || RUFFNECK_BRAND.whatsappDisplay)}</p>
    <p style="font-size:13px;color:#1D4ED8;">${escapeHtml(profile?.websiteUrl || RUFFNECK_BRAND.websiteUrl)}</p>
  </section>
</body>
</html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const docObj = iframe.contentWindow?.document;
    if (!docObj) return;
    docObj.open();
    docObj.write(html);
    docObj.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => document.body.removeChild(iframe), 1000);
    }, 350);
  };

  const completedCount = chapters.filter((c) => c.content.trim().length > 100).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">eBook Studio</h1>
        <p className="mt-1 text-sm text-[#475569]">
          Automate commercial-grade digital books from outline to written chapters, high-res cover PNG, store sales copy, and print-ready PDF.
        </p>
      </div>

      {/* New eBook Generator */}
      <form
        onSubmit={handleGenerateOutline}
        className="surface-card p-5 space-y-4"
      >
        <SmartSuggestBar
          studio="ebook"
          brandName={profile?.companyName || RUFFNECK_BRAND.brandName}
          title="Pick a commercial eBook concept from RuffNeck services or AI"
          onPickService={(svc) => {
            setTopic(svc.ebookTopic);
            setAudience(svc.idealAudience);
            setCoverTheme(svc.recommendedTheme);
          }}
          onPickSuggestion={(sug) => {
            setTopic(sug.value);
            if (sug.audience) setAudience(sug.audience);
            if (sug.secondary && (sug.secondary.includes('₦') || sug.secondary.includes('$'))) {
              setPriceLabel(sug.secondary.slice(0, 24));
            }
          }}
        />
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <label className="block md:col-span-5">
            <span className="text-xs font-medium text-[#475569]">eBook topic or working title *</span>
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
            />
          </label>
          <label className="block md:col-span-4">
            <span className="text-xs font-medium text-[#475569]">Target audience</span>
            <input
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
            />
          </label>
          <label className="block md:col-span-1">
            <span className="text-xs font-medium text-[#475569]">Price</span>
            <input
              type="text"
              value={priceLabel}
              onChange={(e) => setPriceLabel(e.target.value)}
              className="mt-1 w-full px-2.5 py-2 text-sm border border-[#E4E8F0] rounded-md font-mono"
            />
          </label>
          <label className="block md:col-span-2">
            <span className="text-xs font-medium text-[#475569]">Chapters</span>
            <select
              value={chapterCount}
              onChange={(e) => setChapterCount(Number(e.target.value))}
              className="mt-1 w-full px-2.5 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white font-mono"
            >
              <option value={4}>4 chapters</option>
              <option value={5}>5 chapters</option>
              <option value={6}>6 chapters</option>
              <option value={7}>7 chapters</option>
            </select>
          </label>
        </div>

        <div className="pt-2 border-t border-[#E4E8F0] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#475569]">
            <span>Cover style</span>
            <select
              value={coverTheme}
              onChange={(e) => setCoverTheme(e.target.value as FlyerTheme)}
              className="px-2.5 py-1.5 border border-[#E4E8F0] rounded bg-white text-xs"
            >
              {Object.values(FLYER_THEMES).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm btn-primary-modern font-semibold disabled:opacity-60 rounded-xl cursor-pointer"
          >
            {creating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Planning eBook...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-4 h-4" />
                <span>Generate eBook outline</span>
              </>
            )}
          </button>
        </div>
      </form>

      {error && (
        <div role="alert" className="flex items-start gap-2 px-4 py-3 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {ebooks.length === 0 ? (
        <div className="surface-card px-6 py-14 text-center">
          <BookOpen className="w-6 h-6 text-[#94A3B8] mx-auto mb-3" strokeWidth={1.5} />
          <h2 className="text-sm font-semibold text-[#0F172A]">No digital products yet</h2>
          <p className="mt-1 text-sm text-[#475569] max-w-md mx-auto">
            Enter a book topic above to generate a complete commercial outline, auto-write every chapter, design a high-res cover, and export a print-ready PDF.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Book Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            {ebooks.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => setSelectedBookId(book.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  selectedBook?.id === book.id
                    ? 'bg-[#111827] text-white border-[#111827]'
                    : 'bg-white text-[#475569] border-[#E4E8F0] hover:text-[#0F172A]'
                }`}
              >
                {book.title}
              </button>
            ))}
          </div>

          {selectedBook && (
            <div className="surface-card overflow-hidden">
              {/* Toolbar */}
              <div className="px-5 py-4 border-b border-[#E4E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#FAFBFC]">
                <div>
                  <h2 className="text-base font-semibold text-[#0F172A]">{selectedBook.title}</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    {selectedBook.author} · {selectedBook.priceLabel} ·{' '}
                    <span className="font-mono tabular-nums">
                      {completedCount}/{chapters.length}
                    </span>{' '}
                    chapters written
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={autoWritingAll || chapters.length === 0}
                    onClick={handleAutoWriteAll}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs btn-primary-modern font-semibold disabled:opacity-60 rounded-xl cursor-pointer"
                  >
                    {autoWritingAll ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="w-3.5 h-3.5" />
                    )}
                    <span>{autoWritingAll ? 'Writing chapters...' : 'Auto-write all chapters'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintCommercialPdf}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] rounded-md cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Export PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportMarkdown}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#E4E8F0] rounded-md cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Markdown</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteEbook(selectedBook.id);
                      setSelectedBookId(null);
                    }}
                    className="p-1.5 text-[#B91C1C] hover:bg-[#FEF2F2] rounded cursor-pointer"
                    aria-label="Delete eBook"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Sub-tabs */}
              <div className="px-5 pt-3 border-b border-[#E4E8F0] flex items-center gap-6 text-xs font-medium">
                {(
                  [
                    ['write', 'Chapters & manuscript'],
                    ['cover', 'Commercial cover'],
                    ['sales', 'Store sales copy'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setViewMode(id)}
                    className={`pb-2.5 border-b-2 transition-colors cursor-pointer ${
                      viewMode === id
                        ? 'border-[#1D4ED8] text-[#1D4ED8]'
                        : 'border-transparent text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Mode: Write Chapters */}
              {viewMode === 'write' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#EEF2F7]">
                  <div className="lg:col-span-4 divide-y divide-[#EEF2F7]">
                    {chapters.map((ch) => {
                      const isWritten = ch.content.trim().length > 100;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => setActiveChapterNum(ch.chapterNumber)}
                          className={`w-full text-left p-4 transition-colors cursor-pointer ${
                            activeChapter?.id === ch.id
                              ? 'bg-[#EFF6FF]/60'
                              : 'hover:bg-[#F8FAFC]'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono text-[#64748B]">Chapter {ch.chapterNumber}</span>
                            <span className={isWritten ? 'text-[#15803D] font-medium' : 'text-[#64748B]'}>
                              {writingChapter === ch.chapterNumber
                                ? 'Writing...'
                                : isWritten
                                  ? 'Ready'
                                  : 'Outline'}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-medium text-[#0F172A]">{ch.title}</p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="lg:col-span-8 p-5 space-y-4">
                    {activeChapter ? (
                      <>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-mono text-[#1D4ED8]">
                              Chapter {activeChapter.chapterNumber}
                            </p>
                            <h3 className="text-lg font-semibold text-[#0F172A]">
                              {activeChapter.title}
                            </h3>
                            <p className="text-xs text-[#475569] mt-0.5">{activeChapter.summary}</p>
                          </div>
                          <button
                            type="button"
                            disabled={writingChapter !== null}
                            onClick={() => writeSingleChapter(selectedBook, activeChapter)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-md cursor-pointer"
                          >
                            {writingChapter === activeChapter.chapterNumber ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Wand2 className="w-3.5 h-3.5" />
                            )}
                            <span>{activeChapter.content.trim() ? 'Rewrite chapter' : 'Write chapter'}</span>
                          </button>
                        </div>

                        <textarea
                          rows={16}
                          key={`ch-${activeChapter.id}-${activeChapter.content.length}`}
                          defaultValue={activeChapter.content}
                          onBlur={(e) => handleSaveChapterEdit(activeChapter, e.target.value)}
                          placeholder="Click Write chapter above (or Auto-write all chapters) to generate full commercial prose..."
                          className="w-full px-4 py-3 text-sm text-[#0F172A] border border-[#E4E8F0] rounded-md leading-relaxed font-sans resize-y"
                        />
                      </>
                    ) : (
                      <p className="text-sm text-[#475569]">Select a chapter from the left.</p>
                    )}
                  </div>
                </div>
              )}

              {/* Mode: Commercial Cover */}
              {viewMode === 'cover' && (
                <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
                  <div className="md:col-span-5 max-w-[360px]">
                    <FlyerCanvas
                      isBookCover
                      brandName={selectedBook.brandName || RUFFNECK_BRAND.brandName}
                      headline={selectedBook.title}
                      subheadline={selectedBook.subtitle}
                      author={selectedBook.author}
                      priceLabel={selectedBook.priceLabel}
                      points={[]}
                      cta=""
                      website={profile?.websiteUrl || RUFFNECK_BRAND.websiteDisplay}
                      theme={selectedBook.coverTheme}
                      aspect="portrait"
                      fileName={`${selectedBook.title}-cover`}
                    />
                  </div>
                  <div className="md:col-span-7 space-y-4">
                    <label className="block">
                      <span className="text-xs font-medium text-[#475569]">Book title</span>
                      <input
                        type="text"
                        defaultValue={selectedBook.title}
                        key={`bt-${selectedBook.id}`}
                        onBlur={(e) => onUpdateEbook(selectedBook.id, { title: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-[#475569]">Subtitle</span>
                      <input
                        type="text"
                        defaultValue={selectedBook.subtitle}
                        key={`bs-${selectedBook.id}`}
                        onBlur={(e) => onUpdateEbook(selectedBook.id, { subtitle: e.target.value })}
                        className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-4">
                      <label className="block">
                        <span className="text-xs font-medium text-[#475569]">Price label</span>
                        <input
                          type="text"
                          defaultValue={selectedBook.priceLabel}
                          key={`bp-${selectedBook.id}`}
                          onBlur={(e) => onUpdateEbook(selectedBook.id, { priceLabel: e.target.value })}
                          className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md font-mono"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-[#475569]">Cover theme</span>
                        <select
                          value={selectedBook.coverTheme}
                          onChange={(e) =>
                            onUpdateEbook(selectedBook.id, {
                              coverTheme: e.target.value as FlyerTheme,
                            })
                          }
                          className="mt-1 w-full px-3 py-2 text-sm border border-[#E4E8F0] rounded-md bg-white"
                        >
                          {Object.values(FLYER_THEMES).map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* Mode: Store Sales Copy */}
              {viewMode === 'sales' && (
                <div className="p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-[#475569]">
                      Ready-to-paste sales description for Selar, Paystack Store, Gumroad, or your RuffNeck digital store.
                    </p>
                    <div className="flex items-center gap-2">
                      {selectedBook.salesCopy && (
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(selectedBook.salesCopy);
                            setCopiedSales(true);
                            setTimeout(() => setCopiedSales(false), 2000);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] border border-[#E4E8F0] rounded-md cursor-pointer"
                        >
                          {copiedSales ? (
                            <Check className="w-3.5 h-3.5 text-[#15803D]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedSales ? 'Copied' : 'Copy copy'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={generatingSales}
                        onClick={handleGenerateSalesCopy}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] rounded-md cursor-pointer disabled:opacity-60"
                      >
                        {generatingSales ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Wand2 className="w-3.5 h-3.5" />
                        )}
                        <span>{selectedBook.salesCopy ? 'Regenerate sales page' : 'Generate sales page'}</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={14}
                    key={`sc-${selectedBook.id}-${selectedBook.salesCopy.length}`}
                    defaultValue={selectedBook.salesCopy}
                    onBlur={(e) => onUpdateEbook(selectedBook.id, { salesCopy: e.target.value })}
                    placeholder="Click Generate sales page above to write high-converting digital store copy..."
                    className="w-full px-4 py-3 text-sm text-[#0F172A] border border-[#E4E8F0] rounded-md leading-relaxed"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
