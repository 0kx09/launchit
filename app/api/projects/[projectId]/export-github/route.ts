import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'
import { Octokit } from 'octokit'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params
    const body = await request.json()
    const { repositoryName, description, isPrivate } = body

    // Create Supabase client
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

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Get project with files
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('*, files(*)')
      .eq('id', projectId)
      .eq('user_id', user.id)
      .single()

    if (projectError || !project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    // Validate repository name
    if (!repositoryName || repositoryName.trim().length === 0) {
      return NextResponse.json(
        { error: 'Repository name is required' },
        { status: 400 }
      )
    }

    // Get user's GitHub token from profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('github_username, github_access_token')
      .eq('id', user.id)
      .single()

    if (profileError || !profile) {
      return NextResponse.json(
        { error: 'Failed to fetch user profile' },
        { status: 500 }
      )
    }

    if (!profile.github_access_token || !profile.github_username) {
      return NextResponse.json(
        { error: 'GitHub account not connected. Please connect your GitHub account first.' },
        { status: 400 }
      )
    }

    // Initialize Octokit with the user's GitHub token
    const octokit = new Octokit({ auth: profile.github_access_token })

    // Use the GitHub username from profile
    const githubUser = { login: profile.github_username }

    // Create the repository
    const { data: repo } = await octokit.rest.repos.createForAuthenticatedUser({
      name: repositoryName,
      description: description || project.prompt,
      private: isPrivate || false,
      auto_init: true, // Initialize with README
    })

    // Wait a moment for the repository to be fully initialized
    await new Promise(resolve => setTimeout(resolve, 2000))

    // Prepare files for push
    const files = project.files?.map((file: { path: string; content: string }) => ({
      path: file.path,
      content: file.content,
    })) || []

    if (files.length > 0) {
      // Push all files using the push_files endpoint
      await octokit.request('POST /repos/{owner}/{repo}/contents/{path}', {
        owner: githubUser.login,
        repo: repositoryName,
        path: 'batch-commit',
        message: `Initial commit from LaunchIt - ${project.name}`,
        content: Buffer.from(JSON.stringify(files)).toString('base64'),
      }).catch(() => {
        // If batch commit fails, push files individually
        return Promise.all(
          files.map(async (file: { path: string; content: string }) => {
            try {
              await octokit.rest.repos.createOrUpdateFileContents({
                owner: githubUser.login,
                repo: repositoryName,
                path: file.path,
                message: `Add ${file.path}`,
                content: Buffer.from(file.content).toString('base64'),
              })
            } catch (error) {
              console.error(`Error pushing file ${file.path}:`, error)
            }
          })
        )
      })
    }

    return NextResponse.json({
      success: true,
      message: 'Repository created successfully',
      repositoryUrl: repo.html_url,
      repository: {
        name: repo.name,
        fullName: repo.full_name,
        description: repo.description,
        private: repo.private,
        url: repo.html_url,
        cloneUrl: repo.clone_url,
      },
    })
  } catch (error: any) {
    console.error('Error exporting to GitHub:', error)

    // Check for specific GitHub errors
    if (error.status === 422 && error.message?.includes('name already exists')) {
      return NextResponse.json(
        { error: 'A repository with this name already exists on your GitHub account' },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: error.message || 'Failed to export to GitHub' },
      { status: 500 }
    )
  }
}
