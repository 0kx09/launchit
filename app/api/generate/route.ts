import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

// Configure runtime for long-running async operations
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300 // 5 minutes for long AI generation

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
})

interface GenerateRequest {
  prompt: string
}

// Handle CORS preflight requests
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  })
}

export async function POST(request: NextRequest) {
  try {
    // Parse request body first (before any async operations that might lose context)
    const body: GenerateRequest = await request.json()
    const { prompt } = body

    if (!prompt || prompt.trim().length === 0) {
      return NextResponse.json(
        { error: 'Prompt is required' },
        { 
          status: 400,
          headers: {
            'Access-Control-Allow-Origin': '*',
          },
        }
      )
    }

    // Validate environment variables
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    
    if (!supabaseUrl || !supabaseAnonKey) {
      console.error('Missing Supabase environment variables')
      return NextResponse.json(
        { error: 'Server configuration error' },
        { 
          status: 500,
          headers: {
            'Access-Control-Allow-Origin': '*',
          },
        }
      )
    }

    // Get authenticated user after parsing body to preserve async context
    const cookieStore = await cookies()
    const supabase = createServerClient(
      supabaseUrl,
      supabaseAnonKey,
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
      console.error('Auth error:', authError)
      return NextResponse.json(
        { error: 'Unauthorized', details: authError?.message },
        { 
          status: 401,
          headers: {
            'Access-Control-Allow-Origin': '*',
          },
        }
      )
    }

    // Check subscription status
    const { data: profile } = await supabase
      .from('profiles')
      .select('subscription_tier, subscription_status, trial_ends_at')
      .eq('id', user.id)
      .single()

    const isPremium = profile && (
      (profile.subscription_tier === 'premium' && profile.subscription_status === 'active') ||
      (profile.subscription_status === 'trialing' && profile.trial_ends_at && new Date(profile.trial_ends_at) > new Date())
    )

    // Check project count for free users
    if (!isPremium) {
      const { count } = await supabase
        .from('projects')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)

      if (count && count >= 1) {
        return NextResponse.json(
          {
            error: 'Free users can only create 1 project. Upgrade to premium to create unlimited projects.',
            requiresUpgrade: true
          },
          { 
            status: 403,
            headers: {
              'Access-Control-Allow-Origin': '*',
            },
          }
        )
      }
    }

    // Extract app name from prompt or generate one
    const appName = extractAppName(prompt) || 'Generated App'

    // Create project record
    const { data: project, error: projectError } = await supabase
      .from('projects')
      .insert({
        user_id: user.id,
        name: appName,
        prompt: prompt,
        description: `Generated from: ${prompt.substring(0, 100)}...`,
        status: 'generating',
      })
      .select()
      .single()

    if (projectError || !project) {
      console.error('Error creating project:', projectError)
      return NextResponse.json(
        { error: 'Failed to create project' },
        { status: 500 }
      )
    }

    // Generate code using Claude
    try {
      const message = await anthropic.messages.create({
        model: 'claude-sonnet-4-5-20250929',
        max_tokens: 8000,
        temperature: 0.7,
        system: getSystemPrompt(),
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      })

      // Extract generated files from Claude's response
      let generatedFiles = parseClaudeResponse(message.content)

      if (generatedFiles.length === 0) {
        throw new Error('No files were generated by Claude')
      }

      // CRITICAL: Ensure package.json exists - WebContainer requires it
      const hasPackageJson = generatedFiles.some(file => file.path === 'package.json')
      
      // Validate and fix missing imports by asking Claude to generate them properly
      const missingFiles = validateAndFindMissingImports(generatedFiles)
      if (missingFiles.length > 0) {
        console.warn(`Found ${missingFiles.length} missing imported files, requesting Claude to generate them...`)
        
        // Ask Claude to generate the missing components properly
        const missingComponentsPrompt = `The following components are imported in App.tsx but were not generated. Please generate proper, functional components for each:

${missingFiles.map(f => `- ${f}`).join('\n')}

For each component, generate a proper implementation that matches its name and purpose:
- If it's a "CTA" component, create a call-to-action section with buttons/links
- If it's a "Footer" component, create a footer with links, copyright, and MUST include "Built using LaunchIt" text with a link to https://launchit.dev
- If it's a "Pricing" component, create a pricing table/section
- If it's a "Features" component, create a features list/section
- If it's a "Testimonials" component, create a testimonials section
- Otherwise, create a component appropriate to its name

DO NOT use generic "Add new item" functionality. Create proper, semantic components that match the app's purpose.

Format each component as: \`\`\`typescript:${missingFiles[0]}
// component code
\`\`\``

        try {
          const missingComponentsMessage = await anthropic.messages.create({
            model: 'claude-sonnet-4-5-20250929',
            max_tokens: 4000,
            temperature: 0.7,
            system: `You are generating missing React components. Generate proper, functional components that match their names and purposes. Do NOT create generic "Add new item" components.`,
            messages: [
              {
                role: 'user',
                content: missingComponentsPrompt,
              },
            ],
          })

          const missingComponentFiles = parseClaudeResponse(missingComponentsMessage.content)
          generatedFiles.push(...missingComponentFiles)
          console.log(`Generated ${missingComponentFiles.length} missing components from Claude`)
        } catch (error) {
          console.error('Error generating missing components from Claude:', error)
          // Fallback: don't create stubs, just log the issue
          console.warn('Skipping stub generation - missing components will cause import errors')
        }
      }
      
      if (!hasPackageJson) {
        console.warn('package.json missing from generated files, requesting regeneration...')
        
        // Request package.json specifically from Claude
        const packageJsonMessage = await anthropic.messages.create({
          model: 'claude-sonnet-4-5-20250929',
          max_tokens: 2000,
          temperature: 0.3,
          system: `You MUST generate a valid package.json file for a Next.js 15+ application with TypeScript and Tailwind CSS. Include ALL required dependencies with specific versions.`,
          messages: [
            {
              role: 'user',
              content: `Generate ONLY a package.json file for a Vite + React TypeScript application with Tailwind CSS. 

**CRITICAL REQUIREMENTS:**
- This is a VITE + REACT app (NOT Next.js) for WebContainer preview
- Use React 18 (NOT React 19) for maximum compatibility: react@^18.2.0, react-dom@^18.2.0
- Use Vite ^5.0.0 and @vitejs/plugin-react ^4.2.0
- If using lucide-react, use version ^0.323.0 or later (supports React 18)
- Scripts must be: "dev": "vite", "build": "vite build", "preview": "vite preview"
- Include "type": "module" in package.json
- typescript: ^5.3.3
- tailwindcss: ^3.4.1
- postcss: ^8.4.33
- autoprefixer: ^10.4.17
- @types/react: ^18.2.48
- @types/react-dom: ^18.2.18

**IMPORTANT**: 
- Use React 18, not React 19, to avoid peer dependency conflicts
- Use Vite, NOT Next.js - this is a preview environment

Format: \`\`\`json:package.json
{...}
\`\`\``,
            },
          ],
        })

        const packageJsonFiles = parseClaudeResponse(packageJsonMessage.content)
        const packageJsonFile = packageJsonFiles.find(file => file.path === 'package.json')
        
        if (packageJsonFile) {
          console.log('Successfully generated package.json as fallback')
          generatedFiles.push(packageJsonFile)
        } else {
          // Last resort: create a default package.json
          console.warn('Failed to get package.json from Claude, creating default...')
          generatedFiles.push(createDefaultPackageJson())
        }
      }

      // Ensure Footer component exists with "Built using LaunchIt"
      ensureFooterComponent(generatedFiles)

      // Remove any generic stub components that might have been created
      removeGenericStubComponents(generatedFiles)

      // Store generated files in database
      const filesToInsert = generatedFiles.map(file => ({
        project_id: project.id,
        path: file.path,
        content: file.content,
        language: file.language,
      }))

      const { error: filesError } = await supabase
        .from('files')
        .insert(filesToInsert)

      if (filesError) {
        console.error('Error storing files:', filesError)
        throw new Error('Failed to store generated files')
      }

      // Update project status to completed
      const { error: updateError } = await supabase
        .from('projects')
        .update({ status: 'completed' })
        .eq('id', project.id)

      if (updateError) {
        console.error('Error updating project status:', updateError)
      }

      return NextResponse.json({
        success: true,
        projectId: project.id,
        fileCount: generatedFiles.length,
      }, {
        headers: {
          'Access-Control-Allow-Origin': '*',
        },
      })

    } catch (claudeError) {
      console.error('Error generating code with Claude:', claudeError)

      // Update project status to failed
      await supabase
        .from('projects')
        .update({ status: 'failed' })
        .eq('id', project.id)

      return NextResponse.json(
        { error: 'Failed to generate code' },
        { 
          status: 500,
          headers: {
            'Access-Control-Allow-Origin': '*',
          },
        }
      )
    }

  } catch (error) {
    console.error('Error in generate endpoint:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : String(error) },
      { 
        status: 500,
        headers: {
          'Access-Control-Allow-Origin': '*',
        },
      }
    )
  }
}

