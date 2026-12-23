import crypto from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import { decryptJsonFile, encryptJsonFile } from './security.ts';

export type SchedulablePlatform = 'linkedin' | 'x' | 'facebook' | 'instagram';

export interface ScheduledJob {
  id: string;
  ownerUid: string;
  sessionId: string;
  platform: SchedulablePlatform;
  caption: string;
  imageDataUrl?: string;
  scheduledForIso: string;
  status: 'queued' | 'publishing' | 'published' | 'failed' | 'cancelled';
  publishedUrl?: string;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

const STORE_FILE = path.resolve(os.tmpdir(), 'ruffneck-os-state', 'scheduler.enc.json');
const MAX_JOBS = 500;

let jobs: ScheduledJob[] = decryptJsonFile<ScheduledJob[]>(STORE_FILE) || [];
let timerHandle: NodeJS.Timeout | null = null;

function persist() {
  try {
    if (jobs.length > MAX_JOBS) {
      jobs = jobs.slice(-MAX_JOBS);
    }
    encryptJsonFile(STORE_FILE, jobs);
  } catch (err) {
    console.warn('Scheduler persistence warning:', err instanceof Error ? err.message : err);
  }
}

export function listScheduledJobsForUser(ownerUid: string): ScheduledJob[] {
  return jobs
    .filter((j) => j.ownerUid === ownerUid)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function enqueueScheduledJob(params: {
  ownerUid: string;
  sessionId: string;
  platform: SchedulablePlatform;
  caption: string;
  imageDataUrl?: string;
  scheduledForIso: string;
}): ScheduledJob {
  const now = new Date().toISOString();
  const job: ScheduledJob = {
    id: crypto.randomBytes(10).toString('hex'),
    ownerUid: params.ownerUid,
    sessionId: params.sessionId,
    platform: params.platform,
    caption: params.caption.slice(0, 3500),
    imageDataUrl: params.imageDataUrl,
    scheduledForIso: params.scheduledForIso,
    status: 'queued',
    createdAt: now,
    updatedAt: now,
  };
  jobs.push(job);
  persist();
  return job;
}

export function cancelScheduledJob(ownerUid: string, jobId: string): boolean {
  const job = jobs.find((j) => j.id === jobId && j.ownerUid === ownerUid);
  if (!job || job.status !== 'queued') return false;
  job.status = 'cancelled';
  job.updatedAt = new Date().toISOString();
  persist();
  return true;
}

export type PublishExecutor = (job: ScheduledJob) => Promise<{ url?: string }>;

export function startBackgroundScheduler(executor: PublishExecutor): void {
  if (timerHandle) return;
  timerHandle = setInterval(async () => {
    const now = Date.now();
    const due = jobs.filter(
      (j) => j.status === 'queued' && new Date(j.scheduledForIso).getTime() <= now,
    );
    for (const job of due) {
      job.status = 'publishing';
      job.updatedAt = new Date().toISOString();
      persist();
      try {
        const result = await executor(job);
        job.status = 'published';
        job.publishedUrl = result.url;
        job.error = undefined;
      } catch (err) {
        job.status = 'failed';
        job.error = err instanceof Error ? err.message : 'Scheduled publish failed.';
      }
      job.updatedAt = new Date().toISOString();
      persist();
    }
  }, 60_000);
  if (typeof timerHandle.unref === 'function') {
    timerHandle.unref();
  }
}
