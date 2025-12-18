"use client"

import { useEffect, useState, useCallback, useRef } from 'react'
import { WebContainer, WebContainerProcess } from '@webcontainer/api'
import Terminal from './Terminal'
import {
  bootPreviewContainer,
  mountPreviewFiles,
  installPreviewDependencies,
  runViteDev,
  createPreviewShell,
  destroyPreviewContainer,
  FileMap
} from '@/lib/preview/webcontainer'
import { AlertCircle, ChevronDown } from 'lucide-react'
import { Button } from './ui/button'

interface WorkspacePreviewProps {
  /**
   * Map of file paths to contents
   * Example: { "app/page.tsx": "...", "package.json": "..." }
   */
  files: FileMap

  /**
   * Project ID for tracking
   */
  projectId: string

  /**
   * Whether to auto-start the preview
   */
  autoStart?: boolean

  /**
   * Callback to receive preview URL when ready
   */
  onPreviewUrlReady?: (url: string | null) => void

  /**
   * Whether to hide internal controls (for IDE-style layout)
   */
  hideControls?: boolean

  /**
   * Whether terminal drawer is open
   */
  terminalOpen?: boolean

  /**
   * Callback when terminal toggle is clicked
   */
  onTerminalToggle?: () => void
}

type PreviewState =
  | 'idle'
  | 'booting'
  | 'mounting'
  | 'installing'
  | 'starting-server'
  | 'ready'
  | 'error'

/**
 * WorkspacePreview Component
 *
 * Orchestrates the complete preview WebContainer lifecycle:
 * 1. Boots preview WebContainer instance (Vite + React)
 * 2. Mounts preview files
 * 3. Installs npm dependencies
 * 4. Starts Vite dev server
 * 5. Provides interactive terminal
 * 6. Shows live preview in iframe
 *
 * NOTE: Preview uses Vite + React (NOT Next.js) for WebContainer compatibility.
 * The deploy output will be converted to Next.js separately.
 *
 * Each project gets its own isolated WebContainer.
 */
