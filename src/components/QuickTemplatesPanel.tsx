import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CornerDownLeft,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_QUICK_TEMPLATES,
  QUICK_TEMPLATE_CATEGORIES,
} from '../data/tools.ts';
import type { QuickTemplate, QuickTemplateCategory } from '../types.ts';

interface QuickTemplatesPanelProps {
  open: boolean;
  onClose: () => void;
  onInsertTemplate: (prompt: string) => void;
  onSendTemplate: (prompt: string) => void;
  sending: boolean;
}

const CUSTOM_TEMPLATES_STORAGE_KEY = 'ygpt:v1:quick-templates';

const CATEGORY_LABELS: Record<Exclude<QuickTemplateCategory, 'all'>, string> = {
  followup: 'Takip Komutları',
  writing: 'Yazı & Çeviri',
  code: 'Kod & Teknik',
  planning: 'Plan & Analiz',
  custom: 'Özel',
};

function loadCustomTemplates(): QuickTemplate[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item: unknown): item is Record<string, unknown> =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof (item as Record<string, unknown>).title === 'string' &&
              typeof (item as Record<string, unknown>).prompt === 'string'
          )
      )
      .map((item) => ({
        id: typeof item.id === 'string' ? item.id : crypto.randomUUID(),
        title: (item.title as string).trim().slice(0, 60),
        category: 'custom' as const,
        prompt: (item.prompt as string).trim().slice(0, 2000),
        isCustom: true,
      }))
      .filter((t) => t.title.length > 0 && t.prompt.length > 0);
  } catch {
    return [];
  }
}

export function QuickTemplatesPanel({
  open,
  onClose,
  onInsertTemplate,
  onSendTemplate,
  sending,
}: QuickTemplatesPanelProps) {
  const [category, setCategory] = useState<QuickTemplateCategory>('all');
  const [query, setQuery] = useState('');
  const [customTemplates, setCustomTemplates] = useState<QuickTemplate[]>(loadCustomTemplates);
  const [creating, setCreating] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftPrompt, setDraftPrompt] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(customTemplates));
    } catch {
      // ignore storage quota errors
    }
  }, [customTemplates]);

  const allTemplates = useMemo(
    () => [...customTemplates, ...DEFAULT_QUICK_TEMPLATES],
    [customTemplates]
  );

  const filteredTemplates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allTemplates.filter((tpl) => {
      if (category !== 'all' && tpl.category !== category) return false;
      if (!q) return true;
      return (
        tpl.title.toLowerCase().includes(q) ||
        tpl.prompt.toLowerCase().includes(q)
      );
    });
  }, [allTemplates, category, query]);

  if (!open) return null;

  const handleSaveCustom = (event: React.FormEvent) => {
    event.preventDefault();
    const title = draftTitle.trim();
    const prompt = draftPrompt.trim();
    if (!title || !prompt) {
      setFormError('Lütfen hem başlık hem de şablon metnini girin.');
      return;
    }

    const created: QuickTemplate = {
      id: crypto.randomUUID(),
      title: title.slice(0, 60),
      category: 'custom',
      prompt: prompt.slice(0, 2000),
      isCustom: true,
    };

    setCustomTemplates((prev) => [created, ...prev]);
    setDraftTitle('');
    setDraftPrompt('');
    setFormError(null);
    setCreating(false);
    setCategory('custom');
  };

  const handleDeleteCustom = (id: string) => {
    setCustomTemplates((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <section
      aria-label="Hızlı Yanıt Şablonları"
      className="border-t border-slate-800/80 bg-[#0D1119] px-4 py-3.5 sm:px-8"
    >
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <h3 className="font-semibold text-white">Hızlı Yanıt Şablonları</h3>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="tabular-nums text-slate-400">
              {filteredTemplates.length} şablon
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCreating((prev) => !prev);
                setFormError(null);
              }}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-800 bg-[#111622] px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-indigo-500/50 hover:text-white whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5 text-indigo-400" />
              <span>{creating ? 'Vazgeç' : 'Yeni Şablon'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Hızlı Yanıt Şablonlarını kapat"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-800 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {creating && (
          <form
            onSubmit={handleSaveCustom}
            className="mt-3 rounded-xl border border-slate-800 bg-[#111622] p-3"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Şablon başlığı (örn: Haftalık Rapor)"
                maxLength={60}
                className="h-8 rounded-lg border border-slate-800 bg-[#0B0E14] px-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="submit"
                  className="inline-flex h-8 items-center rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white transition-colors hover:bg-indigo-500 whitespace-nowrap shrink-0"
                >
                  Şablonu Kaydet
                </button>
              </div>
            </div>
            <textarea
              rows={2}
              value={draftPrompt}
              onChange={(e) => setDraftPrompt(e.target.value)}
              placeholder="Sık kullandığın soru veya komutu buraya yaz…"
              maxLength={2000}
              className="mt-2 w-full resize-none rounded-lg border border-slate-800 bg-[#0B0E14] p-2.5 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            {formError && <p className="mt-1.5 text-xs text-red-300">{formError}</p>}
          </form>
        )}

        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
            {QUICK_TEMPLATE_CATEGORIES.map((cat) => {
              const active = cat.id === category;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-indigo-600/20 text-indigo-200 border border-indigo-500/50'
                      : 'border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-52 shrink-0">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Şablonlarda ara…"
              className="h-8 w-full rounded-lg border border-slate-800 bg-[#111622] pl-8 pr-2.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-3 max-h-60 overflow-y-auto pr-1">
          {filteredTemplates.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-[#111622] px-4 py-6 text-center">
              <p className="text-xs text-slate-400">
                {category === 'custom' && customTemplates.length === 0
                  ? 'Henüz kendi şablonunu eklemedin.'
                  : 'Aramanla eşleşen bir şablon bulunamadı.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (category === 'custom' && customTemplates.length === 0) {
                    setCreating(true);
                  } else {
                    setCategory('all');
                    setQuery('');
                  }
                }}
                className="mt-2.5 inline-flex h-8 items-center rounded-lg border border-slate-700 bg-[#0B0E14] px-3 text-xs font-medium text-slate-200 hover:border-indigo-500/50 hover:text-white whitespace-nowrap shrink-0"
              >
                {category === 'custom' && customTemplates.length === 0
                  ? 'İlk Şablonunu Oluştur'
                  : 'Filtreleri Sıfırla'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {filteredTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-slate-800 bg-[#111622] p-3 transition-colors hover:border-slate-700"
                >
                  <div className="min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-white">
                          {tpl.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {CATEGORY_LABELS[tpl.category]}
                        </p>
                      </div>
                      {tpl.isCustom && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustom(tpl.id)}
                          aria-label={`${tpl.title} şablonunu sil`}
                          className="rounded p-1 text-slate-500 transition-colors hover:bg-slate-800 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-300">
                      {tpl.prompt}
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => onInsertTemplate(tpl.prompt)}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-800 bg-[#0B0E14] px-2.5 text-[11px] font-medium text-slate-300 transition-colors hover:border-indigo-500/50 hover:text-white whitespace-nowrap shrink-0"
                    >
                      <CornerDownLeft className="h-3 w-3" />
                      <span>Kutuya Ekle</span>
                    </button>
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => onSendTemplate(tpl.prompt)}
                      className="inline-flex h-7 items-center gap-1 rounded-lg bg-indigo-600/90 px-2.5 text-[11px] font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-45 whitespace-nowrap shrink-0"
                    >
                      <ArrowUpRight className="h-3 w-3" />
                      <span>Gönder</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
