import React, { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Loader2,
  Play,
  RefreshCw,
  Wand2,
} from 'lucide-react';
import { CODE_TEMPLATES } from '../data/tools.ts';

interface CodeStudioViewProps {
  onApiStatusChange: (configured: boolean) => void;
}

export function CodeStudioView({ onApiStatusChange }: CodeStudioViewProps) {
  const [prompt, setPrompt] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [htmlCode, setHtmlCode] = useState('');
  const [activeTab, setActiveTab] = useState<'split' | 'preview' | 'code'>('split');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [previewKey, setPreviewKey] = useState(0);

  const runGeneration = async (requestText: string, existingCode?: string) => {
    const trimmed = requestText.trim();
    setError('');
    if (!trimmed) {
      setError('Lütfen ne oluşturmak istediğinizi yazın.');
      return;
    }

    setGenerating(true);
    try {
      const response = await fetch('/api/codegen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: trimmed,
          existingCode: existingCode || undefined,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        html?: string;
        error?: string;
        code?: string;
      };

      if (!response.ok) {
        if (data.code === 'MISSING_API_KEY') {
          onApiStatusChange(false);
        }
        throw new Error(data.error || `HTTP ${response.status}`);
      }

      if (!data.html) {
        throw new Error('HTML kodu alınamadı.');
      }

      onApiStatusChange(true);
      setHtmlCode(data.html);
      setPreviewKey((k) => k + 1);
      if (existingCode) {
        setFollowUp('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kod üretilirken hata oluştu.');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = () => {
    if (!htmlCode) return;
    navigator.clipboard.writeText(htmlCode).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    });
  };

  const handleDownload = () => {
    if (!htmlCode) return;
    const blob = new Blob([htmlCode], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'yasirgpt-uygulama.html';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden px-4 py-5 sm:px-8">
      <div className="mx-auto flex h-full w-full max-w-7xl flex-col gap-4 min-h-0">
        <div className="flex flex-wrap items-end justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-xl font-semibold text-white">Kod Stüdyosu</h2>
            <p className="mt-1 text-sm text-slate-400">
              İstediğin web aracını tarif et; YasırGPT tek dosyalık HTML/CSS/JS üretsin ve canlı önizlesin.
            </p>
          </div>

          {htmlCode && (
            <div className="flex items-center gap-2">
              <div className="flex items-center rounded-lg border border-slate-800 bg-[#111622] p-0.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('split')}
                  className={`hidden sm:inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'split' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>Bölünmüş</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('preview')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'preview' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Önizleme</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('code')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'code' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>Kod</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setPreviewKey((k) => k + 1)}
                title="Önizlemeyi yenile"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111622] px-3 text-xs text-slate-300 hover:text-white whitespace-nowrap shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111622] px-3 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Kopyalandı' : 'Kopyala'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111622] px-3 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" />
                <span>HTML İndir</span>
              </button>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#111622] p-4 shrink-0">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="code-prompt" className="mb-1.5 block text-xs font-medium text-slate-300">
                Uygulama veya Bileşen Tarifi
              </label>
              <textarea
                id="code-prompt"
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Örn: Koyu temalı, tuş takımlı ve geçmiş listeli bilimsel hesap makinesi yap…"
                className="w-full resize-none rounded-xl border border-slate-800 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => void runGeneration(prompt)}
              disabled={generating}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-50 whitespace-nowrap"
            >
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              <span>{generating ? 'Kodlanıyor…' : 'Üret ve Önizle'}</span>
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">Hazır fikirler:</span>
            {CODE_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  setPrompt(tpl.prompt);
                  void runGeneration(tpl.prompt);
                }}
                className="rounded-lg border border-slate-800 bg-[#0B0E14] px-2.5 py-1 text-xs text-slate-300 transition-colors hover:border-indigo-500/50 hover:text-white whitespace-nowrap shrink-0"
              >
                {tpl.label}
              </button>
            ))}
          </div>

          {error && (
            <p className="mt-3 rounded-xl border border-red-500/40 bg-red-950/25 px-3.5 py-2 text-xs text-red-200">
              {error}
            </p>
          )}
        </div>

        {htmlCode ? (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <div
              className={`grid min-h-0 flex-1 gap-4 ${
                activeTab === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {(activeTab === 'split' || activeTab === 'preview') && (
                <div className="flex min-h-[300px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-white">
                  <div className="flex items-center justify-between border-b border-slate-800 bg-[#111622] px-4 py-2 text-xs text-slate-400">
                    <span>Canlı Korumalı Önizleme</span>
                    <span className="font-mono text-[11px] text-slate-500">sandbox</span>
                  </div>
                  <iframe
                    key={previewKey}
                    title="YasırGPT Canlı Önizleme"
                    sandbox="allow-scripts"
                    srcDoc={htmlCode}
                    className="h-full w-full flex-1 border-0 bg-white"
                  />
                </div>
              )}

              {(activeTab === 'split' || activeTab === 'code') && (
                <div className="flex min-h-[300px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#090C11]">
                  <div className="flex items-center justify-between border-b border-slate-800 bg-[#111622] px-4 py-2 text-xs text-slate-400">
                    <span>HTML / CSS / JS Kaynak Kodu</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {htmlCode.split('\n').length} satır
                    </span>
                  </div>
                  <pre className="flex-1 overflow-auto p-4 text-xs leading-relaxed text-slate-200">
                    <code>{htmlCode}</code>
                  </pre>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#111622] p-2 shrink-0">
              <Wand2 className="ml-2 h-4 w-4 shrink-0 text-indigo-400" />
              <input
                type="text"
                value={followUp}
                onChange={(e) => setFollowUp(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && followUp.trim() && !generating) {
                    void runGeneration(followUp, htmlCode);
                  }
                }}
                placeholder="Mevcut kod üzerinde değişiklik iste (örn: 'Butonları büyüt ve dışa aktarma ekle')…"
                className="flex-1 bg-transparent px-2 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={generating || !followUp.trim()}
                onClick={() => void runGeneration(followUp, htmlCode)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-45 whitespace-nowrap shrink-0"
              >
                {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <span>Güncelle</span>}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-slate-800/80 bg-[#111622]/40 p-8 text-center">
            <Code2 className="h-9 w-9 text-slate-500" />
            <p className="mt-3 text-sm font-medium text-slate-200">Canlı kod atölyesi hazır</p>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              Yukarıdaki hazır fikirlerden birine tıkla veya kendi web aracını tarif et; üretilen uygulamayı anında test edip HTML olarak indirebilirsin.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
