# GitHub OAuth Setup Guide

This guide will help you set up GitHub OAuth so users can connect their own GitHub accounts and export projects to their personal repositories.

## Step 1: Create a GitHub OAuth App

1. Go to GitHub Settings: https://github.com/settings/developers
2. Click on **"OAuth Apps"** in the left sidebar
3. Click **"New OAuth App"**

## Step 2: Configure the OAuth App

Fill in the following details:

- **Application name**: `LaunchIt` (or your preferred name)
- **Homepage URL**:
  - Development: `http://localhost:3000`
  - Production: Your production URL (e.g., `https://yourdomain.com`)
- **Application description**: (Optional) "Export LaunchIt projects to GitHub"
- **Authorization callback URL**:
  - Development: `http://localhost:3000/api/auth/github/callback`
  - Production: `https://yourdomain.com/api/auth/github/callback`

## Step 3: Get Your Credentials

After creating the app:

1. You'll see your **Client ID** - copy this
2. Click **"Generate a new client secret"**
3. Copy the **Client Secret** (you won't be able to see it again!)

## Step 4: Add Credentials to Environment Variables

Add the following to your `.env.local` file:

```bash
NEXT_PUBLIC_APP_URL=http://localhost:3000
GITHUB_OAUTH_CLIENT_ID=your_client_id_here
GITHUB_OAUTH_CLIENT_SECRET=your_client_secret_here
```

Replace `your_client_id_here` and `your_client_secret_here` with the credentials from GitHub.

## Step 5: Restart Your Development Server

```bash
npm run dev
```

## How It Works

1. Users click "Connect GitHub" in the workspace
2. They're redirected to GitHub to authorize the app
3. GitHub redirects back with an access token
4. The token is stored securely in the Supabase `profiles` table
5. When exporting, the user's own token is used to create repos in their account

## Security Notes

- User tokens are stored encrypted in Supabase
- Each user can only access their own token
- Tokens are only used for GitHub API calls (creating repos, pushing files)
- Users can disconnect their GitHub account at any time

## Production Deployment

When deploying to production:

1. Create a new OAuth App (or update the existing one)
2. Update the URLs to use your production domain
3. Set the environment variables in your hosting platform
4. Restart your application

## Troubleshooting

**"OAuth not configured" error:**
- Make sure `GITHUB_OAUTH_CLIENT_ID` and `GITHUB_OAUTH_CLIENT_SECRET` are set in `.env.local`
- Restart the development server after adding environment variables

**"Callback URL mismatch" error:**
- Verify the callback URL in GitHub OAuth App settings matches exactly:
  `http://localhost:3000/api/auth/github/callback`

**"GitHub account not connected" error:**
- Users need to click "Connect GitHub" before they can export
- Check that the user's profile has `github_access_token` populated in Supabase
