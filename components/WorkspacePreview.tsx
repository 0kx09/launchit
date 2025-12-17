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
import { Eye, Terminal as TerminalIcon, Loader2, AlertCircle, ChevronUp, ChevronDown } from 'lucide-react'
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
  const [terminalReady, setTerminalReady] = useState(false)

  // Track if setup has been initiated
  const setupInitiated = useRef(false)
  
  // Track files that have been written to WebContainer to avoid re-writing
  const writtenFilesRef = useRef<Set<string>>(new Set())

  /**
   * Callback for when Terminal component provides write function
   */
  const handleTerminalWrite = useCallback((writeFn: (data: string) => void) => {
    console.log('handleTerminalWrite called, setting ref and terminalReady')
    writeToTerminalRef.current = writeFn
    setTerminalReady(true)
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

  // Auto-start setup when terminal is ready
  useEffect(() => {
    console.log('WebContainer auto-start effect:', {
      autoStart,
      terminalReady,
      setupInitiated: setupInitiated.current
    })

    if (autoStart && terminalReady && !setupInitiated.current) {
      console.log('Starting WebContainer setup in 100ms...')
      // Small delay to ensure terminal is fully ready
      setTimeout(() => {
        console.log('Calling setupWebContainerInstance()')
        setupWebContainerInstance()
      }, 100)
    }
  }, [autoStart, terminalReady])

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

  /**
   * Get human-readable status message
   */
  const getStatusMessage = () => {
    switch (state) {
      case 'idle':
        return 'Ready to start'
      case 'booting':
        return 'Booting preview WebContainer...'
      case 'mounting':
        return 'Loading preview files...'
      case 'installing':
        return 'Installing dependencies...'
      case 'starting-server':
        return 'Starting Vite dev server...'
      case 'ready':
        return 'Preview ready'
      case 'error':
        return 'Error occurred'
      default:
        return 'Initializing...'
    }
  }

  // Friendly loading component
  const LoadingState = () => (
    <div className="h-full flex items-center justify-center bg-[#1e1e1e]">
      <div className="text-center">
        <div className="relative mb-6">
          <div className="h-16 w-16 mx-auto rounded-full border-4 border-slate-700 border-t-primary animate-spin" />
          <div className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="h-6 w-6 text-primary animate-spin" />
          </div>
        </div>
        <p className="text-slate-300 text-sm font-medium">
          Setting up your development environment...
        </p>
        <p className="text-slate-500 text-xs mt-2">
          This may take a moment
        </p>
      </div>
    </div>
  )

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

      {/* Terminal Drawer - Collapsible at bottom */}
      {terminalOpen && (
        <div className="border-t border-slate-800 bg-[#252526] flex flex-col flex-shrink-0" style={{ height: '300px' }}>
          <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800 flex-shrink-0">
            <div className="flex items-center gap-2">
              <TerminalIcon className="h-4 w-4 text-slate-400" />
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
          <div className="flex-1 overflow-hidden min-h-0">
            <Terminal
              shellProcess={shellProcess}
              onWrite={handleTerminalWrite}
              height={300}
              theme="dark"
            />
          </div>
        </div>
      )}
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
