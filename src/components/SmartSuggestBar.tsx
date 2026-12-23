import { apiFetch } from '../apiClient';
import { useState } from 'react';
import { Loader2, Sparkles, X } from 'lucide-react';
import {
  RUFFNECK_BRAND,
  RUFFNECK_ECOSYSTEM_PLATFORMS,
  RUFFNECK_SERVICE_CATALOG,
  type RuffNeckServiceItem,
} from '../brand';

export type SuggestStudio =
  | 'social'
  | 'prospector'
  | 'growth'
  | 'ebook'
  | 'word'
  | 'ppt'
  | 'speech'
  | 'video'
  | 'excel';

export interface AiPresetSuggestion {
  label: string;
  value: string;
  secondary: string;
  audience: string;
}

interface SmartSuggestBarProps {
  studio: SuggestStudio;
  brandName?: string;
  title?: string;
  activeServiceName?: string;
  defaultKeyword?: string;
  onPickService: (service: RuffNeckServiceItem) => void;
  onPickSuggestion: (suggestion: AiPresetSuggestion) => void;
}

export function SmartSuggestBar({
  studio,
  brandName = RUFFNECK_BRAND.brandName,
  title = 'One-click ecosystem & service suggestions',
  activeServiceName,
  defaultKeyword = '',
  onPickService,
  onPickSuggestion,
}: SmartSuggestBarProps) {
  const [group, setGroup] = useState<'services' | 'platforms'>('platforms');
  const [seed, setSeed] = useState(defaultKeyword);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<AiPresetSuggestion[]>([]);
  const [showAll, setShowAll] = useState(false);

  const list =
    group === 'platforms' ? RUFFNECK_ECOSYSTEM_PLATFORMS : RUFFNECK_SERVICE_CATALOG;
  const visibleItems = showAll ? list : list.slice(0, 8);

  const handleFetchSuggestions = async () => {
    const kw = (seed || activeServiceName || 'RuffNeck Entertainment Ecosystem').trim();
    if (!kw) return;
    setLoading(true);
    setError(null);
    try {
      const resp = await apiFetch('/api/ai/suggest-presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword: kw, studio, brandName }),
      });
      const data = (await resp.json()) as {
        suggestions?: AiPresetSuggestion[];
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not generate suggestions.');
      }
      setSuggestions(data.suggestions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch AI suggestions.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#F8FAFC] border border-[#E4E8F0] rounded-xl p-3.5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <p className="text-xs font-semibold text-[#0F172A]">{title}</p>
          <div className="inline-flex items-center gap-0.5 p-0.5 bg-[#E6EBF3] rounded-lg text-[11px]">
            <button
              type="button"
              onClick={() => {
                setGroup('platforms');
                setShowAll(false);
              }}
              className={`px-2.5 py-0.5 rounded-md font-semibold cursor-pointer transition-all ${
                group === 'platforms' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
              }`}
            >
              Platforms (8)
            </button>
            <button
              type="button"
              onClick={() => {
                setGroup('services');
                setShowAll(false);
              }}
              className={`px-2.5 py-0.5 rounded-md font-semibold cursor-pointer transition-all ${
                group === 'services' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
              }`}
            >
              Services ({RUFFNECK_SERVICE_CATALOG.length})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            type="text"
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleFetchSuggestions();
              }
            }}
            placeholder="Keyword (e.g. Data Science, BI, CV)"
            className="w-44 sm:w-56 px-3 py-1.5 text-xs bg-white border border-[#E4E8F0] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleFetchSuggestions()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B1220] hover:bg-[#1E293B] disabled:opacity-60 rounded-lg whitespace-nowrap cursor-pointer transition-colors"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{loading ? 'Thinking...' : 'AI Suggest'}</span>
          </button>
        </div>
      </div>

      {/* Clickable Platforms or Services */}
      <div className="flex flex-wrap items-center gap-1.5">
        {visibleItems.map((item) => {
          const isActive = activeServiceName === item.name;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSeed(item.name);
                onPickService(item);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                  : 'bg-white border-[#E4E8F0] text-[#374151] hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
              }`}
            >
              {item.name}
            </button>
          );
        })}
        {list.length > 8 && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="px-2 py-1 text-[11px] font-medium text-[#1D4ED8] hover:underline cursor-pointer whitespace-nowrap"
          >
            {showAll ? 'Show less' : `+${list.length - 8} more`}
          </button>
        )}
      </div>

      {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

      {suggestions.length > 0 && (
        <div className="pt-2 border-t border-[#E4E8F0] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#475569]">
              Click any AI suggestion to fill the form:
            </span>
            <button
              type="button"
              onClick={() => setSuggestions([])}
              className="text-[#64748B] hover:text-[#0F172A] p-0.5 cursor-pointer"
              aria-label="Clear AI suggestions"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {suggestions.map((item, idx) => (
              <button
                key={`${item.label}-${idx}`}
                type="button"
                onClick={() => onPickSuggestion(item)}
                className="text-left bg-white border border-[#E4E8F0] hover:border-[#1D4ED8] rounded p-2.5 transition-colors cursor-pointer group"
              >
                <p className="text-xs font-semibold text-[#0F172A] group-hover:text-[#1D4ED8] truncate">
                  {item.label}
                </p>
                <p className="mt-0.5 text-[11px] text-[#475569] line-clamp-2">{item.value}</p>
                {item.secondary && (
                  <p className="mt-1 text-[10px] text-[#64748B] truncate">{item.secondary}</p>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
