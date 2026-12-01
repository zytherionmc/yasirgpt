import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Code2,
  Globe,
  Image as ImageIcon,
  MessageSquarePlus,
  PenTool,
  Search,
  X,
} from 'lucide-react';
import { WRITING_TOOLS } from '../data/tools.ts';
import type { ViewId } from '../types.ts';

interface CommandItem {
  id: string;
  label: string;
  section: string;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSelectView: (view: ViewId) => void;
  onNewChat: () => void;
  onToggleWebSearch: () => void;
  webSearchEnabled: boolean;
  onSelectTool: (toolId: string) => void;
}

export function CommandPalette({
  open,
  onClose,
  onSelectView,
  onNewChat,
  onToggleWebSearch,
  webSearchEnabled,
  onSelectTool,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const items = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      {
        id: 'new-chat',
        label: 'Yeni Sohbet Başlat',
        section: 'Eylemler',
        hint: 'Sohbet',
        icon: MessageSquarePlus,
        run: () => {
          onNewChat();
          onClose();
        },
      },
      {
        id: 'toggle-web',
        label: webSearchEnabled ? 'Canlı Web Aramasını Kapat' : 'Canlı Web Aramasını Aç',
        section: 'Eylemler',
        hint: 'Google Arama',
        icon: Globe,
        run: () => {
          onToggleWebSearch();
          onClose();
        },
      },
      {
        id: 'nav-code',
        label: 'Kod Stüdyosu (Canlı Önizleme)',
        section: 'Çalışma Alanları',
        icon: Code2,
        run: () => {
          onSelectView('code');
          onClose();
        },
      },
      {
        id: 'nav-images',
        label: 'Görsel Stüdyo',
        section: 'Çalışma Alanları',
        icon: ImageIcon,
        run: () => {
          onSelectView('images');
          onClose();
        },
      },
    ];

    const toolItems: CommandItem[] = WRITING_TOOLS.map((tool) => ({
      id: `tool-${tool.id}`,
      label: tool.name,
      section: 'Yazı & Teknik Araçlar',
      hint: tool.description,
      icon: PenTool,
      run: () => {
        onSelectTool(tool.id);
        onClose();
      },
    }));

    return [...base, ...toolItems];
  }, [onClose, onNewChat, onSelectTool, onSelectView, onToggleWebSearch, webSearchEnabled]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (!q) return items.slice(0, 12);
    return items.filter(
      (item) =>
        item.label.toLocaleLowerCase('tr-TR').includes(q) ||
        (item.hint && item.hint.toLocaleLowerCase('tr-TR').includes(q)) ||
        item.section.toLocaleLowerCase('tr-TR').includes(q)
    );
  }, [items, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-20 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-800 bg-[#111622] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-800 px-4 py-3">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Araç, çalışma alanı veya komut ara…"
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">Eşleşen komut bulunamadı.</p>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.run}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors hover:bg-slate-800/70"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0 text-indigo-400" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-100">{item.label}</p>
                      {item.hint && (
                        <p className="truncate text-xs text-slate-500">{item.hint}</p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-500">{item.section}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