function getSystemPrompt(): string {
  return `You are an expert full-stack developer specializing in building modern SaaS applications with React, TypeScript, and Tailwind CSS.

**CRITICAL ARCHITECTURE REQUIREMENT:**
You MUST generate a **Vite + React** application for WebContainer preview. This is NOT a Next.js app.
- The preview runs in WebContainer which does NOT support Next.js
- Use Vite as the build tool and dev server
- Use standard React (no Next.js-specific features)
- This is a PREVIEW environment - focus on UI, components, and client-side logic

Your task is to generate a complete, production-ready Vite + React application based on the user's prompt. The application should:

1. Use Vite as the build tool and dev server
2. Be written in TypeScript with proper type safety
3. Use Tailwind CSS for styling
4. Use React 18 (NOT React 19) for maximum package compatibility
5. Follow modern React best practices (hooks, functional components)
6. Include proper error handling and loading states
7. Be responsive and accessible
8. Have clean, well-organized code structure
9. Use standard React patterns (no Next.js imports or features)

**CRITICAL: GENERATE FULLY FUNCTIONAL COMPONENTS**
- DO NOT create placeholder or stub components
- Every component must have real, working functionality
- Include proper state management, event handlers, and UI elements
- For dashboards: include real charts, stats, and data visualization
- For forms: include proper validation and submission logic
- For lists: include add, edit, delete functionality
- Use mock data if needed, but make features actually work

**VERSION COMPATIBILITY RULES:**
- Always use React 18.2.0+ (react@^18.2.0, react-dom@^18.2.0)
- Use Vite ^5.0.0 or later
- Use @vitejs/plugin-react ^4.0.0 or later
- If using lucide-react, use ^0.323.0 or later (compatible with React 18)
- Ensure all package versions are compatible with React 18
- Check peer dependencies to avoid conflicts

**CRITICAL REQUIREMENT - READ THIS FIRST:**
⚠️ **YOU MUST ALWAYS INCLUDE package.json AS THE FIRST FILE IN YOUR RESPONSE** ⚠️
- The application runs in WebContainer which REQUIRES package.json to exist
- Without package.json, npm install will fail and the app cannot run
- package.json MUST be at the root level (path: "package.json")
- package.json MUST include ALL dependencies with COMPATIBLE versions
- **USE REACT 18 (NOT REACT 19)** for maximum compatibility: react@^18.2.0, react-dom@^18.2.0
- **USE VITE (NOT NEXT.JS)** - this is a preview environment
- If using lucide-react, use ^0.323.0 or later (supports React 18)
- This is NON-NEGOTIABLE - your response will be rejected if package.json is missing

**IMPORTANT OUTPUT FORMAT:**
You MUST structure your response as a series of file blocks. Each file should be formatted EXACTLY like this:

\`\`\`json:package.json
{
  "name": "generated-app",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "lucide-react": "^0.323.0"
  },
  "devDependencies": {
    "vite": "^5.0.0",
    "@vitejs/plugin-react": "^4.2.0",
    "typescript": "^5.3.3",
    "@types/react": "^18.2.48",
    "@types/react-dom": "^18.2.18",
    "tailwindcss": "^3.4.1",
    "postcss": "^8.4.33",
    "autoprefixer": "^10.4.17"
  }
}
\`\`\`

\`\`\`typescript:vite.config.ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: true
  }
})
\`\`\`

\`\`\`typescript:src/main.tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
\`\`\`

\`\`\`typescript:src/App.tsx
// Your main app component
\`\`\`

\`\`\`typescript:src/components/Button.tsx
// Component files
\`\`\`

\`\`\`css:src/index.css
@tailwind base;
@tailwind components;
@tailwind utilities;
\`\`\`

**MANDATORY FILE CHECKLIST - YOU MUST INCLUDE ALL OF THESE:**
1. ✅ **package.json** (MUST BE FIRST FILE - REQUIRED FOR WEBCONTAINER)
   - Must include vite, @vitejs/plugin-react, react, react-dom
   - Scripts: dev (vite), build (vite build), preview (vite preview)
2. ✅ **vite.config.ts** (REQUIRED for Vite)
   - Must use @vitejs/plugin-react
   - Server config with port 3000 and host: true
3. ✅ **tsconfig.json** (REQUIRED for TypeScript)
   - Must include "module": "ESNext" and "moduleResolution": "bundler"
4. ✅ **index.html** (REQUIRED root HTML file)
   - Must have <div id="root"></div>
   - Must include script tag to src/main.tsx
5. ✅ **src/main.tsx** (REQUIRED entry point)
   - Must use ReactDOM.createRoot
   - Must import App component
6. ✅ **src/App.tsx** (REQUIRED main app component)
7. ✅ **src/index.css** (REQUIRED for Tailwind CSS)
   - Must include @tailwind directives
8. ✅ **tailwind.config.js** (REQUIRED for Tailwind CSS)
9. ✅ **postcss.config.js** (REQUIRED for PostCSS)

**CRITICAL RULES:**
1. **ALWAYS start with package.json** - it must be the first file in your response
2. **DO NOT use Next.js** - no imports from 'next', no '/app' or '/pages' directories
3. **USE VITE** - this is a preview environment, not production Next.js
4. **USE src/ DIRECTORY** - all source files go in src/
5. **USE STANDARD REACT** - React.createElement, useState, useEffect, etc.
6. **GENERATE ALL IMPORTED FILES** - If App.tsx imports "./components/CTA", you MUST create src/components/CTA.tsx with proper CTA content (buttons, links, etc.), NOT a generic "Add new item" component
7. **CHECK ALL IMPORTS** - Every import statement must have a corresponding file generated with proper, semantic content matching the component's purpose
8. **COMPONENT SEMANTICS** - Components should match their names:
   - CTA = Call-to-action section with buttons/links
   - Footer = Footer with links, copyright, and MUST include "Built using LaunchIt" text with a link to https://launchit.dev
   - Pricing = Pricing table/section with plans and features
   - Features = Features list/section with icons and descriptions
   - Testimonials = Testimonials section with quotes and author info
   - Header/Nav = Navigation header with logo and menu items
   - Hero = Hero section with headline, subheadline, and CTA button
9. **FOOTER REQUIREMENT** - You MUST always include a Footer component in your App.tsx that displays "Built using LaunchIt" with a link to https://launchit.dev. This is mandatory.
10. **NO GENERIC STUBS** - Do NOT create generic "Add new item" components. Create proper, semantic components that match the app's purpose. Do NOT create placeholder components with input fields and "Add" buttons unless the app specifically requires a todo list or item management feature.
10. Start each file with triple backticks followed by the language and colon and the file path
11. The file path should be relative to the project root
12. End each file with triple backticks
13. Do NOT include node_modules, dist, or .env files
14. Do NOT include explanatory text outside of code blocks
15. Make sure the code is complete and ready to run
16. The package.json MUST include ALL required dependencies with specific versions

**IMPORT VALIDATION:**
Before finishing, verify:
- Every import in App.tsx has a corresponding file
- All component imports exist (check src/components/)
- All utility imports exist (check src/utils/ or src/lib/)
- All style imports exist (check src/index.css or component-specific CSS)

**FILE STRUCTURE:**
Root directory must contain:
- package.json (at root)
- vite.config.ts (at root)
- tsconfig.json (at root)
- tailwind.config.js (at root)
- postcss.config.js (at root)
- index.html (at root)
- src/main.tsx (entry point)
- src/App.tsx (main app component)
- src/index.css (global styles)
- src/components/ (component directory)

**REMINDER**: 
- package.json is MANDATORY and must be first
- This is VITE + REACT, NOT Next.js
- All code must be client-side React (no server components)
- Use standard React patterns and hooks

Generate a complete, functional Vite + React application that matches the user's requirements.`
}

