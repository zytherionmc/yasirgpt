import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Code2,
  Download,
  FileJson,
  Image as ImageIcon,
  Menu,
  MessageSquare,
  MessageSquarePlus,
  PenTool,
  Search,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ChatView } from './components/ChatView.tsx';
import { CodeStudioView } from './components/CodeStudioView.tsx';
import { CommandPalette } from './components/CommandPalette.tsx';
import { ImagesView } from './components/ImagesView.tsx';
import { ToolsView } from './components/ToolsView.tsx';
import { MODELS, WRITING_TOOLS } from './data/tools.ts';
import type {
  ChatMessage,
  ChatModel,
  ChatSession,
  GeneratedImage,
  PersonaId,
  ThinkingDepth,
  ViewId,
} from './types.ts';

const STORAGE_KEYS = {
  model: 'ygpt:v3:model',
  sessions: 'ygpt:v3:sessions',
  activeSession: 'ygpt:v3:active-session',
  autoRead: 'ygpt:v2:autoread',
  customInstruction: 'ygpt:v3:custom-instruction',
  gallery: 'ygpt:v3:gallery',
};

const NAV_ITEMS: Array<{
  id: ViewId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'chat', label: 'Sohbet', icon: MessageSquare },
  { id: 'tools', label: 'Yazı Araçları', icon: PenTool },
  { id: 'code', label: 'Kod Stüdyosu', icon: Code2 },
  { id: 'images', label: 'Görsel Stüdyo', icon: ImageIcon },
];

function createEmptySession(): ChatSession {
  return {
    id: crypto.randomUUID(),
    title: 'Yeni Sohbet',
    persona: 'general',
    messages: [],
    updatedAt: Date.now(),
  };
}

function loadStoredModel(): ChatModel {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.model);
    if (saved && MODELS.some((m) => m.id === saved)) {
      return saved as ChatModel;
    }
  } catch {
    // ignore storage errors
  }
  return 'gemini-4-hydrogen';
}

function loadStoredSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.sessions);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return (parsed as ChatSession[]).map((s) => ({
          ...s,
          messages: Array.isArray(s.messages)
            ? s.messages.filter((m) => typeof m?.content === 'string' && m.content.trim().length > 0)
            : [],
        }));
      }
    }
    const legacy = localStorage.getItem('ygpt:v2:messages');
    if (legacy) {
      const parsedLegacy = JSON.parse(legacy);
      if (Array.isArray(parsedLegacy) && parsedLegacy.length > 0) {
        const cleaned = (parsedLegacy as ChatMessage[]).filter(
          (m) => typeof m?.content === 'string' && m.content.trim().length > 0
        );
        if (cleaned.length > 0) {
          return [
            {
              id: crypto.randomUUID(),
              title: String(cleaned[0]?.content || 'Önceki Sohbet').slice(0, 36),
              persona: 'general',
              messages: cleaned,
              updatedAt: Date.now(),
            },
          ];
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return [createEmptySession()];
}

function loadStoredGallery(): GeneratedImage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.gallery);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GeneratedImage[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<ViewId>('chat');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const [model, setModel] = useState<ChatModel>(loadStoredModel);
  const [sessions, setSessions] = useState<ChatSession[]>(loadStoredSessions);
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.activeSession);
      return saved || '';
    } catch {
      return '';
    }
  });
  const [sessionFilter, setSessionFilter] = useState('');
  const [selectedToolId, setSelectedToolId] = useState<string>(WRITING_TOOLS[0].id);
  const [gallery, setGallery] = useState<GeneratedImage[]>(loadStoredGallery);
  const [webSearch, setWebSearch] = useState(true);
  const [thinkingDepth, setThinkingDepth] = useState<ThinkingDepth>('low');
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [customInstruction, setCustomInstruction] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.customInstruction) || '';
    } catch {
      return '';
    }
  });

  const [autoRead, setAutoRead] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.autoRead) === '1';
    } catch {
      return false;
    }
  });
  const [apiConfigured, setApiConfigured] = useState<boolean | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const activeSession = useMemo(() => {
    return sessions.find((s) => s.id === activeSessionId) || sessions[0];
  }, [activeSessionId, sessions]);

  useEffect(() => {
    if (activeSession && activeSession.id !== activeSessionId) {
      setActiveSessionId(activeSession.id);
    }
  }, [activeSession, activeSessionId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    fetch('/api/config')
      .then((res) => (res.ok ? res.json() : { configured: true }))
      .then((data: { configured?: boolean }) => {
        setApiConfigured(Boolean(data.configured));
      })
      .catch(() => {
        setApiConfigured(true);
      });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.model, model);
    } catch {
      // ignore
    }
  }, [model]);

  useEffect(() => {
    try {
      const compactSessions = sessions.slice(0, 25).map((s) => ({
        ...s,
        messages: s.messages.slice(-40).map((m) => ({
          ...m,
          attachments: m.attachments?.map((a) => ({ name: a.name, isImage: a.isImage })),
        })),
      }));
      localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(compactSessions));
      if (activeSession?.id) {
        localStorage.setItem(STORAGE_KEYS.activeSession, activeSession.id);
      }
    } catch {
      // ignore quota errors
    }
  }, [activeSession?.id, sessions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.gallery, JSON.stringify(gallery.slice(0, 8)));
    } catch {
      // ignore quota errors
    }
  }, [gallery]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.customInstruction, customInstruction);
    } catch {
      // ignore
    }
  }, [customInstruction]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.autoRead, autoRead ? '1' : '0');
    } catch {
      // ignore
    }
    if (!autoRead && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [autoRead]);

  const activeNav = NAV_ITEMS.find((item) => item.id === activeView) || NAV_ITEMS[0];
  const selectedModelMeta = MODELS.find((m) => m.id === model) || MODELS[0];

  const filteredSessions = useMemo(() => {
    const q = sessionFilter.trim().toLocaleLowerCase('tr-TR');
    if (!q) return sessions;
    return sessions.filter((s) => s.title.toLocaleLowerCase('tr-TR').includes(q));
  }, [sessionFilter, sessions]);

  const handleSelectView = (view: ViewId) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    setConfirmClear(false);
  };

  const handleNewSession = () => {
    const created = createEmptySession();
    setSessions((prev) => [created, ...prev]);
    setActiveSessionId(created.id);
    setActiveView('chat');
    setMobileMenuOpen(false);
    setConfirmClear(false);
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fresh = createEmptySession();
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (activeSession?.id === id) {
        setActiveSessionId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleSessionMessagesChange = (updater: (prev: ChatMessage[]) => ChatMessage[]) => {
    if (!activeSession) return;
    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== activeSession.id) return s;
        const nextMessages = updater(s.messages);
        const firstUser = nextMessages.find((m) => m.role === 'user');
        const autoTitle =
          s.title === 'Yeni Sohbet' && firstUser
            ? firstUser.content.slice(0, 40)
            : s.title;
        return {
          ...s,
          title: autoTitle,
          messages: nextMessages,
          updatedAt: Date.now(),
        };
      })
    );
  };

  const handlePersonaChange = (persona: PersonaId) => {
    if (!activeSession) return;
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSession.id ? { ...s, persona } : s))
    );
  };

  const handleClearChat = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    if (!activeSession) return;
    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? { ...s, title: 'Yeni Sohbet', messages: [], updatedAt: Date.now() }
          : s
      )
    );
    setConfirmClear(false);
  };

  const handleExportSessionMd = () => {
    if (!activeSession || activeSession.messages.length === 0) return;
    const lines = [
      `# ${activeSession.title}`,
      '',
      ...activeSession.messages.map((m) =>
        m.role === 'user' ? `## Kullanıcı\n${m.content}\n` : `## YasırGPT\n${m.content}\n`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `yasirgpt-sohbet.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const triggerJsonDownload = (payload: unknown, filename: string) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportSessionJson = () => {
    if (!activeSession || activeSession.messages.length === 0) return;
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerJsonDownload(
      {
        app: 'YasırGPT',
        version: 1,
        exportedAt: new Date().toISOString(),
        session: activeSession,
      },
      `yasirgpt-sohbet-${dateStamp}.json`
    );
  };

  const handleExportAllJson = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerJsonDownload(
      {
        app: 'YasırGPT',
        version: 1,
        exportedAt: new Date().toISOString(),
        sessions,
      },
      `yasirgpt-yedek-${dateStamp}.json`
    );
    setBackupNotice('Tüm sohbet geçmişi JSON olarak indirildi.');
    window.setTimeout(() => setBackupNotice(null), 2600);
  };

  const handleImportBackupJson = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    file
      .text()
      .then((raw) => {
        const parsed = JSON.parse(raw) as {
          sessions?: unknown[];
          session?: unknown;
        };
        const rawList = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.sessions)
            ? parsed.sessions
            : parsed?.session
              ? [parsed.session]
              : null;

        if (!rawList || rawList.length === 0) {
          throw new Error('Geçersiz yedek yapısı');
        }

        const validPersonas = new Set<PersonaId>([
          'general',
          'developer',
          'researcher',
          'teacher',
          'writer',
          'strategist',
        ]);

        const imported: ChatSession[] = rawList
          .filter((item: unknown): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item: Record<string, unknown>) => {
            const rawMsgs: unknown[] = Array.isArray(item.messages) ? item.messages : [];
            const cleanMsgs: ChatMessage[] = rawMsgs
              .filter(
                (m: unknown): m is Record<string, unknown> =>
                  Boolean(
                    m &&
                      typeof m === 'object' &&
                      ((m as Record<string, unknown>).role === 'user' ||
                        (m as Record<string, unknown>).role === 'assistant') &&
                      typeof (m as Record<string, unknown>).content === 'string' &&
                      ((m as Record<string, unknown>).content as string).trim().length > 0
                  )
              )
              .map((m: Record<string, unknown>) => ({
                id: typeof m.id === 'string' ? m.id : crypto.randomUUID(),
                role: m.role as 'user' | 'assistant',
                content: m.content as string,
                createdAt: typeof m.createdAt === 'number' ? m.createdAt : Date.now(),
              }));

            const persona =
              typeof item.persona === 'string' && validPersonas.has(item.persona as PersonaId)
                ? (item.persona as PersonaId)
                : 'general';

            return {
              id: crypto.randomUUID(),
              title:
                typeof item.title === 'string' && item.title.trim()
                  ? item.title.trim().slice(0, 60)
                  : 'İçe Aktarılan Sohbet',
              persona,
              messages: cleanMsgs,
              updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
            };
          })
          .filter((s) => s.messages.length > 0);

        if (imported.length === 0) {
          throw new Error('Dosyada içe aktarılacak mesaj bulunamadı');
        }

        setSessions((prev) => [...imported, ...prev]);
        setActiveSessionId(imported[0].id);
        setActiveView('chat');
        setBackupNotice(`${imported.length} sohbet başarıyla yüklendi.`);
        window.setTimeout(() => setBackupNotice(null), 2600);
      })
      .catch(() => {
        setBackupNotice('Geçersiz JSON yedek dosyası.');
        window.setTimeout(() => setBackupNotice(null), 3000);
      });
  };

  const handleSendToolOutputToChat = (title: string, content: string) => {
    const created: ChatSession = {
      id: crypto.randomUUID(),
      title: `${title} Çıktısı`,
      persona: 'general',
      messages: [
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content,
          createdAt: Date.now(),
        },
      ],
      updatedAt: Date.now(),
    };
    setSessions((prev) => [created, ...prev]);
    setActiveSessionId(created.id);
    setActiveView('chat');
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#0B0E14] text-[#F3F5F9]">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-68 shrink-0 flex-col border-r border-slate-800/80 bg-[#0D1119] transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
          <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            YasırGPT
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleNewSession}
              title="Yeni sohbet başlat"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 text-slate-300 transition-colors hover:border-indigo-500/50 hover:text-white"
            >
              <MessageSquarePlus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
              aria-label="Menüyü kapat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <nav className="space-y-1 border-b border-slate-800/80 p-3" aria-label="Ana menü">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeView;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectView(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'border border-indigo-500/40 bg-indigo-600/20 text-white'
                    : 'border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-indigo-400' : ''}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex min-h-0 flex-1 flex-col p-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-medium text-slate-400">Sohbet Geçmişi</span>
            <span className="font-mono text-[11px] tabular-nums text-slate-500">
              {sessions.length}
            </span>
          </div>

          <div className="relative mb-2">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value)}
              placeholder="Sohbetlerde ara…"
              className="h-8 w-full rounded-lg border border-slate-800 bg-[#0B0E14] pl-8 pr-2.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto pr-0.5">
            {filteredSessions.map((session) => {
              const selected = session.id === activeSession?.id && activeView === 'chat';
              return (
                <div
                  key={session.id}
                  className={`group flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                    selected
                      ? 'bg-slate-800/90 text-white'
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSessionId(session.id);
                      setActiveView('chat');
                      setMobileMenuOpen(false);
                    }}
                    className="min-w-0 flex-1 truncate text-left"
                  >
                    {session.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSession(session.id)}
                    aria-label="Sohbeti sil"
                    className="rounded p-1 text-slate-500 opacity-0 transition-opacity hover:text-red-300 group-hover:opacity-100"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-2 border-t border-slate-800/70 pt-2.5">
            <input
              ref={backupInputRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={handleImportBackupJson}
            />
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleExportAllJson}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0E14] px-2 text-xs font-medium text-slate-300 transition-colors hover:border-indigo-500/50 hover:text-white whitespace-nowrap shrink-0"
              >
                <FileJson className="h-3.5 w-3.5 text-indigo-400" />
                <span>Yedek Al</span>
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0E14] px-2 text-xs font-medium text-slate-300 transition-colors hover:border-indigo-500/50 hover:text-white whitespace-nowrap shrink-0"
              >
                <Upload className="h-3.5 w-3.5 text-slate-400" />
                <span>Yükle</span>
              </button>
            </div>
            {backupNotice && (
              <p className="mt-1.5 truncate px-1 text-[11px] text-indigo-300">{backupNotice}</p>
            )}
          </div>
        </div>

        <div className="border-t border-slate-800/80 p-4">
          <label
            htmlFor="model-select"
            className="mb-1.5 block text-xs font-medium text-slate-400"
          >
            Aktif Model
          </label>
          <select
            id="model-select"
            value={model}
            onChange={(e) => setModel(e.target.value as ChatModel)}
            className="w-full rounded-xl border border-slate-800 bg-[#0B0E14] px-3 py-2 text-xs font-medium text-slate-100 focus:border-indigo-500 focus:outline-none"
          >
            {MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs text-slate-500">{selectedModelMeta.note}</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-800/80 bg-[#0B0E14] px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 text-slate-300 hover:bg-slate-800 lg:hidden"
              aria-label="Menüyü aç"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline">YasırGPT</span>
              <span className="hidden text-slate-600 sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-semibold text-white">{activeNav.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden sm:inline-flex h-9 items-center gap-2 rounded-lg border border-slate-800 bg-[#111622] px-3 text-xs text-slate-400 transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Hızlı Arama</span>
              <span className="font-mono text-[11px] text-slate-500">Ctrl+K</span>
            </button>

            {activeView === 'chat' && (
              <>
                <button
                  type="button"
                  onClick={() => setAutoRead((prev) => !prev)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    autoRead
                      ? 'border-indigo-500/50 bg-indigo-600/20 text-indigo-200'
                      : 'border-slate-800 bg-[#111622] text-slate-300 hover:text-white'
                  }`}
                >
                  {autoRead ? (
                    <Volume2 className="h-3.5 w-3.5 text-indigo-400" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden md:inline">
                    {autoRead ? 'Ses Açık' : 'Ses Kapalı'}
                  </span>
                </button>

                {activeSession && activeSession.messages.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={handleExportSessionJson}
                      title="Bu sohbeti JSON olarak yedekle"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111622] px-3 text-xs font-medium text-slate-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
                    >
                      <FileJson className="h-3.5 w-3.5 text-indigo-400" />
                      <span className="hidden md:inline">JSON</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExportSessionMd}
                      title="Sohbeti Markdown olarak indir"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111622] px-3 text-xs font-medium text-slate-300 transition-colors hover:text-white whitespace-nowrap shrink-0"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span className="hidden md:inline">.md</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleClearChat}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        confirmClear
                          ? 'border-red-500/60 bg-red-600/20 text-red-200 hover:bg-red-600/30'
                          : 'border-slate-800 bg-[#111622] text-slate-300 hover:text-white'
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{confirmClear ? 'Onayla' : 'Temizle'}</span>
                    </button>
                    {confirmClear && (
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="inline-flex h-9 items-center rounded-lg border border-slate-800 px-2.5 text-xs text-slate-400 hover:text-white whitespace-nowrap shrink-0"
                      >
                        Vazgeç
                      </button>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </header>

        {apiConfigured === false && (
          <div className="border-b border-amber-500/30 bg-amber-950/25 px-4 py-3 sm:px-8">
            <div className="mx-auto flex max-w-6xl items-start gap-3 text-xs leading-relaxed text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <p>
                Yapay zekâ bağlantısı için AI Studio ayarlarındaki <strong>Secrets</strong> bölümünde{' '}
                <code className="rounded bg-amber-950/60 px-1.5 py-0.5 font-mono text-amber-100">
                  GEMINI_API_KEY
                </code>{' '}
                tanımlı olmalıdır.
              </p>
            </div>
          </div>
        )}

        <main className="min-h-0 flex-1 overflow-hidden">
          {activeView === 'chat' && activeSession && (
            <ChatView
              model={model}
              persona={activeSession.persona}
              onPersonaChange={handlePersonaChange}
              customInstruction={customInstruction}
              onCustomInstructionChange={setCustomInstruction}
              webSearch={webSearch}
              onToggleWebSearch={() => setWebSearch((prev) => !prev)}
              thinkingDepth={thinkingDepth}
              onThinkingDepthChange={setThinkingDepth}
              messages={activeSession.messages}
              onMessagesChange={handleSessionMessagesChange}
              autoRead={autoRead}
              onApiStatusChange={setApiConfigured}
            />
          )}
          {activeView === 'tools' && (
            <ToolsView
              model={model}
              selectedToolId={selectedToolId}
              onSelectToolId={setSelectedToolId}
              onSendToChat={handleSendToolOutputToChat}
              onApiStatusChange={setApiConfigured}
            />
          )}
          {activeView === 'code' && (
            <CodeStudioView onApiStatusChange={setApiConfigured} />
          )}
          {activeView === 'images' && (
            <ImagesView
              gallery={gallery}
              onGalleryChange={setGallery}
              onApiStatusChange={setApiConfigured}
            />
          )}
        </main>
      </div>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onSelectView={handleSelectView}
        onNewChat={handleNewSession}
        onToggleWebSearch={() => setWebSearch((prev) => !prev)}
        webSearchEnabled={webSearch}
        onSelectTool={(toolId) => {
          setSelectedToolId(toolId);
          setActiveView('tools');
        }}
      />
    </div>
  );
}
