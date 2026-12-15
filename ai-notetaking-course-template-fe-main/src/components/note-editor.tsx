"use client"

import type React from "react"
import { useState, useEffect } from "react"
import ReactMarkdown from "react-markdown"
import { Button } from "./ui/button"
import { Textarea } from "./ui/textarea"
import { Input } from "./ui/input"
import { Eye, Edit, Save } from "lucide-react"
import type { Note } from "../types/note"
import { formatUpdatedAt } from "../lib/date"

interface NoteEditorProps {
    note: Note
    onUpdate: (noteId: string, updates: Pick<Note, "title" | "content">) => Promise<boolean>
}

function titleFromContent(content: string): string | null {
    const firstLine = content.split(/\r?\n/)
        .map((line) => line.trim())
        .find((line) => line !== "" && line !== "# Untitled Note" && line !== "Start writing...")

    return firstLine?.replace(/^#{1,6}\s+/, "").trim().slice(0, 100) || null
}

export function NoteEditor({ note, onUpdate }: NoteEditorProps) {
    const [isPreview, setIsPreview] = useState(false)
    const [content, setContent] = useState(note.content)
    const [title, setTitle] = useState(note.title)
    const [hasChanges, setHasChanges] = useState(false)
    const [isSaving, setIsSaving] = useState(false)

    useEffect(() => {
        setContent(note.content)
        setTitle(note.title)
        setHasChanges(false)
    }, [note.id, note.content, note.title])

    useEffect(() => {
        setHasChanges(content !== note.content || title !== note.title)
    }, [content, title, note.content, note.title])

    const handleSave = async () => {
        if (isSaving || !hasChanges) return
        setIsSaving(true)
        try {
            const trimmedTitle = title.trim()
            const nextTitle = !trimmedTitle || trimmedTitle === "Untitled Note"
                ? titleFromContent(content) ?? "Untitled Note"
                : trimmedTitle
            const saved = await onUpdate(note.id, { content, title: nextTitle })
            if (saved) {
                setTitle(nextTitle)
                setHasChanges(false)
            }
        } finally {
            setIsSaving(false)
        }
    }

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.ctrlKey && e.key === "s") {
            e.preventDefault()
            void handleSave()
        }
    }

    return (
        <div className="flex-1 flex flex-col">
            {/* Header */}
            <div className="border-b border-gray-200 p-4 bg-white">
                <div className="flex items-center justify-between mb-3">
                    <Input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        disabled={isSaving}
                        className="text-lg font-semibold border-none p-0 h-auto focus-visible:ring-0"
                        placeholder="Note title..."
                    />
                    <div className="flex items-center gap-2">
                        {hasChanges && (
                            <Button variant="outline" size="sm" onClick={() => void handleSave()} disabled={isSaving} className="h-8 bg-transparent">
                                <Save className="h-4 w-4 mr-2" />
                                {isSaving ? "Saving..." : "Save"}
                            </Button>
                        )}
                        <Button variant="outline" size="sm" onClick={() => setIsPreview(!isPreview)} className="h-8">
                            {isPreview ? (
                                <>
                                    <Edit className="h-4 w-4 mr-2" />
                                    Edit
                                </>
                            ) : (
                                <>
                                    <Eye className="h-4 w-4 mr-2" />
                                    Preview
                                </>
                            )}
                        </Button>
                    </div>
                </div>
                <div className="text-xs text-gray-500">
                    {formatUpdatedAt(note.updatedAt)}
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-hidden">
                {isPreview ? (
                    <div className="h-full overflow-auto p-6 bg-white">
                        <div className="max-w-4xl mx-auto prose prose-gray">
                            <ReactMarkdown>{content}</ReactMarkdown>
                        </div>
                    </div>
                ) : (
                    <div className="h-full p-6 bg-white">
                        <Textarea
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            onKeyDown={handleKeyDown}
                            disabled={isSaving}
                            placeholder="Start writing your note..."
                            className="w-full h-full resize-none border-none p-0 focus-visible:ring-0 font-mono text-sm"
                        />
                    </div>
                )}
            </div>
        </div>
    )
}
