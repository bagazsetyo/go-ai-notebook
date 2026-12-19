"use client"

import type React from "react"
import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog"
import { Button } from "./ui/button"
import { Textarea } from "./ui/textarea"
import { ScrollArea } from "./ui/scroll-area"
import { Send, Bot, User, Plus, Trash2 } from "lucide-react"
import type { Note } from "../types/note"
import type { ChatSession, Message } from "@/types/ai-chat"

interface AIChatDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    notes: Note[]
}

export function AIChatDialog({ open, onOpenChange, notes }: AIChatDialogProps) {
    const [input, setInput] = useState("")
    const [sessions, setSessions] = useState<ChatSession[]>([
        {
            id: "session-1",
            name: "New Chat",
            messages: [
                {
                    id: "1",
                    role: "assistant",
                    content:
                        "This is a local chat UI demo. I can show snippets from notes containing the words you type.",
                    timestamp: new Date(),
                },
            ],
            createdAt: new Date(),
            updatedAt: new Date(),
        },
    ])
    const [activeSessionId, setActiveSessionId] = useState("session-1")
    const [isLoading, setIsLoading] = useState(false)

    const activeSession = sessions.find((s) => s.id === activeSessionId)
    const messages = activeSession?.messages || []

    const createNewSession = () => {
        const newSession: ChatSession = {
            id: `session-${Date.now()}`,
            name: "New Chat",
            messages: [
                {
                    id: Date.now().toString(),
                    role: "assistant",
                    content: "This is a local chat UI demo. Type words from a note to see a matching snippet.",
                    timestamp: new Date(),
                },
            ],
            createdAt: new Date(),
            updatedAt: new Date(),
        }

        setSessions((prev) => [...prev, newSession])
        setActiveSessionId(newSession.id)
    }

    const deleteSession = (sessionId: string) => {
        if (sessions.length <= 1) return

        setSessions((prev) => prev.filter((s) => s.id !== sessionId))

        if (activeSessionId === sessionId) {
            const remainingSessions = sessions.filter((s) => s.id !== sessionId)
            setActiveSessionId(remainingSessions[0]?.id || "")
        }
    }

    const handleSend = async () => {
        if (!input.trim() || isLoading || !activeSession) return

        const userMessage: Message = {
            id: Date.now().toString(),
            role: "user",
            content: input,
            timestamp: new Date(),
        }

        setSessions((prev) =>
            prev.map((s) => {
                if (s.id === activeSessionId) {
                    const updatedMessages = [...s.messages, userMessage]
                    let updatedName = s.name

                    const hasOnlyInitialAssistantMessage = s.messages.length === 1 && s.messages[0].role === "assistant"

                    if (hasOnlyInitialAssistantMessage) {
                        updatedName = userMessage.content.substring(0, 30) + (userMessage.content.length > 30 ? "..." : "")
                    }

                    return { ...s, name: updatedName, messages: updatedMessages, updatedAt: new Date() }
                }
                return s
            }),
        )

        setInput("")
        setIsLoading(true)

        setTimeout(() => {
            const aiResponse: Message = {
                id: (Date.now() + 1).toString(),
                role: "assistant",
                content: generateAIResponse(input, notes),
                timestamp: new Date(),
            }

            setSessions((prev) =>
                prev.map((s) =>
                    s.id === activeSessionId ? { ...s, messages: [...s.messages, aiResponse], updatedAt: new Date() } : s,
                ),
            )

            setIsLoading(false)
        }, 1000)
    }

    const generateAIResponse = (query: string, notes: Note[]): string => {
        const relevantNotes = notes.filter(
            (note) =>
                note.content.toLowerCase().includes(query.toLowerCase()) ||
                note.title.toLowerCase().includes(query.toLowerCase()),
        )

        if (relevantNotes.length > 0) {
            return `I found the exact phrase in ${relevantNotes.length} loaded note(s):\n\n${relevantNotes
                .slice(0, 2)
                .map((note) => `${note.title}: ${note.content.substring(0, 200)}${note.content.length > 200 ? "..." : ""}`)
                .join("\n\n")}\n\nThis is a keyword preview. Use Semantic search to search by meaning.`
        }

        return `I couldn't find the words "${query}" in your loaded notes. This chat is a local UI demo; use Semantic search for the Gemini-powered search feature.`
    }

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault()
            handleSend()
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="chat-dialog max-w-4xl h-[min(700px,90dvh)] flex flex-col bg-[#fffefa] border-[#e9e5db]">
                <DialogHeader className="border-b border-stone-200 pb-4">
                    <div className="flex items-center justify-between pr-8">
                        <DialogTitle className="text-teal-900">
                            Chat UI demo
                        </DialogTitle>
                        <Button variant="outline" size="sm" onClick={createNewSession} className="bg-transparent hover:bg-[#eef5ed]">
                            <Plus className="h-4 w-4 mr-2" />
                            New Chat
                        </Button>
                    </div>
                    <p className="text-xs text-stone-500">Local keyword matching only. Semantic search uses the Go and Gemini backend.</p>
                </DialogHeader>

                <div className="chat-body flex flex-1 gap-4 min-h-0">
                    {/* Session Sidebar */}
                    <div className="chat-sessions w-48 border-r border-stone-200 pr-4 bg-[#f8f6f0] flex flex-col">
                        <h4 className="text-sm font-semibold text-teal-900 mb-3 px-2 py-1 bg-[#edf3eb] rounded-md flex-shrink-0">
                            Chat Sessions
                        </h4>
                        <ScrollArea className="flex-1">
                            <div className="space-y-1 pr-2">
                                {sessions.map((session) => (
                                    <div key={session.id} className="flex items-center gap-1">
                                        <Button
                                            variant={activeSessionId === session.id ? "secondary" : "ghost"}
                                            size="sm"
                                            className={`flex-1 justify-start h-auto py-2 px-2 text-left flex-col items-start transition-all duration-200 ${activeSessionId === session.id
                                                ? "bg-[#e2eee4] text-teal-900 border-l-2 border-[#438565]"
                                                : "hover:bg-[#eef3e9]"
                                                }`}
                                            onClick={() => setActiveSessionId(session.id)}
                                        >
                                            <span className="truncate w-full text-xs font-medium">{session.name}</span>
                                            <span className="text-[10px] text-gray-500 w-full mt-0.5">
                                                {session.createdAt.toLocaleDateString()}
                                            </span>
                                        </Button>
                                        {sessions.length > 1 && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="h-8 w-8 p-0 opacity-50 hover:opacity-100 hover:bg-red-50 flex-shrink-0"
                                                onClick={() => deleteSession(session.id)}
                                            >
                                                <Trash2 className="h-3 w-3" />
                                            </Button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </ScrollArea>
                    </div>

                    <div className="flex-1 flex flex-col min-w-0 bg-[#fffefa]">
                        <ScrollArea className="flex-1 pr-4">
                            <div className="space-y-4 p-4">
                                {messages.map((message) => (
                                    <div
                                        key={message.id}
                                        className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
                                    >
                                        <div
                                            className={`flex gap-3 max-w-[80%] ${message.role === "user" ? "flex-row-reverse" : "flex-row"}`}
                                        >
                                            <div className="flex-shrink-0">
                                                {message.role === "user" ? (
                                                    <div className="w-8 h-8 bg-[#1c5146] rounded-full flex items-center justify-center">
                                                        <User className="h-4 w-4 text-white" />
                                                    </div>
                                                ) : (
                                                    <div className="w-8 h-8 bg-[#dfe9dc] rounded-full flex items-center justify-center">
                                                        <Bot className="h-4 w-4 text-teal-900" />
                                                    </div>
                                                )}
                                            </div>
                                            <div
                                                className={`rounded-lg p-3 shadow-sm ${message.role === "user"
                                                    ? "bg-[#1c5146] text-white"
                                                    : "bg-[#f5f6f0] text-stone-800 border border-stone-200"
                                                    }`}
                                            >
                                                <div className="text-sm whitespace-pre-wrap">{message.content}</div>
                                                <div className={`text-xs mt-1 ${message.role === "user" ? "opacity-70" : "opacity-60"}`}>
                                                    {message.timestamp.toLocaleTimeString()}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}

                                {isLoading && (
                                    <div className="flex gap-3">
                                        <div className="w-8 h-8 bg-[#dfe9dc] rounded-full flex items-center justify-center">
                                            <Bot className="h-4 w-4 text-teal-900" />
                                        </div>
                                        <div className="bg-[#f5f6f0] rounded-lg p-3 border border-stone-200 shadow-sm">
                                            <div className="flex items-center gap-2">
                                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-teal-700"></div>
                                                <span className="text-sm text-stone-600">Finding matching notes...</span>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </ScrollArea>

                        <div className="flex gap-2 pt-4 border-t border-stone-200 bg-[#fffefa] px-4 pb-4">
                            <Textarea
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder="Find a phrase in your loaded notes..."
                                aria-label="Phrase to match in loaded notes"
                                className="flex-1 min-h-[40px] max-h-[120px] bg-white border-stone-200 focus:border-teal-500 focus:ring-teal-200"
                                disabled={isLoading}
                            />
                            <Button
                                onClick={handleSend}
                                disabled={!input.trim() || isLoading}
                                aria-label="Find matching notes"
                                className="self-end bg-[#1c5146] hover:bg-[#164239] shadow-sm"
                            >
                                <Send className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}
