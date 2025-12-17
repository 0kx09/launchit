import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import Anthropic from '@anthropic-ai/sdk'

// Configure runtime to prevent workUnitAsyncStorage errors
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300 // 5 minutes for AI chat

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    // Await params first to preserve async context
    const { projectId } = await params
    
    // Parse request body before any async operations
    const body = await request.json()
    const { message } = body

    if (!message || message.trim().length === 0) {
      return NextResponse.json(
        { error: 'Message is required' },
        { status: 400 }
      )
    }

    // Get authenticated user after parsing body
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: (cookiesToSet: Array<{ name: string; value: string; options?: any }>) => {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          },
        },
      }
    )

    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Fetch project with files
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .select('*, files(*)')
      .eq('id', projectId)
      .eq('user_id', user.id)
      .single()

    if (projectError || !project) {
      return NextResponse.json(
        { error: 'Project not found' },
        { status: 404 }
      )
    }

    // Build context from current files
    const filesContext = project.files.map((file: any) =>
      `File: ${file.path}\n\`\`\`${file.language}\n${file.content}\n\`\`\``
    ).join('\n\n')

    // Call Claude to get suggestions/fixes
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 8000,
      temperature: 0.7,
      system: `You are an expert developer assistant helping users modify and fix their Vite + React applications.

**CRITICAL: This is a VITE + REACT application (NOT Next.js)**
- Files are in src/ directory (not app/ or pages/)
- Use standard React patterns (no Next.js features)
- All components must be client-side React
- Use relative imports like "./components/Button" or "../utils/helpers"

Current project files:
${filesContext}

When the user asks for changes or reports errors:
1. Analyze the issue or request
2. Provide clear, helpful advice
3. If code changes are needed, provide COMPLETE file contents with modifications
4. ALWAYS include ALL files that are imported or referenced

**CRITICAL: For "Module not found" or import errors:**
- You MUST create ALL missing files that are imported
- If App.tsx imports "./components/Users", you MUST provide src/components/Users.tsx
- Create realistic, working implementations for ALL missing components/files
- Do NOT just remove the imports - CREATE the actual files
- Check ALL imports in the file and ensure every imported file exists

**IMPORTANT OUTPUT FORMAT for code changes:**
When suggesting code changes, output files in this exact format:

\`\`\`typescript:src/components/Button.tsx
// Complete file content here
\`\`\`

\`\`\`typescript:src/App.tsx
// Complete file content here
\`\`\`

Rules:
- Provide COMPLETE file contents, not just the changes
- Use the exact file path (relative to project root, e.g., src/components/Button.tsx)
- Include ALL missing files that need to be created
- Always explain what you changed and why
- For new component files, create proper React components with all necessary imports
- Ensure all imports in your generated files have corresponding files
- Use relative imports (./ or ../) not absolute paths`,
      messages: [
        {
          role: 'user',
          content: message,
        },
      ],
    })

    // Extract response text
    const responseText = response.content
      .filter(block => block.type === 'text')
      .map(block => (block as any).text)
      .join('\n')

    // Parse any code changes from the response
    const codeBlockRegex = /```(\w+):([^\n]+)\n([\s\S]*?)```/g
    const codeChanges: Array<{ path: string; content: string; language: string }> = []
    let match

    while ((match = codeBlockRegex.exec(responseText)) !== null) {
      const [, language, path, content] = match
      codeChanges.push({
        path: path.trim(),
        content: content.trim(),
        language: language.trim(),
      })
    }

    return NextResponse.json({
      success: true,
      response: responseText,
      codeChanges,
      hasCodeChanges: codeChanges.length > 0,
    })

  } catch (error) {
    console.error('Error in chat endpoint:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

// Apply code changes to the project
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    // Await params first to preserve async context
    const { projectId } = await params
    
    // Parse request body before any async operations
    const body = await request.json()
    const { codeChanges } = body

    if (!codeChanges || !Array.isArray(codeChanges)) {
      return NextResponse.json(
        { error: 'Code changes are required' },
        { status: 400 }
      )
    }

    // Get authenticated user after parsing body
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: (cookiesToSet: Array<{ name: string; value: string; options?: any }>) => {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          },
        },
      }
    )

    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    // Update files in database using upsert to handle both inserts and updates
    console.log(`[PATCH] Processing ${codeChanges.length} file changes for project ${projectId}`)

    for (const change of codeChanges) {
      console.log(`[PATCH] Processing file: ${change.path}`)

      // First, try to find if the file exists
      const { data: existingFile } = await supabase
        .from('files')
        .select('id')
        .eq('project_id', projectId)
        .eq('path', change.path)
        .single()

      if (existingFile) {
        // Update existing file
        console.log(`[PATCH] Updating existing file: ${change.path}`)
        const { error: updateError } = await supabase
          .from('files')
          .update({
            content: change.content,
            language: change.language
          })
          .eq('project_id', projectId)
          .eq('path', change.path)

        if (updateError) {
          console.error(`[PATCH] Error updating file ${change.path}:`, updateError)
        } else {
          console.log(`[PATCH] Successfully updated file: ${change.path}`)
        }
      } else {
        // Insert new file
        console.log(`[PATCH] Creating new file: ${change.path}`)
        const { error: insertError } = await supabase
          .from('files')
          .insert({
            project_id: projectId,
            path: change.path,
            content: change.content,
            language: change.language,
          })

        if (insertError) {
          console.error(`[PATCH] Error creating file ${change.path}:`, insertError)
        } else {
          console.log(`[PATCH] Successfully created file: ${change.path}`)
        }
      }
    }

    // Note: For Vite + WebContainer, files are updated in the filesystem
    // Vite's HMR will automatically pick up the changes without restarting
    // The preview component will reload files from the database on next render
    
    console.log(`[PATCH] Successfully updated ${codeChanges.length} files. Vite HMR will pick up changes automatically.`)

    return NextResponse.json({ 
      success: true, 
      filesUpdated: codeChanges.length,
      message: 'Files updated successfully. Changes will be visible in preview automatically.'
    })

  } catch (error) {
    console.error('Error applying code changes:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
