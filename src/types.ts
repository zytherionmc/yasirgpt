export type ViewId = 'chat' | 'tools' | 'code' | 'images';

export type ChatModel =
  | 'gemini-4-hydrogen'
  | 'gemini-3.1-flash-lite'
  | 'gpt-4.1-mini'
  | 'gpt-4.1'
  | 'gpt-4o-mini'
  | 'gpt-4o';

export type ThinkingDepth = 'low' | 'medium' | 'high';

export type PersonaId =
  | 'general'
  | 'developer'
  | 'researcher'
  | 'teacher'
  | 'writer'
  | 'strategist';

export interface GroundingSource {
  title: string;
  url: string;
}

export interface ChatAttachment {
  id: string;
  name: string;
  isImage: boolean;
  dataUrl?: string;
  text?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: Array<{ name: string; isImage: boolean; previewUrl?: string }>;
  sources?: GroundingSource[];
  createdAt: number;
  isError?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  persona: PersonaId;
  messages: ChatMessage[];
  updatedAt: number;
  pinned?: boolean;
}

export type ToolCategory = 'all' | 'writing' | 'code' | 'business' | 'analysis';

export interface WritingTool {
  id: string;
  name: string;
  category: Exclude<ToolCategory, 'all'>;
  description: string;
  placeholder: string;
  optionLabel?: string;
  options: string[];
  buildPrompt: (input: string, option?: string, tone?: string) => string;
}

export interface ToolRunHistory {
  id: string;
  toolId: string;
  toolName: string;
  inputPreview: string;
  output: string;
  createdAt: number;
}

export type ImageStyle =
  | 'Sinematik'
  | '3D Render'
  | 'Anime'
  | 'Dijital Sanat'
  | 'Minimal'
  | 'Fotoğraf'
  | 'İzometrik UI'
  | 'Poster & Tipografi';

export type ImageRatio = '1:1' | '16:9' | '9:16';

export interface GeneratedImage {
  id: string;
  url: string;
  svg?: string;
  prompt: string;
  style: ImageStyle;
  ratio: ImageRatio;
  createdAt: number;
}

export type QuickTemplateCategory =
  | 'all'
  | 'followup'
  | 'writing'
  | 'code'
  | 'planning'
  | 'custom';

export interface QuickTemplate {
  id: string;
  title: string;
  category: Exclude<QuickTemplateCategory, 'all'>;
  prompt: string;
  isCustom?: boolean;
}

