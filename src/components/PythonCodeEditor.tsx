'use client';

import React, { useRef, useMemo } from 'react';

interface PythonCodeEditorProps {
  value: string;
  onChange: (val: string) => void;
  rows?: number;
  placeholder?: string;
  ariaLabel?: string;
}

const KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break',
  'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally',
  'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal',
  'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield',
]);

const BUILTINS = new Set([
  'print', 'len', 'range', 'sum', 'min', 'max', 'abs', 'round', 'sorted',
  'enumerate', 'zip', 'map', 'filter', 'int', 'float', 'str', 'bool',
  'list', 'dict', 'set', 'tuple', 'type', 'isinstance', 'input', 'open',
]);

function highlightPythonLine(line: string, lineIdx: number): React.ReactNode {
  const tokens: React.ReactNode[] = [];
  // Regex matches: comments | f/r/b-prefixed or regular strings | numbers | identifiers | operators/whitespace
  const tokenRegex =
    /(#.*$)|([fFrRbB]?(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'))|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)|(\s+|[^\sA-Za-z0-9_#"']+)/g;

  let match: RegExpExecArray | null;
  let lastIdx = 0;
  let k = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      tokens.push(line.slice(lastIdx, match.index));
    }
    const [full, comment, str, num, ident, other] = match;
    if (comment) {
      tokens.push(
        <span key={`${lineIdx}-${k++}`} className="text-slate-400 italic">
          {comment}
        </span>
      );
    } else if (str) {
      tokens.push(
        <span key={`${lineIdx}-${k++}`} className="text-amber-300">
          {str}
        </span>
      );
    } else if (num) {
      tokens.push(
        <span key={`${lineIdx}-${k++}`} className="text-emerald-300">
          {num}
        </span>
      );
    } else if (ident) {
      if (KEYWORDS.has(ident)) {
        tokens.push(
          <span key={`${lineIdx}-${k++}`} className="text-purple-400 font-semibold">
            {ident}
          </span>
        );
      } else if (BUILTINS.has(ident)) {
        tokens.push(
          <span key={`${lineIdx}-${k++}`} className="text-sky-400">
            {ident}
          </span>
        );
      } else {
        tokens.push(
          <span key={`${lineIdx}-${k++}`} className="text-slate-100">
            {ident}
          </span>
        );
      }
    } else if (other) {
      const isBracketOrOp = /[()[\]{}=+\-*/<>!:.,]/.test(other);
      tokens.push(
        <span key={`${lineIdx}-${k++}`} className={isBracketOrOp ? 'text-cyan-300' : 'text-slate-200'}>
          {other}
        </span>
      );
    }
    lastIdx = tokenRegex.lastIndex;
  }

  if (lastIdx < line.length) {
    tokens.push(line.slice(lastIdx));
  }

  return tokens.length > 0 ? tokens : '\u00A0';
}

export default function PythonCodeEditor({
  value,
  onChange,
  rows = 10,
  placeholder = '# Write your Python code here...',
  ariaLabel = 'Python Code Editor',
}: PythonCodeEditorProps) {
  const preRef = useRef<HTMLPreElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const lines = useMemo(() => value.split('\n'), [value]);

  const handleScroll = () => {
    if (preRef.current && textareaRef.current) {
      preRef.current.scrollTop = textareaRef.current.scrollTop;
      preRef.current.scrollLeft = textareaRef.current.scrollLeft;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const updated = value.substring(0, start) + '    ' + value.substring(end);
      onChange(updated);
      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      }, 0);
    }
  };

  const minHeightPx = Math.max(rows * 22 + 24, 180);

  return (
    <div
      className="relative flex rounded-xl border border-slate-800 bg-slate-950 overflow-hidden font-mono text-xs sm:text-[13px] leading-[22px] focus-within:ring-2 focus-within:ring-emerald-500"
      style={{ minHeight: `${minHeightPx}px` }}
    >
      {/* Line numbers gutter */}
      <div
        aria-hidden="true"
        className="select-none bg-slate-900/90 text-slate-600 text-right py-3 px-2.5 border-r border-slate-800/80 shrink-0 min-w-[38px]"
      >
        {lines.map((_, idx) => (
          <div key={idx} className="leading-[22px]">
            {idx + 1}
          </div>
        ))}
      </div>

      {/* Overlay Container */}
      <div className="relative flex-1 min-w-0 overflow-hidden">
        <pre
          ref={preRef}
          aria-hidden="true"
          className="pointer-events-none m-0 p-3 font-mono text-xs sm:text-[13px] leading-[22px] whitespace-pre overflow-hidden text-slate-100"
        >
          {lines.map((line, idx) => (
            <div key={idx} className="leading-[22px]">
              {highlightPythonLine(line, idx)}
            </div>
          ))}
        </pre>

        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onScroll={handleScroll}
          onKeyDown={handleKeyDown}
          rows={rows}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          aria-label={ariaLabel}
          placeholder={placeholder}
          className="absolute inset-0 w-full h-full m-0 p-3 font-mono text-xs sm:text-[13px] leading-[22px] bg-transparent text-transparent caret-gold-400 resize-none focus:outline-none whitespace-pre overflow-auto selection:bg-emerald-500/30"
        />
      </div>
    </div>
  );
}
