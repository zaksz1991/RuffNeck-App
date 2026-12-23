import { useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Calendar,
  FileSpreadsheet,
  Gamepad2,
  GraduationCap,
  Layers,
  Megaphone,
  Play,
  Search,
} from 'lucide-react';
import {
  RUFFNECK_ECOSYSTEM_PLATFORMS,
  RUFFNECK_SERVICE_CATALOG,
  type RuffNeckServiceItem,
  type ServiceCategory,
} from '../brand';
import type { WorkspaceTab } from '../types';

interface ServicesShowcaseProps {
  onLaunchService: (service: RuffNeckServiceItem, targetTab: WorkspaceTab) => void;
  onOpenPlatform?: (platformId: string) => void;
}

type GroupMode = 'platforms' | 'services';

const PLATFORM_CATS: Array<'All' | ServiceCategory> = [
  'All',
  'Business & Commerce',
  'Learning & Development',
  'Gaming & Simulation',
];

const SERVICE_CATS: Array<'All' | ServiceCategory> = [
  'All',
  'Career',
  'AI & Media',
  'Growth',
  'Digital',
  'Operations',
];

function getItemIcon(item: RuffNeckServiceItem) {
  if (item.category === 'Learning & Development') return GraduationCap;
  if (item.category === 'Gaming & Simulation') return Gamepad2;
  if (item.kind === 'platform') return Briefcase;
  return Layers;
}

function getIconTint(item: RuffNeckServiceItem): string {
  if (item.category === 'Learning & Development') return 'bg-emerald-50 text-emerald-700';
  if (item.category === 'Gaming & Simulation') return 'bg-indigo-50 text-indigo-700';
  if (item.kind === 'platform') return 'bg-sky-50 text-sky-700';
  return 'bg-blue-50 text-blue-700';
}

export function ServicesShowcase({
  onLaunchService,
  onOpenPlatform,
}: ServicesShowcaseProps) {
  const [group, setGroup] = useState<GroupMode>('platforms');
  const [category, setCategory] = useState<'All' | ServiceCategory>('All');

  const sourceList =
    group === 'platforms' ? RUFFNECK_ECOSYSTEM_PLATFORMS : RUFFNECK_SERVICE_CATALOG;
  const categories = group === 'platforms' ? PLATFORM_CATS : SERVICE_CATS;

  const filtered =
    category === 'All' ? sourceList : sourceList.filter((s) => s.category === category);

  return (
    <section className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-[#E6EBF3] rounded-xl w-fit">
          <button
            type="button"
            onClick={() => {
              setGroup('platforms');
              setCategory('All');
            }}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-all whitespace-nowrap ${
              group === 'platforms'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Ecosystem Platforms ({RUFFNECK_ECOSYSTEM_PLATFORMS.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setGroup('services');
              setCategory('All');
            }}
            className={`px-4 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-all whitespace-nowrap ${
              group === 'services'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Agency Services ({RUFFNECK_SERVICE_CATALOG.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1 text-xs font-medium rounded-lg border cursor-pointer transition-all whitespace-nowrap ${
                  active
                    ? 'bg-[#0B1220] border-[#0B1220] text-white'
                    : 'bg-white border-[#E4E8F0] text-[#475569] hover:border-[#BFDBFE] hover:text-[#0F172A]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((item) => {
          const Icon = getItemIcon(item);
          return (
            <article
              key={item.id}
              className="surface-card-interactive p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${getIconTint(item)}`}
                    >
                      <Icon className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-semibold text-[#0F172A]">{item.name}</h3>
                        {item.liveUrl && (
                          <a
                            href={item.liveUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                          >
                            <span>New tab</span>
                            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                      <p className="text-xs font-medium text-[#64748B] mt-0.5">{item.shortTagline}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#64748B] shrink-0 text-right pt-0.5">
                    {item.category === 'Business & Commerce'
                      ? 'Commerce'
                      : item.category === 'Learning & Development'
                        ? 'EdTech'
                        : item.category === 'Gaming & Simulation'
                          ? '3D Sim'
                          : item.category}
                  </span>
                </div>

                <p className="text-xs text-[#475569] leading-relaxed">{item.description}</p>

                <ul className="space-y-1.5 pt-0.5">
                  {item.deliverables.map((d) => (
                    <li key={d} className="text-xs text-[#334155] flex items-start gap-2">
                      <span className="mt-1.5 w-1 h-1 rounded-full bg-[#1D4ED8] shrink-0" />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-3.5 border-t border-[#EEF2F7] flex flex-wrap items-center gap-1.5">
                {item.kind === 'platform' && onOpenPlatform && (
                  <button
                    type="button"
                    onClick={() => onOpenPlatform(item.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg btn-primary-modern cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                    <span>Open in App</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onLaunchService(item, 'social')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-lg cursor-pointer whitespace-nowrap ${
                    item.kind === 'platform'
                      ? 'text-[#0F172A] bg-[#F8FAFC] hover:bg-[#EEF2F7] border border-[#E4E8F0]'
                      : 'btn-primary-modern font-semibold'
                  }`}
                >
                  <Calendar className="w-3 h-3" aria-hidden="true" />
                  <span>Post + Video</span>
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchService(item, 'prospector')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] bg-[#F8FAFC] hover:bg-[#EEF2F7] border border-[#E4E8F0] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Search className="w-3 h-3" aria-hidden="true" />
                  <span>{item.kind === 'platform' ? 'Find Users' : 'Find Buyers'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchService(item, 'growth')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] bg-[#F8FAFC] hover:bg-[#EEF2F7] border border-[#E4E8F0] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Megaphone className="w-3 h-3" aria-hidden="true" />
                  <span>Ads &amp; SEO</span>
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchService(item, 'office')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] bg-[#F8FAFC] hover:bg-[#EEF2F7] border border-[#E4E8F0] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <FileSpreadsheet className="w-3 h-3" aria-hidden="true" />
                  <span>Deck / Doc</span>
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchService(item, 'ebooks')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#0F172A] bg-[#F8FAFC] hover:bg-[#EEF2F7] border border-[#E4E8F0] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-3 h-3" aria-hidden="true" />
                  <span>eBook</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
