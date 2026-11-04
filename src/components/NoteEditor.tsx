import React, { useState, useEffect, useRef } from 'react';
import { Edit2, Trash2, Pin, Calendar, Save, X, Sparkles, ArrowLeft, Clock, FileText, Download, ChevronDown, Printer, Check, Maximize2, Minimize2, LayoutTemplate, Tag, Hash, Undo, Redo } from 'lucide-react';
import { Note, Category } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { jsPDF } from 'jspdf';

interface NoteEditorProps {
  note: Note | null;
  isEditing: boolean;
  isCreating: boolean;
  onSave: (noteData: { title: string; content: string; category: Category; isPinned: boolean; tags?: string[] }) => void;
  onCancel: () => void;
  onDelete: (id: string) => void;
  onEditToggle: () => void;
  onMobileBack?: () => void;
  onAutoSave?: (noteData: { title: string; content: string; category: Category; isPinned: boolean; tags?: string[] }) => void;
  focusMode?: boolean;
  onFocusModeToggle?: () => void;
  searchQuery?: string;
}

const CATEGORIES: Category[] = ['Work', 'Personal', 'Ideas', 'Journal', 'Creative'];

export const CATEGORY_STYLES: Record<string, { bg: string; text: string; border: string; dot: string }> = {
  Work: { bg: 'bg-blue-50 dark:bg-blue-950/40', text: 'text-blue-700 dark:text-blue-400', border: 'border-blue-100 dark:border-blue-900/50', dot: 'bg-blue-500' },
  Personal: { bg: 'bg-emerald-50 dark:bg-emerald-950/40', text: 'text-emerald-700 dark:text-emerald-400', border: 'border-emerald-100 dark:border-emerald-900/50', dot: 'bg-emerald-500' },
  Ideas: { bg: 'bg-amber-50 dark:bg-amber-950/40', text: 'text-amber-700 dark:text-amber-400', border: 'border-amber-100 dark:border-amber-900/50', dot: 'bg-amber-500' },
  Journal: { bg: 'bg-purple-50 dark:bg-purple-950/40', text: 'text-purple-700 dark:text-purple-400', border: 'border-purple-100 dark:border-purple-900/50', dot: 'bg-purple-500' },
  Creative: { bg: 'bg-rose-50 dark:bg-rose-950/40', text: 'text-rose-700 dark:text-rose-400', border: 'border-rose-100 dark:border-rose-900/50', dot: 'bg-rose-500' },
};

