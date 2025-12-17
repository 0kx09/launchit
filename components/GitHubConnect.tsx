"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Github, CheckCircle2, Loader2, XCircle } from "lucide-react"
import { supabase } from "@/lib/supabase/client"

interface GitHubProfile {
  github_username: string | null
  github_connected_at: string | null
}

export default function GitHubConnect() {
  const [profile, setProfile] = useState<GitHubProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [connecting, setConnecting] = useState(false)

  useEffect(() => {
    fetchGitHubStatus()

    // Check for OAuth callback success/error
    const params = new URLSearchParams(window.location.search)
    if (params.get('github_connected') === 'true') {
      // Refresh profile data
      fetchGitHubStatus()
      // Clear URL params
      window.history.replaceState({}, '', window.location.pathname)
    } else if (params.get('github_error')) {
      const error = params.get('github_error')
      alert(`GitHub connection failed: ${error}`)
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [])

  const fetchGitHubStatus = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data, error } = await supabase
        .from('profiles')
        .select('github_username, github_connected_at')
        .eq('id', user.id)
        .single()

      if (!error && data) {
        setProfile(data)
      }
    } catch (error) {
      console.error('Error fetching GitHub status:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleConnect = () => {
    setConnecting(true)
    // Redirect to GitHub OAuth flow
    window.location.href = '/api/auth/github'
  }

  const handleDisconnect = async () => {
    if (!confirm('Are you sure you want to disconnect your GitHub account? You will no longer be able to export projects directly.')) {
      return
    }

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { error } = await supabase
        .from('profiles')
        .update({
          github_username: null,
          github_access_token: null,
          github_connected_at: null,
        })
        .eq('id', user.id)

      if (error) throw error

      setProfile(null)
    } catch (error) {
      console.error('Error disconnecting GitHub:', error)
      alert('Failed to disconnect GitHub account')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Checking GitHub connection...
      </div>
    )
  }

  if (profile?.github_username) {
    return (
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 text-sm">
          <CheckCircle2 className="h-4 w-4 text-green-500" />
          <span className="text-muted-foreground">Connected as</span>
          <span className="font-semibold text-foreground">{profile.github_username}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDisconnect}
          className="text-xs"
        >
          Disconnect
        </Button>
      </div>
    )
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleConnect}
      disabled={connecting}
      className="gap-2"
    >
      {connecting ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          Connecting...
        </>
      ) : (
        <>
          <Github className="h-4 w-4" />
          Connect GitHub
        </>
      )}
    </Button>
  )
}