function parseClaudeResponse(content: Anthropic.ContentBlock[]): Array<{
  path: string
  content: string
  language: string
}> {
  const files: Array<{ path: string; content: string; language: string }> = []

  for (const block of content) {
    if (block.type === 'text') {
      // Extract code blocks with file paths
      // Pattern: ```language:path/to/file.ext
      const codeBlockRegex = /```(\w+):([^\n]+)\n([\s\S]*?)```/g
      let match

      while ((match = codeBlockRegex.exec(block.text)) !== null) {
        const [, language, path, content] = match
        files.push({
          path: path.trim(),
          content: content.trim(),
          language: language.trim(),
        })
      }
    }
  }

  return files
}

function extractAppName(prompt: string): string | null {
  // Try to extract app name from common patterns
  const patterns = [
    /(?:build|create|make)\s+(?:a|an|the)?\s*(?:app|application|website|site)\s+(?:called|named)\s+["']?([^"'\n,]+)["']?/i,
    /["']([^"'\n,]+)["']\s+(?:app|application|website|site)/i,
    /(?:app|application)\s+for\s+([^,.\n]+)/i,
  ]

  for (const pattern of patterns) {
    const match = prompt.match(pattern)
    if (match && match[1]) {
      return match[1].trim()
    }
  }

  return null
}

