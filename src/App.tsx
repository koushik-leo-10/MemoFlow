/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import NoteEditor from './components/NoteEditor';
import NoteCard from './components/NoteCard';
import { Note, Category } from './types';
import { 
  Search, 
  Plus, 
  X, 
  Tag, 
  HardDrive, 
  Layers, 
  Sparkles, 
  Quote, 
  StickyNote, 
  BookOpen, 
  ChevronRight,
  TrendingUp,
  FolderDot,
  ArrowUpDown,
  ChevronDown,
  Pin,
  Sun,
  Moon,
  Download,
  PanelLeft,
  PanelLeftClose
} from 'lucide-react';
import JSZip from 'jszip';

const CATEGORIES: Category[] = ['Work', 'Personal', 'Ideas', 'Journal', 'Creative'];

export default function App() {
  // 1. Initial State with Local Storage Loading & fallback starter notes
  const [notes, setNotes] = useState<Note[]>(() => {
    try {
      const saved = localStorage.getItem('notes-app-data');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Failed to parse notes from localStorage:', e);
    }

    // Default premium onboarding notes
    return [
      {
        id: '1',
        title: '🚀 Welcome to MemoFlow!',
        content: 'Welcome to your brand-new, modern Notes workspace! 📝\n\nThis application is built with React, styled with Tailwind CSS, and structured into a beautiful Bento Grid dashboard layout.\n\nHere are some of the features you can play with:\n\n1. 📌 Pinned Notes: Pin highly important items to keep them anchored at the top of your workspace list.\n2. 🔍 Instant Search: Find any note in real-time by entering text in the search bar. We search both titles and content!\n3. 🏷️ Category Badges: Group your thoughts by Work, Ideas, Journal, Personal, or Creative. Each category features a distinct color scheme.\n4. 💾 Local Storage Persistence: All changes are persisted locally in your browser. Feel free to refresh the page — your data is safe.\n5. ⌨️ Smart Autofocus: Clicking "Create New Note" or entering "Edit Note" automatically focuses the title input instantly using a React useRef hook.\n6. 📱 Responsive Layout: Fully optimized for mobile with slide-to-focus list-to-editor transitions.\n\nFeel free to explore, create a new note, edit, or delete this welcome card when you\'re ready to start writing!',
        category: 'Ideas',
        isPinned: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tags: ['welcome', 'guide', 'features'],
      },
      {
        id: '2',
        title: '💡 Content Strategy for Web Design',
        content: 'Drafting out planning steps for the upcoming portfolio release:\n\n- Write down core values (Minimalism, Speed, Utility)\n- Gather high-resolution mockup files from Figma\n- Implement smooth layout transitions using motion/react\n- Set up comprehensive client-side routing',
        category: 'Work',
        isPinned: false,
        createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(), // 30 mins ago
        updatedAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
        tags: ['web', 'design', 'planning'],
      },
      {
        id: '3',
        title: '☕ Sunday Morning Routine',
        content: '1. Grind espresso beans (medium-fine setting)\n2. Warm up the espresso machine (15-20 minutes)\n3. Pull 2 ounces of espresso over a splash of warm oat milk\n4. Read 15 pages of "Atomic Habits"\n5. Write down 3 bullet-journal goals for the week ahead',
        category: 'Journal',
        isPinned: false,
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(), // 1 day ago
        updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
        tags: ['routine', 'habits', 'morning'],
      },
    ];
  });

  // State for selections & editing toggles
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // Search & filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Sorting state
  const [sortBy, setSortBy] = useState<'created_newest' | 'created_oldest' | 'title_az'>('created_newest');
  const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);

  // Mobile layout responsiveness toggle
  const [showMobileEditor, setShowMobileEditor] = useState(false);

  // Focus Mode distraction-free toggle
  const [focusMode, setFocusMode] = useState(false);

  // Sidebar collapsed state (Ctrl + B / Cmd + B)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Keyboard shortcut listener to toggle sidebar visibility (Cmd/Ctrl + B)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setIsSidebarCollapsed((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Theme state
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('notes-app-theme');
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
    } catch (e) {
      console.error('Failed to get theme:', e);
    }
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  });

  useEffect(() => {
    try {
      localStorage.setItem('notes-app-theme', theme);
    } catch (e) {
      console.error('Failed to save theme:', e);
    }
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // 2. Automatically sync state to localStorage with a 500ms debounce
  useEffect(() => {
    const handler = setTimeout(() => {
      try {
        localStorage.setItem('notes-app-data', JSON.stringify(notes));
      } catch (e) {
        console.error('Failed to save notes to localStorage:', e);
      }
    }, 500);

    return () => clearTimeout(handler);
  }, [notes]);

  // 3. Automatically focus on load (if no active note, open a focused creator)
  useEffect(() => {
    if (notes.length === 0) {
      setIsCreating(true);
      setActiveNoteId(null);
    } else {
      // On initial load, open the first note in reading mode
      setActiveNoteId(notes[0].id);
      setIsCreating(false);
      setIsEditing(false);
    }
  }, []);

  const activeNote = notes.find((n) => n.id === activeNoteId) || null;

  // Filter & Sort Notes
  const filteredNotes = useMemo(() => {
    return notes
      .filter((note) => {
        const matchesCategory = 
          selectedCategory === 'All' || 
          (selectedCategory === 'Pinned' ? note.isPinned : note.category === selectedCategory);
        const matchesSearch =
          note.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          note.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (note.tags?.some((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase())) ?? false);
        return matchesCategory && matchesSearch;
      })
      .sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        
        if (sortBy === 'created_newest') {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        } else if (sortBy === 'created_oldest') {
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        } else if (sortBy === 'title_az') {
          return a.title.localeCompare(b.title);
        }
        return 0;
      });
  }, [notes, selectedCategory, searchQuery, sortBy]);

  // Group counts for folders/categories
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { 
      All: notes.length,
      Pinned: notes.filter(n => n.isPinned).length
    };
    notes.forEach((note) => {
      counts[note.category] = (counts[note.category] || 0) + 1;
    });
    return counts;
  }, [notes]);

  // Total characters calculation for storage status
  const totalCharacters = useMemo(() => {
    return notes.reduce((sum, n) => sum + (n.title.length + n.content.length), 0);
  }, [notes]);

  // 4. Action Handlers
  const handleSelectNote = (id: string) => {
    setActiveNoteId(id);
    setIsEditing(false);
    setIsCreating(false);
    setShowMobileEditor(true);
  };

  const handleNewNote = () => {
    setActiveNoteId(null);
    setIsCreating(true);
    setIsEditing(false);
    setShowMobileEditor(true);
  };

  const handleSaveNote = (noteData: {
    title: string;
    content: string;
    category: Category;
    isPinned: boolean;
    tags?: string[];
  }) => {
    if (isCreating) {
      const newNote: Note = {
        id: Date.now().toString(),
        title: noteData.title || 'Untitled Note',
        content: noteData.content,
        category: noteData.category,
        isPinned: noteData.isPinned,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tags: noteData.tags,
      };
      setNotes((prev) => [newNote, ...prev]);
      setActiveNoteId(newNote.id);
      setIsCreating(false);
    } else if (isEditing && activeNoteId) {
      setNotes((prev) =>
        prev.map((note) =>
          note.id === activeNoteId
            ? {
                ...note,
                title: noteData.title || 'Untitled Note',
                content: noteData.content,
                category: noteData.category,
                isPinned: noteData.isPinned,
                updatedAt: new Date().toISOString(),
                tags: noteData.tags,
              }
            : note
        )
      );
      setIsEditing(false);
    }
  };

  const handleAutoSaveNote = (noteData: {
    title: string;
    content: string;
    category: Category;
    isPinned: boolean;
    tags?: string[];
  }) => {
    if (activeNoteId) {
      setNotes((prev) =>
        prev.map((note) =>
          note.id === activeNoteId
            ? {
                ...note,
                title: noteData.title || 'Untitled Note',
                content: noteData.content,
                category: noteData.category,
                isPinned: noteData.isPinned,
                updatedAt: new Date().toISOString(),
                tags: noteData.tags,
              }
            : note
        )
      );
    }
  };

  const handleCancel = () => {
    if (isCreating) {
      if (notes.length > 0) {
        setActiveNoteId(notes[0].id);
        setIsCreating(false);
      } else {
        setIsCreating(true);
      }
    } else if (isEditing) {
      setIsEditing(false);
    }
    if (notes.length > 0) {
      setShowMobileEditor(false);
    }
  };

  const handleDeleteNote = (id: string) => {
    const noteIndex = notes.findIndex((n) => n.id === id);
    const updatedNotes = notes.filter((n) => n.id !== id);
    setNotes(updatedNotes);

    if (updatedNotes.length > 0) {
      const nextIndex = Math.min(noteIndex, updatedNotes.length - 1);
      setActiveNoteId(updatedNotes[nextIndex].id);
      setIsEditing(false);
      setIsCreating(false);
    } else {
      setActiveNoteId(null);
      setIsCreating(true);
      setIsEditing(false);
    }
    setShowMobileEditor(false);
  };

  const handleDownloadAllNotes = async () => {
    if (notes.length === 0) return;
    const zip = new JSZip();
    const usedFilenames = new Set<string>();

    notes.forEach((note) => {
      let filename = note.title.trim().replace(/[/\\?%*:|"<>\s]/g, '_') || 'Untitled';
      let finalFilename = filename;
      let count = 1;
      while (usedFilenames.has(finalFilename)) {
        finalFilename = `${filename}_${count}`;
        count++;
      }
      usedFilenames.add(finalFilename);

      const fileContent = `# ${note.title}\n\nCategory: ${note.category}\nCreated: ${note.createdAt}\nUpdated: ${note.updatedAt}\nPinned: ${note.isPinned ? 'Yes' : 'No'}\n\n---\n\n${note.content}`;
      zip.file(`${finalFilename}.md`, fileContent);
    });

    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `memoflow_all_notes_${new Date().toISOString().slice(0, 10)}.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Compute a random beautiful quote based on the activeNoteId or fallback
  const quoteOfTheDay = useMemo(() => {
    const quotes = [
      "The palest ink is better than the best memory.",
      "Writing is thinking on paper.",
      "Your mind is for having ideas, not holding them.",
      "A note is a seed for an entire forest of thought.",
      "Capture everything, filter later.",
    ];
    // Simple hash to keep it stable
    const index = activeNoteId ? (activeNoteId.charCodeAt(0) || 0) % quotes.length : 0;
    return quotes[index];
  }, [activeNoteId]);

  return (
    <div className="min-h-screen w-screen bg-[#F8FAFC] dark:bg-[#09090B] text-zinc-800 dark:text-zinc-200 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      {/* 1. Global Navigation Top Header */}
      <header className="w-full bg-white dark:bg-[#09090B] border-b border-zinc-200 dark:border-zinc-800 py-4 px-6 shrink-0 z-10">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          {/* Logo & Name */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-lg shadow-sm">
                M
              </div>
              <div>
                <span className="font-sans font-extrabold text-lg text-zinc-900 dark:text-zinc-50 tracking-tight block leading-none">
                  MemoFlow
                </span>
                <span className="text-[10px] font-mono font-bold text-zinc-400 dark:text-zinc-500 tracking-wider uppercase">
                  Bento Workspace
                </span>
              </div>
            </div>

            {/* Sidebar toggle button (visible on desktop) */}
            <button
              id="sidebar-toggle-btn"
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              className="hidden md:flex p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900 text-zinc-500 dark:text-zinc-400 transition-all duration-150 cursor-pointer items-center justify-center gap-1"
              title={isSidebarCollapsed ? "Show Sidebar (Cmd/Ctrl + B)" : "Hide Sidebar (Cmd/Ctrl + B)"}
            >
              {isSidebarCollapsed ? (
                <PanelLeft className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Quick Header Search */}
          <div className="hidden md:flex items-center relative w-80 max-w-md">
            <Search className="absolute left-3.5 h-4 w-4 text-zinc-400 dark:text-zinc-500" />
            <input
              id="header-search-input"
              type="text"
              placeholder="Search notes or content..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-9 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 focus:outline-none focus:border-indigo-500 focus:bg-white dark:focus:bg-zinc-900 text-xs font-semibold placeholder-zinc-400 dark:placeholder-zinc-500 text-zinc-700 dark:text-zinc-200 transition-all duration-200"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* New Note Header Trigger */}
          <div className="flex items-center gap-3">
            {/* Theme Toggle Button */}
            <button
              id="theme-toggle-btn"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              className="p-2 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900 text-zinc-500 dark:text-zinc-400 transition-all duration-150 cursor-pointer flex items-center justify-center gap-1.5 text-xs font-semibold"
              title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            >
              {theme === 'light' ? (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-500" />
                  <span className="hidden sm:inline">Light</span>
                </>
              )}
            </button>

            <span className="hidden sm:inline text-xs font-mono font-bold text-zinc-400 bg-zinc-100 dark:bg-zinc-900 px-2.5 py-1 rounded-md">
              {notes.length} Active Notes
            </span>
            <button
              id="header-btn-new-note"
              onClick={handleNewNote}
              className="flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-sans font-semibold text-xs transition-all duration-200 shadow-sm hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              New Note
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout Area */}
      <div className="flex-1 max-w-7xl w-full mx-auto flex flex-col md:flex-row gap-6 p-6 h-[calc(100vh-73px)] overflow-hidden">
        
        {/* 2. Left-hand Sidebar Navigation Panel */}
        <aside 
          id="workspace-left-bar"
          className={`w-full md:w-60 lg:w-64 shrink-0 flex flex-col justify-between gap-6 ${
            focusMode || isSidebarCollapsed ? 'hidden' : showMobileEditor ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Top of Sidebar: Search on Mobile, Category Navigation */}
          <div className="flex flex-col gap-6">
            {/* Mobile-only Search */}
            <div className="md:hidden relative w-full">
              <Search className="absolute left-3.5 h-4 w-4 text-zinc-400 dark:text-zinc-500" />
              <input
                id="mobile-search-input"
                type="text"
                placeholder="Search notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white dark:bg-[#121214] border border-zinc-200 dark:border-zinc-800 focus:outline-none focus:border-indigo-500 text-xs font-semibold placeholder-zinc-400 dark:placeholder-zinc-500 text-zinc-700 dark:text-zinc-200 shadow-sm"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Folder / Categories List */}
            <div>
              <div className="flex items-center gap-2 mb-3 px-1 text-[10px] font-bold text-zinc-400 dark:text-zinc-500 tracking-widest uppercase">
                <FolderDot className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-500" />
                <span>Categories</span>
              </div>
              <nav className="space-y-1">
                <button
                  id="sidebar-category-all"
                  onClick={() => setSelectedCategory('All')}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer ${
                    selectedCategory === 'All'
                      ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Layers className="h-3.5 w-3.5" />
                    All Folders
                  </span>
                  <span className="text-[10px] bg-zinc-200/50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 px-1.5 py-0.5 rounded-md font-mono">
                    {categoryCounts.All || 0}
                  </span>
                </button>

                <button
                  id="sidebar-category-pinned"
                  onClick={() => setSelectedCategory('Pinned')}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer ${
                    selectedCategory === 'Pinned'
                      ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Pin className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                    Pinned Notes
                  </span>
                  <span className="text-[10px] bg-zinc-200/50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 px-1.5 py-0.5 rounded-md font-mono">
                    {categoryCounts.Pinned || 0}
                  </span>
                </button>

                {CATEGORIES.map((cat) => {
                  const isSelected = selectedCategory === cat;
                  const count = categoryCounts[cat] || 0;
                  return (
                    <button
                      id={`sidebar-category-${cat}`}
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400'
                          : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Tag className="h-3.5 w-3.5" />
                        {cat}
                      </span>
                      <span className="text-[10px] bg-zinc-200/50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 px-1.5 py-0.5 rounded-md font-mono">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </nav>
             {/* Bottom of Sidebar: Durable Storage Status indicator */}
          <div className="bg-white dark:bg-[#121214] rounded-2xl border border-zinc-200 dark:border-zinc-800 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-widest flex items-center gap-1.5">
                <HardDrive className="h-3.5 w-3.5 text-indigo-500" />
                Local Storage
              </span>
              <span className="text-[9px] font-mono font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20 dark:text-emerald-400 px-1.5 py-0.25 rounded-full">
                ONLINE
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium mb-3">
              Your notes are fully secure and synced locally.
            </p>
            {/* Storage Progress Bar */}
            <div className="w-full bg-zinc-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden mb-1.5">
              <div 
                className="bg-indigo-500 h-full rounded-full transition-all duration-500" 
                style={{ width: `${Math.min(100, Math.max(8, (totalCharacters / 500000) * 100))}%` }} 
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-zinc-400 dark:text-zinc-500 font-mono font-bold mb-3">
              <span>{totalCharacters} CHARS</span>
              <span>500KB LIMIT</span>
            </div>

            <button
              id="download-all-notes-btn"
              type="button"
              onClick={handleDownloadAllNotes}
              disabled={notes.length === 0}
              className="w-full mt-1.5 flex items-center justify-center gap-2 py-2 px-3 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/30 dark:hover:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 text-xs font-bold rounded-xl transition-all duration-150 cursor-pointer border border-indigo-100 dark:border-indigo-900/50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="h-3.5 w-3.5" />
              Download All Notes (.zip)
            </button>
          </div>           </div>
          </div>
        </aside>

        {/* 3. Bento Grid Workspace (Central & Right-hand Blocks) */}
        <main className={`flex-1 flex flex-col gap-6 h-full overflow-hidden ${
          focusMode ? '' : 'md:grid md:grid-cols-3 md:grid-rows-2'
        }`}>
          
          {/* Active Note Editor/Reader (Bento Card 1: Spans 2 Columns, 2 Rows) */}
          <section 
            id="workspace-editor-bento"
            className={`h-full overflow-hidden ${
              focusMode ? 'w-full' : 'col-span-2 row-span-2'
            } ${
              showMobileEditor ? 'block' : 'hidden md:block'
            }`}
          >
            <NoteEditor
              note={activeNote}
              isEditing={isEditing}
              isCreating={isCreating}
              onSave={handleSaveNote}
              onAutoSave={handleAutoSaveNote}
              onCancel={handleCancel}
              onDelete={handleDeleteNote}
              onEditToggle={() => setIsEditing(true)}
              onMobileBack={() => setShowMobileEditor(false)}
              focusMode={focusMode}
              onFocusModeToggle={() => setFocusMode(!focusMode)}
              searchQuery={searchQuery}
            />
          </section>

          {/* Bento Card 2: Recent / Filtered Notes Scroll Panel (Col 3, Row 1 on Desktop) */}
          <section 
            id="workspace-notes-list-bento"
            className={`col-span-1 bg-white dark:bg-[#121214] rounded-3xl border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col h-full overflow-hidden transition-colors hover:border-indigo-200/80 dark:hover:border-zinc-700/80 ${
              focusMode ? 'hidden' : showMobileEditor ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-zinc-800 shrink-0 relative">
              <div className="flex items-center gap-1.5">
                <StickyNote className="h-4 w-4 text-zinc-400 dark:text-zinc-500" />
                <span className="font-sans font-bold text-zinc-900 dark:text-zinc-100 text-sm">
                  {selectedCategory === 'All' ? 'All Notes' : `${selectedCategory}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold text-zinc-400 bg-zinc-50 dark:bg-zinc-900 px-2 py-0.5 rounded-full">
                  {filteredNotes.length} matching
                </span>
                
                {/* Sort Dropdown */}
                <div className="relative">
                  <button
                    id="sort-dropdown-trigger"
                    type="button"
                    onClick={() => setIsSortDropdownOpen(!isSortDropdownOpen)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 font-sans font-bold text-[10px] transition-all duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    title="Sort Notes"
                  >
                    <ArrowUpDown className="h-3 w-3 text-zinc-400" />
                    <span className="hidden sm:inline">
                      {sortBy === 'created_newest' && 'Newest'}
                      {sortBy === 'created_oldest' && 'Oldest'}
                      {sortBy === 'title_az' && 'A-Z'}
                    </span>
                    <ChevronDown className="h-2.5 w-2.5 text-zinc-400" />
                  </button>

                  {isSortDropdownOpen && (
                    <>
                      <div 
                        className="fixed inset-0 z-20 cursor-default"
                        onClick={() => setIsSortDropdownOpen(false)}
                      />
                      <div className="absolute right-0 mt-1.5 w-44 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-lg py-1 z-30 focus:outline-none">
                        <div className="px-3 py-1 text-[8px] font-bold text-zinc-400 uppercase tracking-wider border-b border-zinc-100 dark:border-zinc-800 mb-1">
                          Sort Notes By
                        </div>
                        <button
                          id="sort-option-newest"
                          type="button"
                          onClick={() => {
                            setSortBy('created_newest');
                            setIsSortDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-1.5 text-[11px] font-bold transition-colors flex items-center justify-between ${
                            sortBy === 'created_newest'
                              ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400'
                              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                          }`}
                        >
                          Date Created (Newest)
                          {sortBy === 'created_newest' && <span className="h-1.5 w-1.5 bg-indigo-600 rounded-full" />}
                        </button>
                        <button
                          id="sort-option-oldest"
                          type="button"
                          onClick={() => {
                            setSortBy('created_oldest');
                            setIsSortDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-1.5 text-[11px] font-bold transition-colors flex items-center justify-between ${
                            sortBy === 'created_oldest'
                              ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400'
                              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                          }`}
                        >
                          Date Created (Oldest)
                          {sortBy === 'created_oldest' && <span className="h-1.5 w-1.5 bg-indigo-600 rounded-full" />}
                        </button>
                        <button
                          id="sort-option-title"
                          type="button"
                          onClick={() => {
                            setSortBy('title_az');
                            setIsSortDropdownOpen(false);
                          }}
                          className={`w-full text-left px-3 py-1.5 text-[11px] font-bold transition-colors flex items-center justify-between ${
                            sortBy === 'title_az'
                              ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400'
                              : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                          }`}
                        >
                          Title (A-Z)
                          {sortBy === 'title_az' && <span className="h-1.5 w-1.5 bg-indigo-600 rounded-full" />}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* NoteCards Scroll list */}
            <div className="flex-1 overflow-y-auto pt-4 space-y-3 pr-1 scrollbar-thin">
              {filteredNotes.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-4 py-8">
                  <div className="w-24 h-24 mb-4 relative rounded-xl overflow-hidden shadow-sm border border-zinc-100 dark:border-zinc-800 bg-white p-1 flex items-center justify-center">
                    <img
                      src="/src/assets/images/no_results_found_1782462971814.jpg"
                      alt="No search results found"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover rounded-lg dark:opacity-90"
                    />
                  </div>
                  <p className="font-sans font-bold text-xs text-zinc-700 dark:text-zinc-300">No notes found</p>
                  <p className="font-sans text-[10px] text-zinc-400 max-w-[160px] mt-1 leading-normal">
                    Try adjusting your search terms or category selection.
                  </p>
                </div>
              ) : (
                filteredNotes.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    isActive={note.id === activeNoteId}
                    onClick={() => handleSelectNote(note.id)}
                    onDelete={() => handleDeleteNote(note.id)}
                    searchQuery={searchQuery}
                  />
                ))
              )}
            </div>
          </section>

          {/* Bento Card 3: Note Insights & Quote Panel (Col 3, Row 2 on Desktop) */}
          <section 
            id="workspace-insights-bento"
            className={`col-span-1 bg-indigo-600 rounded-3xl shadow-lg border border-indigo-700 p-6 flex flex-col justify-between text-white transition-all hover:scale-[1.01] hover:shadow-xl ${
              focusMode ? 'hidden' : showMobileEditor ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div>
              {/* Header */}
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-indigo-500/30">
                <span className="text-[10px] font-bold tracking-widest uppercase flex items-center gap-2 text-indigo-200">
                  <TrendingUp className="h-3.5 w-3.5" />
                  Note Insights
                </span>
                <span className="h-2 w-2 bg-emerald-400 rounded-full animate-pulse" />
              </div>

              {/* Grid counts */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-[10px] text-indigo-200 block mb-0.5">Total Notes</span>
                  <span className="text-2xl font-bold font-sans tracking-tight">
                    {notes.length}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-indigo-200 block mb-0.5">Active Folders</span>
                  <span className="text-2xl font-bold font-sans tracking-tight">
                    {CATEGORIES.filter(cat => (categoryCounts[cat] || 0) > 0).length} / 5
                  </span>
                </div>
              </div>
            </div>

            {/* Inspirational Quote segment */}
            <div className="mt-6 pt-4 border-t border-indigo-500/30">
              <Quote className="h-5 w-5 text-indigo-300 mb-2 opacity-50" />
              <p className="font-serif italic text-xs md:text-sm text-indigo-100 leading-relaxed font-medium">
                "{quoteOfTheDay}"
              </p>
            </div>
          </section>

        </main>
      </div>
    </div>
  );
}

