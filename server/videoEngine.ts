import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { GoogleGenAI } from '@google/genai';

export interface VideoMetadata {
  durationSec: number;
  width: number;
  height: number;
  hasAudio: boolean;
  sizeBytes: number;
}

export interface ClipItem {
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

export interface VideoJob {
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

export const VIDEO_BASE_DIR = path.resolve(os.tmpdir(), 'cadence-video-jobs');
const FONT_PATH = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
const MAX_JOBS = 12;
const JOB_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

const globalJobs = globalThis as typeof globalThis & {
  __cadenceVideoJobs?: Map<string, VideoJob>;
};
const jobsMap = (globalJobs.__cadenceVideoJobs ??= new Map());

function ensureBaseDir() {
  if (!fs.existsSync(VIDEO_BASE_DIR)) {
    fs.mkdirSync(VIDEO_BASE_DIR, { recursive: true });
  }
}

export function isValidJobId(id: string): boolean {
  return /^[a-f0-9]{20}$/.test(id);
}

export function isValidClipFileName(name: string): boolean {
  return /^clip-\d{2}\.mp4$/.test(name);
}

export function getJobDir(jobId: string): string | null {
  if (!isValidJobId(jobId)) return null;
  const resolved = path.resolve(VIDEO_BASE_DIR, jobId);
  if (!resolved.startsWith(VIDEO_BASE_DIR + path.sep)) return null;
  return resolved;
}

export function getClipFilePath(jobId: string, fileName: string): string | null {
  if (!isValidClipFileName(fileName)) return null;
  const dir = getJobDir(jobId);
  if (!dir) return null;
  const resolved = path.resolve(dir, fileName);
  if (!resolved.startsWith(dir + path.sep)) return null;
  return resolved;
}

export function cleanupOldJobs() {
  const now = Date.now();
  for (const [id, job] of jobsMap.entries()) {
    if (now - job.createdAt > JOB_TTL_MS) {
      const dir = getJobDir(id);
      if (dir && fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
      jobsMap.delete(id);
    }
  }
  while (jobsMap.size >= MAX_JOBS) {
    const oldest = jobsMap.keys().next().value;
    if (!oldest) break;
    const dir = getJobDir(oldest);
    if (dir && fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
    jobsMap.delete(oldest);
  }
}

export function getVideoJob(jobId: string): VideoJob | null {
  return jobsMap.get(jobId) || null;
}

export function listVideoJobs(): VideoJob[] {
  cleanupOldJobs();
  return [...jobsMap.values()].sort((a, b) => b.createdAt - a.createdAt);
}

function runCommand(cmd: string, args: string[], timeoutMs = 120_000): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      proc.kill('SIGKILL');
      reject(new Error(`${cmd} timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });
    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(stdout);
      else reject(new Error(`${cmd} exited with code ${code}: ${stderr.slice(-300)}`));
    });
  });
}

export async function probeVideo(filePath: string): Promise<VideoMetadata> {
  const out = await runCommand(
    'ffprobe',
    [
      '-v', 'error',
      '-show_entries', 'format=duration,size:stream=codec_type,width,height',
      '-of', 'json',
      filePath,
    ],
    20_000,
  );
  const parsed = JSON.parse(out) as {
    format?: { duration?: string; size?: string };
    streams?: Array<{ codec_type?: string; width?: number; height?: number }>;
  };
  const vStream = parsed.streams?.find((s) => s.codec_type === 'video');
  const hasAudio = Boolean(parsed.streams?.some((s) => s.codec_type === 'audio'));
  const durationSec = Math.max(0, Number(parsed.format?.duration || 0));
  const sizeBytes = Math.max(0, Number(parsed.format?.size || 0));
  return {
    durationSec,
    width: Number(vStream?.width || 1280),
    height: Number(vStream?.height || 720),
    hasAudio,
    sizeBytes,
  };
}

export function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function planSmartSegments(
  totalDurationSec: number,
  clipCount: number,
  desiredClipLenSec: number,
): Array<{ startSec: number; endSec: number; durationSec: number }> {
  const safeTotal = Math.max(1, totalDurationSec);
  const count = Math.max(1, Math.min(20, clipCount));

  // If video is shorter than count * desiredLen, scale clip length down evenly to fit non-overlapping slices
  const maxPerClip = safeTotal / count;
  const clipLen =
    desiredClipLenSec > maxPerClip
      ? Math.max(2, Math.floor(maxPerClip))
      : Math.max(3, Math.min(desiredClipLenSec, safeTotal));

  const segments: Array<{ startSec: number; endSec: number; durationSec: number }> = [];
  if (count === 1) {
    const start = Math.max(0, (safeTotal - clipLen) / 2);
    segments.push({
      startSec: Number(start.toFixed(2)),
      endSec: Number(Math.min(safeTotal, start + clipLen).toFixed(2)),
      durationSec: Number(Math.min(clipLen, safeTotal - start).toFixed(2)),
    });
    return segments;
  }

  // Distribute start points evenly from start through end - clipLen
  const maxStart = Math.max(0, safeTotal - clipLen);
  for (let i = 0; i < count; i++) {
    const startSec = Number(((maxStart * i) / (count - 1)).toFixed(2));
    const durationSec = Number(Math.min(clipLen, safeTotal - startSec).toFixed(2));
    segments.push({
      startSec,
      endSec: Number((startSec + durationSec).toFixed(2)),
      durationSec,
    });
  }
  return segments;
}

async function generateClipMetadataWithAi(
  ai: GoogleGenAI,
  topic: string,
  originalName: string,
  brandName: string,
  segments: Array<{ startSec: number; endSec: number; durationSec: number }>,
  aspect: 'vertical' | 'landscape',
): Promise<Array<{ title: string; hookText: string; description: string; tags: string[] }>> {
  const segLines = segments
    .map((s, i) => `Clip ${i + 1}: ${formatSec(s.startSec)}–${formatSec(s.endSec)} (${Math.round(s.durationSec)}s)`)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: [
      `Create viral, commercial-grade YouTube ${aspect === 'vertical' ? 'Shorts' : 'video'} metadata for ${segments.length} clips cut from "${topic || originalName}" for ${brandName}.`,
      `Segments:\n${segLines}`,
      '',
      'Rules:',
      '- Title: punchy, clickable, <= 70 characters (no clickbait lies).',
      '- hookText: ultra-short 3–6 word banner overlay for the video frame (plain ASCII text, no emojis).',
      '- description: SEO-rich 2-3 sentence YouTube description with CTA to ruffneck-entertainment.vercel.app / WhatsApp +234 803 380 7856 and relevant hashtags.',
      '- tags: 5–8 concise YouTube SEO tags.',
    ].join('\n'),
    system_instruction:
      'You are a YouTube growth producer specializing in high-retention Shorts and clipped video series.',
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          clips: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                hookText: { type: 'string' },
                description: { type: 'string' },
                tags: { type: 'array', items: { type: 'string' } },
              },
              required: ['title', 'hookText', 'description', 'tags'],
            },
          },
        },
        required: ['clips'],
      },
    },
    store: false,
  });

  const parsed = JSON.parse((interaction.output_text ?? '{}').trim()) as {
    clips?: Array<{ title?: string; hookText?: string; description?: string; tags?: string[] }>;
  };

  return segments.map((_, i) => {
    const c = parsed.clips?.[i];
    return {
      title: String(c?.title || `${topic || 'Highlight'} — Part ${i + 1}`).slice(0, 95),
      hookText: String(c?.hookText || `PART ${i + 1}`)
        .replace(/[^\x20-\x7E]/g, '')
        .trim()
        .slice(0, 46),
      description: String(
        c?.description ||
          `${topic || originalName} — Clip ${i + 1} by ${brandName}.\n\nLearn more: https://ruffneck-entertainment.vercel.app\n#Shorts #RuffNeckEntertainment`,
      ).slice(0, 1200),
      tags: Array.isArray(c?.tags)
        ? c.tags.filter((t): t is string => typeof t === 'string').slice(0, 10)
        : ['RuffNeck Entertainment', 'Shorts', 'Business'],
    };
  });
}

export async function processVideoClippingJob(params: {
  sourcePath: string;
  originalName: string;
  topic: string;
  brandName: string;
  clipCount: number;
  clipLengthSec: number;
  aspect: 'vertical' | 'landscape';
  burnTitle: boolean;
  normalizeAudio: boolean;
  ai: GoogleGenAI | null;
}): Promise<VideoJob> {
  ensureBaseDir();
  cleanupOldJobs();

  const jobId = crypto.randomBytes(10).toString('hex');
  const jobDir = getJobDir(jobId);
  if (!jobDir) throw new Error('Unable to create job workspace.');
  fs.mkdirSync(jobDir, { recursive: true });

  const meta = await probeVideo(params.sourcePath);
  if (meta.durationSec <= 0.5) {
    throw new Error('Could not read a valid video duration from the uploaded file.');
  }

  const segments = planSmartSegments(meta.durationSec, params.clipCount, params.clipLengthSec);

  let aiMeta: Array<{ title: string; hookText: string; description: string; tags: string[] }>;
  if (params.ai) {
    try {
      aiMeta = await generateClipMetadataWithAi(
        params.ai,
        params.topic,
        params.originalName,
        params.brandName,
        segments,
        params.aspect,
      );
    } catch (err) {
      console.warn('AI clip metadata skipped:', err instanceof Error ? err.message : err);
      aiMeta = segments.map((_, i) => ({
        title: `${params.topic || 'Highlight'} — Part ${i + 1}${params.aspect === 'vertical' ? ' #Shorts' : ''}`,
        hookText: `PART ${i + 1}`,
        description: `${params.topic || params.originalName} — Highlight clip ${i + 1} by ${params.brandName}.\n\nhttps://ruffneck-entertainment.vercel.app`,
        tags: ['RuffNeck Entertainment', params.aspect === 'vertical' ? 'Shorts' : 'Video'],
      }));
    }
  } else {
    aiMeta = segments.map((_, i) => ({
      title: `${params.topic || 'Highlight'} — Part ${i + 1}${params.aspect === 'vertical' ? ' #Shorts' : ''}`,
      hookText: `PART ${i + 1}`,
      description: `${params.topic || params.originalName} — Highlight clip ${i + 1} by ${params.brandName}.`,
      tags: ['RuffNeck Entertainment', 'Shorts'],
    }));
  }

  const hasFont = fs.existsSync(FONT_PATH);
  const clips: ClipItem[] = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const info = aiMeta[i];
    const fileName = `clip-${String(i + 1).padStart(2, '0')}.mp4`;
    const outPath = path.join(jobDir, fileName);
    const titleTxtPath = path.join(jobDir, `title-${i + 1}.txt`);
    const safeHook = (info.hookText || `PART ${i + 1}`).replace(/[\r\n]/g, ' ').slice(0, 44);
    fs.writeFileSync(titleTxtPath, safeHook, 'utf8');

    const drawPart =
      params.burnTitle && hasFont
        ? `,drawbox=x=0:y=60:w=iw:h=104:color=0x0B1E3A@0.78:t=fill,drawtext=fontfile=${FONT_PATH}:textfile=${titleTxtPath}:fontcolor=white:fontsize=${params.aspect === 'vertical' ? 44 : 38}:x=(w-text_w)/2:y=92`
        : '';

    const args: string[] = [
      '-y',
      '-ss', String(seg.startSec),
      '-i', params.sourcePath,
      '-t', String(seg.durationSec),
    ];

    if (params.aspect === 'vertical') {
      // Commercial 9:16 Reels/Shorts layout: blurred full-bleed backdrop + sharp centered foreground
      const fc =
        `[0:v]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,boxblur=16:2[bg];` +
        `[0:v]scale=720:1280:force_original_aspect_ratio=decrease[fg];` +
        `[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1${drawPart}[vout]`;
      args.push('-filter_complex', fc, '-map', '[vout]');
    } else {
      const vf =
        `scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:black,setsar=1${drawPart}`;
      args.push('-vf', vf);
    }

    if (meta.hasAudio) {
      if (params.aspect === 'vertical') {
        args.push('-map', '0:a?');
      }
      if (params.normalizeAudio) {
        args.push('-af', 'loudnorm=I=-14:TP=-1.5:LRA=11');
      }
      args.push('-c:a', 'aac', '-b:a', '128k', '-ac', '2');
    } else {
      args.push('-an');
    }

    args.push(
      '-c:v', 'libx264',
      '-preset', 'ultrafast',
      '-crf', '24',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      outPath,
    );

    await runCommand('ffmpeg', args, 120_000);
    try {
      fs.unlinkSync(titleTxtPath);
    } catch {
      // Ignore temp cleanup
    }

    const stat = fs.statSync(outPath);
    clips.push({
      index: i + 1,
      fileName,
      title: info.title,
      hookText: safeHook,
      description: info.description,
      tags: info.tags,
      startSec: seg.startSec,
      endSec: seg.endSec,
      durationSec: seg.durationSec,
      sizeBytes: stat.size,
      downloadUrl: `/api/video/jobs/${jobId}/clips/${fileName}`,
    });
  }

