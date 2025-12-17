"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Github, Loader2, CheckCircle2, AlertCircle } from "lucide-react"
import { supabase } from "@/lib/supabase/client"
import { canPerformAction, getFeatureRestrictionMessage, type SubscriptionInfo } from "@/lib/subscription"
import PaywallModal from "./PaywallModal"

interface GitHubExportDialogProps {
  projectId: string
  projectName: string
  disabled?: boolean
}

export default function GitHubExportDialog({
  projectId,
  projectName,
  disabled = false,
}: GitHubExportDialogProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [repositoryUrl, setRepositoryUrl] = useState<string | null>(null)
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null)
  const [showPaywall, setShowPaywall] = useState(false)

  const [repositoryName, setRepositoryName] = useState(
    projectName.toLowerCase().replace(/[^a-z0-9-]/g, '-')
  )
  const [description, setDescription] = useState("")
  const [isPrivate, setIsPrivate] = useState(false)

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

  const handleOpenDialog = () => {
    // Check if user can export
    if (!canPerformAction(subscription, 'export')) {
      setShowPaywall(true)
      return
    }
    setOpen(true)
  }

  const handleExport = async () => {
    setLoading(true)
    setError(null)
    setSuccess(false)

    try {
      const response = await fetch(`/api/projects/${projectId}/export-github`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          repositoryName,
          description,
          isPrivate,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to export to GitHub')
      }

      setSuccess(true)
      setRepositoryUrl(data.repository?.url || data.repositoryUrl || null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    setOpen(false)
    // Reset state after closing
    setTimeout(() => {
      setSuccess(false)
      setError(null)
      setRepositoryUrl(null)
    }, 300)
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={handleOpenDialog}
        className="border-border/50 text-foreground hover:bg-muted/50"
      >
        <Github className="mr-2 h-3.5 w-3.5" />
        Export to GitHub
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-[525px]">
        {success ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-green-500">
                <CheckCircle2 className="h-5 w-5" />
                Successfully Exported to GitHub!
              </DialogTitle>
              <DialogDescription>
                Your project has been pushed to a new GitHub repository.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="rounded-lg bg-green-500/10 border border-green-500/30 p-4">
                <p className="text-sm text-foreground mb-3">
                  Your repository <strong>{repositoryName}</strong> has been created and all files have been pushed successfully!
                </p>
                <p className="text-sm text-muted-foreground">
                  You can now clone the repository, set up CI/CD, or continue developing locally.
                </p>
              </div>
              {repositoryUrl && (
                <div className="space-y-2">
                  <Label>Repository URL</Label>
                  <div className="flex gap-2">
                    <Input
                      value={repositoryUrl}
                      readOnly
                      className="font-mono text-sm"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(repositoryUrl)
                      }}
                    >
                      Copy
                    </Button>
                  </div>
                  <Button
                    variant="default"
                    className="w-full"
                    onClick={() => window.open(repositoryUrl, '_blank')}
                  >
                    View on GitHub
                  </Button>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button onClick={handleClose}>Close</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Export to GitHub</DialogTitle>
              <DialogDescription>
                Configure your GitHub repository settings for this project.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="repo-name">Repository Name</Label>
                <Input
                  id="repo-name"
                  value={repositoryName}
                  onChange={(e) => setRepositoryName(e.target.value)}
                  placeholder="my-awesome-app"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description (optional)</Label>
                <Input
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="A brief description of your project"
                />
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="private"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <Label htmlFor="private" className="cursor-pointer">
                  Make repository private
                </Label>
              </div>
              {error && (
                <div className="rounded-lg bg-red-500/10 border border-red-500/30 p-3 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-red-500 mt-0.5" />
                  <p className="text-sm text-red-500">{error}</p>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={handleClose} disabled={loading}>
                Cancel
              </Button>
              <Button onClick={handleExport} disabled={loading || !repositoryName.trim()}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <Github className="mr-2 h-4 w-4" />
                    Export Project
                  </>
                )}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>

    <PaywallModal
      open={showPaywall}
      onOpenChange={setShowPaywall}
      feature="export"
      message={getFeatureRestrictionMessage('export')}
    />
    </>
  )
}
