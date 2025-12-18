"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { ArrowRight, Sparkles, Code2, Rocket, Zap, Database, Palette, Download, Eye, Shield, Users, Star } from "lucide-react"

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
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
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
    <div className="min-h-screen flex flex-col">
      {/* Navigation Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-lg border-b border-border/50">
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold text-primary">{"{▶}"}</span>
              <span className="text-xl font-bold text-foreground">LaunchIt</span>
            </div>

            {/* Nav Links */}
            <div className="hidden md:flex items-center gap-8">
              <a href="#how-it-works" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                How It Works
              </a>
              <a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                Features
              </a>
              <a href="#examples" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                Examples
              </a>
              <a href="#pricing" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                Pricing
              </a>
            </div>

            {/* Auth Buttons */}
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" className="text-sm">
                Log In
              </Button>
              <Button size="sm" className="text-sm">
                Sign Up Free
              </Button>
            </div>
          </div>
        </nav>
      </header>

      {/* Hero Section */}
      <div className="flex-1 flex items-center justify-center p-4 md:p-8 pt-48 md:pt-30">
        {/* Skip link for accessibility */}
        <a
          href="#prompt-input"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:rounded-md"
        >
          Skip to prompt input
        </a>

        <div className="w-full max-w-4xl">
          {/* Logo */}
          <div className="text-center mb-8 mt-4">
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

      {/* Stats Bar */}
      <div className="w-full py-12 px-4 md:px-8 bg-muted/20 border-y border-border/50">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            <div>
              <div className="text-3xl md:text-4xl font-bold text-foreground mb-2">10,000+</div>
              <div className="text-sm text-muted-foreground">Apps Generated</div>
            </div>
            <div>
              <div className="text-3xl md:text-4xl font-bold text-foreground mb-2">5,000+</div>
              <div className="text-sm text-muted-foreground">Developers</div>
            </div>
            <div>
              <div className="text-3xl md:text-4xl font-bold text-foreground mb-2">99.9%</div>
              <div className="text-sm text-muted-foreground">Uptime</div>
            </div>
            <div>
              <div className="text-3xl md:text-4xl font-bold text-foreground mb-2">2 min</div>
              <div className="text-sm text-muted-foreground">Avg Build Time</div>
            </div>
          </div>
        </div>
      </div>

      {/* How It Works Section */}
      <div id="how-it-works" className="w-full py-20 px-4 md:px-8 bg-gradient-to-b from-background to-muted/20">
        <div className="max-w-6xl mx-auto">
          {/* Section Header */}
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              How It Works
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              From idea to deployed app in minutes. No coding required.
            </p>
          </div>

          {/* Steps Grid */}
          <div className="grid md:grid-cols-3 gap-8 md:gap-12">
            {/* Step 1 */}
            <div className="relative">
              <div className="flex flex-col items-center text-center">
                {/* Icon Circle */}
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/20 flex items-center justify-center mb-6 relative">
                  <Sparkles className="h-10 w-10 text-primary" />
                  {/* Step Number Badge */}
                  <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-primary text-primary-foreground text-sm font-bold flex items-center justify-center border-4 border-background">
                    1
                  </div>
                </div>

                {/* Content */}
                <h3 className="text-xl font-semibold text-foreground mb-3">
                  Describe Your Idea
                </h3>
                <p className="text-muted-foreground leading-relaxed">
                  Simply type what you want to build. Be as detailed or as simple as you like.
                </p>
              </div>

              {/* Connector Arrow (hidden on mobile) */}
              <div className="hidden md:block absolute top-10 left-[calc(100%+1rem)] w-8 h-0.5 bg-gradient-to-r from-primary/40 to-transparent" />
            </div>

            {/* Step 2 */}
            <div className="relative">
              <div className="flex flex-col items-center text-center">
                {/* Icon Circle */}
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500/20 to-blue-500/5 border border-blue-500/20 flex items-center justify-center mb-6 relative">
                  <Code2 className="h-10 w-10 text-blue-500" />
                  {/* Step Number Badge */}
                  <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-blue-500 text-white text-sm font-bold flex items-center justify-center border-4 border-background">
                    2
                  </div>
                </div>

                {/* Content */}
                <h3 className="text-xl font-semibold text-foreground mb-3">
                  AI Generates Code
                </h3>
                <p className="text-muted-foreground leading-relaxed">
                  Our AI builds your entire app with clean, production-ready code and modern UI.
                </p>
              </div>

              {/* Connector Arrow (hidden on mobile) */}
              <div className="hidden md:block absolute top-10 left-[calc(100%+1rem)] w-8 h-0.5 bg-gradient-to-r from-blue-500/40 to-transparent" />
            </div>

            {/* Step 3 */}
            <div className="relative">
              <div className="flex flex-col items-center text-center">
                {/* Icon Circle */}
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-green-500/20 to-green-500/5 border border-green-500/20 flex items-center justify-center mb-6 relative">
                  <Rocket className="h-10 w-10 text-green-500" />
                  {/* Step Number Badge */}
                  <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-green-500 text-white text-sm font-bold flex items-center justify-center border-4 border-background">
                    3
                  </div>
                </div>

                {/* Content */}
                <h3 className="text-xl font-semibold text-foreground mb-3">
                  Preview & Deploy
                </h3>
                <p className="text-muted-foreground leading-relaxed">
                  See your app running live instantly. Export code or deploy with one click.
                </p>
              </div>
            </div>
          </div>

          {/* Bottom CTA */}
          <div className="mt-16 text-center">
            <p className="text-sm text-muted-foreground mb-4">
              Ready to build your next SaaS?
            </p>
            <Button
              onClick={() => {
                const input = document.getElementById('prompt-input')
                input?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                input?.focus()
              }}
              variant="outline"
              size="lg"
            >
              Get Started Free
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div id="features" className="w-full py-20 px-4 md:px-8 bg-background">
        <div className="max-w-6xl mx-auto">
          {/* Section Header */}
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Powerful Features
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Everything you need to build, preview, and deploy production-ready SaaS applications
            </p>
          </div>

          {/* Features Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <div className="p-6 rounded-xl border border-border/50 bg-card hover:border-primary/50 transition-all hover:shadow-lg hover:shadow-primary/5">
              <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                <Zap className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">Lightning Fast</h3>
              <p className="text-sm text-muted-foreground">Generate full-stack applications in under 2 minutes with our optimized AI engine.</p>
            </div>

            {/* Feature 2 */}
            <div className="p-6 rounded-xl border border-border/50 bg-card hover:border-blue-500/50 transition-all hover:shadow-lg hover:shadow-blue-500/5">
              <div className="w-12 h-12 rounded-lg bg-blue-500/10 flex items-center justify-center mb-4">
                <Database className="h-6 w-6 text-blue-500" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">Database Included</h3>
              <p className="text-sm text-muted-foreground">Automatic database setup with Supabase integration and authentication ready to go.</p>
            </div>

            {/* Feature 3 */}
            <div className="p-6 rounded-xl border border-border/50 bg-card hover:border-purple-500/50 transition-all hover:shadow-lg hover:shadow-purple-500/5">
              <div className="w-12 h-12 rounded-lg bg-purple-500/10 flex items-center justify-center mb-4">
                <Palette className="h-6 w-6 text-purple-500" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">Modern UI</h3>
              <p className="text-sm text-muted-foreground">Beautiful, responsive interfaces built with Tailwind CSS and shadcn/ui components.</p>
            </div>

            {/* Feature 4 */}
            <div className="p-6 rounded-xl border border-border/50 bg-card hover:border-green-500/50 transition-all hover:shadow-lg hover:shadow-green-500/5">
              <div className="w-12 h-12 rounded-lg bg-green-500/10 flex items-center justify-center mb-4">
                <Download className="h-6 w-6 text-green-500" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">Export Source Code</h3>
              <p className="text-sm text-muted-foreground">Download your complete project with full source code. No vendor lock-in.</p>
            </div>

            {/* Feature 5 */}
            <div className="p-6 rounded-xl border border-border/50 bg-card hover:border-orange-500/50 transition-all hover:shadow-lg hover:shadow-orange-500/5">
              <div className="w-12 h-12 rounded-lg bg-orange-500/10 flex items-center justify-center mb-4">
                <Eye className="h-6 w-6 text-orange-500" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">Live Preview</h3>
              <p className="text-sm text-muted-foreground">See your app running instantly in an isolated WebContainer environment.</p>
            </div>

            {/* Feature 6 */}
            <div className="p-6 rounded-xl border border-border/50 bg-card hover:border-pink-500/50 transition-all hover:shadow-lg hover:shadow-pink-500/5">
              <div className="w-12 h-12 rounded-lg bg-pink-500/10 flex items-center justify-center mb-4">
                <Shield className="h-6 w-6 text-pink-500" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">Secure & Private</h3>
              <p className="text-sm text-muted-foreground">Your code is private. We never store or share your generated applications.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Examples Section */}
      <div id="examples" className="w-full py-20 px-4 md:px-8 bg-gradient-to-b from-muted/20 to-background">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Built with LaunchIt
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              See what others are building in minutes
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Example 1 */}
            <div className="group rounded-xl border border-border/50 bg-card overflow-hidden hover:border-primary/50 transition-all hover:shadow-xl hover:shadow-primary/5">
              <div className="aspect-video bg-gradient-to-br from-blue-500/20 to-purple-500/20 flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZGVmcz48cGF0dGVybiBpZD0iZ3JpZCIgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiBwYXR0ZXJuVW5pdHM9InVzZXJTcGFjZU9uVXNlIj48cGF0aCBkPSJNIDQwIDAgTCAwIDAgMCA0MCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSJyZ2JhKDI1NSwgMjU1LCAyNTUsIDAuMSkiIHN0cm9rZS13aWR0aD0iMSIvPjwvcGF0dGVybj48L2RlZnM+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0idXJsKCNncmlkKSIvPjwvc3ZnPg==')] opacity-50" />
                <div className="relative text-4xl font-bold text-white/20">Task Manager</div>
              </div>
              <div className="p-6">
                <h3 className="text-lg font-semibold text-foreground mb-2">Task Management SaaS</h3>
                <p className="text-sm text-muted-foreground mb-4">Full-featured task manager with teams, projects, and real-time collaboration.</p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 text-xs rounded-md bg-primary/10 text-primary">React</span>
                  <span className="px-2 py-1 text-xs rounded-md bg-blue-500/10 text-blue-500">Supabase</span>
                  <span className="px-2 py-1 text-xs rounded-md bg-purple-500/10 text-purple-500">Auth</span>
                </div>
              </div>
            </div>

            {/* Example 2 */}
            <div className="group rounded-xl border border-border/50 bg-card overflow-hidden hover:border-primary/50 transition-all hover:shadow-xl hover:shadow-primary/5">
              <div className="aspect-video bg-gradient-to-br from-green-500/20 to-blue-500/20 flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZGVmcz48cGF0dGVybiBpZD0iZ3JpZCIgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiBwYXR0ZXJuVW5pdHM9InVzZXJTcGFjZU9uVXNlIj48cGF0aCBkPSJNIDQwIDAgTCAwIDAgMCA0MCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSJyZ2JhKDI1NSwgMjU1LCAyNTUsIDAuMSkiIHN0cm9rZS13aWR0aD0iMSIvPjwvcGF0dGVybj48L2RlZnM+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0idXJsKCNncmlkKSIvPjwvc3ZnPg==')] opacity-50" />
                <div className="relative text-4xl font-bold text-white/20">Analytics</div>
              </div>
              <div className="p-6">
                <h3 className="text-lg font-semibold text-foreground mb-2">Analytics Dashboard</h3>
                <p className="text-sm text-muted-foreground mb-4">Real-time analytics platform with beautiful charts and data visualization.</p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 text-xs rounded-md bg-primary/10 text-primary">Next.js</span>
                  <span className="px-2 py-1 text-xs rounded-md bg-green-500/10 text-green-500">Charts</span>
                  <span className="px-2 py-1 text-xs rounded-md bg-orange-500/10 text-orange-500">API</span>
                </div>
              </div>
            </div>

            {/* Example 3 */}
            <div className="group rounded-xl border border-border/50 bg-card overflow-hidden hover:border-primary/50 transition-all hover:shadow-xl hover:shadow-primary/5">
              <div className="aspect-video bg-gradient-to-br from-pink-500/20 to-orange-500/20 flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZGVmcz48cGF0dGVybiBpZD0iZ3JpZCIgd2lkdGg9IjQwIiBoZWlnaHQ9IjQwIiBwYXR0ZXJuVW5pdHM9InVzZXJTcGFjZU9uVXNlIj48cGF0aCBkPSJNIDQwIDAgTCAwIDAgMCA0MCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSJyZ2JhKDI1NSwgMjU1LCAyNTUsIDAuMSkiIHN0cm9rZS13aWR0aD0iMSIvPjwvcGF0dGVybj48L2RlZnM+PHJlY3Qgd2lkdGg9IjEwMCUiIGhlaWdodD0iMTAwJSIgZmlsbD0idXJsKCNncmlkKSIvPjwvc3ZnPg==')] opacity-50" />
                <div className="relative text-4xl font-bold text-white/20">E-Commerce</div>
              </div>
              <div className="p-6">
                <h3 className="text-lg font-semibold text-foreground mb-2">E-Commerce Platform</h3>
                <p className="text-sm text-muted-foreground mb-4">Complete store with products, cart, checkout, and Stripe payments integration.</p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 text-xs rounded-md bg-primary/10 text-primary">React</span>
                  <span className="px-2 py-1 text-xs rounded-md bg-pink-500/10 text-pink-500">Stripe</span>
                  <span className="px-2 py-1 text-xs rounded-md bg-purple-500/10 text-purple-500">Cart</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Testimonials Section */}
      <div className="w-full py-20 px-4 md:px-8 bg-background">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Loved by Developers
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              See what our users are saying
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Testimonial 1 */}
            <div className="p-6 rounded-xl border border-border/50 bg-card">
              <div className="flex items-center gap-1 mb-4">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-yellow-500 text-yellow-500" />
                ))}
              </div>
              <p className="text-sm text-muted-foreground mb-4">
                "LaunchIt saved me weeks of development time. I went from idea to deployed app in under 3 hours. Incredible!"
              </p>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-blue-500 flex items-center justify-center text-white font-semibold">
                  JD
                </div>
                <div>
                  <div className="text-sm font-semibold text-foreground">John Doe</div>
                  <div className="text-xs text-muted-foreground">Indie Maker</div>
                </div>
              </div>
            </div>

            {/* Testimonial 2 */}
            <div className="p-6 rounded-xl border border-border/50 bg-card">
              <div className="flex items-center gap-1 mb-4">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-yellow-500 text-yellow-500" />
                ))}
              </div>
              <p className="text-sm text-muted-foreground mb-4">
                "The code quality is impressive. Clean, well-structured, and actually production-ready. No more boilerplate hell!"
              </p>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-green-500 to-blue-500 flex items-center justify-center text-white font-semibold">
                  SM
                </div>
                <div>
                  <div className="text-sm font-semibold text-foreground">Sarah Miller</div>
                  <div className="text-xs text-muted-foreground">Startup Founder</div>
                </div>
              </div>
            </div>

            {/* Testimonial 3 */}
            <div className="p-6 rounded-xl border border-border/50 bg-card">
              <div className="flex items-center gap-1 mb-4">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-yellow-500 text-yellow-500" />
                ))}
              </div>
              <p className="text-sm text-muted-foreground mb-4">
                "Perfect for MVPs and prototypes. I've built 5 SaaS products this month alone. Game changer!"
              </p>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white font-semibold">
                  MJ
                </div>
                <div>
                  <div className="text-sm font-semibold text-foreground">Mike Johnson</div>
                  <div className="text-xs text-muted-foreground">Serial Entrepreneur</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Pricing Section */}
      <div id="pricing" className="w-full py-20 px-4 md:px-8 bg-gradient-to-b from-muted/20 to-background">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Simple, Transparent Pricing
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Start free, upgrade when you need more
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {/* Free Plan */}
            <div className="p-8 rounded-xl border-2 border-border/50 bg-card">
              <div className="text-center mb-6">
                <h3 className="text-2xl font-bold text-foreground mb-2">Free</h3>
                <div className="text-4xl font-bold text-foreground mb-2">$0</div>
                <p className="text-sm text-muted-foreground">Perfect for trying out</p>
              </div>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                  </div>
                  1 project
                </li>
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                  </div>
                  Full code export
                </li>
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                  </div>
                  Live preview
                </li>
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                  </div>
                  Community support
                </li>
              </ul>
              <Button variant="outline" size="lg" className="w-full">
                Get Started
              </Button>
            </div>

            {/* Premium Plan */}
            <div className="p-8 rounded-xl border-2 border-primary bg-card relative overflow-hidden">
              <div className="absolute top-4 right-4 px-3 py-1 rounded-full bg-primary text-primary-foreground text-xs font-semibold">
                Popular
              </div>
              <div className="text-center mb-6">
                <h3 className="text-2xl font-bold text-foreground mb-2">Premium</h3>
                <div className="text-4xl font-bold text-foreground mb-2">$29</div>
                <p className="text-sm text-muted-foreground">per month</p>
              </div>
              <ul className="space-y-3 mb-8">
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                  </div>
                  Unlimited projects
                </li>
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                  </div>
                  Priority generation
                </li>
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                  </div>
                  Advanced features
                </li>
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                  </div>
                  Priority support
                </li>
                <li className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                  </div>
                  GitHub integration
                </li>
              </ul>
              <Button size="lg" className="w-full">
                Start Free Trial
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Final CTA Section */}
      <div className="w-full py-20 px-4 md:px-8 bg-gradient-to-b from-primary/5 to-background">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl md:text-5xl font-bold text-foreground mb-6">
            Ready to Build Your SaaS?
          </h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            Join thousands of developers building their dreams with LaunchIt
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button size="lg" className="text-base px-8">
              <Sparkles className="mr-2 h-5 w-5" />
              Start Building Free
            </Button>
            <Button variant="outline" size="lg" className="text-base px-8">
              <svg className="mr-2 h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>
              View on GitHub
            </Button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="w-full py-12 px-4 md:px-8 bg-muted/20 border-t border-border/50">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
            {/* Column 1 */}
            <div>
              <h4 className="text-sm font-semibold text-foreground mb-4">Product</h4>
              <ul className="space-y-2">
                <li><a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Features</a></li>
                <li><a href="#pricing" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Pricing</a></li>
                <li><a href="#examples" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Examples</a></li>
                <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Changelog</a></li>
              </ul>
            </div>

            {/* Column 2 */}
            <div>
              <h4 className="text-sm font-semibold text-foreground mb-4">Resources</h4>
              <ul className="space-y-2">
                <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Documentation</a></li>
                <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Blog</a></li>
                <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Tutorials</a></li>
                <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">API</a></li>
              </ul>
            </div>

            {/* Column 3 */}
            <div>
              <h4 className="text-sm font-semibold text-foreground mb-4">Company</h4>
              <ul className="space-y-2">
                <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">About</a></li>
                <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Contact</a></li>
                <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Careers</a></li>
                <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Partners</a></li>
              </ul>
            </div>

            {/* Column 4 */}
            <div>
              <h4 className="text-sm font-semibold text-foreground mb-4">Legal</h4>
              <ul className="space-y-2">
                <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Privacy</a></li>
                <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Terms</a></li>
                <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Security</a></li>
                <li><a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Compliance</a></li>
              </ul>
            </div>
          </div>

          {/* Bottom Footer */}
          <div className="pt-8 border-t border-border/50 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold text-primary">{"{▶}"}</span>
              <span className="text-sm text-muted-foreground">© 2025 LaunchIt. All rights reserved.</span>
            </div>
            <div className="flex items-center gap-4">
              <a href="#" className="text-muted-foreground hover:text-foreground transition-colors">
                <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><path d="M23 3a10.9 10.9 0 01-3.14 1.53 4.48 4.48 0 00-7.86 3v1A10.66 10.66 0 013 4s-4 9 5 13a11.64 11.64 0 01-7 2c9 5 20 0 20-11.5a4.5 4.5 0 00-.08-.83A7.72 7.72 0 0023 3z"></path></svg>
              </a>
              <a href="#" className="text-muted-foreground hover:text-foreground transition-colors">
                <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>
              </a>
              <a href="#" className="text-muted-foreground hover:text-foreground transition-colors">
                <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
