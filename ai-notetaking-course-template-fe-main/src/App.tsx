"use client"

import { useCallback, useEffect, useState } from "react"
import { AppConfig } from "./config/config"
import { Sidebar } from "./components/sidebar"
import { NoteEditor } from "./components/note-editor"
import { SearchDialog } from "./components/search-dialog"
import { AIChatDialog } from "./components/ai-chat-dialog"
import { Button } from "./components/ui/button"
import { BookOpenText, CircleAlert, Command, FolderPlus, Menu, MessageSquare, Plus, Search, Sparkles, X } from "lucide-react"
import type { Note } from "./types/note"
import type { Notebook } from "./types/notebook"
import "./App.css"
import axios from "axios"
import type { BaseResponse } from "./dto/base-response"
import type { CreateNotebookRequest, CreateNotebookResponse, GetAllNotebookResponse, MoveNotebookRequest, MoveNotebookResponse } from "./dto/notebook"
import type { CreateNoteRequest, CreateNoteResponse, MoveNoteRequest, MoveNoteResponse, SemanticSearchResponse, ShowNoteResponse, UpdateNoteRequest, UpdateNoteResponse } from "./dto/note"

function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message ?? error.message
  }
  return error instanceof Error ? error.message : "An unexpected error occurred"
}

export default function App() {
  const [notebooks, setNotebooks] = useState<Notebook[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [error, setError] = useState<string | null>(null)
  const [selectedNotebook, setSelectedNotebook] = useState<string | null>(null)
  const [selectedNote, setSelectedNote] = useState<string | null>(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [expandedNotebooks, setExpandedNotebooks] = useState<Set<string>>(new Set())
  const [isCreatingNote, setIsCreatingNote] = useState(false)
  const [isCreatingNotebook, setIsCreatingNotebook] = useState(false)
  const [isProcessingMove, setIsProcessingMove] = useState(false) // State for move operations
  const [isDeletingNotebook, setIsDeletingNotebook] = useState<string | null>(null) // State for deleting notebook
  const [isDeletingNote, setIsDeletingNote] = useState<string | null>(null) // State for deleting note

  const currentNote = notes.find((note) => note.id === selectedNote)
  const activeNotebook = notebooks.find((notebook) => notebook.id === selectedNotebook)
  const recentNotes = [...notes].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()).slice(0, 4)
  const fetchAllNotebook = useCallback(async () => {
      const response = await axios.get<BaseResponse<GetAllNotebookResponse[]>>(`${AppConfig.apiBaseUrl}/api/notebook/v1`)
      const items = response.data.data
      setNotebooks(items.map(notebook => ({
        id: notebook.id,
        name: notebook.name,
        parentId: notebook.parent_id,
        createdAt: new Date(notebook.created_at),
        updatedAt: new Date(notebook.updated_at ?? notebook.created_at),
      })))
      setNotes(items.flatMap(notebook => (notebook.notes ?? []).map(note => ({
        id: note.id,
        title: note.title,
        content: note.content,
        notebookId: notebook.id,
        createdAt: new Date(note.created_at),
        updatedAt: new Date(note.updated_at ?? note.created_at),
      }))))
    }, [])

  useEffect(() => {
    void fetchAllNotebook()
      .catch(err => setError(errorMessage(err)))
      .finally(() => setIsLoading(false))
  }, [fetchAllNotebook])

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener("keydown", handleShortcut)
    return () => window.removeEventListener("keydown", handleShortcut)
  }, [])

  const searchNotes = useCallback(async (query: string, signal: AbortSignal): Promise<Note[]> => {
    const response = await axios.post<BaseResponse<SemanticSearchResponse[]>>(
      `${AppConfig.apiBaseUrl}/api/note/v1/semantic-search`,
      { query },
      { signal },
    )
    return (response.data.data ?? []).map(note => ({
      id: note.id,
      title: note.title,
      content: note.content,
      notebookId: note.notebook_id,
      createdAt: new Date(note.created_at),
      updatedAt: new Date(note.updated_at ?? note.created_at),
    }))
  }, [])

  const handleSelectNote = async (noteId: string) => {
    setError(null)
    try {
      const response = await axios.get<BaseResponse<ShowNoteResponse>>(`${AppConfig.apiBaseUrl}/api/note/v1/${noteId}`)
      const note = response.data.data
      const selected = {
        id: note.id,
        title: note.title,
        content: note.content,
        notebookId: note.notebook_id,
        createdAt: new Date(note.created_at),
        updatedAt: new Date(note.updated_at ?? note.created_at),
      }
      setNotes(prev => prev.some(item => item.id === noteId)
        ? prev.map(item => item.id === noteId ? selected : item)
        : [...prev, selected])
      setSelectedNotebook(note.notebook_id)
      setExpandedNotebooks(prev => new Set([...prev, note.notebook_id]))
      setSelectedNote(noteId)
      setMobileSidebarOpen(false)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const handleNoteUpdate = async (noteId: string, updates: Pick<Note, "title" | "content">): Promise<boolean> => {
    setError(null)
    try {
      const request: UpdateNoteRequest = { title: updates.title, content: updates.content }
      await axios.put<BaseResponse<UpdateNoteResponse>>(`${AppConfig.apiBaseUrl}/api/note/v1/${noteId}`, request)
      await fetchAllNotebook()
      return true
    } catch (err) {
      setError(errorMessage(err))
      return false
    }
  }

  const handleNotebookUpdate = (notebookId: string, updates: Partial<Notebook>) => {
    setNotebooks((prev) =>
      prev.map((notebook) =>
        notebook.id === notebookId ? { ...notebook, ...updates, updatedAt: new Date() } : notebook,
      ),
    )
  }

  const handleDeleteNotebook = async (notebookId: string) => {
    if (isDeletingNotebook === notebookId) return // Prevent double deletion

    setIsDeletingNotebook(notebookId)
    setError(null)
    try {
      await axios.delete(`${AppConfig.apiBaseUrl}/api/notebook/v1/${notebookId}`)
      await fetchAllNotebook()
      if (selectedNotebook === notebookId) setSelectedNotebook(null)
      if (notes.some(note => note.id === selectedNote && note.notebookId === notebookId)) {
        setSelectedNote(null)
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setIsDeletingNotebook(null)
    }
  }

  const handleDeleteNote = async (noteId: string) => {
    if (isDeletingNote === noteId) return // Prevent double deletion

    setIsDeletingNote(noteId)
    setError(null)
    try {
      await axios.delete(`${AppConfig.apiBaseUrl}/api/note/v1/${noteId}`)
      await fetchAllNotebook()
      if (selectedNote === noteId) setSelectedNote(null)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setIsDeletingNote(null)
    }
  }

  const getAllChildNotebooks = (parentId: string): string[] => {
    const children = notebooks.filter((nb) => nb.parentId === parentId)
    const allIds = [parentId]

    children.forEach((child) => {
      allIds.push(...getAllChildNotebooks(child.id))
    })

    return allIds
  }

  const handleMoveNote = async (noteId: string, targetNotebookId: string) => {
    if (isProcessingMove) return
    setIsProcessingMove(true)
    setError(null)
    try {
      const request: MoveNoteRequest = { notebook_id: targetNotebookId }
      await axios.put<BaseResponse<MoveNoteResponse>>(`${AppConfig.apiBaseUrl}/api/note/v1/${noteId}/move`, request)
      await fetchAllNotebook()
      setExpandedNotebooks((prev) => new Set([...prev, targetNotebookId]))
      if (selectedNote === noteId) setSelectedNotebook(targetNotebookId)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setIsProcessingMove(false)
    }
  }

  const handleMoveNotebook = async (notebookId: string, targetParentId: string | null) => {
    // Prevent moving a notebook into itself or its children
    const childIds = getAllChildNotebooks(notebookId)
    if (targetParentId && childIds.includes(targetParentId)) {
      return
    }

    if (isProcessingMove) return
    setIsProcessingMove(true)
    setError(null)
    try {
      const request: MoveNotebookRequest = { parent_id: targetParentId }
      await axios.put<BaseResponse<MoveNotebookResponse>>(`${AppConfig.apiBaseUrl}/api/notebook/v1/${notebookId}/move`, request)
      await fetchAllNotebook()
      if (targetParentId) {
        setExpandedNotebooks((prev) => new Set([...prev, targetParentId]))
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setIsProcessingMove(false)
    }
  }

  const handleCreateNote = async () => {
    if (!selectedNotebook || isCreatingNote) return

    setIsCreatingNote(true)
    setError(null)
    try {
      const request: CreateNoteRequest = {
        title: "Untitled Note",
        content: "",
        notebook_id: selectedNotebook,
      }
      const response = await axios.post<BaseResponse<CreateNoteResponse>>(`${AppConfig.apiBaseUrl}/api/note/v1`, request)
      await fetchAllNotebook()
      setSelectedNote(response.data.data.id)
      setExpandedNotebooks((prev) => new Set([...prev, selectedNotebook]))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setIsCreatingNote(false)
    }
  }

  const handleCreateNotebook = async () => {
    if (isCreatingNotebook) return

    setIsCreatingNotebook(true)
    setError(null)
    try {
      const request: CreateNotebookRequest = {
        name: "New Notebook",
        parent_id: selectedNotebook || null,
      }
      await axios.post<BaseResponse<CreateNotebookResponse>>(`${AppConfig.apiBaseUrl}/api/notebook/v1`, request)
      await fetchAllNotebook()
      if (selectedNotebook) {
        setExpandedNotebooks((prev) => new Set([...prev, selectedNotebook]))
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setIsCreatingNotebook(false)
    }
  }

  const handleRefresh = async () => {
    setError(null)
    setIsLoading(true)
    try {
      await fetchAllNotebook()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="app-shell">
      {mobileSidebarOpen && <button type="button" className="sidebar-backdrop" aria-label="Close library" onClick={() => setMobileSidebarOpen(false)} />}
      <aside className={`app-sidebar ${mobileSidebarOpen ? "is-open" : ""}`} aria-label="Notebook library">
        <div className="sidebar-heading">
          <div className="brand-row">
            <div className="brand-mark"><BookOpenText size={20} strokeWidth={1.8} /></div>
            <div className="brand-copy">
              <span className="brand-eyebrow">YOUR KNOWLEDGE SPACE</span>
              <h1>Noteworthy<span className="brand-dot">.</span></h1>
            </div>
            <button type="button" className="mobile-close" aria-label="Close library" onClick={() => setMobileSidebarOpen(false)}><X size={19} /></button>
          </div>
          <button type="button" className="sidebar-search" onClick={() => setSearchOpen(true)}>
            <Search size={17} /><span>Search your notes</span><kbd>Ctrl K</kbd>
          </button>
          <div className="sidebar-section-label"><span>LIBRARY</span><span>{notebooks.length} notebooks</span></div>
          <div className="sidebar-actions">
            <Button onClick={handleCreateNotebook} disabled={isCreatingNotebook} className="create-notebook-button">
              <FolderPlus size={16} /> {isCreatingNotebook ? "Creating..." : "New notebook"}
            </Button>
            <Button variant="outline" onClick={handleCreateNote} disabled={!selectedNotebook || isCreatingNote} className="create-note-button" title={!selectedNotebook ? "Select a notebook first" : undefined}>
              <Plus size={16} /> {isCreatingNote ? "Creating..." : "New note"}
            </Button>
          </div>
          {selectedNotebook && <p className="sidebar-hint">New notes go into <strong>{activeNotebook?.name ?? "this notebook"}</strong>.</p>}
        </div>

        <Sidebar
          notebooks={notebooks}
          notes={notes}
          selectedNotebook={selectedNotebook}
          selectedNote={selectedNote}
          onNotebookSelect={setSelectedNotebook}
          onNoteSelect={handleSelectNote}
          onNotebookUpdate={handleNotebookUpdate}
          onDeleteNotebook={handleDeleteNotebook}
          onDeleteNote={handleDeleteNote}
          onMoveNote={handleMoveNote}
          onMoveNotebook={handleMoveNotebook}
          expandedNotebooks={expandedNotebooks}
          setExpandedNotebooks={setExpandedNotebooks}
          isProcessingMove={isProcessingMove}
          isDeletingNotebook={isDeletingNotebook}
          isDeletingNote={isDeletingNote}
        />
        <div className="sidebar-footer"><span className="status-dot" /> Go · PostgreSQL · Gemini</div>
      </aside>

      <main className="app-main">
        <header className="workspace-toolbar">
          <div className="toolbar-start">
            <button type="button" className="menu-button" aria-label="Open library" onClick={() => setMobileSidebarOpen(true)}><Menu size={21} /></button>
            <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-divider">/</span><strong>{currentNote?.title ?? activeNotebook?.name ?? "Overview"}</strong></div>
          </div>
          <div className="toolbar-actions">
            <button type="button" className="toolbar-button search-toolbar" aria-label="Semantic search" onClick={() => setSearchOpen(true)}><Search size={17} /><span>Semantic search</span><kbd><Command size={12} /> K</kbd></button>
            <button type="button" className="toolbar-button chat-toolbar" aria-label="Chat UI demo" onClick={() => setChatOpen(true)} title="Local UI demonstration; no chat backend"><MessageSquare size={17} /><span>Chat demo</span></button>
          </div>
        </header>
        {error && <div role="alert" className="workspace-error"><CircleAlert size={18} /><span>{error}</span><button type="button" onClick={() => void handleRefresh()}>Retry</button></div>}
        {currentNote ? (
          <NoteEditor note={currentNote} onUpdate={handleNoteUpdate} />
        ) : (
          <div className="overview-scroll">
            <div className="overview-content">
              <div className="overview-kicker"><span className="kicker-line" /> A BETTER PLACE TO THINK</div>
              <h2>{isLoading ? "Opening your workspace" : notebooks.length === 0 ? "Start your knowledge library." : selectedNotebook ? `Inside ${activeNotebook?.name ?? "your notebook"}.` : "Make room for good ideas."}</h2>
              <p className="overview-lead">{isLoading ? "Getting your notebooks and notes ready." : notebooks.length === 0 ? "Create a notebook to keep your thinking organized. Every note has a place to grow." : selectedNotebook ? "Create a note in this notebook or choose one from the library." : "Choose a note from the library, or create a fresh space for your next thought."}</p>
              {!isLoading && <div className="overview-actions">
                <Button onClick={selectedNotebook ? handleCreateNote : handleCreateNotebook} disabled={isCreatingNotebook || isCreatingNote} className="overview-primary"><Plus size={17} /> {selectedNotebook ? "Write a note" : "Create a notebook"}</Button>
                {notes.length > 0 && <button type="button" className="overview-secondary" onClick={() => setSearchOpen(true)}><Sparkles size={17} /> Search by meaning</button>}
              </div>}
              {recentNotes.length > 0 && !isLoading && <section className="recent-section" aria-label="Recent notes">
                <div className="recent-section-heading"><span>RECENT NOTES</span><span>{notes.length} in your library</span></div>
                <div className="recent-list">{recentNotes.map(note => <button type="button" className="recent-item" key={note.id} onClick={() => void handleSelectNote(note.id)}><span className="recent-icon"><BookOpenText size={17} /></span><span className="recent-copy"><strong>{note.title}</strong><small>{note.content.replace(/[#*\n]/g, " ").trim().slice(0, 90) || "An empty page, ready for your ideas."}</small></span><span className="recent-arrow">↗</span></button>)}</div>
              </section>}
              <div className="overview-footnote"><span className="footnote-rule" /> Notebook → note → vector search, powered by Go and PostgreSQL.</div>
            </div>
          </div>
        )}
      </main>

      {/* Dialogs */}
      <SearchDialog
        open={searchOpen}
        onOpenChange={setSearchOpen}
        onSearch={searchNotes}
        onNoteSelect={(noteId) => {
          void handleSelectNote(noteId)
          setSearchOpen(false)
        }}
      />

      <AIChatDialog open={chatOpen} onOpenChange={setChatOpen} notes={notes} />
    </div>
  )
}
