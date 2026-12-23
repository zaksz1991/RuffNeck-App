import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Download,
  Loader2,
  Save,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '../apiClient';
import type { BiReport } from '../types';
import { formatShortDate } from '../utils';

interface DeepAnalyticsResult {
  numericColumns: string[];
  correlations: {
    columns: string[];
    matrix: number[][];
    topPairs: Array<{ colA: string; colB: string; r: number; strength: string }>;
  };
  anomalies: Array<{
    rowIndex: number;
    column: string;
    value: number;
    zScore: number;
    direction: string;
    severity: string;
  }>;
  forecasts: Array<{
    column: string;
    slope: number;
    rSquared: number;
    trend: string;
    points: Array<{ period: string; actual?: number; forecast?: number; lower?: number; upper?: number }>;
  }>;
  insights: string[];
}

interface DeepAnalyticsPanelProps {
  dashboardTitle: string;
  executiveSummary: string;
  sourceFileName: string;
  totalRows: number;
  rows: Array<Record<string, string | number>>;
  columns: string[];
  savedReports: BiReport[];
  onSaveBiReport?: (
    data: Omit<BiReport, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onDeleteBiReport?: (id: string) => Promise<void>;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function downloadHtmlReport(title: string, summary: string, result: DeepAnalyticsResult) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:900px;margin:40px auto;padding:0 24px;color:#0F172A;line-height:1.6}
h1{color:#0B1220;margin-bottom:4px}h2{color:#1D4ED8;border-bottom:2px solid #E4E8F0;padding-bottom:6px;margin-top:28px}
table{border-collapse:collapse;width:100%;font-size:13px;margin-top:10px}th,td{border:1px solid #E4E8F0;padding:8px 10px;text-align:left}
th{background:#F8FAFC}.muted{color:#64748B;font-size:12px}</style></head><body>
<h1>${escapeHtml(title)}</h1><p class="muted">RuffNeck Entertainment · Business Intelligence &amp; Data Science Report</p>
<p>${escapeHtml(summary)}</p>
<h2>Key Statistical Insights</h2><ul>${result.insights.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>
<h2>Top Correlations</h2><table><tr><th>Metric A</th><th>Metric B</th><th>Pearson r</th><th>Strength</th></tr>
${result.correlations.topPairs.map((p) => `<tr><td>${escapeHtml(p.colA)}</td><td>${escapeHtml(p.colB)}</td><td>${p.r}</td><td>${escapeHtml(p.strength)}</td></tr>`).join('') || '<tr><td colspan="4">No strong pairs found</td></tr>'}</table>
<h2>Detected Anomalies</h2><table><tr><th>Row</th><th>Column</th><th>Value</th><th>Z-Score</th><th>Type</th></tr>
${result.anomalies.map((a) => `<tr><td>#${a.rowIndex}</td><td>${escapeHtml(a.column)}</td><td>${a.value}</td><td>${a.zScore}</td><td>${escapeHtml(a.direction)}</td></tr>`).join('') || '<tr><td colspan="5">No extreme outliers detected</td></tr>'}</table>
</body></html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'bi-report'}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

export function DeepAnalyticsPanel({
  dashboardTitle,
  executiveSummary,
  sourceFileName,
  totalRows,
  rows,
  columns,
  savedReports,
  onSaveBiReport,
  onDeleteBiReport,
}: DeepAnalyticsPanelProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [result, setResult] = useState<DeepAnalyticsResult | null>(null);

  const runAnalysis = async () => {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const resp = await apiFetch('/api/office/excel/deep-analytics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: rows.slice(0, 500), columns }),
      });
      const data = (await resp.json()) as { analytics?: DeepAnalyticsResult; error?: string };
      if (!resp.ok || !data.analytics) {
        throw new Error(data.error || 'Statistical analysis failed.');
      }
      setResult(data.analytics);
      setNotice('Computed correlation matrix, anomaly flags, and 3-period forecast.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run deep analytics.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!onSaveBiReport || !result) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveBiReport({
        title: dashboardTitle.slice(0, 175),
        summary: (result.insights.join(' ') || executiveSummary).slice(0, 1950),
        sourceFileName: sourceFileName.slice(0, 155),
        totalRows,
        insightsJson: JSON.stringify(result).slice(0, 23800),
      });
      setNotice('Saved BI report snapshot to your Firestore history.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save report.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="surface-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#1D4ED8]" />
            <span>Deep Data Science &amp; Forecasting Engine</span>
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            Run Pearson correlations, outlier anomaly detection, and 3-period linear forecasting — then save or export a client-ready HTML report.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading || rows.length < 3}
            onClick={() => void runAnalysis()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl btn-primary-modern cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <TrendingUp className="w-3.5 h-3.5" />}
            <span>{result ? 'Re-run Analytics' : 'Run Deep Analytics'}</span>
          </button>
          {result && onSaveBiReport && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-xl cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Report'}</span>
            </button>
          )}
          {result && (
            <button
              type="button"
              onClick={() => downloadHtmlReport(dashboardTitle, executiveSummary, result)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] bg-white border border-[#E4E8F0] hover:border-[#BFDBFE] rounded-xl cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export HTML Report</span>
            </button>
          )}
        </div>
      </div>

      {notice && <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">{notice}</p>}
      {error && <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">{error}</p>}

      {result && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {result.insights.map((ins, i) => (
              <div key={i} className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E4E8F0] text-xs text-[#334155] leading-relaxed">
                {ins}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {result.forecasts[0] && (
              <div className="p-4 rounded-xl border border-[#E4E8F0] bg-white space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0F172A]">
                    Forecast: {result.forecasts[0].column} ({result.forecasts[0].trend})
                  </span>
                  <span className="font-mono text-[#64748B]">R² = {result.forecasts[0].rSquared}</span>
                </div>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={result.forecasts[0].points}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E8F0" />
                      <XAxis dataKey="period" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Line type="monotone" dataKey="actual" stroke="#1D4ED8" strokeWidth={2} dot={{ r: 2 }} />
                      <Line type="monotone" dataKey="forecast" stroke="#00B4D8" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            <div className="p-4 rounded-xl border border-[#E4E8F0] bg-white space-y-2">
              <p className="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                <span>Anomaly Alerts ({result.anomalies.length})</span>
              </p>
              {result.anomalies.length === 0 ? (
                <p className="text-xs text-[#64748B] py-4">No extreme outliers detected.</p>
              ) : (
                <div className="divide-y divide-[#EEF2F7] max-h-48 overflow-y-auto">
                  {result.anomalies.slice(0, 8).map((a, idx) => (
                    <div key={idx} className="py-2 flex items-center justify-between text-xs">
                      <span className="text-[#0F172A]">
                        Row #{a.rowIndex} · <strong>{a.column}</strong> ({a.direction})
                      </span>
                      <span className="font-mono text-[#64748B]">
                        {a.value} (z={a.zScore})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {result.correlations.topPairs.length > 0 && (
            <div className="p-4 rounded-xl border border-[#E4E8F0] bg-[#F8FAFC] space-y-2">
              <p className="text-xs font-semibold text-[#0F172A]">Top Metric Correlations</p>
              <div className="flex flex-wrap gap-2">
                {result.correlations.topPairs.map((p, i) => (
                  <span key={i} className="px-3 py-1.5 text-xs bg-white border border-[#E4E8F0] rounded-lg text-[#334155]">
                    <strong>{p.colA}</strong> ↔ <strong>{p.colB}</strong>{' '}
                    <span className="font-mono text-[#1D4ED8]">r={p.r}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {savedReports.length > 0 && (
        <div className="pt-3 border-t border-[#EEF2F7] space-y-2">
          <p className="text-xs font-semibold text-[#0F172A]">Saved BI Report History ({savedReports.length})</p>
          <div className="divide-y divide-[#EEF2F7]">
            {savedReports.slice(0, 6).map((r) => (
              <div key={r.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-[#0F172A] truncate">{r.title}</p>
                  <p className="text-[11px] text-[#64748B] truncate">{r.totalRows} rows · {formatShortDate(r.createdAt)}</p>
                </div>
                {onDeleteBiReport && (
                  <button
                    type="button"
                    onClick={() => void onDeleteBiReport(r.id)}
                    className="p-1 text-rose-600 hover:text-rose-800 cursor-pointer"
                    aria-label="Delete saved report"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