export default function WorkspacePreview({
  files,
  projectId,
  autoStart = true,
  onPreviewUrlReady,
  hideControls = false,
  terminalOpen = false,
  onTerminalToggle
}: WorkspacePreviewProps) {
  // WebContainer state
  const [webcontainer, setWebcontainer] = useState<WebContainer | null>(null)
  const [shellProcess, setShellProcess] = useState<WebContainerProcess | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  // UI state
  const [state, setState] = useState<PreviewState>('idle')
  const [error, setError] = useState<string | null>(null)

  // Terminal output writer - using ref for immediate availability
  const writeToTerminalRef = useRef<((data: string) => void) | null>(null)

  // Track if setup has been initiated
  const setupInitiated = useRef(false)

  // Track files that have been written to WebContainer to avoid re-writing
  const writtenFilesRef = useRef<Set<string>>(new Set())

  /**
   * Callback for when Terminal component provides write function
   */
  const handleTerminalWrite = useCallback((writeFn: (data: string) => void) => {
    console.log('handleTerminalWrite called, setting ref')
    writeToTerminalRef.current = writeFn
  }, [])

  /**
   * Write a message to the terminal
   */
  const log = useCallback(
    (message: string, type: 'info' | 'success' | 'error' = 'info') => {
      if (!writeToTerminalRef.current) return

      // Validate message
      if (!message || typeof message !== 'string') {
        console.warn('log() called with invalid message:', message)
        return
      }

      const prefix = type === 'success' ? '\x1b[1;32m' : type === 'error' ? '\x1b[1;31m' : '\x1b[1;34m'
      const suffix = '\x1b[0m'

      writeToTerminalRef.current(`${prefix}${message}${suffix}\r\n`)
    },
    []
  )

  /**
   * Main setup function - orchestrates the entire preview WebContainer lifecycle
   * Uses Vite + React for preview (not Next.js)
   */
  const setupWebContainerInstance = async () => {
    if (setupInitiated.current) return
    setupInitiated.current = true

    try {
      // Step 1: Boot Preview WebContainer
      setState('booting')
      log('Booting preview WebContainer...', 'info')

      const wcInstance = await bootPreviewContainer()
      setWebcontainer(wcInstance)

      log('✓ Preview WebContainer booted successfully', 'success')

      // Step 2: Mount preview files
      setState('mounting')
      log(`Mounting ${Object.keys(files).length} preview files...`, 'info')
      log(`Files to mount: ${Object.keys(files).join(', ')}`, 'info')

      await mountPreviewFiles(wcInstance, files)

      log('✓ Preview files mounted successfully', 'success')

      // Debug: Check what files exist in the filesystem
      try {
        const rootFiles = await wcInstance.fs.readdir('/')
        log(`Files in /: ${rootFiles.join(', ')}`, 'info')

        // Check if package.json exists
        const hasPackageJson = rootFiles.includes('package.json')
        log(`package.json exists in /: ${hasPackageJson}`, 'info')
      } catch (err) {
        log(`Could not list root directory: ${err}`, 'error')
      }

      // Step 3: Install dependencies
      setState('installing')
      log('Installing dependencies (this may take 30-60 seconds)...', 'info')
      log('Running: npm install --legacy-peer-deps', 'info')

      await installPreviewDependencies(
        wcInstance,
        (data) => {
          // Stream npm install output to terminal
          writeToTerminalRef.current?.(data)
        },
        (errorData) => {
          log(errorData, 'error')
        }
      )

      log('✓ Dependencies installed successfully', 'success')

      // Step 4: Start Vite dev server
      setState('starting-server')
      log('Starting Vite dev server...', 'info')
      log('Running: npm run dev', 'info')

      const url = await runViteDev(
        wcInstance,
        (data) => {
          // Stream Vite dev server output to terminal
          writeToTerminalRef.current?.(data)
        },
        (errorData) => {
          log(errorData, 'error')
        }
      )

      setPreviewUrl(url)
      onPreviewUrlReady?.(url)
      log(`✓ Vite dev server started at: ${url}`, 'success')
      log('', 'info')
      log('Preview is now ready! Switch to the Preview tab to see your app.', 'success')

      // Step 5: Create interactive shell
      try {
        const shell = await createPreviewShell(wcInstance)
        setShellProcess(shell)
        log('✓ Interactive shell ready. You can now run commands.', 'success')
      } catch (shellError) {
        log('Note: Interactive shell could not be created', 'info')
      }

      setState('ready')
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred'
      setError(errorMessage)
      setState('error')
      log(`✗ Error: ${errorMessage}`, 'error')
    }
  }

  // Auto-start setup when component mounts
  useEffect(() => {
    console.log('WebContainer auto-start effect:', {
      autoStart,
      setupInitiated: setupInitiated.current
    })

    if (autoStart && !setupInitiated.current) {
      console.log('Starting WebContainer setup...')
      setupWebContainerInstance()
    }
  }, [autoStart])

  // Watch for file changes and update WebContainer filesystem
  // This allows Vite HMR to pick up changes without restarting
  useEffect(() => {
    if (!webcontainer || state !== 'ready') return

    const updateFiles = async () => {
      try {
        const filesToUpdate: Array<{ path: string; content: string }> = []
        
        // Check which files need to be updated (new or changed)
        for (const [path, content] of Object.entries(files)) {
          // Create a hash of the file content to detect changes
          const contentHash = `${path}:${content.length}:${content.substring(0, 50)}`
          
          if (!writtenFilesRef.current.has(contentHash)) {
            filesToUpdate.push({ path, content })
            // Remove old hash for this path if it exists
            const oldHashes = Array.from(writtenFilesRef.current).filter(h => h.startsWith(`${path}:`))
            oldHashes.forEach(h => writtenFilesRef.current.delete(h))
            // Add new hash
            writtenFilesRef.current.add(contentHash)
          }
        }
        
        if (filesToUpdate.length === 0) return
        
        // Write updated files to WebContainer
        for (const { path, content } of filesToUpdate) {
          const webcontainerPath = path.startsWith('/') ? path : `/${path}`
          
          try {
            // Ensure directory exists
            const dirPath = webcontainerPath.split('/').slice(0, -1).join('/')
            if (dirPath && dirPath !== '/') {
              try {
                await webcontainer.fs.mkdir(dirPath, { recursive: true })
              } catch (err) {
                // Directory might already exist, ignore
              }
            }

            // Write the file - Vite HMR will detect and reload automatically
            await webcontainer.fs.writeFile(webcontainerPath, content)
            console.log(`✓ Updated file in WebContainer: ${webcontainerPath}`)
          } catch (fileError) {
            console.error(`Error updating file ${webcontainerPath}:`, fileError)
          }
        }
        
        if (filesToUpdate.length > 0) {
          log(`✓ Updated ${filesToUpdate.length} file(s). Vite HMR will reload automatically.`, 'success')
        }
      } catch (error) {
        console.error('Error updating files in WebContainer:', error)
        log(`Error updating files: ${error instanceof Error ? error.message : 'Unknown error'}`, 'error')
      }
    }

    updateFiles()
  }, [files, webcontainer, state, log])
  
  // Reset written files when WebContainer is reset
  useEffect(() => {
    if (!webcontainer) {
      writtenFilesRef.current.clear()
    }
  }, [webcontainer])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (webcontainer) {
        destroyPreviewContainer(webcontainer)
      }
    }
  }, [webcontainer])

  // Clean minimal loading component
  const LoadingState = () => {
    const getLoadingText = () => {
      switch (state) {
        case 'booting':
          return 'Initializing WebContainer'
        case 'mounting':
          return 'Loading project files'
        case 'installing':
          return 'Installing dependencies'
        case 'starting-server':
          return 'Starting dev server'
        default:
          return 'Preparing workspace'
      }
    }

    return (
      <div className="h-full flex items-center justify-center bg-white">
        <div className="text-center max-w-sm">
          {/* Minimal animated loader */}
          <div className="relative w-16 h-16 mx-auto mb-6">
            {/* Outer rotating ring */}
            <div className="absolute inset-0 rounded-full border-4 border-slate-100"></div>
            <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-primary animate-spin"></div>

            {/* Inner pulsing dot */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-3 h-3 rounded-full bg-primary animate-pulse"></div>
            </div>
          </div>

          {/* Loading text */}
          <h3 className="text-base font-medium text-slate-900 mb-2">
            {getLoadingText()}
          </h3>

          {/* Subtle subtext */}
          <p className="text-sm text-slate-500">
            This may take a minute
          </p>

          {/* Animated dots */}
          <div className="flex items-center justify-center gap-1.5 mt-4">
            <div className="w-2 h-2 rounded-full bg-primary/40 animate-bounce" style={{ animationDelay: '0ms' }}></div>
            <div className="w-2 h-2 rounded-full bg-primary/40 animate-bounce" style={{ animationDelay: '150ms' }}></div>
            <div className="w-2 h-2 rounded-full bg-primary/40 animate-bounce" style={{ animationDelay: '300ms' }}></div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col bg-[#1e1e1e] overflow-hidden">
      {/* Main Preview Area - Always visible */}
      <div className="flex-1 overflow-hidden min-h-0">
        {previewUrl && state === 'ready' ? (
          <iframe
            src={previewUrl}
            className="w-full h-full border-0 bg-white"
            title="App Preview"
            sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups"
          />
        ) : error ? (
          <div className="h-full flex items-center justify-center bg-[#1e1e1e] p-8">
            <div className="text-center max-w-md">
              <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
              <p className="text-red-400 font-medium mb-2">Preview Failed</p>
              <p className="text-slate-400 text-sm mb-4">{error}</p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => window.location.reload()}
              >
                Reload Page
              </Button>
            </div>
          </div>
        ) : (
          <LoadingState />
        )}
      </div>

      {/* Terminal - Always mounted but conditionally visible */}
      <div className={terminalOpen ? "border-t border-slate-800 bg-[#252526] flex flex-col flex-shrink-0" : "hidden"} style={{ height: terminalOpen ? '300px' : 0 }}>
        {terminalOpen && (
          <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 flex-shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-medium">Terminal</span>
            </div>
            <button
              onClick={onTerminalToggle}
              className="text-slate-400 hover:text-slate-300 transition-colors p-1"
              title="Collapse terminal"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        )}
        <div className={terminalOpen ? "flex-1 overflow-hidden min-h-0" : "hidden"}>
          <Terminal
            shellProcess={shellProcess}
            onWrite={handleTerminalWrite}
            height={300}
            theme="dark"
          />
        </div>
      </div>
    </div>
  )
}

/**
 * WebContainer Limitations:
 *
 * 1. Browser-only: Runs entirely in the browser, no server needed
 * 2. Node.js only: Can't run native binaries or non-JS code
 * 3. Network restrictions: Limited network access from within WebContainer
 * 4. Performance: Slower than native Node.js, especially for large dependencies
 * 5. Memory: Limited by browser memory constraints
 *
 * Best for: Next.js, React, Vue, and other JavaScript-based frameworks
 * Not suitable for: Python, Ruby, Go, databases, or apps requiring native modules
 */
