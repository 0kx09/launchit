"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Code2, Sparkles, File, LayoutDashboard, Download, Eye, ExternalLink, Terminal as TerminalIcon } from "lucide-react"
import { useAuth } from "@/lib/contexts/AuthContext"
import ChatBox from "@/components/ChatBox"
import WorkspacePreview from "@/components/WorkspacePreview"
import GitHubExportDialog from "@/components/GitHubExportDialog"
import GitHubConnect from "@/components/GitHubConnect"
import StatusBar from "@/components/StatusBar"
import { FileMap } from "@/lib/preview/webcontainer"

interface ProjectFile {
  id: string
  path: string
  content: string
  language: string
}

interface Project {
  id: string
  name: string
  prompt: string
  status: string
  files: ProjectFile[]
}

export default function WorkspacePage() {
  const [prompt, setPrompt] = useState<string | null>(null)
  const [project, setProject] = useState<Project | null>(null)
  const [selectedFile, setSelectedFile] = useState<ProjectFile | null>(null)
  const [loadingProject, setLoadingProject] = useState(true)
  const [activeView, setActiveView] = useState<'code' | 'preview'>('preview')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewState, setPreviewState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [showTerminal, setShowTerminal] = useState(false)
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    // Redirect if not authenticated
    if (!loading && !user) {
      router.push('/')
    }
  }, [user, loading, router])

  useEffect(() => {
    // Retrieve the stored prompt and project from localStorage
    if (typeof window !== "undefined") {
      const storedPrompt = localStorage.getItem("launchit-prompt")
      const projectId = localStorage.getItem("launchit-project-id")
      setPrompt(storedPrompt)

      // Fetch project data if we have a project ID
      if (projectId) {
        fetchProject(projectId)
      } else {
        setLoadingProject(false)
      }
    }
  }, [])

  const fetchProject = async (projectId: string) => {
    try {
      const response = await fetch(`/api/projects/${projectId}`, {
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
        },
      })
      
      if (!response.ok) {
        throw new Error(`Failed to fetch project: ${response.status}`)
      }
      
      const data = await response.json()
      setProject(data)
      if (data.files && data.files.length > 0) {
        setSelectedFile(data.files[0])
      }
    } catch (error) {
      console.error('Error fetching project:', error)
      // Set loading to false even on error so UI doesn't hang
    } finally {
      setLoadingProject(false)
    }
  }

  // Convert project files to FileMap format for WebContainer
  const getFileMap = (): FileMap => {
    if (!project || !project.files) return {}

    const fileMap: FileMap = {}
    for (const file of project.files) {
      fileMap[file.path] = file.content
    }

    return fileMap
  }

  // Handle applying code changes from AI
  const handleApplyChanges = async (codeChanges: Array<{ path: string; content: string; language: string }>): Promise<void> => {
    if (!project) return

    try {
      const response = await fetch(`/api/projects/${project.id}/chat`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codeChanges }),
      })

      if (!response.ok) {
        throw new Error('Failed to apply changes')
      }

      // Update local project state with new files
      const updatedFiles = [...(project.files || [])]
      
      for (const change of codeChanges) {
        const existingFileIndex = updatedFiles.findIndex(f => f.path === change.path)
        if (existingFileIndex >= 0) {
          // Update existing file
          updatedFiles[existingFileIndex] = {
            ...updatedFiles[existingFileIndex],
            content: change.content,
            language: change.language,
          }
        } else {
          // Add new file
          updatedFiles.push({
            id: `new-${Date.now()}-${change.path}`,
            path: change.path,
            content: change.content,
            language: change.language,
          })
        }
      }

      // Update project state - WorkspacePreview will detect the change and update WebContainer
      setProject({
        ...project,
        files: updatedFiles,
      })

      // Also update selected file if it was modified
      const modifiedSelectedFile = codeChanges.find(c => c.path === selectedFile?.path)
      if (modifiedSelectedFile && selectedFile) {
        setSelectedFile({
          ...selectedFile,
          content: modifiedSelectedFile.content,
          language: modifiedSelectedFile.language,
        })
      }
    } catch (error) {
      console.error('Error applying changes:', error)
      throw error
    }
  }

  // Handle restarting the preview after applying changes
  const handleRestartPreview = async (): Promise<void> => {
    // Files are already updated in state, WorkspacePreview will detect and update WebContainer
    // Vite HMR will automatically reload the changes
    // No need to reload the page
    console.log('Preview will update automatically via Vite HMR')
  }

  // Handle downloading project as files
  const handleDownload = () => {
    if (!project || !project.files) return

    // Create a folder structure representation
    const projectName = project.name.replace(/[^a-z0-9]/gi, '-').toLowerCase()

    // For each file, trigger a download
    // Note: Browser will prompt for each file, which isn't ideal
    // A better solution would use JSZip library, but let's keep it simple for now

    // Create a README with instructions
    const readme = `# ${project.name}

Generated by LaunchIt

## Prompt
${project.prompt}

## Setup Instructions

1. Install dependencies:
   \`\`\`
   npm install
   \`\`\`

2. Start development server:
   \`\`\`
   npm run dev
   \`\`\`

3. Open http://localhost:3000 in your browser

## Files
${project.files.map(f => `- ${f.path}`).join('\n')}
`

    // Download README
    downloadFile('README.md', readme)

    // Note: Downloading multiple files will trigger browser's download prompt multiple times
    // This is a limitation without using a zip library
    alert(`Downloading ${project.files.length + 1} files. Your browser may prompt you to allow multiple downloads.`)

    // Download each file with a small delay to avoid browser blocking
    project.files.forEach((file, index) => {
      setTimeout(() => {
        downloadFile(file.path, file.content)
      }, index * 100)
    })
  }

  const downloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename.replace(/\//g, '_') // Replace slashes for flat file structure
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  // Show loading state while checking authentication
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent"></div>
          <p className="mt-4 text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  // Don't render if not authenticated
  if (!user) {
    return null
  }

  return (
    <div className="h-screen flex flex-col bg-[#1e1e1e] overflow-hidden">
      {/* Top Navigation Bar - SaaS Header Pattern */}
      <header className="border-b border-border/50 bg-[#1e1e1e] flex-shrink-0">
        <div className="px-6 h-10 flex items-center justify-between">
          {/* Left Zone: Brand & Status */}
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-2 group">
              <div className="h-5 w-5 rounded bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center">
                <Sparkles className="h-3 w-3 text-primary-foreground" />
              </div>
              <span className="text-sm font-medium text-foreground">LaunchIt</span>
            </Link>
            
            {/* Vertical Divider */}
            {project && project.files && project.files.length > 0 && (
              <div className="h-4 w-px bg-border/50" />
            )}
            
            {/* Status Indicator */}
            {project && project.files && project.files.length > 0 && (
              <div className="flex items-center gap-2 px-2 py-0.5 rounded bg-muted/30">
                <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                <span className="text-xs text-muted-foreground">Running</span>
              </div>
            )}
          </div>

          {/* Center Zone: View Controller */}
          {project && project.files && project.files.length > 0 && (
            <div className="absolute left-1/2 transform -translate-x-1/2 flex items-center gap-0.5 bg-muted/30 p-0.5 rounded">
              <Button
                variant={activeView === 'preview' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setActiveView('preview')}
                className="h-7 px-3 text-xs rounded-sm"
              >
                Preview
              </Button>
              <Button
                variant={activeView === 'code' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setActiveView('code')}
                className="h-7 px-3 text-xs rounded-sm"
              >
                Code
              </Button>
            </div>
          )}

          {/* Right Zone: Actions */}
          <div className="flex items-center gap-4">
            {project && previewUrl && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.open(previewUrl, '_blank')}
                className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                title="Open in new tab"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            )}
            {project && (
              <>
                <GitHubExportDialog
                  projectId={project.id}
                  projectName={project.name}
                  disabled={!project.files || project.files.length === 0}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleDownload}
                  disabled={!project || !project.files || project.files.length === 0}
                  className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                  title="Download project"
                >
                  <Download className="h-3.5 w-3.5" />
                </Button>
              </>
            )}
            <Link href="/dashboard">
              <Button 
                variant="ghost" 
                size="sm" 
                className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                title="Dashboard"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Area - Full Height */}
      <main className="flex-1 overflow-hidden flex flex-col min-h-0">
        {project && project.files && project.files.length > 0 ? (
          <>
            {activeView === 'preview' ? (
              <div className="flex-1 overflow-hidden">
                <WorkspacePreview
                  files={getFileMap()}
                  projectId={project.id}
                  autoStart={true}
                  onPreviewUrlReady={setPreviewUrl}
                  hideControls={true}
                  terminalOpen={showTerminal}
                  onTerminalToggle={() => setShowTerminal(!showTerminal)}
                />
              </div>
            ) : (
              <div className="flex-1 overflow-hidden flex flex-col">
                {/* Code Editor Header */}
                <div className="border-b border-border/50 bg-[#252526] px-4 py-1.5 flex items-center justify-between flex-shrink-0">
                  <div className="flex items-center gap-2">
                    <Code2 className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">
                      {project.files.length} file{project.files.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                </div>

                {/* Code Editor Content */}
                <div className="flex-1 overflow-hidden flex">
                  {/* File Tree Sidebar */}
                  <div className="w-64 border-r border-border/50 overflow-y-auto bg-[#1e1e1e] flex-shrink-0">
                    <div className="p-2 space-y-0.5">
                      {project.files.map((file) => (
                        <button
                          key={file.id}
                          onClick={() => setSelectedFile(file)}
                          className={`
                            w-full text-left px-2 py-1.5 rounded text-xs flex items-center gap-2
                            transition-colors
                            ${
                              selectedFile?.id === file.id
                                ? 'bg-[#2a2d2e] text-foreground'
                                : 'text-muted-foreground hover:bg-[#2a2d2e] hover:text-foreground'
                            }
                          `}
                        >
                          <File className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate font-mono">{file.path}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Code Viewer */}
                  <div className="flex-1 overflow-hidden bg-[#1e1e1e]">
                    {selectedFile ? (
                      <div className="h-full flex flex-col">
                        <div className="border-b border-border/50 px-4 py-1.5 bg-[#252526] flex-shrink-0">
                          <p className="text-xs font-mono text-muted-foreground flex items-center gap-2">
                            <File className="h-3 w-3" />
                            {selectedFile.path}
                          </p>
                        </div>
                        <div className="flex-1 overflow-auto bg-[#1e1e1e]">
                          <pre className="p-4 text-sm">
                            <code className="text-[#d4d4d4] font-mono leading-relaxed">
                              {selectedFile.content}
                            </code>
                          </pre>
                        </div>
                      </div>
                    ) : (
                      <div className="h-full flex items-center justify-center text-muted-foreground">
                        <div className="text-center">
                          <File className="h-12 w-12 mx-auto mb-3 opacity-20" />
                          <p className="text-sm">Select a file to view</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        ) : loadingProject ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent mb-4"></div>
              <p className="text-sm text-muted-foreground">Loading your project...</p>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center max-w-md">
              <p className="text-muted-foreground mb-6">No project found. Create a new project to get started.</p>
              <Link href="/">
                <Button>
                  Go to Home
                </Button>
              </Link>
            </div>
          </div>
        )}
      </main>

      {/* Status Bar - Fixed at bottom */}
      <StatusBar 
        issues={1} 
        onToggleTerminal={() => setShowTerminal(!showTerminal)}
        terminalActive={showTerminal}
      />

      {/* AI Chat Assistant */}
      {project && (
        <ChatBox
          projectId={project.id}
          onApplyChanges={handleApplyChanges}
          onRestartPreview={handleRestartPreview}
        />
      )}
    </div>
  )
}
