"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Code2, Sparkles, File, LayoutDashboard, Download, Eye, ExternalLink, Terminal as TerminalIcon } from "lucide-react"
import { useAuth } from "@/lib/contexts/AuthContext"
import ChatBox from "@/components/ChatBox"
import WorkspacePreview from "@/components/WorkspacePreview"
import GitHubExportDialog from "@/components/GitHubExportDialog"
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
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      {/* Top Navigation Bar */}
      <header className="border-b border-border/50 bg-card flex-shrink-0">
        <div className="px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-2 group">
              <div className="h-6 w-6 rounded-md bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center">
                <Sparkles className="h-4 w-4 text-white" />
              </div>
              <span className="text-base font-semibold text-foreground">LaunchIt</span>
            </Link>

            {project && (
              <>
                <div className="h-5 w-px bg-border" />
                <div className="flex items-center gap-2">
                  <h1 className="text-sm font-medium text-foreground truncate max-w-[200px]">
                    {project.name}
                  </h1>
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-green-500/10 border border-green-500/20">
                    <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                    <span className="text-xs font-medium text-green-600">Live</span>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            {project && previewUrl && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.open(previewUrl, '_blank')}
                className="h-8"
              >
                <ExternalLink className="h-4 w-4 mr-2" />
                Open in New Tab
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
                  className="h-8"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
              </>
            )}
            <Link href="/dashboard">
              <Button variant="outline" size="sm" className="h-8">
                <LayoutDashboard className="h-4 w-4 mr-2" />
                Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden flex min-h-0">
        {project && project.files && project.files.length > 0 ? (
          <>
            {/* Left Sidebar - Project Info & Files */}
            <aside className="w-80 border-r border-border bg-card flex-shrink-0 flex flex-col overflow-hidden">
              {/* Stats Cards */}
              <div className="p-4 border-b border-border space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-muted/30 rounded-lg p-3 border border-border/50">
                    <div className="flex items-center gap-2 mb-1">
                      <File className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Files</span>
                    </div>
                    <p className="text-lg font-semibold text-foreground">{project.files.length}</p>
                  </div>
                  <div className="bg-muted/30 rounded-lg p-3 border border-border/50">
                    <div className="flex items-center gap-2 mb-1">
                      <Code2 className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Lines</span>
                    </div>
                    <p className="text-lg font-semibold text-foreground">
                      {project.files.reduce((acc, f) => acc + f.content.split('\n').length, 0)}
                    </p>
                  </div>
                </div>

                {/* Prompt Display */}
                <div className="bg-muted/30 rounded-lg p-3 border border-border/50">
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                    <span className="text-xs font-medium text-foreground">Original Prompt</span>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-3">
                    {project.prompt || prompt || 'No prompt available'}
                  </p>
                </div>
              </div>

              {/* File Tree */}
              <div className="flex-1 overflow-y-auto min-h-0">
                <div className="p-3">
                  <div className="flex items-center gap-2 mb-3 px-2">
                    <File className="h-4 w-4 text-muted-foreground" />
                    <h3 className="text-xs font-semibold text-foreground uppercase tracking-wide">
                      Project Files
                    </h3>
                  </div>
                  <div className="space-y-0.5">
                    {project.files.map((file) => (
                      <button
                        key={file.id}
                        onClick={() => setSelectedFile(file)}
                        className={`
                          w-full text-left px-3 py-2 rounded-md text-xs flex items-center gap-2
                          transition-all
                          ${
                            selectedFile?.id === file.id
                              ? 'bg-primary/10 text-primary border border-primary/20'
                              : 'text-muted-foreground hover:bg-muted/50 border border-transparent'
                          }
                        `}
                      >
                        <File className="h-3.5 w-3.5 flex-shrink-0" />
                        <span className="truncate font-mono">{file.path}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* View Toggle */}
              <div className="p-3 border-t border-border bg-card">
                <div className="flex items-center gap-1 p-1 bg-muted/30 rounded-lg">
                  <Button
                    variant={activeView === 'preview' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setActiveView('preview')}
                    className="flex-1 h-8 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5 mr-1.5" />
                    Preview
                  </Button>
                  <Button
                    variant={activeView === 'code' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setActiveView('code')}
                    className="flex-1 h-8 text-xs"
                  >
                    <Code2 className="h-3.5 w-3.5 mr-1.5" />
                    Code
                  </Button>
                </div>
              </div>
            </aside>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
              {activeView === 'preview' ? (
                <div className="flex-1 flex flex-col p-6 gap-4 overflow-hidden bg-[#0B0E14]">
                  {/* Preview Header */}
                  <div className="flex items-center justify-between flex-shrink-0">
                    <div className="flex items-center gap-3">
                      <Eye className="h-5 w-5 text-primary" />
                      <div>
                        <h2 className="text-sm font-semibold text-foreground">Live Preview</h2>
                        <p className="text-xs text-muted-foreground">Your app running in WebContainer</p>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowTerminal(!showTerminal)}
                      className="h-8"
                    >
                      <TerminalIcon className="h-4 w-4 mr-2" />
                      {showTerminal ? 'Hide' : 'Show'} Terminal
                    </Button>
                  </div>

                  {/* Preview Embed Container */}
                  <div className="flex-1 rounded-xl border-2 border-border/50 overflow-hidden bg-white shadow-2xl min-h-0">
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
                </div>
              ) : (
                <div className="flex-1 overflow-hidden flex">
                  {selectedFile ? (
                    <div className="flex-1 flex flex-col bg-[#1e1e1e]">
                      <div className="border-b border-border/50 px-6 py-3 bg-[#252526] flex items-center gap-3 flex-shrink-0">
                        <File className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-mono text-foreground">{selectedFile.path}</span>
                      </div>
                      <div className="flex-1 overflow-auto p-6 bg-[#1e1e1e]">
                        <pre className="text-sm">
                          <code className="text-[#d4d4d4] font-mono leading-relaxed">
                            {selectedFile.content}
                          </code>
                        </pre>
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center justify-center bg-background">
                      <div className="text-center">
                        <File className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-20" />
                        <p className="text-sm text-muted-foreground">Select a file from the sidebar to view its contents</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        ) : loadingProject ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="inline-block animate-spin rounded-full h-10 w-10 border-3 border-primary border-t-transparent mb-4"></div>
              <p className="text-base font-medium text-foreground">Loading your project...</p>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center max-w-md">
              <Sparkles className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
              <h2 className="text-xl font-semibold text-foreground mb-2">No Project Found</h2>
              <p className="text-muted-foreground mb-6">Create a new project to get started building your SaaS.</p>
              <Link href="/">
                <Button size="lg">
                  <Sparkles className="h-4 w-4 mr-2" />
                  Create New Project
                </Button>
              </Link>
            </div>
          </div>
        )}
      </main>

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
