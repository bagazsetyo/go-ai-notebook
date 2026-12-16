"use client"

import { useCallback, useEffect, useState } from "react"
import { AppConfig } from "./config/config"
import { Sidebar } from "./components/sidebar"
import { NoteEditor } from "./components/note-editor"
import { SearchDialog } from "./components/search-dialog"
import { AIChatDialog } from "./components/ai-chat-dialog"
import { Button } from "./components/ui/button"
import { Search, MessageSquare, Plus, FolderPlus, XCircle } from "lucide-react" // Import XCircle for clear button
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
  const [expandedNotebooks, setExpandedNotebooks] = useState<Set<string>>(new Set())
  const [isCreatingNote, setIsCreatingNote] = useState(false)
  const [isCreatingNotebook, setIsCreatingNotebook] = useState(false)
  const [isProcessingMove, setIsProcessingMove] = useState(false) // State for move operations
  const [isDeletingNotebook, setIsDeletingNotebook] = useState<string | null>(null) // State for deleting notebook
  const [isDeletingNote, setIsDeletingNote] = useState<string | null>(null) // State for deleting note

  const currentNote = notes.find((note) => note.id === selectedNote)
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
    void fetchAllNotebook().catch(err => setError(errorMessage(err)))
  }, [fetchAllNotebook])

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

  const handleClearSelection = () => {
    setSelectedNotebook(null)
    setSelectedNote(null)
  }

  return (
    <div className="flex h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Sidebar */}
      <div className="w-80 bg-white border-r border-gray-200 flex flex-col shadow-sm">
        <div className="p-4 border-b border-gray-200 bg-gradient-to-r from-white to-gray-50">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-xl font-bold text-gray-900 bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              AI Notetaking
            </h1>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSearchOpen(true)}
                className="h-8 w-8 p-0 hover:bg-blue-50"
              >
                <Search className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setChatOpen(true)}
                className="h-8 w-8 p-0 hover:bg-blue-50"
              >
                <MessageSquare className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="flex gap-2 mb-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleCreateNotebook}
              disabled={isCreatingNotebook}
              className="flex-1 bg-transparent"
            >
              {isCreatingNotebook ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                  Creating...
                </>
              ) : (
                <>
                  <FolderPlus className="h-4 w-4 mr-2" />
                  New Notebook
                </>
              )}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleCreateNote}
              disabled={!selectedNotebook || isCreatingNote}
              className="flex-1 bg-transparent"
            >
              {isCreatingNote ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-2" />
                  New Note
                </>
              )}
            </Button>
          </div>
          {(selectedNotebook || selectedNote) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearSelection}
              className="w-full justify-center text-gray-600 hover:bg-gray-100"
            >
              <XCircle className="h-4 w-4 mr-2" />
              Clear Selection
            </Button>
          )}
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
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col bg-white overflow-x-hidden">
        {error && <div role="alert" className="border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</div>}
        {currentNote ? (
          <NoteEditor note={currentNote} onUpdate={handleNoteUpdate} />
        ) : (
          <div className="flex-1 flex items-center justify-center bg-gradient-to-br from-gray-50 to-white">
            <div className="text-center">
              <div className="text-6xl mb-4">📝</div>
              <h2 className="text-xl font-medium mb-2">Select a note to start editing</h2>
              <p className="text-sm">Choose a note from the sidebar or create a new one</p>
            </div>
          </div>
        )}
      </div>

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
