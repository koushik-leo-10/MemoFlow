import React from 'react';
import { Pin, Trash2 } from 'lucide-react';
import { Note } from '../types';

export const CATEGORY_DOTS: Record<string, string> = {
  Work: 'bg-blue-500',
  Personal: 'bg-emerald-500',
  Ideas: 'bg-amber-500',
  Journal: 'bg-purple-500',
  Creative: 'bg-rose-500',
};

interface NoteCardProps {
  key?: string;
  note: Note;
  isActive: boolean;
  onClick: () => void;
  onDelete?: (e: React.MouseEvent) => void;
  searchQuery?: string;
}

export default function NoteCard({ note, isActive, onClick, onDelete, searchQuery }: NoteCardProps) {
  const dotColor = CATEGORY_DOTS[note.category] || 'bg-zinc-400';

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffMins < 1) return 'JUST NOW';
      if (diffMins < 60) return `${diffMins}M AGO`;
      if (diffHours < 24) return `${diffHours}H AGO`;
      if (diffDays < 7) return `${diffDays}D AGO`;

      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      }).toUpperCase();
    } catch {
      return 'RECENT';
    }
  };

  const getRelativeTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      if (diffMs < 0) return 'just now';

      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffMins < 1) return 'just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays < 7) return `${diffDays}d ago`;

      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return 'recent';
    }
  };

  const isRecent = (() => {
    try {
      const diff = Date.now() - new Date(note.updatedAt).getTime();
      return diff < 1000 * 60 * 60 * 24; // 24 hours
    } catch {
      return false;
    }
  })();

  const getSmartPreview = (content: string, search: string) => {
    if (!content) return 'No additional content';
    if (!search || !search.trim()) {
      return content.length > 70 ? `${content.substring(0, 70)}...` : content;
    }

    const trimmedSearch = search.trim();
    const index = content.toLowerCase().indexOf(trimmedSearch.toLowerCase());

    if (index === -1) {
      return content.length > 70 ? `${content.substring(0, 70)}...` : content;
    }

    if (index <= 30) {
      return content.length > 70 ? `${content.substring(0, 70)}...` : content;
    }

    const start = index - 30;
    const end = Math.min(content.length, index + 40);
    const hasMoreBefore = start > 0;
    const hasMoreAfter = end < content.length;

    let snippet = content.substring(start, end);
    if (hasMoreBefore) snippet = `...${snippet}`;
    if (hasMoreAfter) snippet = `${snippet}...`;

    return snippet;
  };

  const highlightText = (text: string, search: string) => {
    if (!search || !search.trim()) {
      return text;
    }

    const trimmedSearch = search.trim();
    const escapedSearch = trimmedSearch.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const regex = new RegExp(`(${escapedSearch})`, 'gi');
    const parts = text.split(regex);

    return (
      <>
        {parts.map((part, index) =>
          regex.test(part) ? (
            <mark
              key={index}
              className="bg-amber-200/80 dark:bg-amber-500/30 text-zinc-950 dark:text-amber-200 font-semibold px-0.5 rounded-sm transition-colors"
            >
              {part}
            </mark>
          ) : (
            part
          )
        )}
      </>
    );
  };

  return (
    <div
      id={`note-card-${note.id}`}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      role="button"
      tabIndex={0}
      className={`w-full text-left p-5 rounded-2xl border transition-all duration-200 relative cursor-pointer flex flex-col min-h-[140px] group focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${
        isActive
          ? 'bg-zinc-50 dark:bg-zinc-900/60 border-indigo-400 dark:border-indigo-500 shadow-md ring-2 ring-indigo-500/10'
          : 'bg-white dark:bg-[#121214] hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30 border-zinc-200 dark:border-zinc-800/80 shadow-sm hover:border-zinc-300 dark:hover:border-zinc-700'
      }`}
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-2 mb-3 w-full">
        <div className="flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${dotColor}`} />
          {note.isPinned && (
            <Pin className="h-3 w-3 text-amber-500 fill-amber-500 shrink-0" />
          )}
          {isRecent && (
            <span
              id={`note-card-recent-badge-${note.id}`}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[8px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400 border border-emerald-100/30 dark:border-emerald-900/10 tracking-wide uppercase"
              title="Updated recently"
            >
              <span className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse" />
              <span>Recent</span>
            </span>
          )}
        </div>

        {onDelete && (
          <button
            id={`note-card-delete-${note.id}`}
            onClick={(e) => {
              e.stopPropagation();
              onDelete(e);
            }}
            className="text-zinc-300 dark:text-zinc-600 hover:text-rose-500 dark:hover:text-rose-400 transition-colors p-1 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/30 shrink-0 opacity-0 group-hover:opacity-100 focus:opacity-100"
            title="Delete Note"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Note Title */}
      <h3 className="font-sans font-bold text-zinc-900 dark:text-zinc-100 text-sm md:text-base mb-1.5 line-clamp-1 leading-snug group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
        {note.title ? highlightText(note.title, searchQuery || '') : 'Untitled Note'}
      </h3>

      {/* Content Preview */}
      <p className="text-xs text-zinc-500 dark:text-zinc-400 font-sans leading-relaxed line-clamp-2 mb-3">
        {highlightText(getSmartPreview(note.content, searchQuery || ''), searchQuery || '')}
      </p>

      {/* Note Tags inside Card */}
      {note.tags && note.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {note.tags.map((tag, i) => (
            <span
              key={i}
              className="inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-50/50 dark:bg-indigo-950/20 text-[9px] font-semibold text-indigo-600 dark:text-indigo-400 border border-indigo-100/20 dark:border-indigo-900/10"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Card Footer */}
      <div className="mt-auto flex items-center justify-between w-full pt-2 border-t border-zinc-50 dark:border-zinc-800/50 text-[10px] font-bold text-zinc-400 dark:text-zinc-500 tracking-wider">
        <span>#{note.category.toUpperCase()}</span>
        <span className="font-mono text-zinc-400 dark:text-zinc-500 normal-case">{getRelativeTime(note.updatedAt)}</span>
      </div>
    </div>
  );
}

