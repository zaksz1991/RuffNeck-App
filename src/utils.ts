import type { Lead, EmailRecord, SpamAuditResult } from './types';

export function clampStr(val: string | undefined | null, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export function makeId(): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return raw.slice(0, 64);
}

export function formatShortDate(date?: Date | null): string {
  if (!date) return 'Just now';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatDateTime(date?: Date | null): string {
  if (!date) return 'Just now';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

const SPAM_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(free|100% free|risk[- ]free)\b/i, label: 'Contains "free" trigger phrase' },
  { pattern: /\b(guarantee|guaranteed|no risk)\b/i, label: 'Contains guarantee claim' },
  { pattern: /\b(act now|limited time|urgent|don't miss)\b/i, label: 'Urgency pressure phrasing' },
  { pattern: /\b(buy now|click here|make money|cash bonus)\b/i, label: 'Promotional spam phrase' },
  { pattern: /\b(synergy|game[- ]changer|revolutionary|disruptive)\b/i, label: 'Generic buzzword phrasing' },
  { pattern: /i hope this email finds you well/i, label: 'Overused cliché opener' },
  { pattern: /just checking in|just circling back/i, label: 'Low-value follow-up cliché' },
];

export function auditEmailDeliverability(subject: string, body: string): SpamAuditResult {
  const warnings: string[] = [];
  const words = body
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  if (subject.length > 65) {
    warnings.push('Subject line exceeds 65 characters (may truncate on mobile)');
  }
  if (subject.includes('!')) {
    warnings.push('Avoid exclamation marks in subject lines');
  }
  if (subject.length > 4 && subject === subject.toUpperCase() && /[A-Z]/.test(subject)) {
    warnings.push('All-caps subject line hurts inbox placement');
  }
  if (words > 150) {
    warnings.push(`Body is ${words} words — aim under 125 words for higher reply rates`);
  }
  const exclamations = (body.match(/!/g) || []).length;
  if (exclamations >= 3) {
    warnings.push(`Contains ${exclamations} exclamation marks`);
  }
  const urls = body.match(/https?:\/\/[^\s)]+/gi) || [];
  if (urls.length >= 2) {
    warnings.push(`Contains ${urls.length} links — consider keeping at most 1 link in cold outreach`);
  }

  for (const item of SPAM_PATTERNS) {
    if (item.pattern.test(subject) || item.pattern.test(body)) {
      warnings.push(item.label);
    }
  }

  const score: SpamAuditResult['score'] =
    warnings.length === 0 ? 'Clean' : warnings.length <= 2 ? 'Review' : 'Risky';

  return { score, wordCount: words, warnings };
}

export function buildMailtoHref(toEmail: string, subject: string, body: string): string {
  const params = new URLSearchParams();
  if (subject) params.set('subject', subject);
  if (body) params.set('body', body);
  return `mailto:${encodeURIComponent(toEmail)}?${params.toString().replace(/\+/g, '%20')}`;
}

export function exportLeadsCsv(leads: Lead[], campaignNameById: Record<string, string>): void {
  const headers = [
    'Full Name',
    'Email',
    'Role',
    'Company',
    'Website',
    'Industry',
    'Location',
    'Company Size',
    'Status',
    'Campaign',
    'Trigger Note',
    'Source URL',
  ];
  const escapeCsv = (s: string) => {
    const clean = s || '';
    const safe = /^[=@]/.test(clean) ? `'${clean}` : clean;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const rows = leads.map((l) =>
    [
      l.fullName,
      l.email,
      l.role,
      l.company,
      l.website,
      l.industry,
      l.location,
      l.companySize,
      l.status,
      campaignNameById[l.campaignId] || '',
      l.triggerNote,
      l.sourceUrl,
    ]
      .map(escapeCsv)
      .join(','),
  );
  const blob = new Blob([[headers.join(','), ...rows].join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ruffneck-leads-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportEmailsCsv(emails: EmailRecord[]): void {
  const headers = [
    'Recipient',
    'Email',
    'Company',
    'Step',
    'Tone',
    'Status',
    'Subject',
    'Body',
    'Reply Notes',
  ];
  const escapeCsv = (s: string) => {
    const clean = s || '';
    const safe = /^[=@]/.test(clean) ? `'${clean}` : clean;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const rows = emails.map((e) =>
    [
      e.toName,
      e.toEmail,
      e.company,
      String(e.stepNumber),
      e.tone,
      e.status,
      e.subject,
      e.body,
      e.replyNotes,
    ]
      .map(escapeCsv)
      .join(','),
  );
  const blob = new Blob([[headers.join(','), ...rows].join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ruffneck-outbox-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function interpolateTemplate(
  template: string,
  lead: { fullName?: string; firstName?: string; company?: string; role?: string; triggerNote?: string },
): string {
  const firstName = lead.firstName || (lead.fullName || '').split(' ')[0] || 'there';
  return template
    .replace(/\{\{firstName\}\}/g, firstName)
    .replace(/\{\{company\}\}/g, lead.company || 'your team')
    .replace(/\{\{role\}\}/g, lead.role || 'your role')
    .replace(/\{\{trigger\}\}/g, lead.triggerNote || 'your recent momentum');
}

export function statusTextColor(status: string): string {
  switch (status) {
    case 'replied':
    case 'converted':
    case 'active':
    case 'Clean':
      return 'text-[#15803D]';
    case 'contacted':
    case 'sent':
    case 'qualified':
      return 'text-[#1D4ED8]';
    case 'paused':
    case 'Review':
      return 'text-[#B45309]';
    case 'bounced':
    case 'unsubscribed':
    case 'Risky':
      return 'text-[#B91C1C]';
    default:
      return 'text-[#525866]';
  }
}

export function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

export function parseCsvLeads(csvText: string): Array<Partial<Lead>> {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitLine(lines[0]).map((h) => h.toLowerCase());
  const findCol = (names: string[]) =>
    headers.findIndex((h) => names.some((n) => h.includes(n)));

  const nameIdx = findCol(['full name', 'name', 'contact']);
  const firstIdx = findCol(['first']);
  const lastIdx = findCol(['last']);
  const emailIdx = findCol(['email']);
  const companyIdx = findCol(['company', 'org', 'account']);
  const roleIdx = findCol(['role', 'title', 'position']);
  const websiteIdx = findCol(['website', 'domain', 'url']);
  const industryIdx = findCol(['industry', 'sector']);
  const locationIdx = findCol(['location', 'city', 'country', 'region']);
  const triggerIdx = findCol(['trigger', 'note', 'signal']);

  const parsed: Array<Partial<Lead>> = [];
  for (let i = 1; i < Math.min(lines.length, 51); i++) {
    const cols = splitLine(lines[i]);
    const company = companyIdx >= 0 ? cols[companyIdx] || '' : '';
    const first = firstIdx >= 0 ? cols[firstIdx] || '' : '';
    const last = lastIdx >= 0 ? cols[lastIdx] || '' : '';
    const fullName =
      (nameIdx >= 0 && cols[nameIdx]) || `${first} ${last}`.trim() || (company ? `${company} Team` : '');
    if (!fullName || !company) continue;
    parsed.push({
      firstName: clampStr(first || fullName.split(' ')[0], 80),
      lastName: clampStr(last || fullName.split(' ').slice(1).join(' '), 80),
      fullName: clampStr(fullName, 160),
      email: emailIdx >= 0 ? clampStr(cols[emailIdx], 200) : '',
      company: clampStr(company, 160),
      role: roleIdx >= 0 ? clampStr(cols[roleIdx], 140) : '',
      website: websiteIdx >= 0 ? clampStr(cols[websiteIdx], 300) : '',
      industry: industryIdx >= 0 ? clampStr(cols[industryIdx], 120) : '',
      location: locationIdx >= 0 ? clampStr(cols[locationIdx], 120) : '',
      triggerNote: triggerIdx >= 0 ? clampStr(cols[triggerIdx], 1000) : '',
      status: 'new',
    });
  }
  return parsed;
}
