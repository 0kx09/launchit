# Subscription & Paywall Implementation

This document describes the subscription system and paywall features implemented in LaunchIt.

## Subscription Tiers

### Free Plan (Default)
- **Price**: £0
- **Limitations**:
  - Create only 1 project
  - View only 1 project in dashboard
  - No GitHub export
  - No AI chat features

### Premium Plan
- **Price**: £16.99/month
- **Trial**: 3-day free trial (no credit card required)
- **Features**:
  - Unlimited projects
  - View all projects in dashboard
  - Export to GitHub
  - AI chat to enhance projects
  - Priority support

## Database Schema

The following fields were added to the `profiles` table:

```sql
subscription_tier TEXT DEFAULT 'free' -- 'free' or 'premium'
subscription_status TEXT DEFAULT 'active' -- 'active', 'cancelled', 'expired', 'trialing'
trial_ends_at TIMESTAMP WITH TIME ZONE
subscription_created_at TIMESTAMP WITH TIME ZONE
subscription_cancelled_at TIMESTAMP WITH TIME ZONE
```

## Paywall Restrictions

### 1. Project Creation
- **Location**: `/app/api/generate/route.ts`
- **Restriction**: Free users can only create 1 project
- **Behavior**: Shows paywall modal when trying to create a second project
- **Message**: "Free users can only create 1 project. Upgrade to premium to create unlimited projects."

### 2. GitHub Export
- **Location**: `/components/GitHubExportDialog.tsx`
- **Restriction**: Premium feature only
- **Behavior**: Shows paywall modal when clicking "Export to GitHub"
- **Message**: "Export to GitHub is a premium feature. Start your 3-day free trial to export unlimited projects to your GitHub account."

### 3. AI Chat
- **Location**: `/components/ChatBox.tsx`
- **Restriction**: Premium feature only
- **Behavior**: Shows paywall modal when trying to send a chat message
- **Message**: "AI Chat to enhance your projects is a premium feature. Start your 3-day free trial to chat with AI and add new features."

### 4. Dashboard View Limit
- **Location**: `/app/dashboard/page.tsx`
- **Restriction**: Free users can only view 1 project
- **Behavior**: Shows only the first project, displays upgrade banner
- **Message**: "You're on the free plan which allows you to view only 1 project. You have X projects total. Upgrade to premium to view all your projects."

## Components

### PaywallModal
**Location**: `/components/PaywallModal.tsx`

A reusable modal that displays:
- Feature restriction message
- Premium pricing (£16.99/month with 3-day trial)
- Features comparison (what you get with premium)
- Free plan limitations
- Call-to-action buttons

**Props**:
- `open`: boolean - modal visibility
- `onOpenChange`: function - callback for visibility change
- `feature`: 'export' | 'chat' | 'create_project' | 'view_all_projects'
- `message`: string - custom restriction message

### Subscription Utilities
**Location**: `/lib/subscription.ts`

Helper functions:
- `hasActiveSubscription(subscription)`: Check if user has active premium
- `isTrialExpired(subscription)`: Check if trial has expired
- `getTrialDaysRemaining(subscription)`: Get remaining trial days
- `canPerformAction(subscription, action)`: Check if user can perform an action
- `getFeatureRestrictionMessage(action)`: Get user-friendly restriction message

## Testing the Paywalls

### Free User Testing
1. Create an account (new users are free by default)
2. Try to create 2 projects - should see paywall on second
3. Click "Export to GitHub" - should see paywall
4. Try to use AI chat - should see paywall
5. Go to dashboard with multiple projects - should only see 1

### Premium User Testing (Manual Setup)
To test as a premium user, manually update the database:

```sql
UPDATE profiles
SET subscription_tier = 'premium',
    subscription_status = 'active'
WHERE id = 'user_id_here';
```

Then verify:
- Can create unlimited projects
- Can export to GitHub
- Can use AI chat
- Can view all projects in dashboard

### Trial User Testing (Manual Setup)
To test trial behavior:

```sql
UPDATE profiles
SET subscription_tier = 'premium',
    subscription_status = 'trialing',
    trial_ends_at = NOW() + INTERVAL '3 days'
WHERE id = 'user_id_here';
```

## Integration with Payment System

The current implementation is ready for Stripe integration:

1. **Start Trial Button**: Located in `PaywallModal.tsx` - `handleStartTrial()` function
2. **Implementation Steps**:
   - Create Stripe checkout session
   - Redirect user to Stripe
   - Handle webhook for successful subscription
   - Update database with subscription status

3. **Webhook Events to Handle**:
   - `customer.subscription.created` - Set trial status
   - `customer.subscription.updated` - Update subscription status
   - `customer.subscription.deleted` - Cancel subscription
   - `invoice.payment_succeeded` - Activate premium
   - `invoice.payment_failed` - Handle failed payment

## User Experience Flow

### New User
1. Signs up → Free plan by default
2. Tries to use premium feature → Sees paywall
3. Clicks "Start 3-Day Free Trial" → (Future: Redirects to payment)
4. Currently shows: "Payment integration coming soon! For now, this is a demo of the paywall."

### During Trial
- Full premium access for 3 days
- See trial expiry countdown (can be added)
- Automatic conversion to paid after trial

### After Trial
- If payment succeeds → Premium status continues
- If payment fails → Downgraded to free
- All premium features blocked with paywall

## Files Modified

### New Files
- `/lib/subscription.ts` - Subscription utilities
- `/components/PaywallModal.tsx` - Paywall UI component
- `/SUBSCRIPTION_PAYWALLS.md` - This documentation

### Modified Files
- `/app/api/generate/route.ts` - Project creation limit
- `/app/api/projects/[projectId]/export-github/route.ts` - Uses user's GitHub token
- `/components/GitHubExportDialog.tsx` - Added subscription check
- `/components/ChatBox.tsx` - Added subscription check
- `/components/GeneratingOverlay.tsx` - Handle paywall error
- `/app/dashboard/page.tsx` - Limit projects for free users

### Database Migrations
- Migration: `add_subscription_to_profiles` - Added subscription fields to profiles table

## Next Steps

1. **Integrate Stripe**:
   - Set up Stripe account
   - Add Stripe keys to environment variables
   - Implement checkout session creation
   - Set up webhook endpoint
   - Handle subscription lifecycle

2. **Add Subscription Management Page**:
   - View current plan
   - Cancel subscription
   - Update payment method
   - View billing history

3. **Add Trial Countdown**:
   - Show remaining trial days in header
   - Reminder before trial ends

4. **Analytics**:
   - Track paywall impressions
   - Track conversion rates
   - A/B test pricing

## Support & Troubleshooting

### User Can't Access Premium Features
1. Check `profiles` table for user's subscription status
2. Verify `trial_ends_at` is in the future if trialing
3. Check for any database errors in server logs

### Paywall Not Showing
1. Verify subscription utilities are imported correctly
2. Check browser console for errors
3. Ensure PaywallModal component is rendered

### Free Users See Premium Features
1. Check subscription check logic in component
2. Verify database has correct subscription_tier value
3. Clear browser cache and localStorage
