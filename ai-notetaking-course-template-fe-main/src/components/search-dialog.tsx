"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog"
import { Input } from "./ui/input"
import { Button } from "./ui/button"
import { Search, FileText } from "lucide-react"
import type { Note } from "../types/note"

interface SearchDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    onSearch: (query: string, signal: AbortSignal) => Promise<Note[]>
    onNoteSelect: (noteId: string) => void
}

function SearchDialog({ open, onOpenChange, onSearch, onNoteSelect }: SearchDialogProps) {
    const [query, setQuery] = useState("")
    const [results, setResults] = useState<Note[]>([])
    const [isSearching, setIsSearching] = useState(false)
    const [searchError, setSearchError] = useState<string | null>(null)

    useEffect(() => {
        if (!open || !query.trim()) return

        const controller = new AbortController()
        const searchTimeout = setTimeout(() => {
            void onSearch(query.trim(), controller.signal)
                .then((notes) => {
                    if (!controller.signal.aborted) {
                        setResults(notes)
                        setIsSearching(false)
                    }
                })
                .catch(() => {
                    if (!controller.signal.aborted) {
                        setSearchError("Search failed. Please try again.")
                        setIsSearching(false)
                    }
                })
        }, 350)

        return () => {
            clearTimeout(searchTimeout)
            controller.abort()
        }
    }, [open, query, onSearch])

    const handleQueryChange = (value: string) => {
        setQuery(value)
        setResults([])
        setSearchError(null)
        setIsSearching(Boolean(value.trim()))
    }

    const handleOpenChange = (nextOpen: boolean) => {
        if (!nextOpen) handleQueryChange("")
        onOpenChange(nextOpen)
    }

    const handleNoteSelect = (noteId: string) => {
        onNoteSelect(noteId)
        handleQueryChange("")
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent className="search-dialog max-w-2xl max-h-[80vh] overflow-hidden">
                <DialogHeader>
                    <div className="search-eyebrow">FIND THE IDEA, NOT JUST THE WORDS</div>
                    <DialogTitle>Search your knowledge</DialogTitle>
                </DialogHeader>

                <div className="space-y-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <Input
                            placeholder="Try ‘resep nasi goreng’ or ‘learning Go’..."
                            aria-label="Search notes by meaning"
                            value={query}
                            onChange={(e) => handleQueryChange(e.target.value)}
                            className="search-input pl-10"
                            autoFocus
                        />
                    </div>

                    <div className="max-h-96 overflow-auto">
                        {isSearching && (
                            <div className="flex items-center justify-center py-8">
                                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                                <span className="ml-2 text-sm text-gray-600">Searching...</span>
                            </div>
                        )}

                        {!isSearching && searchError && (
                            <p role="alert" className="py-8 text-center text-sm text-red-600">{searchError}</p>
                        )}

                        {!isSearching && !searchError && results.length > 0 && (
                            <div className="space-y-2">
                                {results.map((note) => (
                                    <Button
                                        key={note.id}
                                        variant="ghost"
                                        className="search-result w-full justify-start h-auto p-3 text-left"
                                        onClick={() => handleNoteSelect(note.id)}
                                    >
                                        <FileText className="h-4 w-4 mr-3 text-gray-500 flex-shrink-0" />
                                        <div className="flex-1 min-w-0">
                                            <div className="font-medium text-sm truncate">{note.title}</div>
                                            <div className="text-xs text-gray-500 mt-1 truncate">
                                                {note.content.replace(/[#*\n]/g, " ").substring(0, 80)}...
                                            </div>
                                            <div className="text-xs text-teal-700 mt-1">Open note →</div>
                                        </div>
                                    </Button>
                                ))}
                            </div>
                        )}

                        {!isSearching && !searchError && query && results.length === 0 && (
                            <div className="text-center py-8 text-gray-500">
                                <Search className="h-8 w-8 mx-auto mb-2 opacity-50" />
                                <p>No notes found for "{query}"</p>
                                <p className="text-xs mt-2">Try a different description or add a new note.</p>
                            </div>
                        )}
                    </div>

                    <div className="search-dialog-footnote text-xs text-center border-t pt-3">
                        Ranked by vector similarity · Gemini embedding + PostgreSQL
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}

export { SearchDialog };
