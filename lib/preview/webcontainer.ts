import { WebContainer, WebContainerProcess, FileSystemTree } from '@webcontainer/api'

/**
 * Preview WebContainer Manager
 * 
 * Handles Vite + React preview environments in WebContainer.
 * This is separate from Next.js deployment - preview uses Vite for WebContainer compatibility.
 */

export interface FileMap {
  [path: string]: string
}

/**
 * Boot a new WebContainer instance for preview
 */
export async function bootPreviewContainer(): Promise<WebContainer> {
  try {
    const instance = await WebContainer.boot()
    console.log('Preview WebContainer booted successfully')
    return instance
  } catch (error) {
    console.error('Failed to boot preview WebContainer:', error)
    throw new Error('Failed to initialize preview WebContainer. Please refresh the page and try again.')
  }
}

/**
 * Convert file map to WebContainer FileSystemTree format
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
 * Mount preview files into WebContainer
 */
export async function mountPreviewFiles(
  webcontainer: WebContainer,
  fileMap: FileMap
): Promise<void> {
  try {
    const fileSystemTree = convertToFileSystemTree(fileMap)
    await webcontainer.mount(fileSystemTree)
    console.log('Preview files mounted successfully:', Object.keys(fileMap).length, 'files')
  } catch (error) {
    console.error('Failed to mount preview files:', error)
    throw new Error('Failed to load preview files into WebContainer')
  }
}

/**
 * Install npm dependencies for preview
 * Uses --legacy-peer-deps to handle peer dependency conflicts
 */
export async function installPreviewDependencies(
  webcontainer: WebContainer,
  onOutput?: (data: string) => void,
  onError?: (data: string) => void
): Promise<number> {
  try {
    console.log('Starting npm install for preview...')

    const installProcess = await webcontainer.spawn('npm', ['install', '--legacy-peer-deps'], {
      cwd: '/'
    })

    // Stream stdout
    if (onOutput) {
      installProcess.output.pipeTo(
        new WritableStream({
          write(data) {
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

    console.log('Preview dependencies installed successfully')
    return exitCode
  } catch (error) {
    console.error('Failed to install preview dependencies:', error)
    if (onError) {
      onError(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
    throw error
  }
}

/**
 * Run Vite dev server for preview
 * Returns the preview URL when server is ready
 */
export async function runViteDev(
  webcontainer: WebContainer,
  onOutput?: (data: string) => void,
  onError?: (data: string) => void
): Promise<string> {
  try {
    console.log('Starting Vite dev server for preview...')

    // Start Vite dev server
    const devProcess = await webcontainer.spawn('npm', ['run', 'dev'], {
      cwd: '/'
    })

    // Stream stdout
    if (onOutput) {
      devProcess.output.pipeTo(
        new WritableStream({
          write(data) {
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
        console.log(`Vite dev server ready on port ${port}: ${url}`)
        resolve(url)
      })

      // Set a timeout in case server never starts
      const timeout = setTimeout(() => {
        reject(new Error('Vite dev server failed to start within 120 seconds'))
      }, 120000)

      // Clear timeout if server starts
      webcontainer.on('server-ready', () => {
        clearTimeout(timeout)
      })
    })
  } catch (error) {
    console.error('Failed to run Vite dev server:', error)
    if (onError) {
      onError(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`)
    }
    throw error
  }
}

/**
 * Create an interactive shell for the preview container
 */
export async function createPreviewShell(
  webcontainer: WebContainer
): Promise<WebContainerProcess> {
  try {
    const shellProcess = await webcontainer.spawn('jsh', {
      cwd: '/',
      terminal: {
        cols: 80,
        rows: 24
      }
    })

    console.log('Preview shell created successfully')
    return shellProcess
  } catch (error) {
    console.error('Failed to create preview shell:', error)
    throw new Error('Failed to create interactive shell')
  }
}

/**
 * Complete preview setup workflow
 * Boots container, mounts files, installs deps, starts Vite dev server
 */
export async function setupPreviewContainer(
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
    log('Booting preview WebContainer...')
    const webcontainer = await bootPreviewContainer()

    // Step 2: Mount files
    log('Mounting preview files...')
    await mountPreviewFiles(webcontainer, fileMap)

    // Step 3: Install dependencies
    log('Installing dependencies (this may take 30-60 seconds)...')
    await installPreviewDependencies(
      webcontainer,
      (data) => log(data),
      (error) => log(`Error: ${error}`)
    )

    // Step 4: Start Vite dev server
    log('Starting Vite dev server...')
    const previewUrl = await runViteDev(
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
    log(`✗ Preview setup failed: ${errorMsg}`)
    throw error
  }
}

/**
 * Cleanup and destroy preview WebContainer instance
 */
export async function destroyPreviewContainer(webcontainer: WebContainer): Promise<void> {
  try {
    await webcontainer.teardown()
    console.log('Preview WebContainer destroyed successfully')
  } catch (error) {
    console.error('Error destroying preview WebContainer:', error)
  }
}


