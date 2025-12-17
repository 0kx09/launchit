"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { ArrowRight } from "lucide-react"

const EXAMPLE_PROMPTS = [
  "Build me a SaaS app for managing gym memberships with Stripe payments",
  "Build a SaaS for tracking startup expenses and generating reports",
  "Build a subscription-based AI tool with a dashboard and admin panel",
]

interface PromptIdeHeroProps {
  onBuildClick: (prompt: string) => void
  initialPrompt?: string
  onPromptChange?: (prompt: string) => void
}

export function PromptIdeHero({
  onBuildClick,
  initialPrompt = "",
  onPromptChange,
}: PromptIdeHeroProps) {
  const [prompt, setPrompt] = useState(initialPrompt)
  const [placeholderIndex, setPlaceholderIndex] = useState(0)
  const [displayedPlaceholder, setDisplayedPlaceholder] = useState("")
  const [isTyping, setIsTyping] = useState(true)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const autoSaveTimerRef = useRef<NodeJS.Timeout>()
  const isRestoringRef = useRef(false)

  // Update prompt when initialPrompt changes ONLY on mount (from restored draft)
  useEffect(() => {
    if (initialPrompt && !prompt && !isRestoringRef.current) {
      isRestoringRef.current = true
      setPrompt(initialPrompt)
    }
  }, [initialPrompt]) // Only depend on initialPrompt, not prompt

  // Typing animation effect (only when textarea is empty)
  useEffect(() => {
    // Don't show placeholder animation if user is typing
    if (prompt) {
      setDisplayedPlaceholder("")
      return
    }

    const currentPlaceholder = EXAMPLE_PROMPTS[placeholderIndex]
    let currentIndex = 0
    setIsTyping(true)

    const typingInterval = setInterval(() => {
      if (currentIndex <= currentPlaceholder.length) {
        setDisplayedPlaceholder(currentPlaceholder.slice(0, currentIndex))
        currentIndex++
      } else {
        clearInterval(typingInterval)
        setIsTyping(false)

        // Wait 3 seconds before cycling to next placeholder
        setTimeout(() => {
          setPlaceholderIndex((prev) => (prev + 1) % EXAMPLE_PROMPTS.length)
        }, 3000)
      }
    }, 50)

    return () => clearInterval(typingInterval)
  }, [placeholderIndex, prompt])

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto"
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`
    }
  }, [prompt])

  // Auto-save with debouncing
  useEffect(() => {
    // Skip auto-save if we're currently restoring from initialPrompt
    if (isRestoringRef.current) {
      isRestoringRef.current = false
      return
    }

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current)
    }

    autoSaveTimerRef.current = setTimeout(() => {
      if (onPromptChange) {
        onPromptChange(prompt)
      }
    }, 500) // Debounce for 500ms

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current)
      }
    }
  }, [prompt, onPromptChange]) // Removed initialPrompt from dependencies

  const handleSubmit = useCallback(() => {
    if (prompt.trim()) {
      onBuildClick(prompt)
    }
  }, [prompt, onBuildClick])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        handleSubmit()
      }
    },
    [handleSubmit]
  )

  const handlePromptChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setPrompt(e.target.value)
    },
    []
  )

  return (
    <div className="min-h-screen flex items-center justify-center p-4 md:p-8">
      {/* Skip link for accessibility */}
      <a
        href="#prompt-input"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:rounded-md"
      >
        Skip to prompt input
      </a>

      <div className="w-full max-w-4xl">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <span className="text-3xl font-bold text-primary" aria-hidden="true">
              {"{▶}"}
            </span>
            <h1 className="text-3xl font-bold text-foreground">LaunchIt</h1>
          </div>
          <p className="text-secondary text-lg">
            Transform your idea into production-ready code
          </p>
        </div>

        {/* IDE-like Container */}
        <div className="ide-container rounded-lg overflow-hidden">
          {/* Editor Header */}
          <div className="bg-[#0f1420] border-b border-white/5 px-4 py-2 flex items-center gap-2">
            <div className="flex gap-1.5" aria-hidden="true">
              <div className="w-3 h-3 rounded-full bg-red-500/80" />
              <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
              <div className="w-3 h-3 rounded-full bg-green-500/80" />
            </div>
            <div className="text-xs text-muted-foreground ml-2">prompt.md</div>
          </div>

          {/* Editor Content */}
          <div className="p-6">
            <div
              className="mb-1 text-xs text-muted-foreground font-mono"
              aria-hidden="true"
            >
              1
            </div>
            <textarea
              id="prompt-input"
              ref={textareaRef}
              value={prompt}
              onChange={handlePromptChange}
              onKeyDown={handleKeyDown}
              placeholder={displayedPlaceholder + (isTyping ? "|" : "")}
              className="prompt-textarea w-full min-h-[120px] max-h-[400px]"
              aria-label="Describe your SaaS idea"
              aria-describedby="prompt-hint"
            />
          </div>

          {/* Actions */}
          <div className="px-6 pb-6 pt-2 flex items-center justify-between">
            <div id="prompt-hint" className="text-xs text-muted-foreground">
              <kbd className="px-2 py-1 bg-white/5 rounded text-xs">⌘</kbd>
              <span className="mx-1">+</span>
              <kbd className="px-2 py-1 bg-white/5 rounded text-xs">Enter</kbd>
              <span className="ml-2">to submit</span>
            </div>
            <Button
              onClick={handleSubmit}
              disabled={!prompt.trim()}
              size="lg"
              className="font-semibold"
              aria-label="Build your SaaS application"
            >
              Build my SaaS
              <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
