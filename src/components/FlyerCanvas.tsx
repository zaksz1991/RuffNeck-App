import { useEffect, useRef } from 'react';
import { Download } from 'lucide-react';
import { FLYER_ASPECT_DIMS, FLYER_THEMES, RUFFNECK_BRAND } from '../brand';
import type { FlyerAspect, FlyerTheme } from '../types';

export interface FlyerRenderProps {
  brandName?: string;
  serviceTag?: string;
  headline: string;
  subheadline: string;
  points: string[];
  cta: string;
  whatsapp?: string;
  website?: string;
  theme: FlyerTheme;
  aspect: FlyerAspect;
  fileName?: string;
  isBookCover?: boolean;
  author?: string;
  priceLabel?: string;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) break;
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function renderCommercialGraphic(
  canvas: HTMLCanvasElement,
  props: FlyerRenderProps,
) {
  const dims = props.isBookCover
    ? { width: 1080, height: 1520 }
    : FLYER_ASPECT_DIMS[props.aspect];
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const palette = FLYER_THEMES[props.theme] || FLYER_THEMES.ruffneck_navy;
  const W = dims.width;
  const H = dims.height;
  const pad = Math.round(W * 0.08);
  const innerW = W - pad * 2;

  // Base background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, palette.bg);
  bgGrad.addColorStop(1, palette.bgAlt);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural geometric motif (diagonal grid lines + ring)
  ctx.save();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(W * 0.92, H * 0.14, W * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W * 0.92, H * 0.14, W * 0.24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, H * 0.78);
  ctx.lineTo(W, H * 0.62);
  ctx.stroke();
  ctx.restore();

  // Top accent rule
  ctx.fillStyle = palette.accent;
  ctx.fillRect(pad, pad * 0.85, 96, 6);

  // Brand header
  const brand = (props.brandName || RUFFNECK_BRAND.brandName).toUpperCase();
  ctx.fillStyle = palette.ink;
  ctx.font = `700 ${Math.round(W * 0.024)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textBaseline = 'top';
  ctx.fillText(brand, pad, pad * 0.85 + 22);

  if (props.serviceTag) {
    ctx.fillStyle = palette.accent;
    ctx.font = `600 ${Math.round(W * 0.021)}px "DM Sans", system-ui, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(props.serviceTag.slice(0, 32), W - pad, pad * 0.85 + 24);
    ctx.textAlign = 'left';
  }

  if (props.isBookCover) {
    // Commercial eBook Cover layout
    let y = H * 0.24;
    if (props.priceLabel) {
      ctx.fillStyle = palette.accent;
      ctx.font = `600 28px "JetBrains Mono", monospace`;
      ctx.fillText(`DIGITAL HANDBOOK · ${props.priceLabel}`, pad, y - 58);
    }

    const headSize = 86;
    ctx.fillStyle = palette.ink;
    ctx.font = `700 ${headSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const headLines = wrapText(ctx, props.headline, innerW, 4);
    for (const line of headLines) {
      ctx.fillText(line, pad, y);
      y += headSize * 1.1;
    }

    y += 28;
    ctx.fillStyle = palette.accent;
    ctx.fillRect(pad, y, 160, 5);
    y += 42;

    if (props.subheadline) {
      ctx.fillStyle = palette.inkMuted;
      ctx.font = `400 36px "DM Sans", system-ui, sans-serif`;
      const subLines = wrapText(ctx, props.subheadline, innerW * 0.92, 3);
      for (const line of subLines) {
        ctx.fillText(line, pad, y);
        y += 50;
      }
    }

    // Bottom author & publisher lockup
    const footY = H - pad * 1.7;
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, footY - 36);
    ctx.lineTo(W - pad, footY - 36);
    ctx.stroke();

    ctx.fillStyle = palette.ink;
    ctx.font = `600 34px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(props.author || RUFFNECK_BRAND.founderName, pad, footY);

    ctx.fillStyle = palette.inkMuted;
    ctx.font = `400 24px "DM Sans", system-ui, sans-serif`;
    ctx.fillText(
      props.website || RUFFNECK_BRAND.websiteDisplay,
      pad,
      footY + 48,
    );
    return;
  }

  // Commercial Social Media Flyer layout
  const isWide = props.aspect === 'landscape';
  const headSize = isWide
    ? 56
    : props.aspect === 'story'
      ? 86
      : props.aspect === 'portrait'
        ? 78
        : 70;

  let y = isWide ? H * 0.24 : props.aspect === 'story' ? H * 0.21 : H * 0.19;

  ctx.fillStyle = palette.ink;
  ctx.font = `700 ${headSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const headLines = wrapText(
    ctx,
    props.headline || 'Professional Digital Services',
    isWide ? innerW * 0.62 : innerW,
    3,
  );
  for (const line of headLines) {
    ctx.fillText(line, pad, y);
    y += headSize * 1.1;
  }

  y += isWide ? 16 : 24;

  if (props.subheadline) {
    const subSize = isWide ? 24 : props.aspect === 'story' ? 36 : 31;
    ctx.fillStyle = palette.inkMuted;
    ctx.font = `400 ${subSize}px "DM Sans", system-ui, sans-serif`;
    const subLines = wrapText(
      ctx,
      props.subheadline,
      isWide ? innerW * 0.58 : innerW * 0.94,
      2,
    );
    for (const line of subLines) {
      ctx.fillText(line, pad, y);
      y += subSize * 1.38;
    }
  }

  // Benefit points panel
  const validPoints = props.points.map((p) => p.trim()).filter(Boolean).slice(0, 3);
  if (validPoints.length > 0) {
    if (isWide) {
      const boxX = W * 0.63;
      const boxY = H * 0.24;
      const boxW = W - pad - boxX;
      const boxH = H * 0.44;
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 16);
      ctx.fillStyle = palette.cardBg;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2;
      ctx.stroke();

      let py = boxY + 34;
      ctx.font = `500 22px "DM Sans", system-ui, sans-serif`;
      for (const pt of validPoints) {
        ctx.fillStyle = palette.accent;
        ctx.fillText('✓', boxX + 24, py);
        ctx.fillStyle = palette.ink;
        const lines = wrapText(ctx, pt, boxW - 72, 2);
        for (const l of lines) {
          ctx.fillText(l, boxX + 52, py);
          py += 29;
        }
        py += 18;
      }
    } else {
      y += props.aspect === 'story' ? 76 : 44;
      const rowH = props.aspect === 'story' ? 104 : 80;
      const boxH = validPoints.length * rowH + 36;
      drawRoundedRect(ctx, pad, y, innerW, boxH, 18);
      ctx.fillStyle = palette.cardBg;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2;
      ctx.stroke();

      let py = y + 36;
      const ptSize = props.aspect === 'story' ? 32 : 28;
      for (const pt of validPoints) {
        ctx.fillStyle = palette.accent;
        ctx.font = `700 ${ptSize}px "DM Sans", system-ui, sans-serif`;
        ctx.fillText('✓', pad + 32, py);
        ctx.fillStyle = palette.ink;
        ctx.font = `500 ${ptSize}px "DM Sans", system-ui, sans-serif`;
        const lines = wrapText(ctx, pt, innerW - 104, 1);
        ctx.fillText(lines[0] || pt, pad + 72, py);
        py += rowH;
      }
    }
  }

  // Bottom CTA Bar & Contact
  const footerH = isWide ? 86 : 126;
  const footY = H - pad * 0.7 - footerH;

  // CTA Button
  const ctaText = (props.cta || 'Message Us Today').slice(0, 32);
  ctx.font = `700 ${isWide ? 24 : 28}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const ctaW = Math.min(innerW * 0.54, ctx.measureText(ctaText).width + 64);
  const ctaH = isWide ? 56 : 70;
  drawRoundedRect(ctx, pad, footY, ctaW, ctaH, 10);
  ctx.fillStyle = palette.accent;
  ctx.fill();
  ctx.fillStyle = palette.accentText;
  ctx.textBaseline = 'middle';
  ctx.fillText(ctaText, pad + 32, footY + ctaH / 2);

  // Contact details (WhatsApp + Website)
  ctx.textBaseline = 'top';
  ctx.textAlign = isWide ? 'right' : 'left';
  const contactX = isWide ? W - pad : pad;
  const contactY = isWide ? footY + 4 : footY + ctaH + 22;

  ctx.fillStyle = palette.ink;
  ctx.font = `600 ${isWide ? 22 : 24}px "JetBrains Mono", monospace`;
  ctx.fillText(
    props.whatsapp || RUFFNECK_BRAND.whatsappDisplay,
    contactX,
    contactY,
  );
  ctx.fillStyle = palette.inkMuted;
  ctx.font = `400 ${isWide ? 18 : 21}px "DM Sans", system-ui, sans-serif`;
  ctx.fillText(
    (props.website || RUFFNECK_BRAND.websiteDisplay).replace(/^https?:\/\//, ''),
    contactX,
    contactY + (isWide ? 30 : 32),
  );
  ctx.textAlign = 'left';
}

export function FlyerCanvas({
  showDownload = true,
  className = '',
  ...props
}: FlyerRenderProps & { showDownload?: boolean; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    renderCommercialGraphic(canvasRef.current, props);
  }, [
    props.brandName,
    props.serviceTag,
    props.headline,
    props.subheadline,
    props.points.join('|'),
    props.cta,
    props.whatsapp,
    props.website,
    props.theme,
    props.aspect,
    props.isBookCover,
    props.author,
    props.priceLabel,
  ]);

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    const safeName = (props.fileName || props.headline || 'ruffneck-flyer')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 48);
    a.download = `${safeName}.png`;
    a.click();
  };

  return (
    <div className="space-y-3">
      <div className={`overflow-hidden rounded-lg border border-[#E4E8F0] bg-[#E9EDF2] ${className}`}>
        <canvas
          ref={canvasRef}
          className="w-full h-auto block"
          aria-label={`Flyer preview: ${props.headline}`}
        />
      </div>
      {showDownload && (
        <button
          type="button"
          onClick={handleDownload}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#111827] hover:bg-[#1F2937] rounded-md transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {props.isBookCover ? 'Download Cover PNG' : 'Download High-Res Flyer PNG'}
          </span>
        </button>
      )}
    </div>
  );
}
