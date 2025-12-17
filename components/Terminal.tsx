"use client"

import { useEffect, useRef, useState } from 'react'
import { WebContainerProcess } from '@webcontainer/api'

// Import xterm types only (actual imports happen dynamically)
import type { Terminal as ITerminal } from '@xterm/xterm'
import type { FitAddon as IFitAddon } from '@xterm/addon-fit'

interface TerminalProps {
  /**
   * Optional shell process to attach to the terminal
   * If provided, creates a bidirectional connection
   */
  shellProcess?: WebContainerProcess | null

  /**
   * Optional callback for messages to write to terminal
   * Useful for non-interactive output (logs, status messages)
   */
  onWrite?: (write: (data: string) => void) => void

  /**
   * Terminal height in pixels
   */
  height?: number

  /**
   * Custom theme
   */
  theme?: 'dark' | 'light'
}

/**
 * Terminal Component
 *
 * A fully-featured terminal emulator using xterm.js
 * Supports:
 * - Interactive shells (via WebContainerProcess)
 * - One-way output streaming (via onWrite callback)
 * - Auto-resizing with FitAddon
 * - Dark/light themes
 */
export default function Terminal({
  shellProcess,
  onWrite,
  height = 400,
  theme = 'dark'
}: TerminalProps) {
  const terminalRef = useRef<HTMLDivElement>(null)
  const xtermRef = useRef<ITerminal | null>(null)
  const fitAddonRef = useRef<IFitAddon | null>(null)
  const [isReady, setIsReady] = useState(false)

  // Initialize terminal
  useEffect(() => {
    if (!terminalRef.current) return

    // Dynamically import xterm modules (client-side only)
    let mounted = true

    const initTerminal = async () => {
      try {
        // Import xterm modules dynamically
        const { Terminal: XTerm } = await import('@xterm/xterm')
        const { FitAddon } = await import('@xterm/addon-fit')
        // @ts-ignore - CSS import is valid at runtime
        await import('@xterm/xterm/css/xterm.css')

        if (!mounted || !terminalRef.current) return

        // Create terminal instance
        const terminal = new XTerm({
          cursorBlink: true,
          fontSize: 13,
          fontFamily: 'Menlo, Monaco, "Courier New", monospace',
          theme: theme === 'dark' ? {
            background: '#1e1e1e',
            foreground: '#d4d4d4',
            cursor: '#d4d4d4',
            black: '#000000',
            red: '#cd3131',
            green: '#0dbc79',
            yellow: '#e5e510',
            blue: '#2472c8',
            magenta: '#bc3fbc',
            cyan: '#11a8cd',
            white: '#e5e5e5',
            brightBlack: '#666666',
            brightRed: '#f14c4c',
            brightGreen: '#23d18b',
            brightYellow: '#f5f543',
            brightBlue: '#3b8eea',
            brightMagenta: '#d670d6',
            brightCyan: '#29b8db',
            brightWhite: '#ffffff'
          } : {
            background: '#ffffff',
            foreground: '#000000',
            cursor: '#000000'
          },
          scrollback: 1000,
          allowTransparency: false,
          convertEol: true
        })

        // Create and load fit addon
        const fitAddon = new FitAddon()
        terminal.loadAddon(fitAddon)

        // Open terminal in DOM
        terminal.open(terminalRef.current)

        // Fit terminal to container
        fitAddon.fit()

        // Store refs
        xtermRef.current = terminal
        fitAddonRef.current = fitAddon

        // Write welcome message
        terminal.writeln('\x1b[1;32m✓ Terminal ready\x1b[0m')
        terminal.writeln('')

        console.log('Terminal initialized, setting isReady to true')
        setIsReady(true)
      } catch (error) {
        console.error('Failed to initialize terminal:', error)
      }
    }

    initTerminal()

    // Handle window resize
    const handleResize = () => {
      if (fitAddonRef.current && xtermRef.current) {
        try {
          // Check if terminal is still valid before resizing
          if (xtermRef.current.element && xtermRef.current.element.parentElement) {
            fitAddonRef.current.fit()
          }
        } catch (error) {
          // Terminal might be disposed, ignore resize errors
          console.warn('Error resizing terminal:', error)
        }
      }
    }
    window.addEventListener('resize', handleResize)

    // Cleanup
    return () => {
      mounted = false
      window.removeEventListener('resize', handleResize)
      if (xtermRef.current) {
        xtermRef.current.dispose()
        xtermRef.current = null
        fitAddonRef.current = null
      }
    }
  }, [theme])

  // Attach shell process
  useEffect(() => {
    if (!isReady || !shellProcess || !xtermRef.current) return

    const terminal = xtermRef.current
    let reader: ReadableStreamDefaultReader<string> | null = null
    let inputWriter: WritableStreamDefaultWriter<string> | null = null
    let disposable: { dispose: () => void } | null = null
    let isCancelled = false

    const setupStreams = async () => {
      try {
        // Check if output stream is locked before getting reader
        if (shellProcess.output.locked) {
          console.warn('Output stream is already locked, skipping reader setup')
          return
        }

        // Stream shell output to terminal
        reader = shellProcess.output.getReader()

        const readOutput = async () => {
          try {
            while (!isCancelled) {
              const { done, value } = await reader!.read()
              if (done || isCancelled) break
              if (value) {
                terminal.write(value)
              }
            }
          } catch (error) {
            if (!isCancelled) {
              console.error('Error reading shell output:', error)
              terminal.writeln('\r\n\x1b[31mError: Shell process terminated unexpectedly\x1b[0m')
            }
          }
        }

        readOutput()

        // Check if input stream is locked before getting writer
        if (shellProcess.input.locked) {
          console.warn('Input stream is already locked, skipping writer setup')
          return
        }

        // Stream terminal input to shell
        inputWriter = shellProcess.input.getWriter()
        disposable = terminal.onData((data) => {
          if (!isCancelled && inputWriter) {
            try {
              inputWriter.write(data)
            } catch (error) {
              console.error('Error writing to shell input:', error)
            }
          }
        })
      } catch (error) {
        console.error('Error setting up shell streams:', error)
      }
    }

    setupStreams()

    // Cleanup
    return () => {
      isCancelled = true
      
      if (disposable) {
        disposable.dispose()
        disposable = null
      }
      
      if (inputWriter) {
        try {
          inputWriter.releaseLock()
        } catch (error) {
          // Stream might already be released
          console.warn('Error releasing input writer lock:', error)
        }
        inputWriter = null
      }
      
      if (reader) {
        try {
          reader.cancel()
        } catch (error) {
          // Reader might already be cancelled
          console.warn('Error cancelling reader:', error)
        }
        reader = null
      }
    }
  }, [isReady, shellProcess])

  // Expose write function via callback
  useEffect(() => {
    console.log('Terminal onWrite effect:', { isReady, hasXterm: !!xtermRef.current, hasOnWrite: !!onWrite })

    if (!isReady || !xtermRef.current || !onWrite) return

    console.log('Calling onWrite callback with writeFunction')
    const terminal = xtermRef.current

    const writeFunction = (data: string) => {
      // Check if terminal is still valid
      if (!xtermRef.current || !terminal.element || !terminal.element.parentElement) {
        console.warn('Terminal is not ready or has been disposed')
        return
      }

      // Validate data before writing to terminal
      if (data === null || data === undefined) {
        console.warn('Terminal.write called with null/undefined data')
        return
      }

      // Convert to string if needed
      const stringData = typeof data === 'string' ? data : String(data)

      if (stringData.length === 0) {
        return
      }

      try {
        terminal.write(stringData)
      } catch (error) {
        // Terminal might be disposed, ignore write errors
        console.warn('Error writing to terminal:', error)
      }
    }

    onWrite(writeFunction)
  }, [isReady, onWrite])

  return (
    <div
      ref={terminalRef}
      className="terminal-container"
      style={{
        height: `${height}px`,
        width: '100%',
        overflow: 'hidden',
        backgroundColor: theme === 'dark' ? '#1e1e1e' : '#ffffff'
      }}
    />
  )
}

/**
 * Example Usage:
 *
 * // Interactive shell
 * const shellProcess = await createShell(webcontainer)
 * <Terminal shellProcess={shellProcess} />
 *
 * // Output-only terminal (for logs)
 * const [writeToTerminal, setWriteToTerminal] = useState<(data: string) => void>()
 * <Terminal onWrite={setWriteToTerminal} />
 * writeToTerminal?.('Hello from terminal!\n')
 */
