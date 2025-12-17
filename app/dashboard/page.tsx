"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Code2, Clock, CheckCircle, XCircle, Loader2, Crown } from "lucide-react"
import { useAuth } from "@/lib/contexts/AuthContext"
import { supabase } from "@/lib/supabase/client"
import { hasActiveSubscription, type SubscriptionInfo } from "@/lib/subscription"
import PaywallModal from "@/components/PaywallModal"

interface Project {
  id: string
  name: string
  prompt: string
  description: string
  status: string
  created_at: string
  updated_at: string
  fileCount: number
}

export default function DashboardPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null)
  const [showPaywall, setShowPaywall] = useState(false)
  const { user, loading: authLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    // Redirect if not authenticated
    if (!authLoading && !user) {
      router.push('/')
    }
  }, [user, authLoading, router])

  useEffect(() => {
    if (user) {
      fetchSubscription()
      fetchProjects()
    }
  }, [user])

  const fetchSubscription = async () => {
    try {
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

  const fetchProjects = async () => {
    try {
      const response = await fetch('/api/projects')
      if (response.ok) {
        const data = await response.json()
        const allProjects = data.projects || []

        // Limit to 1 project for free users
        const isPremium = hasActiveSubscription(subscription)
        setProjects(isPremium ? allProjects : allProjects.slice(0, 1))
      }
    } catch (error) {
      console.error('Error fetching projects:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleViewProject = (projectId: string) => {
    localStorage.setItem('launchit-project-id', projectId)
    router.push('/app')
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-5 w-5 text-green-500" />
      case 'generating':
        return <Loader2 className="h-5 w-5 text-primary animate-spin" />
      case 'failed':
        return <XCircle className="h-5 w-5 text-red-500" />
      default:
        return <Clock className="h-5 w-5 text-muted-foreground" />
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case 'completed':
        return 'Completed'
      case 'generating':
        return 'Generating...'
      case 'failed':
        return 'Failed'
      default:
        return 'Unknown'
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  // Show loading state while checking authentication
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="mt-4 text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  // Don't render if not authenticated
  if (!user) {
    return null
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-white/5 bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl font-bold text-primary">{"{▶}"}</span>
            <div>
              <h1 className="text-lg font-bold text-foreground">LaunchIt</h1>
              <p className="text-xs text-muted-foreground">
                Your Projects Dashboard
              </p>
            </div>
          </div>
          <Link href="/">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Home
            </Button>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Header */}
          <div>
            <h2 className="text-2xl font-bold text-foreground mb-2">
              Your Projects
            </h2>
            <p className="text-muted-foreground">
              View your last 3 generated applications
            </p>
          </div>

          {/* Projects List */}
          {loading ? (
            <div className="bg-card border border-white/5 rounded-lg p-12">
              <div className="text-center">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4"></div>
                <p className="text-muted-foreground">Loading your projects...</p>
              </div>
            </div>
          ) : projects.length === 0 ? (
            <div className="bg-card border border-white/5 rounded-lg p-12">
              <div className="text-center">
                <Code2 className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  No projects yet
                </h3>
                <p className="text-muted-foreground mb-6">
                  Create your first SaaS application to get started
                </p>
                <Link href="/">
                  <Button>
                    Create New Project
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {projects.map((project) => (
                <div
                  key={project.id}
                  className="bg-card border border-white/5 rounded-lg p-6 hover:border-primary/30 transition-colors"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        {getStatusIcon(project.status)}
                        <h3 className="text-lg font-semibold text-foreground truncate">
                          {project.name}
                        </h3>
                        <span className="text-xs text-muted-foreground">
                          {getStatusText(project.status)}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                        {project.prompt}
                      </p>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Code2 className="h-3 w-3" />
                          {project.fileCount} files
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDate(project.created_at)}
                        </span>
                      </div>
                    </div>
                    <div className="flex-shrink-0">
                      <Button
                        onClick={() => handleViewProject(project.id)}
                        disabled={project.status !== 'completed'}
                        size="sm"
                      >
                        View Project
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Free Plan Limitations Message */}
          {!hasActiveSubscription(subscription) && projects.length > 0 && (
            <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-6">
              <div className="flex items-start gap-4">
                <Crown className="h-6 w-6 text-yellow-500 flex-shrink-0 mt-1" />
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-foreground mb-2">
                    Free Plan Limitations
                  </h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    You're on the free plan which allows you to view only 1 project.
                    You have {projects.length} project total. Upgrade to premium to view all your projects.
                  </p>
                  <Button
                    onClick={() => setShowPaywall(true)}
                    className="gap-2"
                  >
                    <Crown className="h-4 w-4" />
                    Upgrade to Premium
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Create New Project Button */}
          {projects.length > 0 && (
            <div className="text-center pt-4">
              <Link href="/">
                <Button variant="outline">
                  Create New Project
                </Button>
              </Link>
            </div>
          )}
        </div>
      </main>

      <PaywallModal
        open={showPaywall}
        onOpenChange={setShowPaywall}
        feature="view_all_projects"
        message="Upgrade to premium to view all your projects and create unlimited apps."
      />
    </div>
  )
}
