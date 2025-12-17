"use client"

import { useState, useRef, useEffect } from "react"
import { MessageCircle, Send, X, CheckCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { supabase } from "@/lib/supabase/client"
import { canPerformAction, getFeatureRestrictionMessage, type SubscriptionInfo } from "@/lib/subscription"
import PaywallModal from "./PaywallModal"

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  codeChanges?: Array<{ path: string; content: string; language: string }>
  timestamp: Date
}

interface ChatBoxProps {
  projectId: string
  onApplyChanges: (codeChanges: Array<{ path: string; content: string; language: string }>) => Promise<void>
  onRestartPreview: () => Promise<void>
}

export default function ChatBox({ projectId, onApplyChanges, onRestartPreview }: ChatBoxProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null)
  const [showPaywall, setShowPaywall] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchSubscription()
  }, [])

  const fetchSubscription = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data } = await supabase
        .from('profiles')
        .select('subscription_tier, subscription_status, trial_ends_at, subscription_created_at, subscription_cancelled_at')
        .eq('id', user.id)
        .single()

      if (data) {
        setSubscription({
          tier: data.subscription_tier || 'free',
          status: data.subscription_status || 'active',
          trial_ends_at: data.trial_ends_at,
          subscription_created_at: data.subscription_created_at,
          subscription_cancelled_at: data.subscription_cancelled_at,
        })
      }
    } catch (error) {
      console.error('Error fetching subscription:', error)
    }
  }

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return

    // Check subscription before allowing chat
    if (!canPerformAction(subscription, 'chat')) {
      setShowPaywall(true)
      return
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date(),
    }

    setMessages(prev => [...prev, userMessage])
    setInput("")
    setIsLoading(true)

    try {
      const response = await fetch(`/api/projects/${projectId}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: input }),
      })

      if (!response.ok) {
        throw new Error('Failed to get response')
      }

      const data = await response.json()

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.response,
        codeChanges: data.codeChanges,
        timestamp: new Date(),
      }

      setMessages(prev => [...prev, assistantMessage])

      // Automatically apply code changes if any
      if (data.codeChanges && data.codeChanges.length > 0) {
        await applyCodeChanges(data.codeChanges)
      }
    } catch (error) {
      console.error('Error sending message:', error)
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
        timestamp: new Date(),
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const applyCodeChanges = async (codeChanges: Array<{ path: string; content: string; language: string }>) => {
    try {
      // Show applying message
      const applyingMessage: Message = {
        id: (Date.now() + 2).toString(),
        role: 'assistant',
        content: '✅ Applying changes and restarting preview...',
        timestamp: new Date(),
      }
      setMessages(prev => [...prev, applyingMessage])

      // Apply the changes (this also stops the dev server)
      await onApplyChanges(codeChanges)

      // Wait a moment for server to stop
      await new Promise(resolve => setTimeout(resolve, 2000))

      // Show restarting message
      const restartingMessage: Message = {
        id: (Date.now() + 3).toString(),
        role: 'assistant',
        content: '🔄 Restarting preview with fresh code... This may take 30-60 seconds.',
        timestamp: new Date(),
      }
      setMessages(prev => [...prev, restartingMessage])

      // Restart the preview with fresh files
      await onRestartPreview()

      // Show success message
      const successMessage: Message = {
        id: (Date.now() + 4).toString(),
        role: 'assistant',
        content: '✅ Changes applied successfully! The preview is now running with the updated code.',
        timestamp: new Date(),
      }
      setMessages(prev => [...prev, successMessage])
    } catch (error) {
      console.error('Error applying changes:', error)
      const errorMessage: Message = {
        id: (Date.now() + 5).toString(),
        role: 'assistant',
        content: '❌ Failed to apply changes or restart preview. You may need to click the Preview tab again.',
        timestamp: new Date(),
      }
      setMessages(prev => [...prev, errorMessage])
    }
  }

  return (
    <>
      {/* Chat Toggle Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 bg-primary text-white rounded-full p-4 shadow-lg hover:bg-primary/90 transition-all z-50"
          title="Chat with AI"
        >
          <MessageCircle className="h-6 w-6" />
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 w-96 h-[600px] bg-card border border-white/10 rounded-lg shadow-2xl flex flex-col z-50">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-white/10">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-primary" />
              <h3 className="font-semibold text-foreground">AI Assistant</h3>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 hover:bg-white/5 rounded-md transition-colors"
            >
              <X className="h-5 w-5 text-muted-foreground" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center text-muted-foreground py-8">
                <MessageCircle className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p className="text-sm">Ask me to modify your app or help fix errors!</p>
                <p className="text-xs mt-2">Examples:</p>
                <ul className="text-xs mt-1 space-y-1">
                  <li>&quot;Add a dark mode toggle&quot;</li>
                  <li>&quot;Change the button color to blue&quot;</li>
                  <li>&quot;Fix this error: [paste error]&quot;</li>
                </ul>
              </div>
            )}

            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-lg p-3 ${
                    message.role === 'user'
                      ? 'bg-primary text-white'
                      : 'bg-white/5 text-foreground'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>

                  {message.codeChanges && message.codeChanges.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-white/10">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="h-4 w-4 text-green-500" />
                        <span className="text-xs font-medium text-green-500">
                          {message.codeChanges.length} file{message.codeChanges.length > 1 ? 's' : ''} modified (applied automatically)
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white/5 rounded-lg p-3">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                      <span className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                      <span className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                    </div>
                    <span className="text-xs text-muted-foreground">AI is thinking...</span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-4 border-t border-white/10">
            <div className="flex gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask to modify your app or report an error..."
                className="flex-1 bg-white/5 text-foreground rounded-md px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary"
                rows={2}
                disabled={isLoading}
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim() || isLoading}
                className="bg-primary text-white rounded-md px-4 hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <PaywallModal
        open={showPaywall}
        onOpenChange={setShowPaywall}
        feature="chat"
        message={getFeatureRestrictionMessage('chat')}
      />
    </>
  )
}