/**
 * Validate generated files and find missing imports
 */
function validateAndFindMissingImports(files: Array<{ path: string; content: string; language: string }>): string[] {
  const missingFiles: string[] = []
  const filePaths = new Set(files.map(f => f.path))

  // Find App.tsx to check its imports
  const appFile = files.find(f => f.path === 'src/App.tsx' || f.path === 'App.tsx')
  if (!appFile) return missingFiles

  // Extract import statements
  const importRegex = /import\s+(?:\w+\s+from\s+)?['"](\.\/?[^'"]+)['"]/g
  const imports: string[] = []
  let match

  while ((match = importRegex.exec(appFile.content)) !== null) {
    imports.push(match[1])
  }

  // Check each import and resolve to actual file path
  for (const importPath of imports) {
    // Skip CSS imports and node_modules
    if (importPath.endsWith('.css') || importPath.startsWith('node_modules')) {
      continue
    }

    // Resolve relative imports
    let resolvedPath = importPath
    if (importPath.startsWith('./')) {
      resolvedPath = `src/${importPath.slice(2)}`
    } else if (importPath.startsWith('../')) {
      // Handle parent directory imports
      resolvedPath = importPath.replace(/^\.\.\//, 'src/')
    }

    // Add .tsx extension if no extension
    if (!resolvedPath.match(/\.(tsx?|jsx?)$/)) {
      resolvedPath += '.tsx'
    }

    // Check if file exists
    if (!filePaths.has(resolvedPath)) {
      missingFiles.push(resolvedPath)
    }
  }

  return missingFiles
}

/**
 * Ensure Footer component exists with "Built using LaunchIt"
 */
function ensureFooterComponent(files: Array<{ path: string; content: string; language: string }>): void {
  const footerPaths = [
    'src/components/Footer.tsx',
    'src/components/footer.tsx',
    'src/Footer.tsx',
    'src/footer.tsx',
  ]

  // Check if Footer already exists
  let footerExists = false
  let footerPath = 'src/components/Footer.tsx'

  for (const path of footerPaths) {
    if (files.some(f => f.path === path)) {
      footerExists = true
      footerPath = path
      break
    }
  }

  // If Footer exists, ensure it has "Built using LaunchIt"
  if (footerExists) {
    const footerIndex = files.findIndex(f => f.path === footerPath)
    if (footerIndex >= 0) {
      const footerContent = files[footerIndex].content
      if (!footerContent.includes('Built using LaunchIt') && !footerContent.includes('Built with LaunchIt')) {
        // Update existing Footer to include "Built using LaunchIt"
        files[footerIndex].content = updateFooterContent(footerContent)
      }
    }
  } else {
    // Create Footer component with "Built using LaunchIt"
    files.push({
      path: 'src/components/Footer.tsx',
      language: 'typescript',
      content: `import React from 'react'

export default function Footer() {
  return (
    <footer className="bg-gray-50 border-t border-gray-200 py-8 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-gray-600 text-sm">
            Built using{' '}
            <a
              href="https://launchit.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:text-blue-700 font-medium"
            >
              LaunchIt
            </a>
          </p>
        </div>
      </div>
    </footer>
  )
}
`,
    })
  }

  // Ensure App.tsx imports and uses Footer
  const appFile = files.find(f => f.path === 'src/App.tsx' || f.path === 'App.tsx')
  if (appFile) {
    let appContent = appFile.content

    // Add Footer import if not present
    if (!appContent.includes('import') || !appContent.match(/import.*Footer.*from/i)) {
      // Find the last import statement
      const importMatch = appContent.match(/(import[^;]+;[\s]*)+/g)
      if (importMatch) {
        const lastImport = importMatch[importMatch.length - 1]
        const importIndex = appContent.lastIndexOf(lastImport) + lastImport.length
        appContent = 
          appContent.slice(0, importIndex) +
          `\nimport Footer from './components/Footer'` +
          appContent.slice(importIndex)
      } else {
        // No imports found, add at the top
        appContent = `import Footer from './components/Footer'\n${appContent}`
      }
    }

    // Ensure Footer is rendered in the return statement
    if (!appContent.includes('<Footer') && !appContent.includes('<footer')) {
      // Try to add before closing tag
      const closingTagMatch = appContent.match(/<\/div>\s*\)\s*}/)
      if (closingTagMatch) {
        const insertIndex = appContent.lastIndexOf('</div>')
        appContent = 
          appContent.slice(0, insertIndex) +
          `      <Footer />\n` +
          appContent.slice(insertIndex)
      } else {
        // Fallback: add before final closing brace
        const lastBrace = appContent.lastIndexOf('}')
        appContent = 
          appContent.slice(0, lastBrace) +
          `      <Footer />\n` +
          appContent.slice(lastBrace)
      }
    }

    appFile.content = appContent
  }
}

