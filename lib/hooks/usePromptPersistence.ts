import { useState, useEffect, useCallback } from "react"

const PROMPT_STORAGE_KEY = "launchit-draft-prompt"
const PROMPT_TIMESTAMP_KEY = "launchit-draft-prompt-timestamp"
const MAX_PROMPT_AGE_MS = 24 * 60 * 60 * 1000 // 24 hours

/**
 * Hook for persisting user prompts to localStorage with auto-expiry
 */
export function usePromptPersistence() {
  const [draftPrompt, setDraftPrompt] = useState<string>("")

  // Load saved prompt on mount
  useEffect(() => {
    if (typeof window === "undefined") return

    try {
      const savedPrompt = localStorage.getItem(PROMPT_STORAGE_KEY)
      const timestamp = localStorage.getItem(PROMPT_TIMESTAMP_KEY)

      if (savedPrompt && timestamp) {
        const age = Date.now() - parseInt(timestamp, 10)

        // Only restore if less than 24 hours old
        if (age < MAX_PROMPT_AGE_MS) {
          setDraftPrompt(savedPrompt)
        } else {
          // Clear expired prompt
          clearPrompt()
        }
      }
    } catch (error) {
      console.error("Failed to load draft prompt:", error)
    }
  }, [])

  // Save prompt to localStorage
  const savePrompt = useCallback((prompt: string) => {
    if (typeof window === "undefined") return

    try {
      if (prompt.trim()) {
        localStorage.setItem(PROMPT_STORAGE_KEY, prompt)
        localStorage.setItem(PROMPT_TIMESTAMP_KEY, Date.now().toString())
        setDraftPrompt(prompt)
      } else {
        clearPrompt()
      }
    } catch (error) {
      console.error("Failed to save draft prompt:", error)
    }
  }, [])

  // Clear prompt from localStorage
  const clearPrompt = useCallback(() => {
    if (typeof window === "undefined") return

    try {
      localStorage.removeItem(PROMPT_STORAGE_KEY)
      localStorage.removeItem(PROMPT_TIMESTAMP_KEY)
      setDraftPrompt("")
    } catch (error) {
      console.error("Failed to clear draft prompt:", error)
    }
  }, [])

  return {
    draftPrompt,
    savePrompt,
    clearPrompt,
  }
}