export default function NoteEditor({
  note,
  isEditing,
  isCreating,
  onSave,
  onCancel,
  onDelete,
  onEditToggle,
  onMobileBack,
  onAutoSave,
  focusMode = false,
  onFocusModeToggle,
  searchQuery = '',
}: NoteEditorProps) {
  // Local state for editing form
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<Category>('Personal');
  const [isPinned, setIsPinned] = useState(false);
  const [tagsInput, setTagsInput] = useState('');
  const [isDownloadOpen, setIsDownloadOpen] = useState(false);

  // Undo/Redo state
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const lastRecordedContent = useRef<string>('');
  const isHistoryAction = useRef<boolean>(false);

  // Template dropdown state
  const [isTemplateDropdownOpen, setIsTemplateDropdownOpen] = useState(false);
  const templateDropdownRef = useRef<HTMLDivElement>(null);

  // Predefined templates
  const TEMPLATES = [
    {
      name: 'Daily Journal',
      category: 'Journal' as Category,
      titlePrefix: 'Daily Journal',
      content: `# Daily Journal - ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}\n\n## How am I feeling today?\n- \n\n## Focus Areas for Today:\n1. \n2. \n3. \n\n## Today's Highlights / Wins:\n- \n\n## Daily Reflection / Thoughts:\n- `
    },
    {
      name: 'Meeting Minutes',
      category: 'Work' as Category,
      titlePrefix: 'Meeting Minutes',
      content: `# Meeting: [Topic]\nDate: ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}\nAttendees: \n\n## Agenda:\n1. \n2. \n\n## Discussion Notes:\n- \n\n## Action Items & Next Steps:\n- [ ] Task 1 (Assignee)\n- [ ] Task 2 (Assignee)`
    },
    {
      name: 'Project Brainstorm',
      category: 'Ideas' as Category,
      titlePrefix: 'Project Idea',
      content: `# Project Concept: [Name]\n\n## Problem Statement:\n- What is the problem being solved?\n\n## Core Solution:\n- \n\n## Key Features & Scope:\n- [ ] Feature 1\n- [ ] Feature 2\n\n## Next Steps / Actions:\n- [ ] `
    },
    {
      name: 'Weekly Planner',
      category: 'Personal' as Category,
      titlePrefix: 'Weekly Planner',
      content: `# Weekly Plan: Week of ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}\n\n## Core Goals for this Week:\n- \n\n## Schedule:\n- **Monday**: \n- **Tuesday**: \n- **Wednesday**: \n- **Thursday**: \n- **Friday**: \n\n## Habits / Tasks to Track:\n- [ ] `
    }
  ];

  // Click outside template dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (templateDropdownRef.current && !templateDropdownRef.current.contains(event.target as Node)) {
        setIsTemplateDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleLoadTemplate = (tpl: typeof TEMPLATES[0]) => {
    setTitle(`${tpl.titlePrefix} - ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`);
    setContent(tpl.content);
    setCategory(tpl.category);
    setIsTemplateDropdownOpen(false);
  };

  // Local state for auto-save status and indicator
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const lastUpdatedAtRef = useRef<string | undefined>(note?.updatedAt);

  // Sync ref when active note changes
  useEffect(() => {
    if (note) {
      lastUpdatedAtRef.current = note.updatedAt;
    }
  }, [note?.id]);

  // If the note updatedAt changes (e.g. from manual save or background sync), show 'saved'
  useEffect(() => {
    if (!isEditing && !isCreating && note && lastUpdatedAtRef.current && note.updatedAt !== lastUpdatedAtRef.current) {
      setSaveStatus('saved');
      lastUpdatedAtRef.current = note.updatedAt;
    } else if (note) {
      lastUpdatedAtRef.current = note.updatedAt;
    }
  }, [note?.updatedAt, isEditing, isCreating]);

  // Debounced auto-save effect
  useEffect(() => {
    if (!isEditing || !note) return;

    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);
    
    const noteTags = note.tags || [];
    const tagsChanged = JSON.stringify(parsedTags) !== JSON.stringify(noteTags);

    // Check if anything has actually changed
    if (
      title === note.title &&
      content === note.content &&
      category === note.category &&
      isPinned === note.isPinned &&
      !tagsChanged
    ) {
      return;
    }

    setSaveStatus('saving');

    const timer = setTimeout(() => {
      onAutoSave?.({
        title: title.trim(),
        content,
        category,
        isPinned,
        tags: parsedTags,
      });
      setSaveStatus('saved');
    }, 1200);

    return () => clearTimeout(timer);
  }, [title, content, category, isPinned, tagsInput, isEditing, onAutoSave]);

  // Automatically clear the 'saved' state to 'idle' after 3 seconds
  useEffect(() => {
    if (saveStatus === 'saved') {
      const timer = setTimeout(() => {
        setSaveStatus('idle');
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [saveStatus]);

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

  const handleDownload = (format: 'txt' | 'md') => {
    if (!note) return;
    
    let fileContent = '';
    if (format === 'md') {
      fileContent = `# ${note.title || 'Untitled Note'}\n\n`;
      fileContent += `*Category: ${note.category}*\n`;
      fileContent += `*Last Edited: ${new Date(note.updatedAt).toLocaleString()}*\n\n`;
      fileContent += `---\n\n`;
      fileContent += note.content || '';
    } else {
      fileContent = `TITLE: ${note.title || 'Untitled Note'}\n`;
      fileContent += `CATEGORY: ${note.category}\n`;
      fileContent += `LAST EDITED: ${new Date(note.updatedAt).toLocaleString()}\n`;
      fileContent += `========================================\n\n`;
      fileContent += note.content || '';
    }

    const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeTitle = (note.title || 'untitled').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    link.href = url;
    link.download = `${safeTitle || 'note'}.${format}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    if (!note) return;

    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageHeight = 297;
      const margin = 20;
      const contentWidth = 210 - (margin * 2); // 170mm
      let y = 25;

      // 1. Header Metadata / App Brand
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(161, 161, 170); // zinc-400
      doc.text('AURA NOTES', margin, y);
      doc.text(new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }), 210 - margin, y, { align: 'right' });
      y += 12;

      // 2. Note Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.setTextColor(24, 24, 27); // zinc-900
      const titleLines = doc.splitTextToSize(note.title || 'Untitled Note', contentWidth);
      doc.text(titleLines, margin, y);
      y += (titleLines.length * 8) + 6;

      // 3. Metadata Panel (Category & Date)
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(79, 70, 229); // Indigo-600
      doc.text(`FOLDER: ${note.category.toUpperCase()}`, margin, y);
      
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(113, 113, 122); // zinc-500
      doc.text(`Last Modified: ${new Date(note.updatedAt).toLocaleString()}`, 210 - margin, y, { align: 'right' });
      y += 6;

      // 4. Tags
      if (note.tags && note.tags.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(99, 102, 241); // indigo-500
        const tagsString = note.tags.map(t => `#${t}`).join('   ');
        const tagsLines = doc.splitTextToSize(`Tags:  ${tagsString}`, contentWidth);
        doc.text(tagsLines, margin, y);
        y += (tagsLines.length * 4) + 4;
      } else {
        y += 2;
      }

      // 5. Elegant Divider Line
      doc.setDrawColor(228, 228, 231); // zinc-200
      doc.setLineWidth(0.4);
      doc.line(margin, y, 210 - margin, y);
      y += 12;

      // 6. Content Body
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      doc.setTextColor(63, 63, 70); // zinc-700
      
      const paragraphs = (note.content || '').split('\n');
      paragraphs.forEach((paragraph) => {
        // Check for page overflow
        if (y > pageHeight - 25) {
          doc.addPage();
          y = 25;
        }

        const isListItem = /^\s*[-*•]\s+/.test(paragraph) || /^\s*\d+\.\s+/.test(paragraph);
        if (isListItem) {
          doc.setFont('helvetica', 'bold');
        } else {
          doc.setFont('helvetica', 'normal');
        }

        const lines = doc.splitTextToSize(paragraph || ' ', contentWidth);
        lines.forEach((line: string) => {
          if (y > pageHeight - 20) {
            doc.addPage();
            y = 25;
            // Maintain current font style on new page
            if (isListItem) {
              doc.setFont('helvetica', 'bold');
            } else {
              doc.setFont('helvetica', 'normal');
            }
          }
          doc.text(line, margin, y);
          y += 6.5; // Line height
        });

        y += 3; // Space between paragraphs
      });

      const safeTitle = (note.title || 'untitled').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      doc.save(`${safeTitle || 'note'}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
    }
  };

  const handlePrint = () => {
    if (!note) return;

    let iframe = document.getElementById('print-note-iframe') as HTMLIFrameElement | null;
    if (!iframe) {
      iframe = document.createElement('iframe');
      iframe.id = 'print-note-iframe';
      iframe.style.position = 'absolute';
      iframe.style.width = '0px';
      iframe.style.height = '0px';
      iframe.style.border = 'none';
      document.body.appendChild(iframe);
    }

    const doc = iframe.contentWindow?.document || iframe.contentDocument;
    if (!doc) return;

    doc.open();
    doc.write(`
      <html>
        <head>
          <title>${note.title || 'Note'}</title>
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
              padding: 40px;
              color: #18181b;
              line-height: 1.6;
            }
            h1 {
              font-size: 28px;
              font-weight: bold;
              margin-bottom: 8px;
              color: #09090b;
            }
            .meta {
              font-size: 12px;
              color: #71717a;
              margin-bottom: 24px;
              border-bottom: 1px solid #e4e4e7;
              padding-bottom: 12px;
              font-family: monospace;
            }
            .content {
              font-size: 16px;
              white-space: pre-wrap;
              word-break: break-word;
            }
          </style>
        </head>
        <body>
          <h1>${note.title || 'Untitled Note'}</h1>
          <div class="meta">
            Category: ${note.category.toUpperCase()} | Last Edited: ${new Date(note.updatedAt).toLocaleString()}
          </div>
          <div class="content">${note.content || 'No content.'}</div>
          <script>
            window.onload = function() {
              window.focus();
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    doc.close();
  };

  // Focus ref
  const titleInputRef = useRef<HTMLInputElement>(null);

  // Sync state with note when note changes, or when entering create/edit mode
  useEffect(() => {
    if (isCreating) {
      setTitle('');
      setContent('');
      setCategory('Personal');
      setIsPinned(false);
      setTagsInput('');
      setUndoStack([]);
      setRedoStack([]);
      lastRecordedContent.current = '';
      isHistoryAction.current = false;
    } else if (note) {
      setTitle(note.title);
      setContent(note.content);
      setCategory(note.category as Category);
      setIsPinned(note.isPinned);
      setTagsInput(note.tags ? note.tags.join(', ') : '');
      setUndoStack([]);
      setRedoStack([]);
      lastRecordedContent.current = note.content;
      isHistoryAction.current = false;
    }
  }, [note?.id, isEditing, isCreating]);

  // Track content changes for Undo/Redo with a 500ms debounce
  useEffect(() => {
    if (isHistoryAction.current) {
      isHistoryAction.current = false;
      return;
    }

    if (content === lastRecordedContent.current) {
      return;
    }

    const timeoutId = setTimeout(() => {
      // Avoid pushing duplicate sequential entries
      setUndoStack((prev) => {
        if (prev.length > 0 && prev[prev.length - 1] === lastRecordedContent.current) {
          return prev;
        }
        return [...prev, lastRecordedContent.current];
      });
      setRedoStack([]);
      lastRecordedContent.current = content;
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [content]);

  const handleUndo = () => {
    if (undoStack.length === 0) return;

    const previousContent = undoStack[undoStack.length - 1];
    const newUndoStack = undoStack.slice(0, -1);

    setRedoStack((prev) => [...prev, content]);
    setUndoStack(newUndoStack);

    isHistoryAction.current = true;
    setContent(previousContent);
    lastRecordedContent.current = previousContent;
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;

    const nextContent = redoStack[redoStack.length - 1];
    const newRedoStack = redoStack.slice(0, -1);

    setUndoStack((prev) => [...prev, content]);
    setRedoStack(newRedoStack);

    isHistoryAction.current = true;
    setContent(nextContent);
    lastRecordedContent.current = nextContent;
  };

  // Keyboard shortcut listener for Ctrl+Z / Cmd+Z and Ctrl+Y / Cmd+Y
  useEffect(() => {
    if (!isEditing && !isCreating) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const isCmdOrCtrl = e.metaKey || e.ctrlKey;
      if (isCmdOrCtrl) {
        if (e.key.toLowerCase() === 'z') {
          e.preventDefault();
          if (e.shiftKey) {
            handleRedo();
          } else {
            handleUndo();
          }
        } else if (e.key.toLowerCase() === 'y') {
          e.preventDefault();
          handleRedo();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEditing, isCreating, undoStack, redoStack, content]);

  // Focus input automatically on load, when starting to create, or when entering edit mode
  useEffect(() => {
    if (isEditing || isCreating) {
      titleInputRef.current?.focus();
    }
  }, [isEditing, isCreating, note?.id]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t.length > 0);
    onSave({
      title: title.trim(),
      content: content.trim(),
      category,
      isPinned,
      tags: parsedTags,
    });
  };

  const formatDate = (dateStr: string | undefined) => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  // Rendering Empty State when nothing is selected and not creating
  if (!note && !isCreating) {
    return (
      <div className="flex-grow flex flex-col items-center justify-center p-8 bg-white dark:bg-[#121214] h-full rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm relative">
        <div className="max-w-sm text-center flex flex-col items-center">
          <div className="w-44 h-44 mb-6 relative rounded-2xl overflow-hidden shadow-sm border border-zinc-100 dark:border-zinc-800 bg-white p-2 flex items-center justify-center">
            <img
              src="/src/assets/images/no_notes_selected_1782462955724.jpg"
              alt="No note selected"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover rounded-xl dark:opacity-90 transition-all"
            />
          </div>
          <h2 className="font-sans font-bold text-xl text-zinc-900 dark:text-zinc-50 tracking-tight mb-2">
            Write Something Beautiful
          </h2>
          <p className="font-sans text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed mb-6">
            Select a note from the workspace sidebar, or click the button below to start capture your thoughts immediately.
          </p>
          <button
            id="btn-empty-create"
            onClick={onCancel}
            className="inline-flex items-center gap-2 py-2.5 px-5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-sans font-semibold text-sm transition-all duration-200 shadow-sm cursor-pointer"
          >
            Create New Note
          </button>
        </div>
      </div>
    );
  }

  const activeCategoryStyle = CATEGORY_STYLES[category] || {
    bg: 'bg-zinc-50',
    text: 'text-zinc-700',
    border: 'border-zinc-100',
    dot: 'bg-zinc-500',
  };

  const noteCategoryStyle = note ? CATEGORY_STYLES[note.category] || {
    bg: 'bg-zinc-50',
    text: 'text-zinc-700',
    border: 'border-zinc-100',
    dot: 'bg-zinc-500',
  } : null;

  return (
    <div className="flex-1 flex flex-col bg-white dark:bg-[#121214] h-full relative rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm p-6 md:p-8 overflow-hidden">
      {isEditing || isCreating ? (
        /* Edit or Create Note Form */
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col h-full overflow-hidden">
          {/* Editor Header / Action Bar */}
          <div className="flex items-center justify-between pb-6 border-b border-zinc-100 dark:border-zinc-800 shrink-0">
            <div className="flex items-center gap-2">
              {onMobileBack && (
                <button
                  id="btn-editor-back"
                  type="button"
                  onClick={onMobileBack}
                  className="md:hidden p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest bg-indigo-50 dark:bg-indigo-950/40 px-3 py-1 rounded-full">
                {isCreating ? 'Creating Note' : 'Editing Note'}
              </span>

              {/* Saved/Autosaving Indicator */}
              <AnimatePresence mode="wait">
                {saveStatus !== 'idle' && (
                  <motion.div
                    key={saveStatus}
                    initial={{ opacity: 0, x: -5 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 5 }}
                    transition={{ duration: 0.15 }}
                    className={`inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2 py-1 rounded-md ${
                      saveStatus === 'saving'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {saveStatus === 'saving' ? (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                        <span>Saved</span>
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="flex items-center gap-2">
              {isCreating && (
                <div className="relative" ref={templateDropdownRef}>
                  <button
                    id="btn-editor-templates"
                    type="button"
                    onClick={() => setIsTemplateDropdownOpen(!isTemplateDropdownOpen)}
                    className="px-3.5 py-2 text-sm font-semibold border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-[#1a1a1e] text-zinc-700 dark:text-zinc-300 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
                  >
                    <LayoutTemplate className="h-4 w-4 text-indigo-500" />
                    <span>Load Template</span>
                    <ChevronDown className={`h-3 w-3 opacity-60 transition-transform ${isTemplateDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  <AnimatePresence>
                    {isTemplateDropdownOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-xl z-50 py-1.5 overflow-hidden"
                      >
                        <div className="px-3 py-1.5 text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-widest border-b border-zinc-100 dark:border-zinc-800/65 mb-1">
                          Select a Boilerplate
                        </div>
                        {TEMPLATES.map((tpl) => (
                          <button
                            key={tpl.name}
                            type="button"
                            onClick={() => handleLoadTemplate(tpl)}
                            className="w-full text-left px-3 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors flex items-center justify-between group cursor-pointer"
                          >
                            <span className="truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                              {tpl.name}
                            </span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-500 group-hover:bg-indigo-50 dark:group-hover:bg-indigo-950/40 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                              {tpl.category}
                            </span>
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Undo / Redo buttons */}
              <div className="flex items-center border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden shadow-xs shrink-0 bg-white dark:bg-[#18181b]">
                <button
                  id="btn-editor-undo"
                  type="button"
                  onClick={handleUndo}
                  disabled={undoStack.length === 0}
                  className={`p-2 transition-all cursor-pointer flex items-center justify-center ${
                    undoStack.length === 0
                      ? 'bg-zinc-50 dark:bg-zinc-900/40 text-zinc-300 dark:text-zinc-700 cursor-not-allowed'
                      : 'hover:bg-zinc-50 dark:hover:bg-zinc-850 text-zinc-600 dark:text-zinc-300'
                  }`}
                  title="Undo (Cmd/Ctrl + Z)"
                >
                  <Undo className="h-4 w-4" />
                </button>
                <div className="w-[1px] h-4 bg-zinc-200 dark:bg-zinc-800" />
                <button
                  id="btn-editor-redo"
                  type="button"
                  onClick={handleRedo}
                  disabled={redoStack.length === 0}
                  className={`p-2 transition-all cursor-pointer flex items-center justify-center ${
                    redoStack.length === 0
                      ? 'bg-zinc-50 dark:bg-zinc-900/40 text-zinc-300 dark:text-zinc-700 cursor-not-allowed'
                      : 'hover:bg-zinc-50 dark:hover:bg-zinc-850 text-zinc-600 dark:text-zinc-300'
                  }`}
                  title="Redo (Cmd/Ctrl + Y)"
                >
                  <Redo className="h-4 w-4" />
                </button>
              </div>

              {onFocusModeToggle && (
                <button
                  id="btn-editor-focus"
                  type="button"
                  onClick={onFocusModeToggle}
                  className={`p-2 rounded-xl border transition-all cursor-pointer flex items-center justify-center gap-1.5 text-xs font-semibold ${
                    focusMode
                      ? 'bg-indigo-55 border-indigo-300 text-indigo-800 dark:bg-indigo-950/50 dark:border-indigo-900 dark:text-indigo-300'
                      : 'border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-[#1f1f23] text-zinc-500 dark:text-zinc-400'
                  }`}
                  title={focusMode ? 'Exit Focus Mode' : 'Enter Focus Mode'}
                >
                  {focusMode ? (
                    <>
                      <Minimize2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Exit Focus</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Focus Mode</span>
                    </>
                  )}
                </button>
              )}
              <button
                id="btn-editor-cancel"
                type="button"
                onClick={onCancel}
                className="px-4 py-2 text-sm font-semibold text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                id="btn-editor-save"
                type="submit"
                className="px-4 py-2 text-sm font-semibold bg-indigo-600 text-white rounded-xl shadow-md hover:shadow-lg hover:bg-indigo-700 transition-all cursor-pointer"
              >
                Save Note
              </button>
            </div>
          </div>

          {/* Form Scrollable Area */}
          <div className="flex-1 overflow-y-auto pt-6 space-y-6">
            {/* Title Input Field */}
            <div>
              <input
                id="editor-title-input"
                ref={titleInputRef}
                type="text"
                placeholder="Give your note a title..."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full text-3xl font-bold text-zinc-900 dark:text-zinc-50 border-none p-0 focus:ring-0 outline-none placeholder-zinc-300 dark:placeholder-zinc-700 bg-transparent tracking-tight"
                required
              />
            </div>

            {/* Meta Controls (Category Tag & Pin Toggle) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4 border-y border-zinc-100 dark:border-zinc-800">
              {/* Category selector */}
              <div>
                <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block mb-2">
                  Category Folder
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((cat) => {
                    const isSel = category === cat;
                    const catStyle = CATEGORY_STYLES[cat];
                    return (
                      <button
                        id={`editor-category-select-${cat}`}
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer ${
                          isSel
                            ? `${catStyle.bg} ${catStyle.text} border-2 border-indigo-400/30`
                            : 'bg-zinc-50 dark:bg-zinc-900 border border-zinc-100 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pin option */}
              <div className="md:self-end md:justify-self-end">
                <button
                  id="editor-pin-toggle"
                  type="button"
                  onClick={() => setIsPinned(!isPinned)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold transition-all duration-150 cursor-pointer ${
                    isPinned
                      ? 'bg-amber-50 text-amber-700 border-amber-200 shadow-sm dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/50'
                      : 'bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-400 dark:border-zinc-800 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Pin className={`h-3.5 w-3.5 ${isPinned ? 'fill-amber-500 text-amber-500' : 'text-zinc-400'}`} />
                  {isPinned ? 'Pinned Note' : 'Pin Note'}
                </button>
              </div>
            </div>

            {/* Tags Input Field */}
            <div className="py-4 border-b border-zinc-100 dark:border-zinc-800">
              <span className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider block mb-2 flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-indigo-500" />
                Tags (comma-separated)
              </span>
              <div className="flex flex-col gap-2">
                <input
                  id="editor-tags-input"
                  type="text"
                  placeholder="e.g., design, feedback, critical"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 placeholder-zinc-400 dark:placeholder-zinc-600 transition-all font-medium text-zinc-800 dark:text-zinc-200"
                />
                {/* Live tag preview */}
                {tagsInput.split(',').map(t => t.trim()).filter(t => t.length > 0).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-1 items-center">
                    <span className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500 mr-1 uppercase">Preview:</span>
                    {tagsInput.split(',').map((t, i) => {
                      const clean = t.trim();
                      if (!clean) return null;
                      return (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400 border border-indigo-100/50 dark:border-indigo-900/30"
                        >
                          <Hash className="h-2.5 w-2.5 opacity-60" />
                          {clean}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Content Textarea */}
            <div className="flex flex-col min-h-[300px] flex-1">
              <textarea
                id="editor-content-textarea"
                placeholder="Start writing down your notes here (Supports multiple paragraphs and checklists)..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full flex-1 min-h-[250px] text-lg text-zinc-600 dark:text-zinc-300 border-none p-0 focus:ring-0 outline-none leading-relaxed bg-transparent resize-none font-sans"
              />
            </div>
          </div>

          {/* Form Footer */}
          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-zinc-400 dark:text-zinc-500 text-xs shrink-0">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-zinc-300 dark:text-zinc-600" />
                {content.length} Characters
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span>Syncing to LocalStorage...</span>
            </div>
          </div>
        </form>
      ) : (
        /* Reading View mode */
        <div className="flex-1 flex flex-col h-full overflow-hidden">
          {/* Action Bar */}
          <div className="flex items-center justify-between pb-6 border-b border-zinc-100 dark:border-zinc-800 shrink-0">
            <div className="flex items-center gap-2">
              {onMobileBack && (
                <button
                  id="btn-reader-back"
                  type="button"
                  onClick={onMobileBack}
                  className="md:hidden p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-zinc-500 dark:text-zinc-400 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              {note && noteCategoryStyle && (
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${noteCategoryStyle.bg} ${noteCategoryStyle.text} ${noteCategoryStyle.border}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${noteCategoryStyle.dot}`} />
                  {note.category.toUpperCase()}
                </span>
              )}
              {note?.isPinned && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-100 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900/50">
                  <Pin className="h-3 w-3 text-amber-500 fill-amber-500" />
                  Pinned
                </span>
              )}

              {/* Saved Indicator */}
              <AnimatePresence>
                {saveStatus === 'saved' && (
                  <motion.div
                    key="saved-reader"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.2 }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 px-2 py-1 rounded-md"
                  >
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    <span>Saved</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Download Option Dropdown */}
              <div className="relative">
                <button
                  id="btn-reader-download"
                  type="button"
                  onClick={() => setIsDownloadOpen(!isDownloadOpen)}
                  className="flex items-center gap-1 px-3 py-2 text-sm font-semibold text-zinc-600 hover:text-zinc-800 hover:bg-zinc-50 rounded-xl transition-all cursor-pointer dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-zinc-800"
                  title="Download Note"
                >
                  <Download className="h-4 w-4" />
                  <span className="hidden sm:inline">Download</span>
                  <ChevronDown className="h-3 w-3" />
                </button>

                {isDownloadOpen && (
                  <>
                    <div 
                      className="fixed inset-0 z-20 cursor-default"
                      onClick={() => setIsDownloadOpen(false)}
                    />
                    <div className="absolute right-0 mt-1.5 w-32 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-lg py-1 z-30 focus:outline-none">
                      <button
                        id="download-option-md"
                        type="button"
                        onClick={() => {
                          handleDownload('md');
                          setIsDownloadOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors flex items-center gap-1.5"
                      >
                        <span className="font-mono text-[9px] bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 px-1 py-0.5 rounded">.md</span>
                        Markdown
                      </button>
                      <button
                        id="download-option-txt"
                        type="button"
                        onClick={() => {
                          handleDownload('txt');
                          setIsDownloadOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="font-mono text-[9px] bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 px-1 py-0.5 rounded">.txt</span>
                        Plain Text
                      </button>
                      <button
                        id="download-option-pdf"
                        type="button"
                        onClick={() => {
                          handleExportPDF();
                          setIsDownloadOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors flex items-center gap-1.5 cursor-pointer border-t border-zinc-100 dark:border-zinc-800/60 pt-2 mt-1"
                      >
                        <span className="font-mono text-[9px] bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 px-1 py-0.5 rounded">.pdf</span>
                        Export PDF
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Print Button */}
              <button
                id="btn-reader-print"
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1 px-3 py-2 text-sm font-semibold text-zinc-600 hover:text-zinc-800 hover:bg-zinc-50 rounded-xl transition-all cursor-pointer dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-zinc-800"
                title="Print Note"
              >
                <Printer className="h-4 w-4 text-zinc-500" />
                <span className="hidden sm:inline">Print</span>
              </button>

              {/* Focus Mode button */}
              {onFocusModeToggle && (
                <button
                  id="btn-reader-focus"
                  type="button"
                  onClick={onFocusModeToggle}
                  className={`flex items-center gap-1.5 px-3 py-2 text-sm font-semibold border rounded-xl transition-all cursor-pointer ${
                    focusMode
                      ? 'bg-indigo-55 border-indigo-300 text-indigo-800 dark:bg-indigo-950/50 dark:border-indigo-900 dark:text-indigo-300'
                      : 'border-zinc-200 hover:bg-zinc-50 text-zinc-600 hover:text-zinc-800 dark:border-zinc-800 dark:hover:bg-[#1f1f23] dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                  title={focusMode ? 'Exit Focus Mode' : 'Enter Focus Mode'}
                >
                  {focusMode ? (
                    <>
                      <Minimize2 className="h-4 w-4" />
                      <span className="hidden sm:inline">Exit Focus</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-4 w-4" />
                      <span className="hidden sm:inline">Focus Mode</span>
                    </>
                  )}
                </button>
              )}

              <button
                id="btn-reader-edit"
                onClick={onEditToggle}
                className="px-4 py-2 text-sm font-semibold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50/50 dark:text-indigo-400 dark:hover:text-indigo-300 dark:hover:bg-indigo-950/30 rounded-xl transition-all cursor-pointer"
              >
                Edit Note
              </button>
              <button
                id="btn-reader-delete"
                onClick={() => {
                  if (note && window.confirm('Are you sure you want to delete this note?')) {
                    onDelete(note.id);
                  }
                }}
                className="px-4 py-2 text-sm font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50/50 dark:text-rose-400 dark:hover:text-rose-300 dark:hover:bg-rose-950/30 rounded-xl transition-all cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>

          {/* Reading Display Pane */}
          <div className="flex-1 overflow-y-auto pt-6 pb-4 space-y-6 scrollbar-thin">
            <div>
              <h1 className="text-3xl font-bold text-zinc-900 dark:text-zinc-100 leading-tight tracking-tight">
                {note?.title ? highlightText(note.title, searchQuery) : 'Untitled Note'}
              </h1>
              
              {/* Tag Badges display in Reading mode */}
              {note?.tags && note.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {note.tags.map((tag, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50/70 text-indigo-700 border border-indigo-100/50 dark:bg-indigo-950/30 dark:text-indigo-400 dark:border-indigo-900/30 shadow-xs"
                    >
                      <Hash className="h-3 w-3 opacity-60" />
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Note Text Render */}
            <div className="text-lg text-zinc-600 dark:text-zinc-300 leading-relaxed font-sans whitespace-pre-wrap break-words min-h-[250px]">
              {note?.content ? (
                highlightText(note.content, searchQuery)
              ) : (
                <span className="text-zinc-400 dark:text-zinc-500 italic font-sans">
                  No additional text content in this note. Click Edit above to add some notes.
                </span>
              )}
            </div>
          </div>

          {/* Reading Stats Footer */}
          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-zinc-400 dark:text-zinc-500 text-xs shrink-0">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5 font-sans">
                <Clock className="h-3.5 w-3.5 text-zinc-300 dark:text-zinc-600" />
                Last Edited: {formatDate(note?.updatedAt)}
              </span>
              <span className="flex items-center gap-1.5 font-sans">
                <FileText className="h-3.5 w-3.5 text-zinc-300 dark:text-zinc-600" />
                {note?.content?.length || 0} Characters
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
              <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
              <span>Saved offline</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

