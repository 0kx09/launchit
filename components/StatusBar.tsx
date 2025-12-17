"use client"

import { Terminal as TerminalIcon, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"

interface StatusBarProps {
  issues?: number
  onToggleTerminal?: () => void
  terminalActive?: boolean
}

export default function StatusBar({ 
  issues = 0, 
  onToggleTerminal,
  terminalActive = false 
}: StatusBarProps) {
  return (
    <div className="h-6 bg-slate-900 border-t border-slate-800 flex items-center justify-between px-4 text-xs text-slate-400 flex-shrink-0">
      {/* Left side - Issues */}
      <div className="flex items-center gap-3">
        {issues > 0 && (
          <button className="flex items-center gap-1.5 hover:text-slate-300 transition-colors">
            <AlertCircle className="h-3 w-3 text-red-500" />
            <span>{issues} Issue{issues !== 1 ? 's' : ''}</span>
          </button>
        )}
      </div>

      {/* Right side - Terminal toggle */}
      <div className="flex items-center gap-2">
        {onToggleTerminal && (
          <button
            onClick={onToggleTerminal}
            className={`h-5 px-2 text-xs hover:bg-slate-800 hover:text-slate-300 transition-colors rounded ${
              terminalActive ? 'bg-slate-800 text-slate-300' : ''
            }`}
          >
            <TerminalIcon className="h-3 w-3 inline mr-1" />
            Terminal
          </button>
        )}
      </div>
    </div>
  )
}