  // Delete raw source upload to reclaim temp disk immediately
  try {
    fs.unlinkSync(params.sourcePath);
  } catch {
    // Ignore
  }

  const job: VideoJob = {
    id: jobId,
    originalName: params.originalName,
    aspect: params.aspect,
    burnTitle: params.burnTitle,
    normalizeAudio: params.normalizeAudio,
    createdAt: Date.now(),
    sourceDurationSec: meta.durationSec,
    width: meta.width,
    height: meta.height,
    clips,
  };
  jobsMap.set(jobId, job);
  return job;
}

export async function uploadClipToYouTube(params: {
  accessToken: string;
  filePath: string;
  title: string;
  description: string;
  tags: string[];
  privacyStatus?: 'public' | 'unlisted' | 'private';
}): Promise<{ videoId: string; url: string }> {
  const fileBuffer = fs.readFileSync(params.filePath);
  const metadata = {
    snippet: {
      title: params.title.slice(0, 98),
      description: params.description.slice(0, 4800),
      tags: params.tags.slice(0, 12),
      categoryId: '22',
    },
    status: {
      privacyStatus: params.privacyStatus || 'public',
      selfDeclaredMadeForKids: false,
    },
  };

  // Resumable upload initiation
  const initResp = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(fileBuffer.length),
        'X-Upload-Content-Type': 'video/mp4',
      },
      body: JSON.stringify(metadata),
    },
  );

  if (!initResp.ok) {
    const errText = await initResp.text().catch(() => '');
    throw new Error(`YouTube upload init failed (HTTP ${initResp.status}): ${errText.slice(0, 220)}`);
  }

  const uploadUrl = initResp.headers.get('location');
  if (!uploadUrl) {
    throw new Error('YouTube did not return an upload session URL.');
  }

  const putResp = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Length': String(fileBuffer.length),
    },
    body: fileBuffer,
  });

  const data = (await putResp.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };
  if (!putResp.ok || !data.id) {
    throw new Error(data.error?.message || `YouTube upload failed (HTTP ${putResp.status})`);
  }

  return {
    videoId: data.id,
    url: `https://youtube.com/watch?v=${data.id}`,
  };
}

