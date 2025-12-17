import { WebContainer, WebContainerProcess, FileSystemTree } from '@webcontainer/api'

/**
 * WebContainer Lifecycle Manager
 *
 * This module manages the complete lifecycle of a WebContainer instance:
 * - Booting the container
 * - Mounting files
 * - Installing dependencies
 * - Running the dev server
 * - Creating interactive shells
 *
 * Each project gets its own isolated WebContainer instance.
 */

export interface FileMap {
  [path: string]: string
}

export interface WebContainerManager {
  instance: WebContainer
  destroy: () => Promise<void>
}

/**
 * Boot a new WebContainer instance
 * This creates an isolated browser-based Node.js environment
 */
export async function bootWebContainer(): Promise<WebContainer> {
  try {
    const instance = await WebContainer.boot()
    console.log('WebContainer booted successfully')
    return instance
  } catch (error) {
    console.error('Failed to boot WebContainer:', error)
    throw new Error('Failed to initialize WebContainer. Please refresh the page and try again.')
  }
}

/**
 * Convert a simple file map to WebContainer FileSystemTree format
 *
 * Input: { "app/page.tsx": "export default...", "package.json": "{...}" }
 * Output: WebContainer-compatible nested directory structure
 */
export function convertToFileSystemTree(fileMap: FileMap): FileSystemTree {
  const tree: FileSystemTree = {}

  for (const [filePath, content] of Object.entries(fileMap)) {
    const parts = filePath.split('/')
    let current: any = tree

    // Navigate/create directory structure
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i]

      if (!current[part]) {
        current[part] = {
          directory: {}
        }
      }

      current = current[part].directory
    }

    // Add the file
    const fileName = parts[parts.length - 1]
    current[fileName] = {
      file: {
        contents: content
      }
    }
  }

  return tree
}

/**
 * Mount files into the WebContainer filesystem
 * This loads all project files before any operations
 */
export async function mountFiles(
  webcontainer: WebContainer,
  fileMap: FileMap
): Promise<void> {
  try {
    const fileSystemTree = convertToFileSystemTree(fileMap)
    await webcontainer.mount(fileSystemTree)
    console.log('Files mounted successfully:', Object.keys(fileMap).length, 'files')
  } catch (error) {
    console.error('Failed to mount files:', error)
    throw new Error('Failed to load project files into WebContainer')
  }
}

/**
 * Install npm dependencies in the WebContainer
 * Streams output to a callback for terminal display
 * 
 * Uses --legacy-peer-deps flag to handle peer dependency conflicts.
 * This is safe in WebContainer environments where we control the runtime
 * and ensures packages install even if there are minor version mismatches.
 */
export async function installDependencies(
  webcontainer: WebContainer,
  onOutput?: (data: string) => void,
  onError?: (data: string) => void
): Promise<number> {
  try {
    console.log('Starting npm install with --legacy-peer-deps...')

    // Use --legacy-peer-deps to handle peer dependency conflicts
    // This is safe for WebContainer environments where we control the runtime
    const installProcess = await webcontainer.spawn('npm', ['install', '--legacy-peer-deps'], {
      cwd: '/'
    })

    // Stream stdout
    if (onOutput) {
      installProcess.output.pipeTo(
        new WritableStream({
          write(data) {
            // Ensure data is valid before calling callback
            if (data && typeof data === 'string') {
              onOutput(data)
            }
          }
        })
      )
    }

    // Wait for the process to complete
    const exitCode = await installProcess.exit

    if (exitCode !== 0) {
      throw new Error(`npm install failed with exit code ${exitCode}`)
    }

    console.log('npm install completed successfully')
    return exitCode
  } catch (error) {
    console.error('Failed to install dependencies:', error)
    if (onError) {
      onError(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
    throw error
  }
}

/**
 * Run the development server (npm run dev)
 * Returns the preview URL when server is ready
 */
export async function runDevServer(
  webcontainer: WebContainer,
  onOutput?: (data: string) => void,
  onError?: (data: string) => void
): Promise<string> {
  try {
    console.log('Starting dev server...')

    // Start the dev server process
    const devProcess = await webcontainer.spawn('npm', ['run', 'dev'], {
      cwd: '/'
    })

    // Stream stdout
    if (onOutput) {
      devProcess.output.pipeTo(
        new WritableStream({
          write(data) {
            // Ensure data is valid before calling callback
            if (data && typeof data === 'string') {
              onOutput(data)
            }
          }
        })
      )
    }

    // Wait for server-ready event
    return new Promise<string>((resolve, reject) => {
      webcontainer.on('server-ready', (port, url) => {
        console.log(`Dev server ready on port ${port}: ${url}`)
        resolve(url)
      })

      // Set a timeout in case server never starts
      const timeout = setTimeout(() => {
        reject(new Error('Dev server failed to start within 120 seconds'))
      }, 120000)

      // Clear timeout if server starts
      webcontainer.on('server-ready', () => {
        clearTimeout(timeout)
      })
    })
  } catch (error) {
    console.error('Failed to run dev server:', error)
    if (onError) {
      onError(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
    throw error
  }
}

/**
 * Create an interactive shell (bash/jsh) in the WebContainer
 * Returns a process that can be connected to a terminal UI
 */
export async function createShell(
  webcontainer: WebContainer
): Promise<WebContainerProcess> {
  try {
    // Try to spawn jsh (WebContainer's shell)
    const shellProcess = await webcontainer.spawn('jsh', {
      cwd: '/',
      terminal: {
        cols: 80,
        rows: 24
      }
    })

    console.log('Shell created successfully')
    return shellProcess
  } catch (error) {
    console.error('Failed to create shell:', error)
    throw new Error('Failed to create interactive shell')
  }
}

/**
 * Complete WebContainer setup workflow
 * This orchestrates the entire process:
 * 1. Boot WebContainer
 * 2. Mount files
 * 3. Install dependencies
 * 4. Start dev server
 */
export async function setupWebContainer(
  fileMap: FileMap,
  onLog?: (message: string) => void
): Promise<{
  webcontainer: WebContainer
  previewUrl: string
}> {
  const log = (msg: string) => {
    console.log(msg)
    onLog?.(msg)
  }

  try {
    // Step 1: Boot WebContainer
    log('Booting WebContainer...')
    const webcontainer = await bootWebContainer()

    // Step 2: Mount files
    log('Mounting project files...')
    await mountFiles(webcontainer, fileMap)

    // Step 3: Install dependencies
    log('Installing dependencies (this may take 30-60 seconds)...')
    await installDependencies(
      webcontainer,
      (data) => log(data),
      (error) => log(`Error: ${error}`)
    )

    // Step 4: Start dev server
    log('Starting development server...')
    const previewUrl = await runDevServer(
      webcontainer,
      (data) => log(data),
      (error) => log(`Error: ${error}`)
    )

    log(`✓ Preview ready at: ${previewUrl}`)

    return {
      webcontainer,
      previewUrl
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error occurred'
    log(`✗ Setup failed: ${errorMsg}`)
    throw error
  }
}

/**
 * Cleanup and destroy a WebContainer instance
 */
export async function destroyWebContainer(webcontainer: WebContainer): Promise<void> {
  try {
    await webcontainer.teardown()
    console.log('WebContainer destroyed successfully')
  } catch (error) {
    console.error('Error destroying WebContainer:', error)
  }
}
