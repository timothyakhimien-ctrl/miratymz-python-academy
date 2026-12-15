'use client';

import React, { useRef, useMemo, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, Minimize2, Code2 } from 'lucide-react';

interface PythonCodeEditorProps {
  value: string;
  onChange: (val: string) => void;
  rows?: number;
  placeholder?: string;
  ariaLabel?: string;
  title?: string;
  allowExpand?: boolean;
  onPasteCapture?: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void;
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
  const tokenRegex =
    /(#.*$)|([fFrRbB]?(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'))|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][A-Za-z0-9_]*\b)|(\s+|[^\sA-Za-z0-9_#"']+)/g;

  let match: RegExpExecArray | null;
  let lastIdx = 0;
  let k = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      tokens.push(line.slice(lastIdx, match.index));
    }
    const [, comment, str, num, ident, other] = match;
    // Keep uniform font-weight & non-italic metrics so <pre> matches <textarea> 1:1 with zero cursor drift
    if (comment) {
      tokens.push(
        <span key={`${lineIdx}-${k++}`} className="text-slate-400">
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
          <span key={`${lineIdx}-${k++}`} className="text-purple-400">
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

const SHARED_CODE_STYLE: React.CSSProperties = {
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
  fontVariantLigatures: 'none',
  letterSpacing: '0px',
  tabSize: 4,
  lineHeight: '22px',
  WebkitFontSmoothing: 'antialiased',
};

const PythonCodeEditor = React.memo(function PythonCodeEditor({
  value,
  onChange,
  rows = 10,
  placeholder = '# Write your Python code here...',
  ariaLabel = 'Python Code Editor',
  title = 'Python Editor',
  allowExpand = true,
  onPasteCapture,
}: PythonCodeEditorProps) {
  const preRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [expanded, setExpanded] = useState(false);

  const lines = useMemo(() => value.split('\n'), [value]);
  const highlightedLines = useMemo(
    () => lines.map((line, idx) => highlightPythonLine(line, idx)),
    [lines]
  );

  // Preserve cursor position & scroll offset across expand/collapse
  const toggleExpand = () => {
    const ta = textareaRef.current;
    const selStart = ta?.selectionStart ?? 0;
    const selEnd = ta?.selectionEnd ?? 0;
    const st = ta?.scrollTop ?? 0;
    const sl = ta?.scrollLeft ?? 0;

    setExpanded((prev) => !prev);
    requestAnimationFrame(() => {
      const nextTa = textareaRef.current;
      if (nextTa) {
        nextTa.focus();
        try {
          nextTa.setSelectionRange(selStart, selEnd);
        } catch {}
        nextTa.scrollTop = st;
        nextTa.scrollLeft = sl;
        if (preRef.current) {
          preRef.current.scrollTop = st;
          preRef.current.scrollLeft = sl;
        }
        if (gutterRef.current) {
          gutterRef.current.scrollTop = st;
        }
      }
    });
  };

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [expanded]);

  const handleScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (preRef.current) {
      preRef.current.scrollTop = ta.scrollTop;
      preRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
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

  const minHeightPx = expanded ? 460 : Math.max(rows * 22 + 24, 180);

  const editorBox = (
    <div
      className={`flex flex-col rounded-xl border border-slate-800 bg-slate-950 overflow-hidden focus-within:ring-2 focus-within:ring-emerald-500 ${
        expanded ? 'w-full max-w-6xl h-[88vh] shadow-2xl border-emerald-500/50' : ''
      }`}
    >
      {allowExpand && (
        <div className="bg-slate-900/95 border-b border-slate-800 px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] shrink-0">
          <span className="inline-flex items-center gap-1.5 font-mono text-slate-400 truncate">
            <Code2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{title}</span>
          </span>
          <button
            type="button"
            onClick={toggleExpand}
            title={expanded ? 'Collapse Editor (Esc)' : 'Expand Editor Fullscreen'}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-gold-400 font-bold transition shrink-0"
          >
            {expanded ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Collapse</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Expand</span>
              </>
            )}
          </button>
        </div>
      )}

      <div
        className={`relative flex flex-1 min-w-0 font-mono text-xs sm:text-[13px] leading-[22px] overflow-hidden`}
        style={{ minHeight: `${minHeightPx}px`, height: expanded ? '100%' : `${minHeightPx}px` }}
      >
        {/* Synchronized Line Numbers Gutter */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          style={SHARED_CODE_STYLE}
          className="select-none bg-slate-900/90 text-slate-600 text-right py-3 px-2.5 border-r border-slate-800/80 shrink-0 min-w-[40px] overflow-hidden"
        >
          {lines.map((_, idx) => (
            <div key={idx} className="leading-[22px] min-h-[22px]">
              {idx + 1}
            </div>
          ))}
        </div>

        {/* Synchronized Overlay Container */}
        <div className="relative flex-1 min-w-0 overflow-hidden">
          <pre
            ref={preRef}
            aria-hidden="true"
            style={{ ...SHARED_CODE_STYLE, paddingRight: '24px' }}
            className="pointer-events-none m-0 p-3 font-mono text-xs sm:text-[13px] whitespace-pre overflow-hidden text-slate-100 h-full w-full"
          >
            {highlightedLines.map((rendered, idx) => (
              <div key={idx} className="leading-[22px] min-h-[22px]">
                {rendered}
              </div>
            ))}
          </pre>

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
            onPaste={onPasteCapture}
            rows={rows}
            wrap="off"
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            aria-label={ariaLabel}
            placeholder={placeholder}
            style={{ ...SHARED_CODE_STYLE, paddingRight: '24px', scrollbarGutter: 'stable' }}
            className="absolute inset-0 w-full h-full m-0 p-3 font-mono text-xs sm:text-[13px] bg-transparent text-transparent caret-gold-400 resize-none focus:outline-none whitespace-pre overflow-auto selection:bg-emerald-500/35"
          />
        </div>
      </div>
    </div>
  );

  if (expanded && typeof document !== 'undefined') {
    return createPortal(
      <div
        className="fixed inset-0 z-[9995] bg-slate-950/90 backdrop-blur-sm p-3 sm:p-6 flex items-center justify-center"
        onClick={() => setExpanded(false)}
      >
        <div className="w-full max-w-6xl" onClick={(e) => e.stopPropagation()}>
          {editorBox}
        </div>
      </div>,
      document.body
    );
  }

  return editorBox;
});

export default PythonCodeEditor;