function sanitizeAsciiBanner(raw: string, maxLen: number): string {
  return raw
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Turns any 1080px PNG flyer into a real, playable short commercial promo MP4
 * using local FFmpeg (100% free — subtle Ken Burns motion, branded header/CTA bars,
 * fade in/out, and a warm ambient chord audio bed normalized with loudnorm).
 * Stored inside jobsMap so Video & YouTube Studio can stream, download, or upload it.
 */
export async function createPromoVideoFromFlyer(params: {
  pngBuffer: Buffer;
  headline: string;
  subheadline?: string;
  cta?: string;
  brandName?: string;
  serviceTag?: string;
  durationSec?: number;
  aspect?: 'vertical' | 'landscape';
  includeMusic?: boolean;
}): Promise<{ job: VideoJob; clip: ClipItem }> {
  // Verify PNG magic bytes (89 50 4E 47 0D 0A 1A 0A)
  if (
    params.pngBuffer.length < 24 ||
    params.pngBuffer[0] !== 0x89 ||
    params.pngBuffer[1] !== 0x50 ||
    params.pngBuffer[2] !== 0x4e ||
    params.pngBuffer[3] !== 0x47
  ) {
    throw new Error('Invalid PNG flyer image.');
  }

  ensureBaseDir();
  cleanupOldJobs();

  const jobId = crypto.randomBytes(10).toString('hex');
  const jobDir = getJobDir(jobId);
  if (!jobDir) throw new Error('Unable to create promo video workspace.');
  fs.mkdirSync(jobDir, { recursive: true });

  const durationSec = Math.max(5, Math.min(15, Math.round(params.durationSec || 8)));
  const fps = 24;
  const totalFrames = durationSec * fps;
  const aspect = params.aspect === 'landscape' ? 'landscape' : 'vertical';
  const outW = aspect === 'vertical' ? 720 : 1280;
  const outH = aspect === 'vertical' ? 1280 : 720;

  const srcPngPath = path.join(jobDir, 'flyer.png');
  const fileName = 'clip-01.mp4';
  const outPath = path.join(jobDir, fileName);
  const topTxtPath = path.join(jobDir, 'top.txt');
  const botTxtPath = path.join(jobDir, 'bot.txt');

  fs.writeFileSync(srcPngPath, params.pngBuffer);

  const brandClean = sanitizeAsciiBanner(params.brandName || 'RuffNeck Entertainment', 40).toUpperCase();
  const topText = sanitizeAsciiBanner(params.serviceTag || brandClean, 42).toUpperCase();
  const botText = sanitizeAsciiBanner(
    params.cta ? `${params.cta}  |  ${brandClean}` : `WHATSAPP +234 803 380 7856  |  ${brandClean}`,
    54,
  );
  fs.writeFileSync(topTxtPath, topText || 'RUFFNECK ENTERTAINMENT', 'utf8');
  fs.writeFileSync(botTxtPath, botText || 'RUFFNECK ENTERTAINMENT', 'utf8');

  const hasFont = fs.existsSync(FONT_PATH);
  const fadeOutStart = Math.max(0.5, durationSec - 0.65).toFixed(2);

  // Foreground flyer scales inside padded safe area, then gentle smooth zoompan
  const fgTargetW = aspect === 'vertical' ? 680 : 1080;
  const fgTargetH = aspect === 'vertical' ? 960 : 560;
  const topBarH = aspect === 'vertical' ? 92 : 66;
  const botBarH = aspect === 'vertical' ? 88 : 64;
  const topFontSz = aspect === 'vertical' ? 28 : 24;
  const botFontSz = aspect === 'vertical' ? 24 : 22;

  const drawOverlay = hasFont
    ? `,drawbox=x=0:y=0:w=iw:h=${topBarH}:color=0x0B1E3A@0.90:t=fill` +
      `,drawbox=x=0:y=${topBarH - 4}:w=iw:h=4:color=0x00B4D8@1:t=fill` +
      `,drawtext=fontfile=${FONT_PATH}:textfile=${topTxtPath}:fontcolor=white:fontsize=${topFontSz}:x=(w-text_w)/2:y=(${topBarH}-text_h)/2` +
      `,drawbox=x=0:y=ih-${botBarH}:w=iw:h=${botBarH}:color=0x0B1E3A@0.92:t=fill` +
      `,drawbox=x=0:y=ih-${botBarH}:w=iw:h=4:color=0x00B4D8@1:t=fill` +
      `,drawtext=fontfile=${FONT_PATH}:textfile=${botTxtPath}:fontcolor=0x00B4D8:fontsize=${botFontSz}:x=(w-text_w)/2:y=h-${botBarH}+(${botBarH}-text_h)/2`
    : '';

  const filterComplex =
    `[0:v]scale=${outW}:${outH}:force_original_aspect_ratio=increase,crop=${outW}:${outH},boxblur=20:3,eq=brightness=-0.16:saturation=1.15[bg];` +
    `[0:v]scale=${fgTargetW}:${fgTargetH}:force_original_aspect_ratio=decrease,` +
    `zoompan=z='min(1.0+0.08*on/${totalFrames},1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${fgTargetW}x${fgTargetH}:fps=${fps},` +
    `format=yuva420p[fg];` +
    `[bg][fg]overlay=(W-w)/2:(H-h)/2:format=auto,setsar=1${drawOverlay},` +
    `fade=t=in:st=0:d=0.55,fade=t=out:st=${fadeOutStart}:d=0.65[vout]`;

  const args: string[] = [
    '-y',
    '-loop', '1',
    '-framerate', String(fps),
    '-t', String(durationSec),
    '-i', srcPngPath,
  ];

  const includeMusic = params.includeMusic !== false;
  if (includeMusic) {
    // Soft warm A-major-9 ambient chord synthesized locally — zero external files or API fees
    const expr =
      '0.09*sin(2*PI*220*t)+0.06*sin(2*PI*277.18*t)+0.055*sin(2*PI*329.63*t)+0.035*sin(2*PI*493.88*t)';
    args.push('-f', 'lavfi', '-t', String(durationSec), '-i', `aevalsrc=${expr}:s=44100:d=${durationSec}`);
  }

  args.push('-filter_complex', filterComplex, '-map', '[vout]');

  if (includeMusic) {
    args.push(
      '-map', '1:a',
      '-af',
      `lowpass=f=1100,afade=t=in:st=0:d=0.8,afade=t=out:st=${fadeOutStart}:d=0.65,loudnorm=I=-16:TP=-2:LRA=11`,
      '-c:a', 'aac',
      '-b:a', '128k',
      '-ac', '2',
      '-shortest',
    );
  } else {
    args.push('-an');
  }

  args.push(
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-crf', '23',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    outPath,
  );

  await runCommand('ffmpeg', args, 90_000);

  for (const tmp of [srcPngPath, topTxtPath, botTxtPath]) {
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    } catch {
      // Ignore temp cleanup
    }
  }

  const stat = fs.statSync(outPath);
  const title = sanitizeAsciiBanner(params.headline || 'RuffNeck Promo Video', 90);
  const description = [
    params.headline,
    params.subheadline || '',
    params.cta ? `CTA: ${params.cta}` : 'WhatsApp: +234 803 380 7856',
    'https://ruffneck-entertainment.vercel.app',
    '#RuffNeckEntertainment #Shorts',
  ]
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 1200);

  const clip: ClipItem = {
    index: 1,
    fileName,
    title: aspect === 'vertical' ? `${title} #Shorts`.slice(0, 95) : title,
    hookText: topText.slice(0, 44),
    description,
    tags: ['RuffNeck Entertainment', params.serviceTag || 'Services', 'Promo', aspect === 'vertical' ? 'Shorts' : 'Video'],
    startSec: 0,
    endSec: durationSec,
    durationSec,
    sizeBytes: stat.size,
    downloadUrl: `/api/video/jobs/${jobId}/clips/${fileName}`,
  };

  const job: VideoJob = {
    id: jobId,
    originalName: `Promo: ${title.slice(0, 36)}`,
    aspect,
    burnTitle: true,
    normalizeAudio: includeMusic,
    createdAt: Date.now(),
    sourceDurationSec: durationSec,
    width: outW,
    height: outH,
    clips: [clip],
  };

  jobsMap.set(jobId, job);
  return { job, clip };
}