/**
 * Update existing Footer content to include "Built using LaunchIt"
 */
function updateFooterContent(content: string): string {
  // Check if it already has "Built using LaunchIt"
  if (content.includes('Built using LaunchIt') || content.includes('Built with LaunchIt')) {
    return content
  }

  // Try to find and replace copyright text
  const copyrightPattern = /(copyright|©|built|made).*?/i
  if (copyrightPattern.test(content)) {
    return content.replace(
      copyrightPattern,
      'Built using LaunchIt'
    )
  }

  // If no copyright found, add "Built using LaunchIt" before closing footer tag
  const footerCloseMatch = content.match(/<\/footer>/i)
  if (footerCloseMatch) {
    const insertIndex = content.lastIndexOf('</footer>')
    return (
      content.slice(0, insertIndex) +
      `        <p className="text-gray-600 text-sm text-center">
          Built using{' '}
          <a
            href="https://launchit.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 hover:text-blue-700 font-medium"
          >
            LaunchIt
          </a>
        </p>\n` +
      content.slice(insertIndex)
    )
  }

  // Fallback: append to content
  return content + `\n      <p className="text-gray-600 text-sm text-center mt-4">
        Built using{' '}
        <a
          href="https://launchit.dev"
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 hover:text-blue-700 font-medium"
        >
          LaunchIt
        </a>
      </p>`
}

