"use client"

import { useState, useCallback, useEffect, type ReactElement } from "react"
import { ErrorBoundary } from "@/components/ErrorBoundary"
import { PromptIdeHero } from "@/components/PromptIdeHero"
import { RegisterModal } from "@/components/RegisterModal"
import { LoginModal } from "@/components/LoginModal"
import { GeneratingOverlay } from "@/components/GeneratingOverlay"
import { EmailVerificationPending } from "@/components/EmailVerificationPending"
import { KeyboardShortcutsModal } from "@/components/KeyboardShortcutsModal"
import { useAnalytics } from "@/lib/hooks/useAnalytics"
import { usePromptPersistence } from "@/lib/hooks/usePromptPersistence"
import { useAuth } from "@/lib/contexts/AuthContext"

export default function Home(): ReactElement {
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false)
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isVerificationPending, setIsVerificationPending] = useState(false)
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false)
  const [userPrompt, setUserPrompt] = useState("")

  const { trackEvent } = useAnalytics()
  const { draftPrompt, savePrompt } = usePromptPersistence()
  const { user } = useAuth()

  // Restore draft prompt on mount
  useEffect(() => {
    if (draftPrompt && !userPrompt) {
      setUserPrompt(draftPrompt)
    }
  }, [draftPrompt, userPrompt])

  // Keyboard shortcut listener for Cmd+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd+K or Ctrl+K to open shortcuts modal
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setIsShortcutsModalOpen(true)
        trackEvent("keyboard_shortcuts_opened", { method: "keyboard" })
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [trackEvent])

  const handleBuildClick = useCallback(
    (prompt: string) => {
      setUserPrompt(prompt)
      savePrompt(prompt)

      // If user is already logged in, start generating immediately
      if (user) {
        setIsGenerating(true)
      } else {
        setIsRegisterModalOpen(true)
      }

      // Track analytics
      trackEvent("build_button_clicked", {
        promptLength: prompt.length,
        hasContent: prompt.trim().length > 0,
      })
    },
    [savePrompt, trackEvent, user]
  )

  const handleRegistrationSuccess = useCallback((emailConfirmed: boolean) => {
    setIsRegisterModalOpen(false)

    if (emailConfirmed) {
      // Email is confirmed, proceed to generating
      setIsGenerating(true)
    } else {
      // Email needs verification
      setIsVerificationPending(true)
    }

    // Track analytics
    trackEvent("registration_completed", {
      promptLength: userPrompt.length,
      emailConfirmed,
    })
  }, [trackEvent, userPrompt.length])

  const handleLoginSuccess = useCallback(() => {
    setIsLoginModalOpen(false)
    setIsGenerating(true)

    // Track analytics
    trackEvent("login_completed", {
      promptLength: userPrompt.length,
    })
  }, [trackEvent, userPrompt.length])

  const handleSwitchToLogin = useCallback(() => {
    setIsRegisterModalOpen(false)
    setIsLoginModalOpen(true)
  }, [])

  const handleSwitchToRegister = useCallback(() => {
    setIsLoginModalOpen(false)
    setIsRegisterModalOpen(true)
  }, [])

  const handleRegisterModalClose = useCallback(
    (open: boolean) => {
      setIsRegisterModalOpen(open)

      // Track modal close
      if (!open) {
        trackEvent("registration_modal_closed", {
          completed: false,
        })
      }
    },
    [trackEvent]
  )

  const handleLoginModalClose = useCallback(
    (open: boolean) => {
      setIsLoginModalOpen(open)

      // Track modal close
      if (!open) {
        trackEvent("login_modal_closed", {
          completed: false,
        })
      }
    },
    [trackEvent]
  )

  // Handle prompt changes from PromptIdeHero (auto-save)
  const handlePromptChange = useCallback(
    (prompt: string) => {
      setUserPrompt(prompt)
      savePrompt(prompt)
    },
    [savePrompt]
  )

  // Handle back to home from verification pending
  const handleBackToHome = useCallback(() => {
    setIsVerificationPending(false)
  }, [])

  // Use portal-style rendering instead of complete unmount
  return (
    <ErrorBoundary>
      {isVerificationPending ? (
        <EmailVerificationPending onBackToHome={handleBackToHome} />
      ) : (
        <div className="relative">
          {/* Main content - always rendered to preserve state */}
          <div className={isGenerating ? "hidden" : ""}>
            <PromptIdeHero
              onBuildClick={handleBuildClick}
              initialPrompt={draftPrompt}
              onPromptChange={handlePromptChange}
            />
            <RegisterModal
              open={isRegisterModalOpen}
              onOpenChange={handleRegisterModalClose}
              onSuccess={handleRegistrationSuccess}
              onSwitchToLogin={handleSwitchToLogin}
            />
            <LoginModal
              open={isLoginModalOpen}
              onOpenChange={handleLoginModalClose}
              onSuccess={handleLoginSuccess}
              onSwitchToRegister={handleSwitchToRegister}
            />
            <KeyboardShortcutsModal
              open={isShortcutsModalOpen}
              onOpenChange={setIsShortcutsModalOpen}
            />
          </div>

          {/* Overlay - rendered on top when generating */}
          {isGenerating && (
            <div className="fixed inset-0 z-50">
              <GeneratingOverlay prompt={userPrompt} />
            </div>
          )}
        </div>
      )}
    </ErrorBoundary>
  )
}
