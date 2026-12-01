import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s<)]+))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      tokens.push(
        <code
          key={`code-${keyCounter++}`}
          className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[0.84em] text-indigo-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      tokens.push(
        <strong key={`bold-${keyCounter++}`} className="font-semibold text-slate-50">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      tokens.push(
        <em key={`em-${keyCounter++}`} className="italic text-slate-200">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('[') && match[2]) {
      const labelEnd = token.indexOf('](');
      const label = labelEnd > 1 ? token.slice(1, labelEnd) : match[2];
      const href = match[2];
      if (isSafeHttpUrl(href)) {
        tokens.push(
          <a
            key={`link-${keyCounter++}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-400 underline decoration-indigo-400/40 underline-offset-2 hover:text-indigo-300"
          >
            {label}
          </a>
        );
      } else {
        tokens.push(label);
      }
    } else if (match[3] && isSafeHttpUrl(match[3])) {
      tokens.push(
        <a
          key={`url-${keyCounter++}`}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all text-indigo-400 underline decoration-indigo-400/40 underline-offset-2 hover:text-indigo-300"
        >
          {match[3]}
        </a>
      );
    } else {
      tokens.push(token);
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    });
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-800 bg-[#090C11]">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-3.5 py-2 text-xs text-slate-400">
        <span className="font-mono">{language || 'kod'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-slate-300 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Kopyalandı' : 'Kopyala'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-[13px] leading-relaxed text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(trimmed);
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const segments = String(content).split('```');
  const blocks: React.ReactNode[] = [];
  let blockKey = 0;

  segments.forEach((segment, idx) => {
    if (idx % 2 === 1) {
      const firstNewline = segment.indexOf('\n');
      const rawLang = firstNewline >= 0 ? segment.slice(0, firstNewline).trim() : '';
      const lang = /^[a-zA-Z0-9+#.-]{1,20}$/.test(rawLang) ? rawLang : '';
      const code = firstNewline >= 0 ? segment.slice(firstNewline + 1) : segment;
      blocks.push(<CodeBlock key={`cb-${blockKey++}`} language={lang} code={code.replace(/\n$/, '')} />);
      return;
    }

    const lines = segment.split('\n');
    let listType: 'ul' | 'ol' | null = null;
    let listItems: React.ReactNode[] = [];

    const flushList = () => {
      if (!listType || listItems.length === 0) return;
      if (listType === 'ul') {
        blocks.push(
          <ul key={`ul-${blockKey++}`} className="my-2.5 list-disc space-y-1.5 pl-5 text-slate-200">
            {listItems}
          </ul>
        );
      } else {
        blocks.push(
          <ol key={`ol-${blockKey++}`} className="my-2.5 list-decimal space-y-1.5 pl-5 text-slate-200">
            {listItems}
          </ol>
        );
      }
      listType = null;
      listItems = [];
    };

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i].trimEnd();
      if (!line.trim()) {
        flushList();
        continue;
      }

      if (line.trim().startsWith('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
        flushList();
        const headers = parseTableRow(line);
        const rows: string[][] = [];
        i += 2;
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          rows.push(parseTableRow(lines[i]));
          i += 1;
        }
        i -= 1;

        blocks.push(
          <div key={`tbl-${blockKey++}`} className="my-3 overflow-x-auto rounded-xl border border-slate-800 bg-[#090C11]">
            <table className="w-full border-collapse text-left text-xs sm:text-[13px]">
              <thead>
                <tr className="border-b border-slate-800 bg-[#111622]">
                  {headers.map((header, hIdx) => (
                    <th key={hIdx} className="px-3.5 py-2.5 font-semibold text-slate-200">
                      {renderInline(header)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, rIdx) => (
                  <tr key={rIdx} className="border-b border-slate-800/60 last:border-b-0">
                    {headers.map((_, cIdx) => (
                      <td key={cIdx} className="px-3.5 py-2 text-slate-300 align-top">
                        {renderInline(row[cIdx] || '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }

      if (line.trim().startsWith('> ')) {
        flushList();
        blocks.push(
          <blockquote
            key={`bq-${blockKey++}`}
            className="my-2.5 rounded-xl border border-slate-800 bg-[#090C11] px-4 py-2.5 text-sm italic text-slate-300"
          >
            {renderInline(line.trim().slice(2))}
          </blockquote>
        );
        continue;
      }

      const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);
      if (headingMatch) {
        flushList();
        const level = headingMatch[1].length;
        const sizeClass =
          level <= 2 ? 'text-base font-semibold text-white mt-4 mb-1.5' : 'text-[15px] font-semibold text-slate-100 mt-3 mb-1';
        blocks.push(
          <h4 key={`h-${blockKey++}`} className={sizeClass}>
            {renderInline(headingMatch[2])}
          </h4>
        );
        continue;
      }

      const bulletMatch = line.match(/^\s*[-*•]\s+(.*)$/);
      if (bulletMatch) {
        if (listType !== 'ul') {
          flushList();
          listType = 'ul';
        }
        listItems.push(
          <li key={`li-${blockKey++}`} className="leading-relaxed">
            {renderInline(bulletMatch[1])}
          </li>
        );
        continue;
      }

      const orderedMatch = line.match(/^\s*\d+[.)]\s+(.*)$/);
      if (orderedMatch) {
        if (listType !== 'ol') {
          flushList();
          listType = 'ol';
        }
        listItems.push(
          <li key={`oli-${blockKey++}`} className="leading-relaxed">
            {renderInline(orderedMatch[1])}
          </li>
        );
        continue;
      }

      flushList();
      blocks.push(
        <p key={`p-${blockKey++}`} className="my-2 leading-[1.65] text-slate-200 first:mt-0 last:mb-0">
          {renderInline(line)}
        </p>
      );
    }

    flushList();
  });

  return <div className="text-[14.5px]">{blocks}</div>;
}
