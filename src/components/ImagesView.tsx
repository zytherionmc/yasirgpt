import React, { useState } from 'react';
import {
  Check,
  Code2,
  Download,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { IMAGE_PRESETS, IMAGE_RATIOS, IMAGE_STYLES } from '../data/tools.ts';
import type { GeneratedImage, ImageRatio, ImageStyle } from '../types.ts';

interface ImagesViewProps {
  gallery: GeneratedImage[];
  onGalleryChange: React.Dispatch<React.SetStateAction<GeneratedImage[]>>;
  onApiStatusChange: (configured: boolean) => void;
}

export function ImagesView({
  gallery,
  onGalleryChange,
  onApiStatusChange,
}: ImagesViewProps) {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState<ImageStyle>('Sinematik');
  const [ratio, setRatio] = useState<ImageRatio>('16:9');
  const [engine, setEngine] = useState<'free-svg' | 'openai'>('free-svg');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lightboxItem, setLightboxItem] = useState<GeneratedImage | null>(null);

  const handleGenerate = async (overridePrompt?: string) => {
    const trimmed = (overridePrompt ?? prompt).trim();
    setError('');
    if (!trimmed) {
      setError('Görsel üretmek için önce bir tarif yazın.');
      return;
    }

    setGenerating(true);
    try {
      const response = await fetch('/api/images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: trimmed, style, ratio, engine }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        url?: string;
        svg?: string;
        error?: string;
        code?: string;
      };

      if (!response.ok) {
        if (data.code === 'MISSING_API_KEY') {
          onApiStatusChange(false);
        }
        throw new Error(data.error || `HTTP ${response.status}`);
      }

      if (!data.url) {
        throw new Error('Görsel adresi alınamadı.');
      }

      onApiStatusChange(true);
      const nextItem: GeneratedImage = {
        id: crypto.randomUUID(),
        url: data.url,
        svg: data.svg,
        prompt: trimmed,
        style,
        ratio,
        createdAt: Date.now(),
      };
      onGalleryChange((prev) => [nextItem, ...prev].slice(0, 12));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Görsel üretilirken hata oluştu.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPng = (item: GeneratedImage) => {
    if (item.url.startsWith('data:image/svg+xml')) {
      const img = new window.Image();
      img.onload = () => {
        const w = item.ratio === '9:16' ? 720 : item.ratio === '1:1' ? 1024 : 1280;
        const h = item.ratio === '9:16' ? 1280 : item.ratio === '1:1' ? 1024 : 720;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const link = document.createElement('a');
          link.href = canvas.toDataURL('image/png');
          link.download = `yasirgpt-${item.id.slice(0, 8)}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        }
      };
      img.src = item.url;
      return;
    }

    const link = document.createElement('a');
    link.href = item.url;
    link.download = `yasirgpt-${item.id.slice(0, 8)}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadSvg = (item: GeneratedImage) => {
    const link = document.createElement('a');
    link.href = item.url;
    link.download = `yasirgpt-${item.id.slice(0, 8)}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopySvg = (item: GeneratedImage) => {
    if (!item.svg) return;
    navigator.clipboard.writeText(item.svg).then(() => {
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1400);
    });
  };

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-white">Görsel Stüdyo</h2>
          <p className="mt-1 text-sm text-slate-400">
            8 stil, hazır sahne fikirleri, tam ekran önizleme ve PNG/SVG dışa aktarma ile ücretsiz görsel üret.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#111622] p-5">
          <div className="space-y-4">
            <div>
              <label
                htmlFor="img-prompt"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Görsel Tarifi
              </label>
              <textarea
                id="img-prompt"
                rows={3}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Örn: Yağmurlu bir İstanbul sokağında kırmızı şemsiyeli bir adam, ıslak taşlarda ışık yansımaları"
                className="w-full resize-y rounded-xl border border-slate-800 bg-[#0B0E14] p-3.5 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Hızlı sahneler:</span>
              {IMAGE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setPrompt(preset);
                    void handleGenerate(preset);
                  }}
                  className="max-w-[260px] truncate rounded-lg border border-slate-800 bg-[#0B0E14] px-2.5 py-1 text-xs text-slate-300 transition-colors hover:border-indigo-500/50 hover:text-white"
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="img-engine"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Üretim Motoru
                </label>
                <select
                  id="img-engine"
                  value={engine}
                  onChange={(e) => setEngine(e.target.value as 'free-svg' | 'openai')}
                  className="w-full rounded-xl border border-slate-800 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="free-svg">Google AI Çizim (Ücretsiz)</option>
                  <option value="openai">OpenAI gpt-image-1 (Kredi gerektirir)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="img-style"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Stil
                </label>
                <select
                  id="img-style"
                  value={style}
                  onChange={(e) => setStyle(e.target.value as ImageStyle)}
                  className="w-full rounded-xl border border-slate-800 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                >
                  {IMAGE_STYLES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.id} — {item.note}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="img-ratio"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  En-Boy Oranı
                </label>
                <select
                  id="img-ratio"
                  value={ratio}
                  onChange={(e) => setRatio(e.target.value as ImageRatio)}
                  className="w-full rounded-xl border border-slate-800 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                >
                  {IMAGE_RATIOS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {error && (
              <p className="rounded-xl border border-red-500/40 bg-red-950/25 px-3.5 py-2.5 text-xs text-red-200">
                {error}
              </p>
            )}

            <div className="pt-1">
              <button
                type="button"
                onClick={() => void handleGenerate()}
                disabled={generating}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>{generating ? 'Görsel Üretiliyor…' : 'Görsel Üret'}</span>
              </button>
            </div>
          </div>
        </div>

        {gallery.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-800/80 bg-[#111622]/50 py-14 text-center">
            <ImageIcon className="h-8 w-8 text-slate-500" />
            <p className="mt-3 text-sm font-medium text-slate-300">Henüz görsel üretilmedi</p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
              Yukarıya bir tarif yazıp Görsel Üret butonuna tıkladığında üretilen görseller burada listelenir.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((item) => (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#111622]"
              >
                <div className="group relative aspect-video w-full overflow-hidden bg-[#090C11]">
                  {brokenIds[item.id] ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-xs text-slate-400">
                      <ImageIcon className="h-6 w-6 text-slate-500" />
                      <span>Görsel önizlemesi yüklenemedi</span>
                    </div>
                  ) : (
                    <>
                      <img
                        src={item.url}
                        alt={item.prompt}
                        referrerPolicy="no-referrer"
                        onError={() => setBrokenIds((prev) => ({ ...prev, [item.id]: true }))}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setLightboxItem(item)}
                        aria-label="Tam ekran önizle"
                        className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-black/70 text-white opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        <Maximize2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span>{item.style}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{item.ratio}</span>
                    </div>
                    <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-slate-200">
                      {item.prompt}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-800/80 pt-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDownloadPng(item)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>PNG</span>
                      </button>
                      {item.url.startsWith('data:image/svg+xml') && (
                        <button
                          type="button"
                          onClick={() => handleDownloadSvg(item)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                        >
                          <span>SVG</span>
                        </button>
                      )}
                      {item.svg && (
                        <button
                          type="button"
                          onClick={() => handleCopySvg(item)}
                          title="SVG kodunu kopyala"
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-slate-300 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                        >
                          {copiedId === item.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Code2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onGalleryChange((prev) => prev.filter((entry) => entry.id !== item.id))
                      }
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-slate-400 transition-colors hover:bg-slate-800 hover:text-red-300 whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-5xl overflow-hidden rounded-2xl border border-slate-800 bg-[#111622]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-lg bg-black/70 text-white hover:bg-black"
              aria-label="Kapat"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={lightboxItem.url}
              alt={lightboxItem.prompt}
              referrerPolicy="no-referrer"
              className="max-h-[75vh] w-full object-contain bg-[#090C11]"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-5 py-3.5 text-xs text-slate-300">
              <span className="max-w-2xl truncate">{lightboxItem.prompt}</span>
              <button
                type="button"
                onClick={() => handleDownloadPng(lightboxItem)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 font-medium text-white hover:bg-indigo-500 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span>PNG İndir</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