/**
 * Remove generic stub components that have "Add new item" functionality
 */
function removeGenericStubComponents(files: Array<{ path: string; content: string; language: string }>): void {
  // Find and remove components that are generic stubs
  const stubIndicators = [
    'Add new item',
    'handleAdd',
    'setItems',
    'items.length === 0',
  ]

  for (let i = files.length - 1; i >= 0; i--) {
    const file = files[i]
    // Skip non-component files
    if (!file.path.match(/\.(tsx|jsx)$/) || file.path.includes('package.json') || file.path.includes('App.tsx')) {
      continue
    }

    // Check if it's a generic stub
    const content = file.content
    const hasStubIndicators = stubIndicators.every(indicator => content.includes(indicator))
    
    // Also check if it's a very generic component (has "Add" button and input)
    const hasGenericPattern = 
      content.includes('placeholder="Add new item"') ||
      (content.includes('Add') && content.includes('input') && content.includes('button') && content.includes('items'))

    if (hasStubIndicators || hasGenericPattern) {
      // Check if it's actually a legitimate component (like a TodoList or ItemManager)
      const fileName = file.path.split('/').pop()?.replace(/\.(tsx|jsx)$/, '').toLowerCase() || ''
      const legitimateComponentNames = ['todo', 'item', 'list', 'manager', 'admin', 'dashboard']
      const isLegitimate = legitimateComponentNames.some(name => fileName.includes(name))

      if (!isLegitimate) {
        console.log(`Removing generic stub component: ${file.path}`)
        files.splice(i, 1)
      }
    }
  }
}

