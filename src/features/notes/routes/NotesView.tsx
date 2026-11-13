import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  Plus,
  Pin,
  Tag,
  Trash2,
  Search,
  Sparkles,
  ArrowRight,
  CheckSquare,
  DollarSign,
  Bookmark,
} from 'lucide-react';
import { db } from '../../../db';
import type { Note } from '../../../db/schema';
import { format } from 'date-fns';

export const NotesView: React.FC = () => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [captureText, setCaptureText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  const loadNotes = async () => {
    try {
      const all = await db.notes.toArray();
      setNotes(
        all
          .filter((n) => !n.deletedAt)
          .sort((a, b) => {
            if (a.pinned !== b.pinned) return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
            return b.updatedAt - a.updatedAt;
          })
      );
    } catch {
      // offline fallback
    }
  };

  useEffect(() => {
    loadNotes();
  }, []);

  const handleQuickCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!captureText.trim()) return;

    // Extract tags (#tag)
    const tags: string[] = [];
    const tagMatches = captureText.match(/#([\w-]+)/g);
    if (tagMatches) {
      tagMatches.forEach((t) => tags.push(t.substring(1).toLowerCase()));
    }

    const firstLine = captureText.trim().split('\n')[0];
    const title = firstLine.length > 40 ? firstLine.substring(0, 40) + '...' : firstLine;

    const newNote: Note = {
      id: `note_${Date.now()}`,
      title,
      body: captureText.trim(),
      kind: 'note',
      tags,
      pinned: false,
      inbox: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await db.notes.add(newNote);
    setCaptureText('');
    loadNotes();
  };

  const handleTogglePin = async (note: Note) => {
    await db.notes.update(note.id, {
      pinned: !note.pinned,
      updatedAt: Date.now(),
    });
    loadNotes();
  };

  const handleDelete = async (id: string) => {
    await db.notes.update(id, { deletedAt: Date.now() });
    loadNotes();
  };

  const handleConvertToTask = async (note: Note) => {
    const id = `task_${Date.now()}`;
    await db.tasks.add({
      id,
      title: note.title || note.body.substring(0, 40),
      notes: note.body,
      tags: note.tags,
      status: 'todo',
      priority: 'none',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      sortOrder: Date.now(),
    });
    await db.notes.update(note.id, { inbox: false, updatedAt: Date.now() });
    loadNotes();
  };

  const allTags = useMemo(() => {
    const set = new Set<string>();
    notes.forEach((n) => n.tags?.forEach((t) => set.add(t)));
    return Array.from(set);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    return notes.filter((n) => {
      if (selectedTag && !n.tags?.includes(selectedTag)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const inTitle = n.title?.toLowerCase().includes(q);
        const inContent = n.body.toLowerCase().includes(q);
        const inTags = n.tags?.some((t) => t.toLowerCase().includes(q));
        if (!inTitle && !inContent && !inTags) return false;
      }
      return true;
    });
  }, [notes, selectedTag, searchQuery]);

  return (
    <div className="min-h-screen pb-24 pt-4 px-4 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-text">Notes & Quick Capture</h1>
          <p className="text-xs text-text-muted mt-0.5">Catch hostel room ideas, lecture points & thoughts</p>
        </div>
      </div>

      {/* Quick Capture Top Bar */}
      <form onSubmit={handleQuickCapture} className="relative mb-4">
        <input
          type="text"
          placeholder="Catch a thought... use #tags to organize (Enter to save)"
          value={captureText}
          onChange={(e) => setCaptureText(e.target.value)}
          className="w-full bg-surface/90 border border-primary/40 focus:border-primary rounded-2xl px-4 py-3 text-xs text-text placeholder-text-muted/60 focus:outline-none shadow-lg shadow-primary/5 transition-all"
        />
        <button
          type="submit"
          disabled={!captureText.trim()}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl bg-primary text-background font-semibold text-xs disabled:opacity-30 transition-all"
        >
          Capture
        </button>
      </form>

      {/* Filter / Search Bar */}
      <div className="flex items-center gap-2 mb-4">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-surface/60 border border-border focus:border-primary rounded-xl pl-9 pr-3 py-1.5 text-xs text-text placeholder-text-muted/60 focus:outline-none"
          />
        </div>

        {selectedTag && (
          <button
            type="button"
            onClick={() => setSelectedTag(null)}
            className="px-2.5 py-1.5 rounded-xl bg-primary text-background text-xs font-mono font-semibold"
          >
            #{selectedTag} ×
          </button>
        )}
      </div>

      {/* Tags strip */}
      {allTags.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-4 scrollbar-none">
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono transition-colors whitespace-nowrap ${
                selectedTag === tag
                  ? 'bg-primary text-background font-semibold'
                  : 'bg-surface border border-border text-text-muted hover:text-text'
              }`}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      {/* Notes Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {filteredNotes.map((note) => (
          <motion.div
            key={note.id}
            layout
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`p-4 rounded-3xl border transition-all flex flex-col justify-between ${
              note.pinned
                ? 'bg-primary/5 border-primary/30'
                : 'bg-surface/70 border-border hover:border-border-focus'
            } backdrop-blur-md`}
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-2">
                <h4 className="font-display font-semibold text-sm text-text truncate flex-1">
                  {note.title || 'Note'}
                </h4>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleTogglePin(note)}
                    className={`p-1 rounded-lg transition-colors ${
                      note.pinned
                        ? 'text-primary'
                        : 'text-text-muted hover:text-text'
                    }`}
                    title={note.pinned ? 'Unpin' : 'Pin note'}
                  >
                    <Pin className="w-3.5 h-3.5 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(note.id)}
                    className="p-1 rounded-lg text-text-muted hover:text-danger hover:bg-danger/10 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-xs text-text/90 whitespace-pre-wrap leading-relaxed line-clamp-4">
                {note.body}
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-border/40 flex items-center justify-between text-[10px] text-text-muted">
              <span>{format(new Date(note.createdAt), 'MMM d, h:mm a')}</span>

              {/* Triage action: Convert to task */}
              <button
                type="button"
                onClick={() => handleConvertToTask(note)}
                className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-raised-surface hover:bg-surface border border-border text-text hover:text-primary transition-colors"
              >
                <CheckSquare className="w-3 h-3 text-info" />
                <span>To Task</span>
              </button>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};
