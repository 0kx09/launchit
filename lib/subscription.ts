export type SubscriptionTier = 'free' | 'premium'
export type SubscriptionStatus = 'active' | 'cancelled' | 'expired' | 'trialing'

export interface SubscriptionInfo {
  tier: SubscriptionTier
  status: SubscriptionStatus
  trial_ends_at: string | null
  subscription_created_at: string | null
  subscription_cancelled_at: string | null
}

export const SUBSCRIPTION_PRICES = {
  premium: {
    monthly: 16.99,
    currency: 'GBP',
    trial_days: 3,
  }
}

export const SUBSCRIPTION_LIMITS = {
  free: {
    max_projects: 1,
    max_dashboard_view: 1,
    can_export: false,
    can_use_chat: false,
  },
  premium: {
    max_projects: Infinity,
    max_dashboard_view: Infinity,
    can_export: true,
    can_use_chat: true,
  }
}

export function hasActiveSubscription(subscription: SubscriptionInfo | null): boolean {
  if (!subscription) return false

  // Premium users with active status
  if (subscription.tier === 'premium' && subscription.status === 'active') {
    return true
  }

  // Trialing users
  if (subscription.status === 'trialing' && subscription.trial_ends_at) {
    const trialEnd = new Date(subscription.trial_ends_at)
    return trialEnd > new Date()
  }

  return false
}

export function isTrialExpired(subscription: SubscriptionInfo | null): boolean {
  if (!subscription || subscription.status !== 'trialing') return false

  if (subscription.trial_ends_at) {
    const trialEnd = new Date(subscription.trial_ends_at)
    return trialEnd <= new Date()
  }

  return false
}

export function getTrialDaysRemaining(subscription: SubscriptionInfo | null): number {
  if (!subscription || subscription.status !== 'trialing' || !subscription.trial_ends_at) {
    return 0
  }

  const trialEnd = new Date(subscription.trial_ends_at)
  const now = new Date()
  const diffMs = trialEnd.getTime() - now.getTime()
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))

  return Math.max(0, diffDays)
}

export function canPerformAction(
  subscription: SubscriptionInfo | null,
  action: 'export' | 'chat' | 'create_project' | 'view_all_projects'
): boolean {
  const isPremium = hasActiveSubscription(subscription)

  switch (action) {
    case 'export':
      return isPremium
    case 'chat':
      return isPremium
    case 'create_project':
      return isPremium
    case 'view_all_projects':
      return isPremium
    default:
      return false
  }
}

export function getFeatureRestrictionMessage(
  action: 'export' | 'chat' | 'create_project' | 'view_all_projects'
): string {
  const price = SUBSCRIPTION_PRICES.premium
  const trialDays = price.trial_days

  switch (action) {
    case 'export':
      return `Export to GitHub is a premium feature. Start your ${trialDays}-day free trial to export unlimited projects to your GitHub account.`
    case 'chat':
      return `AI Chat to enhance your projects is a premium feature. Start your ${trialDays}-day free trial to chat with AI and add new features.`
    case 'create_project':
      return `Free users can create 1 project. Upgrade to premium to create unlimited projects with your ${trialDays}-day free trial.`
    case 'view_all_projects':
      return `Free users can view 1 project. Upgrade to premium to access all your projects with your ${trialDays}-day free trial.`
    default:
      return `This is a premium feature. Start your ${trialDays}-day free trial to unlock all features.`
  }
}