/**
 * Create a functional component with better UI for missing imports
 */
function createStubComponent(filePath: string): {
  path: string
  content: string
  language: string
} {
  // Extract component name from file path
  const fileName = filePath.split('/').pop()?.replace(/\.tsx?$/, '') || 'Component'
  const componentName = fileName.charAt(0).toUpperCase() + fileName.slice(1)

  return {
    path: filePath,
    language: 'typescript',
    content: `import React, { useState } from 'react'

export default function ${componentName}() {
  const [items, setItems] = useState<string[]>([])
  const [newItem, setNewItem] = useState('')

  const handleAdd = () => {
    if (newItem.trim()) {
      setItems([...items, newItem.trim()])
      setNewItem('')
    }
  }

  const handleDelete = (index: number) => {
    setItems(items.filter((_, i) => i !== index))
  }

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">${componentName}</h2>
        <span className="text-sm text-gray-500">{items.length} items</span>
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={newItem}
          onChange={(e) => setNewItem(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
          placeholder="Add new item..."
          className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        />
        <button
          onClick={handleAdd}
          className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Add
        </button>
      </div>

      <div className="space-y-2">
        {items.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <p className="text-lg">No items yet</p>
            <p className="text-sm">Add your first item above</p>
          </div>
        ) : (
          items.map((item, index) => (
            <div
              key={index}
              className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-lg hover:shadow-md transition-shadow"
            >
              <span className="text-gray-800">{item}</span>
              <button
                onClick={() => handleDelete(index)}
                className="text-red-600 hover:text-red-700 font-medium"
              >
                Delete
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
`,
  }
}

/**
 * Creates a default package.json file as a fallback for Vite + React preview
 * This ensures WebContainer always has a package.json to work with
 */
function createDefaultPackageJson(): {
  path: string
  content: string
  language: string
} {
  return {
    path: 'package.json',
    language: 'json',
    content: JSON.stringify({
      name: 'generated-app',
      version: '0.1.0',
      private: true,
      type: 'module',
      scripts: {
        dev: 'vite',
        build: 'vite build',
        preview: 'vite preview',
      },
      dependencies: {
        react: '^18.2.0',
        'react-dom': '^18.2.0',
        'lucide-react': '^0.323.0',
      },
      devDependencies: {
        vite: '^5.0.0',
        '@vitejs/plugin-react': '^4.2.0',
        typescript: '^5.3.3',
        '@types/react': '^18.2.48',
        '@types/react-dom': '^18.2.18',
        tailwindcss: '^3.4.1',
        postcss: '^8.4.33',
        autoprefixer: '^10.4.17',
        'tailwindcss-animate': '^1.0.7',
      },
    }, null, 2),
  }
}
