import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { spawn } from 'child_process'
import * as fs from 'fs/promises'
import * as path from 'path'
import * as os from 'os'

// Store running projects (in production, use Redis or a database)
const runningProjects = new Map<string, { port: number; process: any; tempDir: string }>()
let nextAvailablePort = 3100

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
): Promise<NextResponse> {
  try {
    const { projectId } = await params

    // Check if project is already running
    if (runningProjects.has(projectId)) {
      const { port, tempDir } = runningProjects.get(projectId)!
      return NextResponse.json({
        success: true,
        port,
        url: `http://localhost:${port}`,
        tempDir
      })
    }

    // Get authenticated user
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

    // Create temporary directory for the project
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'launchit-'))
    console.log(`Creating project in: ${tempDir}`)

    // Write all files to temp directory
    for (const file of project.files) {
      const filePath = path.join(tempDir, file.path)
      const fileDir = path.dirname(filePath)

      // Create directory if it doesn't exist
      await fs.mkdir(fileDir, { recursive: true })

      // Write file content
      await fs.writeFile(filePath, file.content, 'utf-8')
    }

    // Generate package.json if it doesn't exist
    const packageJsonPath = path.join(tempDir, 'package.json')
    try {
      await fs.access(packageJsonPath)
    } catch {
      // package.json doesn't exist, create it
      const packageJson = {
        name: project.name.toLowerCase().replace(/\s+/g, '-'),
        version: '0.1.0',
        private: true,
        scripts: {
          dev: 'next dev',
          build: 'next build',
          start: 'next start',
          lint: 'next lint'
        },
        dependencies: {
          'next': '16.0.3',
          'react': '^19.0.0',
          'react-dom': '^19.0.0'
        },
        devDependencies: {
          '@types/node': '^20.11.0',
          '@types/react': '^19.0.0',
          '@types/react-dom': '^19.0.0',
          'autoprefixer': '^10.4.17',
          'postcss': '^8.4.33',
          'tailwindcss': '^3.4.1',
          'typescript': '^5.3.3'
        }
      }
      await fs.writeFile(packageJsonPath, JSON.stringify(packageJson, null, 2))
    }

    // Find an available port
    const findAvailablePort = async (): Promise<number> => {
      const { exec } = await import('child_process')
      const { promisify } = await import('util')
      const execAsync = promisify(exec)

      let port = nextAvailablePort
      let maxAttempts = 20

      while (maxAttempts > 0) {
        try {
          // Check if port is in use
          const { stdout } = await execAsync(`lsof -i :${port}`)
          if (stdout) {
            // Port is in use, try next one
            port++
            maxAttempts--
            continue
          }
        } catch (error) {
          // lsof returns non-zero exit code when port is free
          // This is what we want - port is available
          return port
        }
      }

      throw new Error('Could not find available port')
    }

    const port = await findAvailablePort()
    nextAvailablePort = port + 1

    // Install dependencies and start dev server
    return new Promise((resolve) => {
      console.log(`Installing dependencies in ${tempDir}...`)

      const install = spawn('npm', ['install'], {
        cwd: tempDir,
        stdio: 'pipe'
      })

      let installOutput = ''
      install.stdout?.on('data', (data) => {
        installOutput += data.toString()
        console.log(`[npm install] ${data}`)
      })

      install.stderr?.on('data', (data) => {
        console.error(`[npm install error] ${data}`)
      })

      install.on('close', (code) => {
        if (code !== 0) {
          console.error(`npm install failed with code ${code}`)
          resolve(NextResponse.json(
            { error: 'Failed to install dependencies', details: installOutput },
            { status: 500 }
          ))
          return
        }

        console.log(`Starting dev server on port ${port}...`)

        // Start dev server
        const devServer = spawn('npm', ['run', 'dev', '--', '-p', port.toString()], {
          cwd: tempDir,
          stdio: 'pipe',
          detached: false
        })

        let serverStarted = false

        devServer.stdout?.on('data', (data) => {
          const output = data.toString()
          console.log(`[dev server ${port}] ${output}`)

          // Check if server started successfully
          if (output.includes('Ready in') || output.includes('Local:')) {
            if (!serverStarted) {
              serverStarted = true
              runningProjects.set(projectId, { port, process: devServer, tempDir })

              resolve(NextResponse.json({
                success: true,
                port,
                url: `http://localhost:${port}`,
                tempDir
              }))
            }
          }
        })

        devServer.stderr?.on('data', (data) => {
          console.error(`[dev server error ${port}] ${data}`)
        })

        devServer.on('close', (code) => {
          console.log(`Dev server ${port} exited with code ${code}`)
          runningProjects.delete(projectId)
        })

        // Timeout after 60 seconds if server doesn't start
        setTimeout(() => {
          if (!serverStarted) {
            devServer.kill()
            resolve(NextResponse.json(
              { error: 'Server failed to start within 60 seconds' },
              { status: 500 }
            ))
          }
        }, 60000)
      })
    })

  } catch (error) {
    console.error('Error running project:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

// Stop a running project
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const { projectId } = await params

    if (!runningProjects.has(projectId)) {
      return NextResponse.json(
        { error: 'Project is not running' },
        { status: 404 }
      )
    }

    const { process: devServer } = runningProjects.get(projectId)!
    devServer.kill()
    runningProjects.delete(projectId)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error stopping project:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Get status of a running project
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  const { projectId } = await params

  if (!runningProjects.has(projectId)) {
    return NextResponse.json({ running: false })
  }

  const { port, tempDir } = runningProjects.get(projectId)!
  return NextResponse.json({
    running: true,
    port,
    url: `http://localhost:${port}`,
    tempDir
  })
}
