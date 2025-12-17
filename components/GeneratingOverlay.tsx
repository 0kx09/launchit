"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, Loader2, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import PaywallModal from "./PaywallModal"

const GENERATION_STEPS = [
  { label: "Analyzing your requirements", key: "analyzing", duration: 0.8 },
  { label: "Generating code with AI", key: "generating", duration: 78 },
  { label: "Setting up your workspace", key: "finalizing", duration: 0.8 },
]

const TOTAL_ESTIMATED_TIME = GENERATION_STEPS.reduce((sum, step) => sum + step.duration, 0)

interface GeneratingOverlayProps {
  prompt: string
}

export function GeneratingOverlay({ prompt }: GeneratingOverlayProps) {
  const [currentStep, setCurrentStep] = useState(0)
  const [completedSteps, setCompletedSteps] = useState<number[]>([])
  const [error, setError] = useState<string | null>(null)
  const [showPaywall, setShowPaywall] = useState(false)
  const [isRetrying, setIsRetrying] = useState(false)
  const [elapsedTime, setElapsedTime] = useState(0)
  const [filesGenerated, setFilesGenerated] = useState(0)
  const [totalFiles, setTotalFiles] = useState(0)
  const router = useRouter()

  const generateApp = async () => {
    setError(null)
    setCurrentStep(0)
    setCompletedSteps([])
    setElapsedTime(0)
    setFilesGenerated(0)
    setTotalFiles(0)

    try {
      // Step 1: Analyzing requirements
      setCurrentStep(0)
      await new Promise(resolve => setTimeout(resolve, 800))
      setCompletedSteps([0])

      // Step 2: Generating code
      setCurrentStep(1)

      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prompt }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))

        // Check if this is a paywall error
        if (errorData.requiresUpgrade) {
          setShowPaywall(true)
          setError(null)
          return
        }

        throw new Error(errorData.error || 'Failed to generate app')
      }

      const data = await response.json()
      setFilesGenerated(data.fileCount || 0)
      setTotalFiles(data.fileCount || 0)
      setCompletedSteps([0, 1])

      // Step 3: Finalizing
      setCurrentStep(2)
      await new Promise(resolve => setTimeout(resolve, 800))
      setCompletedSteps([0, 1, 2])

      // Store prompt and project ID
      if (typeof window !== "undefined") {
        localStorage.setItem("launchit-prompt", prompt)
        localStorage.setItem("launchit-project-id", data.projectId)
      }

      // Navigate to workspace
      await new Promise(resolve => setTimeout(resolve, 500))
      router.push("/app")

    } catch (err) {
      console.error('Generation error:', err)
      setError(err instanceof Error ? err.message : 'An unexpected error occurred')
    }
  }

  const handleRetry = () => {
    setIsRetrying(true)
    generateApp().finally(() => setIsRetrying(false))
  }

  useEffect(() => {
    generateApp()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Track elapsed time
  useEffect(() => {
    if (error || completedSteps.length === GENERATION_STEPS.length) return

    const interval = setInterval(() => {
      setElapsedTime((prev) => prev + 0.1)
    }, 100)

    return () => clearInterval(interval)
  }, [error, completedSteps.length])

  // Calculate progress percentage
  const getProgressPercentage = () => {
    const completedTime = completedSteps.reduce((sum, stepIndex) => {
      return sum + GENERATION_STEPS[stepIndex].duration
    }, 0)

    // Add partial progress for current step
    let currentProgress = 0
    if (currentStep >= 0 && currentStep < GENERATION_STEPS.length && !completedSteps.includes(currentStep)) {
      const stepDuration = GENERATION_STEPS[currentStep].duration
      const estimatedStepTime = Math.min(elapsedTime - completedTime, stepDuration)
      currentProgress = estimatedStepTime
    }

    const totalProgress = completedTime + currentProgress
    return Math.min(Math.round((totalProgress / TOTAL_ESTIMATED_TIME) * 100), 99)
  }

  // Calculate estimated time remaining
  const getTimeRemaining = () => {
    const progress = getProgressPercentage()
    if (progress === 0) return TOTAL_ESTIMATED_TIME
    const estimatedTotal = (elapsedTime / progress) * 100
    const remaining = Math.max(0, estimatedTotal - elapsedTime)
    return Math.round(remaining)
  }

  const progressPercentage = getProgressPercentage()
  const timeRemaining = getTimeRemaining()

  return (
    <div className="fixed inset-0 bg-background z-50 flex items-center justify-center">
      <div className="w-full max-w-2xl px-4">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 mb-4">
            <span className="text-3xl font-bold text-primary">{"{▶}"}</span>
          </div>
          <h2 className="text-3xl font-bold text-foreground mb-2">
            {error ? "Generation Failed" : "Generating your app..."}
          </h2>
          <p className="text-muted-foreground">
            {error ? "Something went wrong" :
             completedSteps.length === GENERATION_STEPS.length ? "Complete!" :
             `${progressPercentage}% complete • ~${timeRemaining}s remaining`}
          </p>
          {!error && filesGenerated > 0 && (
            <p className="text-sm text-muted-foreground mt-2">
              Generated {filesGenerated} files
            </p>
          )}
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 rounded-lg bg-red-500/10 border border-red-500/30">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm text-red-500 font-medium mb-1">Generation Failed</p>
                <p className="text-sm text-red-500/80 mb-3">{error}</p>
                <div className="text-xs text-red-500/70 space-y-1">
                  <p className="font-medium">Common solutions:</p>
                  <ul className="list-disc list-inside space-y-0.5 ml-2">
                    <li>Try simplifying your prompt and be more specific</li>
                    <li>Check your internet connection</li>
                    <li>Wait a moment and try again</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Progress Steps */}
        <div className="space-y-4">
          {GENERATION_STEPS.map((step, index) => {
            const isCompleted = completedSteps.includes(index)
            const isCurrent = currentStep === index && !isCompleted && !error
            const isFailed = error && currentStep === index

            return (
              <div
                key={index}
                className={`
                  flex items-center gap-4 p-4 rounded-lg border transition-all duration-300
                  ${
                    isFailed
                      ? "border-red-500/30 bg-red-500/5"
                      : isCurrent
                        ? "border-primary bg-primary/5"
                        : isCompleted
                          ? "border-green-500/30 bg-green-500/5"
                          : "border-white/5 bg-white/[0.02]"
                  }
                `}
              >
                {/* Icon */}
                <div className="flex-shrink-0">
                  {isFailed ? (
                    <AlertCircle className="h-6 w-6 text-red-500" />
                  ) : isCompleted ? (
                    <CheckCircle2 className="h-6 w-6 text-green-500" />
                  ) : isCurrent ? (
                    <Loader2 className="h-6 w-6 text-primary animate-spin" />
                  ) : (
                    <div className="h-6 w-6 rounded-full border-2 border-white/10" />
                  )}
                </div>

                {/* Label */}
                <div className="flex-1">
                  <p
                    className={`font-medium ${
                      isFailed
                        ? "text-red-500"
                        : isCurrent
                          ? "text-foreground"
                          : isCompleted
                            ? "text-green-500"
                            : "text-muted-foreground"
                    }`}
                  >
                    {step.label}
                  </p>
                </div>

                {/* Status indicator */}
                {isCurrent && !error && (
                  <div className="flex gap-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                    <div
                      className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"
                      style={{ animationDelay: "0.2s" }}
                    />
                    <div
                      className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"
                      style={{ animationDelay: "0.4s" }}
                    />
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Retry Button */}
        {error && (
          <div className="mt-6 flex justify-center">
            <Button
              onClick={handleRetry}
              disabled={isRetrying}
              className="min-w-[200px]"
            >
              {isRetrying ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Retrying...
                </>
              ) : (
                "Try Again"
              )}
            </Button>
          </div>
        )}

        {/* Prompt Preview */}
        <div className="mt-8 p-4 rounded-lg bg-white/[0.02] border border-white/5">
          <p className="text-xs text-muted-foreground mb-2 font-mono">
            Your prompt:
          </p>
          <p className="text-sm text-foreground/80 line-clamp-2">{prompt}</p>
        </div>
      </div>

      <PaywallModal
        open={showPaywall}
        onOpenChange={(open) => {
          setShowPaywall(open)
          if (!open) {
            // Go back to home when paywall is closed
            router.push('/')
          }
        }}
        feature="create_project"
        message="Free users can only create 1 project. Upgrade to premium to create unlimited projects with your 3-day free trial."
      />
    </div>
  )
}
