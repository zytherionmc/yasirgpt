import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Download,
  Loader2,
  Play,
  RotateCcw,
  Search,
} from 'lucide-react';
import { TOOL_CATEGORIES, WRITING_TOOLS } from '../data/tools.ts';
import type { ChatModel, ToolCategory, ToolRunHistory } from '../types.ts';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';

interface ToolsViewProps {
  model: ChatModel;
  selectedToolId: string;
  onSelectToolId: (id: string) => void;
  onSendToChat: (title: string, content: string) => void;
  onApiStatusChange: (configured: boolean) => void;
}

export function ToolsView({
  model,
  selectedToolId,
  onSelectToolId,
  onSendToChat,
  onApiStatusChange,
}: ToolsViewProps) {
  const [category, setCategory] = useState<ToolCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [option, setOption] = useState<string>('');
  const [tone, setTone] = useState<string>('Doğal');
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<ToolRunHistory[]>(() => {
    try {
      const raw = localStorage.getItem('ygpt:v3:tool-history');
      return raw ? (JSON.parse(raw) as ToolRunHistory[]) : [];
    } catch {
      return [];
    }
  });

  const activeTool = useMemo(
    () => WRITING_TOOLS.find((t) => t.id === selectedToolId) || WRITING_TOOLS[0],
    [selectedToolId]
  );

  const effectiveOption = useMemo(() => {
    if (activeTool.options.length === 0) return '';
    return activeTool.options.includes(option) ? option : activeTool.options[0];
  }, [activeTool, option]);

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return WRITING_TOOLS.filter((tool) => {
      if (category !== 'all' && tool.category !== category) return false;
      if (!q) return true;
      return (
        tool.name.toLocaleLowerCase('tr-TR').includes(q) ||
        tool.description.toLocaleLowerCase('tr-TR').includes(q)
      );
    });
  }, [category, searchQuery]);

  const handleToolChange = (nextId: string) => {
    onSelectToolId(nextId);
    const nextTool = WRITING_TOOLS.find((t) => t.id === nextId);
    setOption(nextTool?.options[0] || '');
    setError('');
  };

  const handleRun = async () => {
    const trimmed = input.trim();
    setError('');
    if (!trimmed) {
      setError('Çalıştırmadan önce girdi alanına bir metin veya konu yazın.');
      return;
    }

    setRunning(true);
    setOutput('');

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'user', content: activeTool.buildPrompt(trimmed, effectiveOption, tone) },
          ],
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        content?: string;
        error?: string;
        code?: string;
      };

      if (!response.ok) {
        if (data.code === 'MISSING_API_KEY') {
          onApiStatusChange(false);
        }
        throw new Error(data.error || `HTTP ${response.status}`);
      }

      onApiStatusChange(true);
      const resultText = data.content || '';
      setOutput(resultText);

      if (resultText) {
        const nextEntry: ToolRunHistory = {
          id: crypto.randomUUID(),
          toolId: activeTool.id,
          toolName: activeTool.name,
          inputPreview: trimmed.slice(0, 70),
          output: resultText,
          createdAt: Date.now(),
        };
        setHistory((prev) => {
          const updated = [nextEntry, ...prev].slice(0, 12);
          try {
            localStorage.setItem('ygpt:v3:tool-history', JSON.stringify(updated));
          } catch {
            // ignore quota errors
          }
          return updated;
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İşlem sırasında bir hata oluştu.');
    } finally {
      setRunning(false);
    }
  };

  const handleCopy = () => {
    if (!output) return;
    navigator.clipboard.writeText(output).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    });
  };

  const handleDownloadMd = () => {
    if (!output) return;
    const blob = new Blob([`# ${activeTool.name}\n\n${output}`], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeTool.id}-cikti.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full overflow-y-auto px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-white">24 Hazır Yazı ve Teknik Araç</h2>
            <p className="mt-1 text-sm text-slate-400">
              Kategoriye göre filtrele, aracını seç, çıktıyı indir veya sohbete aktararak devam et.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Araç ara…"
              className="h-10 w-full rounded-xl border border-slate-800 bg-[#111622] pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800/80 pb-3">
          {TOOL_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                category === cat.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {filteredTools.map((tool) => {
            const active = tool.id === activeTool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => handleToolChange(tool.id)}
                className={`rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap truncate ${
                  active
                    ? 'border-indigo-500/60 bg-indigo-600/20 text-white'
                    : 'border-slate-800 bg-[#111622] text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                {tool.name}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#111622] p-5">
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-semibold text-white">{activeTool.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  {activeTool.description}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {activeTool.options.length > 0 && (
                  <div>
                    <label
                      htmlFor="tool-option"
                      className="mb-1.5 block text-xs font-medium text-slate-300"
                    >
                      {activeTool.optionLabel || 'Seçenek'}
                    </label>
                    <select
                      id="tool-option"
                      value={effectiveOption}
                      onChange={(e) => setOption(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                    >
                      {activeTool.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="tool-tone"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Anlatım Tonu
                  </label>
                  <select
                    id="tool-tone"
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-[#0B0E14] px-3.5 py-2.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="Doğal">Doğal</option>
                    <option value="Profesyonel">Profesyonel</option>
                    <option value="Kısa ve öz">Kısa ve öz</option>
                    <option value="Detaylı">Detaylı</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="tool-input"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Girdi
                </label>
                <textarea
                  id="tool-input"
                  rows={8}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={activeTool.placeholder}
                  className="w-full resize-y rounded-xl border border-slate-800 bg-[#0B0E14] p-3.5 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {error && (
                <p className="rounded-xl border border-red-500/40 bg-red-950/25 px-3.5 py-2.5 text-xs text-red-200">
                  {error}
                </p>
              )}
            </div>

            <div className="mt-5 flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleRun}
                disabled={running}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {running ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                <span>{running ? 'Üretiliyor…' : 'Çalıştır'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setInput('');
                  setOutput('');
                  setError('');
                }}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-800 px-3.5 text-sm text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Sıfırla</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col rounded-2xl border border-slate-800 bg-[#111622] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
              <span className="text-sm font-medium text-slate-200">Sonuç</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => output && onSendToChat(activeTool.name, output)}
                  disabled={!output}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                  <span>Sohbete Aktar</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadMd}
                  disabled={!output}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>.md</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!output}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copied ? 'Kopyalandı' : 'Kopyala'}</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {running ? (
                <div className="flex h-full min-h-[220px] items-center justify-center gap-2.5 text-sm text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                  <span>{activeTool.name} çıktısı hazırlanıyor…</span>
                </div>
              ) : output ? (
                <MarkdownRenderer content={output} />
              ) : (
                <div className="flex h-full min-h-[220px] flex-col items-center justify-center text-center">
                  <p className="text-sm font-medium text-slate-300">Henüz çıktı üretilmedi</p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
                    Sol alana girdini yazıp Çalıştır butonuna bastığında sonuç burada biçimlendirilmiş olarak görünür.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {history.length > 0 && (
          <div className="rounded-2xl border border-slate-800 bg-[#111622] p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <Clock className="h-4 w-4 text-indigo-400" />
                <span>Son Araç Çıktıları</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHistory([]);
                  try {
                    localStorage.removeItem('ygpt:v3:tool-history');
                  } catch {
                    // ignore
                  }
                }}
                className="text-xs text-slate-400 hover:text-white"
              >
                Geçmişi Temizle
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {history.slice(0, 6).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectToolId(item.toolId);
                    setOutput(item.output);
                  }}
                  className="rounded-xl border border-slate-800 bg-[#0B0E14] px-3.5 py-2.5 text-left transition-colors hover:border-indigo-500/40"
                >
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-medium text-indigo-300">{item.toolName}</span>
                    <span className="tabular-nums">
                      {new Date(item.createdAt).toLocaleTimeString('tr-TR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-300">{item.inputPreview}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
