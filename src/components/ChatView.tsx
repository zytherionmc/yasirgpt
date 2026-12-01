import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  LayoutTemplate,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  Pencil,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PERSONAS, STARTER_PROMPTS } from '../data/tools.ts';
import type {
  ChatAttachment,
  ChatMessage,
  ChatModel,
  GroundingSource,
  PersonaId,
  ThinkingDepth,
} from '../types.ts';
import { MarkdownRenderer } from './MarkdownRenderer.tsx';
import { QuickTemplatesPanel } from './QuickTemplatesPanel.tsx';

interface ChatViewProps {
  model: ChatModel;
  persona: PersonaId;
  onPersonaChange: (persona: PersonaId) => void;
  customInstruction: string;
  onCustomInstructionChange: (value: string) => void;
  webSearch: boolean;
  onToggleWebSearch: () => void;
  thinkingDepth: ThinkingDepth;
  onThinkingDepthChange: (depth: ThinkingDepth) => void;
  messages: ChatMessage[];
  onMessagesChange: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void;
  autoRead: boolean;
  onApiStatusChange: (configured: boolean) => void;
}

interface SpeechRecognitionResultLike {
  transcript: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionResultLike>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const MAX_FILES = 3;
const MAX_FILE_BYTES = 8 * 1024 * 1024;

export function ChatView({
  model,
  persona,
  onPersonaChange,
  customInstruction,
  onCustomInstructionChange,
  webSearch,
  onToggleWebSearch,
  thinkingDepth,
  onThinkingDepthChange,
  messages,
  onMessagesChange,
  autoRead,
  onApiStatusChange,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [draftCustom, setDraftCustom] = useState(customInstruction);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceBaseRef = useRef('');

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    if (!textareaRef.current) return;
    textareaRef.current.style.height = 'auto';
    textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
  }, [input]);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) return;

    setSpeechSupported(true);
    const recognition = new Recognition();
    recognition.lang = 'tr-TR';
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      setInput(`${voiceBaseRef.current}${transcript}`.replace(/\s+/g, ' '));
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognitionRef.current = recognition;

    return () => {
      try {
        recognition.stop();
      } catch {
        // ignore stop errors
      }
    };
  }, []);

  const stopSpeech = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  };

  const speakText = (id: string, text: string) => {
    if (!('speechSynthesis' in window)) return;
    if (speakingId === id) {
      stopSpeech();
      return;
    }
    stopSpeech();
    const clean = text.replace(/```[\s\S]*?```/g, ' ').replace(/[#*`>_]/g, ' ').slice(0, 4000);
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = 'tr-TR';
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utter);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1400);
    });
  };

  const toggleMic = () => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    if (listening) {
      recognition.stop();
      return;
    }
    voiceBaseRef.current = input.trim() ? `${input.trim()} ` : '';
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  const ingestFiles = (picked: File[]) => {
    setNotice(null);
    picked.forEach((file) => {
      if (file.type === 'application/pdf') {
        setNotice(
          'PDF dosyaları tarayıcıda doğrudan çözümlenemiyor; metnini kopyalayıp yapıştırabilir veya görsel olarak yükleyebilirsiniz.'
        );
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setNotice(`${file.name} dosyası 8 MB sınırını aşıyor.`);
        return;
      }

      const isImage = file.type.startsWith('image/');
      if (isImage) {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (!dataUrl) return;
          setAttachments((prev) =>
            prev.length >= MAX_FILES
              ? prev
              : [
                  ...prev,
                  {
                    id: crypto.randomUUID(),
                    name: file.name,
                    isImage: true,
                    dataUrl,
                  },
                ]
          );
        };
        reader.readAsDataURL(file);
      } else {
        file.text().then((text) => {
          setAttachments((prev) =>
            prev.length >= MAX_FILES
              ? prev
              : [
                  ...prev,
                  {
                    id: crypto.randomUUID(),
                    name: file.name,
                    isImage: false,
                    text: text.slice(0, 40000),
                  },
                ]
          );
        });
      }
    });
  };

  const handleFilesSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files || []);
    event.target.value = '';
    ingestFiles(picked);
  };

  const callChatApi = async (
    historyMsgs: Array<{ role: 'user' | 'assistant'; content: unknown }>
  ) => {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        persona,
        customInstruction,
        webSearch,
        thinkingLevel: thinkingDepth,
        messages: historyMsgs,
      }),
    });

    const rawText = await response.text();
    let data: {
      content?: string;
      sources?: GroundingSource[];
      error?: string;
      code?: string;
    } = {};
    try {
      data = rawText ? (JSON.parse(rawText) as typeof data) : {};
    } catch {
      if (!response.ok) {
        throw new Error(`Sunucu hatası (HTTP ${response.status})`);
      }
      throw new Error('Sunucudan geçersiz yanıt biçimi alındı (JSON bekleniyordu).');
    }

    if (!response.ok) {
      if (data.code === 'MISSING_API_KEY') {
        onApiStatusChange(false);
      }
      throw new Error(data.error || `Sunucu hatası (HTTP ${response.status})`);
    }

    onApiStatusChange(true);
    return {
      content: data.content || '',
      sources: Array.isArray(data.sources) ? data.sources : [],
    };
  };

  const sendMessage = async (overrideText?: string) => {
    const trimmed = (overrideText ?? input).trim();
    if ((!trimmed && attachments.length === 0) || sending) return;

    setNotice(null);
    const currentFiles = attachments;
    const textFiles = currentFiles.filter((f) => !f.isImage);
    const imageFiles = currentFiles.filter((f) => f.isImage && f.dataUrl);

    let fullPrompt = trimmed || 'Eklediğim dosyayı incele ve özetle.';
    if (textFiles.length > 0) {
      fullPrompt +=
        '\n\n--- Ekli dosyalar ---\n' +
        textFiles.map((f) => `### ${f.name}\n${f.text || ''}`).join('\n\n');
    }

    const userDisplayText =
      trimmed || `Ekli dosyalar: ${currentFiles.map((f) => f.name).join(', ')}`;

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: userDisplayText,
      attachments: currentFiles.map((f) => ({
        name: f.name,
        isImage: f.isImage,
        previewUrl: f.dataUrl,
      })),
      createdAt: Date.now(),
    };

    const historyPayload = messages
      .filter((m) => !m.isError && m.content.trim().length > 0)
      .slice(-16)
      .map((m) => ({ role: m.role, content: m.content.trim() }));

    const currentContent =
      imageFiles.length > 0
        ? [
            { type: 'text' as const, text: fullPrompt },
            ...imageFiles.map((img) => ({
              type: 'image_url' as const,
              image_url: { url: img.dataUrl! },
            })),
          ]
        : fullPrompt;

    onMessagesChange((prev) => [...prev, userMsg]);
    if (!overrideText) setInput('');
    setAttachments([]);
    setSending(true);

    try {
      const result = await callChatApi([
        ...historyPayload,
        { role: 'user', content: currentContent },
      ]);

      if (!result.content.trim()) {
        throw new Error('Modelden boş yanıt döndü, lütfen tekrar deneyin.');
      }

      const replyId = crypto.randomUUID();
      onMessagesChange((prev) => [
        ...prev,
        {
          id: replyId,
          role: 'assistant',
          content: result.content,
          sources: result.sources,
          createdAt: Date.now(),
        },
      ]);

      if (autoRead && result.content) {
        speakText(replyId, result.content);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Beklenmeyen bir hata oluştu.';
      onMessagesChange((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: message,
          createdAt: Date.now(),
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleRegenerateFrom = async (assistantIndex: number) => {
    if (sending) return;
    const sliced = messages
      .slice(0, assistantIndex)
      .filter((m) => !m.isError && m.content.trim().length > 0);
    if (sliced.length === 0) return;

    onMessagesChange(() => sliced);
    setSending(true);
    try {
      const payload = sliced.slice(-16).map((m) => ({ role: m.role, content: m.content.trim() }));
      const result = await callChatApi(payload);
      if (!result.content.trim()) {
        throw new Error('Modelden boş yanıt döndü, lütfen tekrar deneyin.');
      }
      const replyId = crypto.randomUUID();
      onMessagesChange((prev) => [
        ...prev,
        {
          id: replyId,
          role: 'assistant',
          content: result.content,
          sources: result.sources,
          createdAt: Date.now(),
        },
      ]);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Yeniden üretilemedi.';
      onMessagesChange((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: message,
          createdAt: Date.now(),
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSaveEditedMessage = async (msgIndex: number) => {
    const trimmed = editingText.trim();
    if (!trimmed || sending) return;

    const updatedUserMsg: ChatMessage = {
      ...messages[msgIndex],
      content: trimmed,
      createdAt: Date.now(),
    };
    const prefix = [...messages.slice(0, msgIndex), updatedUserMsg].filter(
      (m) => !m.isError && m.content.trim().length > 0
    );

    setEditingMsgId(null);
    setEditingText('');
    onMessagesChange(() => prefix);
    setSending(true);

    try {
      const payload = prefix.slice(-16).map((m) => ({ role: m.role, content: m.content.trim() }));
      const result = await callChatApi(payload);
      if (!result.content.trim()) {
        throw new Error('Modelden boş yanıt döndü, lütfen tekrar deneyin.');
      }
      onMessagesChange((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: result.content,
          sources: result.sources,
          createdAt: Date.now(),
        },
      ]);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Yanıt alınamadı.';
      onMessagesChange((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: message,
          createdAt: Date.now(),
          isError: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void sendMessage();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  };

  const handleInsertTemplate = (prompt: string) => {
    setInput((prev) => (prev.trim() ? `${prev.trim()}\n\n${prompt}` : prompt));
    setTemplatesOpen(false);
    window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const handleSendTemplate = (prompt: string) => {
    setTemplatesOpen(false);
    void sendMessage(prompt);
  };

  return (
    <div
      className="relative flex h-full min-h-0 flex-col"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const dropped = Array.from(e.dataTransfer.files || []);
        if (dropped.length) ingestFiles(dropped);
      }}
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-4 z-20 flex items-center justify-center rounded-2xl border-2 border-dashed border-indigo-400 bg-indigo-950/50 backdrop-blur-xs">
          <p className="text-sm font-medium text-indigo-100">
            Görsel veya kod dosyasını sohbete eklemek için bırakın
          </p>
        </div>
      )}

      <div className="border-b border-slate-800/70 bg-[#0D1119]/70 px-4 py-2.5 sm:px-8">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Asistan rolü"
              value={persona}
              onChange={(e) => onPersonaChange(e.target.value as PersonaId)}
              className="h-8 rounded-lg border border-slate-800 bg-[#111622] px-2.5 text-xs font-medium text-slate-200 focus:border-indigo-500 focus:outline-none"
            >
              {PERSONAS.map((p) => (
                <option key={p.id} value={p.id}>
                  Rol: {p.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Düşünme derinliği"
              value={thinkingDepth}
              onChange={(e) => onThinkingDepthChange(e.target.value as ThinkingDepth)}
              className="h-8 rounded-lg border border-slate-800 bg-[#111622] px-2.5 text-xs font-medium text-slate-200 focus:border-indigo-500 focus:outline-none"
            >
              <option value="low">Hız: Hızlı</option>
              <option value="medium">Hız: Dengeli</option>
              <option value="high">Hız: Derin Analiz</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTemplatesOpen((prev) => !prev)}
              aria-expanded={templatesOpen}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                templatesOpen
                  ? 'border-indigo-500/60 bg-indigo-600/20 text-indigo-200'
                  : 'border-slate-800 bg-[#111622] text-slate-300 hover:text-white'
              }`}
            >
              <LayoutTemplate className="h-3.5 w-3.5" />
              <span>Hızlı Şablonlar</span>
            </button>

            <button
              type="button"
              onClick={onToggleWebSearch}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                webSearch
                  ? 'border-indigo-500/60 bg-indigo-600/20 text-indigo-200'
                  : 'border-slate-800 bg-[#111622] text-slate-400 hover:text-white'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{webSearch ? 'Web Araması Açık' : 'Web Araması'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDraftCustom(customInstruction);
                setShowCustomModal(true);
              }}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                customInstruction.trim()
                  ? 'border-indigo-500/50 bg-indigo-600/15 text-indigo-200'
                  : 'border-slate-800 bg-[#111622] text-slate-400 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Özel Talimat</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          {messages.length === 0 ? (
            <div className="flex flex-col items-start justify-center py-10 sm:py-16">
              <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl text-balance">
                YasırGPT ile çalışmaya başla
              </h2>
              <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-slate-400">
                Canlı web araması, görsel/dosya analizi, farklı uzman rolleri ve sesli iletişim tek ekranda.
              </p>

              <div className="mt-8 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="rounded-xl border border-slate-800 bg-[#111622] px-4 py-3.5 text-left text-sm leading-relaxed text-slate-300 transition-colors hover:border-indigo-500/50 hover:bg-[#161C2C] hover:text-white"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message, index) => {
              const isUser = message.role === 'user';
              if (isUser) {
                const isEditing = editingMsgId === message.id;
                return (
                  <div key={message.id} className="group flex flex-col items-end gap-2">
                    {message.attachments && message.attachments.length > 0 && (
                      <div className="flex flex-wrap justify-end gap-2">
                        {message.attachments.map((att, idx) =>
                          att.isImage && att.previewUrl ? (
                            <img
                              key={`${att.name}-${idx}`}
                              src={att.previewUrl}
                              alt={att.name}
                              referrerPolicy="no-referrer"
                              className="h-24 w-24 rounded-xl border border-slate-800 object-cover"
                            />
                          ) : (
                            <div
                              key={`${att.name}-${idx}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111622] px-2.5 py-1.5 text-xs text-slate-300"
                            >
                              <FileText className="h-3.5 w-3.5 text-indigo-400" />
                              <span className="max-w-[160px] truncate">{att.name}</span>
                            </div>
                          )
                        )}
                      </div>
                    )}

                    {isEditing ? (
                      <div className="w-full max-w-xl rounded-2xl border border-indigo-500/50 bg-[#111622] p-3">
                        <textarea
                          rows={3}
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          className="w-full resize-none bg-transparent text-sm text-slate-100 focus:outline-none"
                        />
                        <div className="mt-2 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingMsgId(null)}
                            className="rounded-lg border border-slate-800 px-3 py-1 text-xs text-slate-300 hover:text-white"
                          >
                            İptal
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSaveEditedMessage(index)}
                            className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-500"
                          >
                            Kaydet ve Gönder
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 max-w-[88%]">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMsgId(message.id);
                            setEditingText(message.content);
                          }}
                          title="Mesajı düzenle"
                          className="mt-2 rounded-lg p-1.5 text-slate-500 opacity-0 transition-opacity hover:bg-slate-800 hover:text-slate-200 group-hover:opacity-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <div className="rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-3 text-[14.5px] leading-relaxed text-white">
                          <p className="whitespace-pre-wrap break-words">{message.content}</p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <div key={message.id} className="flex flex-col items-start gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="font-medium text-indigo-300">YasırGPT</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {new Date(message.createdAt).toLocaleTimeString('tr-TR', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div
                    className={`w-full rounded-2xl rounded-tl-sm border px-5 py-4 ${
                      message.isError
                        ? 'border-red-500/40 bg-red-950/20 text-red-200'
                        : 'border-slate-800 bg-[#111622] text-slate-100'
                    }`}
                  >
                    {message.isError ? (
                      <p className="text-sm leading-relaxed">{message.content}</p>
                    ) : (
                      <MarkdownRenderer content={message.content} />
                    )}

                    {message.sources && message.sources.length > 0 && (
                      <div className="mt-4 border-t border-slate-800/80 pt-3">
                        <p className="mb-2 text-xs font-medium text-slate-400">Web Kaynakları</p>
                        <div className="flex flex-wrap gap-2">
                          {message.sources.map((src) => (
                            <a
                              key={src.url}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex max-w-[240px] items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0B0E14] px-2.5 py-1 text-xs text-indigo-300 transition-colors hover:border-indigo-500/50 hover:text-indigo-200"
                            >
                              <ExternalLink className="h-3 w-3 shrink-0" />
                              <span className="truncate">{src.title}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {!message.isError && (
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-2.5">
                        <button
                          type="button"
                          onClick={() => speakText(message.id, message.content)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 whitespace-nowrap shrink-0"
                        >
                          {speakingId === message.id ? (
                            <VolumeX className="h-3.5 w-3.5 text-indigo-400" />
                          ) : (
                            <Volume2 className="h-3.5 w-3.5" />
                          )}
                          <span>{speakingId === message.id ? 'Durdur' : 'Sesli Oku'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(message.id, message.content)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 whitespace-nowrap shrink-0"
                        >
                          {copiedId === message.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedId === message.id ? 'Kopyalandı' : 'Kopyala'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={sending}
                          onClick={() => void handleRegenerateFrom(index)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 disabled:opacity-40 whitespace-nowrap shrink-0"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Yeniden Üret</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-slate-800 bg-[#111622] px-4 py-3.5 text-sm text-slate-300">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
              <span>
                {webSearch ? 'Web araması yapılıyor ve yanıt hazırlanıyor…' : 'YasırGPT yanıt hazırlıyor…'}
              </span>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      <QuickTemplatesPanel
        open={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        onInsertTemplate={handleInsertTemplate}
        onSendTemplate={handleSendTemplate}
        sending={sending}
      />

      <div className="border-t border-slate-800/80 bg-[#0B0E14] px-4 py-4 sm:px-8">
        <div className="mx-auto max-w-3xl">
          {notice && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-200">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="rounded p-1 hover:bg-amber-900/40"
                aria-label="Uyarıyı kapat"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {attachments.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {attachments.map((file) => (
                <div
                  key={file.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#111622] px-3 py-1.5 text-xs text-slate-200"
                >
                  {file.isImage ? (
                    <ImageIcon className="h-3.5 w-3.5 text-indigo-400" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 text-indigo-400" />
                  )}
                  <span className="max-w-[180px] truncate">{file.name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((item) => item.id !== file.id))
                    }
                    className="rounded p-0.5 text-slate-400 transition-colors hover:text-red-400"
                    aria-label={`${file.name} dosyasını kaldır`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleFormSubmit}
            className="flex items-end gap-2 rounded-2xl border border-slate-800 bg-[#111622] p-2 focus-within:border-indigo-500/60"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              hidden
              accept="image/*,.txt,.md,.csv,.json,.js,.ts,.tsx,.py,.html,.css,.xml,.yml,.yaml"
              onChange={handleFilesSelected}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={attachments.length >= MAX_FILES}
              title="Görsel veya metin dosyası ekle (sürükle-bırak destekli)"
              aria-label="Dosya ekle"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-white disabled:opacity-40"
            >
              <Paperclip className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setTemplatesOpen((prev) => !prev)}
              title="Hızlı Yanıt Şablonları"
              aria-label="Hızlı Yanıt Şablonları"
              aria-expanded={templatesOpen}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                templatesOpen
                  ? 'bg-indigo-600/20 text-indigo-300'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <LayoutTemplate className="h-4 w-4" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Bir şey sor, dosya sürükle veya web aramasını aç…"
              className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent py-2 text-[14.5px] leading-relaxed text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />

            {speechSupported && (
              <button
                type="button"
                onClick={toggleMic}
                title={listening ? 'Dinlemeyi durdur' : 'Sesle yaz'}
                aria-label={listening ? 'Dinlemeyi durdur' : 'Sesle yaz'}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  listening
                    ? 'bg-red-500/20 text-red-300'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            )}

            <button
              type="submit"
              disabled={sending || (!input.trim() && attachments.length === 0)}
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              <span className="hidden sm:inline">Gönder</span>
            </button>
          </form>
        </div>
      </div>

      {showCustomModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4"
          onClick={() => setShowCustomModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#111622] p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Özel Sistem Talimatı</h3>
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              YasırGPT&apos;nin her yanıtta uymasını istediğin kuralları, hitap biçimini veya format tercihlerini yaz.
            </p>
            <textarea
              rows={5}
              value={draftCustom}
              onChange={(e) => setDraftCustom(e.target.value)}
              placeholder="Örn: Yanıtlarını kısa madde işaretleriyle ver, kod örneklerinde TypeScript kullan."
              className="mt-4 w-full rounded-xl border border-slate-800 bg-[#0B0E14] p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraftCustom('');
                  onCustomInstructionChange('');
                  setShowCustomModal(false);
                }}
                className="rounded-xl border border-slate-800 px-3.5 py-2 text-xs text-slate-300 hover:text-white"
              >
                Temizle
              </button>
              <button
                type="button"
                onClick={() => {
                  onCustomInstructionChange(draftCustom.trim());
                  setShowCustomModal(false);
                }}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500"
              >
                Kaydet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
