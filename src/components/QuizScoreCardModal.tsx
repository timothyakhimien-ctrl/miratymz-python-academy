'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Share2, X, Check } from 'lucide-react';

interface QuizScoreCardModalProps {
  open: boolean;
  onClose: () => void;
  playerName: string;
  stageLabel: string;
  rankTitle: string;
  earnedPoints: number;
  totalPoints: number;
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  shareUrl: string;
  onShared?: () => void;
}

export default function QuizScoreCardModal({
  open,
  onClose,
  playerName,
  stageLabel,
  rankTitle,
  earnedPoints,
  totalPoints,
  scorePercent,
  correctCount,
  totalQuestions,
  shareUrl,
  onShared,
}: QuizScoreCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 1350;
    canvas.width = W;
    canvas.height = H;

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#022c22');
    bg.addColorStop(0.5, '#0f172a');
    bg.addColorStop(1, '#064e3b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle decorative glow circles
    ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
    ctx.beginPath();
    ctx.arc(880, 220, 260, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(250, 204, 21, 0.10)';
    ctx.beginPath();
    ctx.arc(180, 1100, 240, 0, Math.PI * 2);
    ctx.fill();

    // Outer card border
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    // Brand header
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MIRATYMZ PROGRAMMING ACADEMY', W / 2, 130);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(stageLabel.toUpperCase(), W / 2, 175);

    // Helper for broad mobile/Safari/Android WebView compatibility (avoids ctx.roundRect errors)
    const fillRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fill();
    };

    // Rank badge pill
    ctx.fillStyle = '#facc15';
    fillRoundRect(W / 2 - 220, 225, 440, 62, 31);
    ctx.fillStyle = '#022c22';
    ctx.font = '900 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(rankTitle.toUpperCase(), W / 2, 266);

    // Player Name
    const cleanName = (playerName || 'Python Challenger').trim();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 46px system-ui, -apple-system, sans-serif';
    ctx.fillText(cleanName, W / 2, 365);

    // Score Circle
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(W / 2, 575, 165, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 108px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${scorePercent}%`, W / 2, 595);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 28px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${earnedPoints} / ${totalPoints} PTS`, W / 2, 650);

    // Stats Box
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    fillRoundRect(110, 815, W - 220, 170, 28);

    ctx.fillStyle = '#34d399';
    ctx.font = '900 44px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${correctCount} / ${totalQuestions}`, W / 2 - 200, 895);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('CORRECT ANSWERS', W / 2 - 200, 940);

    ctx.fillStyle = '#facc15';
    ctx.font = '900 44px system-ui, -apple-system, sans-serif';
    ctx.fillText('PYTHON', W / 2 + 200, 895);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('CHALLENGE VERIFIED', W / 2 + 200, 940);

    // Challenge CTA footer
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 32px system-ui, -apple-system, sans-serif';
    ctx.fillText('Think you can beat my score?', W / 2, 1085);

    ctx.fillStyle = '#34d399';
    ctx.font = '700 24px monospace';
    ctx.fillText('miratymz-python-academy.vercel.app/quiz', W / 2, 1140);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('Learn Python in 8 Weeks • Live IDE • Video Classroom', W / 2, 1235);

    setDataUrl(canvas.toDataURL('image/png'));
  }, [open, playerName, stageLabel, rankTitle, earnedPoints, totalPoints, scorePercent, correctCount, totalQuestions]);

  if (!open) return null;

  const handleDownload = () => {
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `miratymz-python-score-${scorePercent}pct.png`;
    a.click();
    onShared?.();
  };

  const handleShareText = async () => {
    const text =
      `🏆 ${playerName || 'I'} scored ${scorePercent}% (${earnedPoints}/${totalPoints} pts) — "${rankTitle}" on the MiraTymz Python Challenge (${stageLabel})!\n\n` +
      `Think you can beat this score? Play the exact same challenge:\n${shareUrl}`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'MiraTymz Python Score Card', text, url: shareUrl });
        onShared?.();
        return;
      } catch {}
    }
    navigator.clipboard?.writeText(text);
    setCopied(true);
    onShared?.();
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-[9995] bg-black/75 backdrop-blur-sm p-4 flex items-center justify-center overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-sm sm:text-base font-black text-white">
            Shareable Achievement Score Card
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <canvas ref={canvasRef} className="hidden" />
        {dataUrl && (
          <div className="rounded-2xl overflow-hidden border border-slate-700 bg-slate-950">
            <img src={dataUrl} alt="MiraTymz Quiz Score Card" className="w-full h-auto" />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            className="bg-emerald-500 hover:bg-emerald-400 text-brand-950 font-black text-xs sm:text-sm py-3 px-4 rounded-xl transition inline-flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>Download PNG</span>
          </button>
          <button
            type="button"
            onClick={handleShareText}
            className="bg-gold-500 hover:bg-gold-400 text-brand-950 font-black text-xs sm:text-sm py-3 px-4 rounded-xl transition inline-flex items-center justify-center gap-2"
          >
            {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
            <span>{copied ? 'Copied Invite!' : 'Challenge a Friend'}</span>
          </button>
        </div>
        <p className="text-[11px] text-slate-400 text-center">
          Post the PNG card on your WhatsApp Status or Instagram Story, and paste the link so friends play your exact quiz!
        </p>
      </div>
    </div>
  );
}
