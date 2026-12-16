import { useEffect, useRef, useState } from 'react';
import { Bold, Code, Heading2, Italic, Link2, List, ListOrdered, RemoveFormatting } from 'lucide-react';
import { cn } from '@/src/lib/utils';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

export function RichTextEditor({ value, onChange, placeholder }: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [sourceMode, setSourceMode] = useState(false);

  useEffect(() => {
    if (!sourceMode && editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value || '';
    }
  }, [value, sourceMode]);

  const exec = (cmd: string, arg?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, arg);
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const handleLink = () => {
    const url = window.prompt('Enter destination URL (e.g. /size-guide):');
    if (url) exec('createLink', url);
  };

  return (
    <div className="rounded-[14px] border border-line bg-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-1 px-2.5 py-1.5 border-b border-line bg-cream">
        <div className="flex flex-wrap items-center gap-0.5">
          {[
            { icon: Bold, label: 'Bold', action: () => exec('bold') },
            { icon: Italic, label: 'Italic', action: () => exec('italic') },
            { icon: Heading2, label: 'Subheading', action: () => exec('formatBlock', 'h3') },
            { icon: List, label: 'Bullet list', action: () => exec('insertUnorderedList') },
            { icon: ListOrdered, label: 'Numbered list', action: () => exec('insertOrderedList') },
            { icon: Link2, label: 'Insert link', action: handleLink },
            { icon: RemoveFormatting, label: 'Clear formatting', action: () => exec('removeFormat') },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.label}
                type="button"
                title={tool.label}
                aria-label={tool.label}
                onClick={tool.action}
                disabled={sourceMode}
                className="w-11 h-11 lg:w-8 lg:h-8 rounded-full flex items-center justify-center text-ink hover:bg-surface disabled:opacity-40 cursor-pointer"
              >
                <Icon className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setSourceMode((v) => !v)}
          className={cn(
            'inline-flex items-center gap-1 min-h-[44px] lg:min-h-0 px-3 lg:px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer',
            sourceMode
              ? 'bg-forest text-white'
              : 'text-muted-text hover:bg-surface'
          )}
        >
          <Code className="h-3 w-3" />
          <span>{sourceMode ? 'Visual' : 'HTML'}</span>
        </button>
      </div>

      {sourceMode ? (
        <textarea
          rows={6}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full p-3 text-xs font-mono bg-transparent text-ink focus:outline-none"
        />
      ) : (
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={() => {
            if (editorRef.current) onChange(editorRef.current.innerHTML);
          }}
          data-placeholder={placeholder}
          className="min-h-[140px] max-h-[280px] overflow-y-auto p-3.5 text-sm leading-relaxed text-ink focus:outline-none prose prose-sm max-w-none"
        />
      )}
    </div>
  );
}
