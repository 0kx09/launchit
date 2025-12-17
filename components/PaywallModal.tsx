"use client"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Crown, Check, X } from "lucide-react"
import { SUBSCRIPTION_PRICES } from "@/lib/subscription"

interface PaywallModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  feature: 'export' | 'chat' | 'create_project' | 'view_all_projects'
  message: string
}

export default function PaywallModal({
  open,
  onOpenChange,
  feature,
  message,
}: PaywallModalProps) {
  const price = SUBSCRIPTION_PRICES.premium

  const handleStartTrial = () => {
    // TODO: Integrate with Stripe later
    alert('Payment integration coming soon! For now, this is a demo of the paywall.')
    onOpenChange(false)
  }

  const featureNames: Record<string, string> = {
    export: 'GitHub Export',
    chat: 'AI Chat Features',
    create_project: 'Unlimited Projects',
    view_all_projects: 'All Projects Access',
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-[600px] max-h-[90vh] flex flex-col my-4">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-2 text-2xl">
            <Crown className="h-6 w-6 text-yellow-500" />
            Upgrade to Premium
          </DialogTitle>
          <DialogDescription className="text-base">
            {message}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4 overflow-y-auto flex-1 min-h-0">
          {/* Pricing Card */}
          <div className="rounded-lg border-2 border-primary/20 bg-primary/5 p-6">
            <div className="flex items-baseline gap-2 mb-4">
              <span className="text-4xl font-bold text-foreground">
                £{price.monthly}
              </span>
              <span className="text-muted-foreground">/month</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400 font-semibold mb-4">
              <Check className="h-4 w-4" />
              {price.trial_days}-day free trial • No credit card required
            </div>
            <p className="text-sm text-muted-foreground">
              Cancel anytime. Trial converts to paid subscription automatically after {price.trial_days} days.
            </p>
          </div>

          {/* Features Comparison */}
          <div className="space-y-4">
            <h3 className="font-semibold text-foreground">What you get with Premium:</h3>

            <div className="space-y-3">
              <FeatureRow
                icon={<Check className="h-5 w-5 text-green-500" />}
                title="Export to GitHub"
                description="Push your projects directly to your GitHub repositories"
                highlight={feature === 'export'}
              />

              <FeatureRow
                icon={<Check className="h-5 w-5 text-green-500" />}
                title="AI Chat Features"
                description="Chat with AI to add features and enhance your projects"
                highlight={feature === 'chat'}
              />

              <FeatureRow
                icon={<Check className="h-5 w-5 text-green-500" />}
                title="Unlimited Projects"
                description="Create and store as many projects as you need"
                highlight={feature === 'create_project'}
              />

              <FeatureRow
                icon={<Check className="h-5 w-5 text-green-500" />}
                title="Full Dashboard Access"
                description="View and manage all your projects from one place"
                highlight={feature === 'view_all_projects'}
              />

              <FeatureRow
                icon={<Check className="h-5 w-5 text-green-500" />}
                title="Priority Support"
                description="Get help faster with premium support"
              />
            </div>
          </div>

          {/* What Free Users Get */}
          <div className="rounded-lg bg-muted/50 p-4 space-y-2">
            <h4 className="font-semibold text-sm text-foreground flex items-center gap-2">
              <X className="h-4 w-4 text-muted-foreground" />
              Free Plan Limitations:
            </h4>
            <ul className="text-sm text-muted-foreground space-y-1 ml-6">
              <li>• Create only 1 project</li>
              <li>• View only 1 project in dashboard</li>
              <li>• No GitHub export</li>
              <li>• No AI chat features</li>
            </ul>
          </div>
        </div>

        <DialogFooter className="flex-shrink-0 flex-col sm:flex-row gap-2 pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
            Stay on Free Plan
          </Button>
          <Button onClick={handleStartTrial} className="w-full sm:w-auto gap-2">
            <Crown className="h-4 w-4" />
            Start {price.trial_days}-Day Free Trial
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

interface FeatureRowProps {
  icon: React.ReactNode
  title: string
  description: string
  highlight?: boolean
}

function FeatureRow({ icon, title, description, highlight }: FeatureRowProps) {
  return (
    <div className={`flex gap-3 p-3 rounded-lg transition-colors ${
      highlight ? 'bg-primary/10 border border-primary/20' : ''
    }`}>
      <div className="flex-shrink-0 mt-0.5">{icon}</div>
      <div>
        <h4 className="font-medium text-foreground text-sm">{title}</h4>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  )
}
