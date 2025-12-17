import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function GET(request: NextRequest) {
  try {
    // Check if we have the necessary GitHub OAuth credentials
    const clientId = process.env.GITHUB_OAUTH_CLIENT_ID
    if (!clientId) {
      return NextResponse.json(
        { error: 'GitHub OAuth not configured. Please set GITHUB_OAUTH_CLIENT_ID.' },
        { status: 500 }
      )
    }

    // Verify user is authenticated with Supabase
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet: Array<{ name: string; value: string; options?: any }>) {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          },
        },
      }
    )

    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Generate state parameter for CSRF protection
    const state = Buffer.from(JSON.stringify({
      userId: user.id,
      timestamp: Date.now()
    })).toString('base64')

    // Build GitHub OAuth authorization URL
    const githubAuthUrl = new URL('https://github.com/login/oauth/authorize')
    githubAuthUrl.searchParams.set('client_id', clientId)
    githubAuthUrl.searchParams.set('redirect_uri', `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/api/auth/github/callback`)
    githubAuthUrl.searchParams.set('scope', 'repo user:email')
    githubAuthUrl.searchParams.set('state', state)

    // Redirect to GitHub OAuth
    return NextResponse.redirect(githubAuthUrl.toString())
  } catch (error) {
    console.error('Error initiating GitHub OAuth:', error)
    return NextResponse.json(
      { error: 'Failed to initiate GitHub authentication' },
      { status: 500 }
    )
  }
}
