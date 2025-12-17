# WebContainer Migration Guide

## Overview

This project has been migrated from a **server-side execution model** to a **client-side WebContainer-based runtime**.

## What Changed

### Before (Server-Side Execution)
- Project files were stored in Supabase
- API endpoint (`/api/projects/[projectId]/run`) created temp directories on the server
- `npm install` and `npm run dev` ran on the server using Node.js `child_process`
- Each project consumed server resources and required port management
- Preview URLs pointed to server-hosted instances

### After (Client-Side WebContainer)
- Project files are still stored in Supabase (for persistence only)
- Files are loaded from Supabase and mounted into a WebContainer in the **browser**
- `npm install` and `npm run dev` run **inside the WebContainer** (browser-based Node.js runtime)
- Each user gets an isolated WebContainer instance - no server resources consumed
- Preview URLs are provided by WebContainer's internal server

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                        Browser                           │
│  ┌───────────────────────────────────────────────────┐  │
│  │             WorkspacePreview Component            │  │
│  │                                                   │  │
│  │  ┌─────────────────────────────────────────────┐ │  │
│  │  │         WebContainer Instance              │ │  │
│  │  │                                             │ │  │
│  │  │  • Isolated filesystem                     │ │  │
│  │  │  • npm install                             │ │  │
│  │  │  • npm run dev                             │ │  │
│  │  │  • Interactive shell                       │ │  │
│  │  │                                             │ │  │
│  │  │  Preview URL: http://localhost:3000       │ │  │
│  │  └─────────────────────────────────────────────┘ │  │
│  │                                                   │  │
│  │  ┌─────────────────────────────────────────────┐ │  │
│  │  │         Terminal Component (xterm.js)      │ │  │
│  │  │                                             │ │  │
│  │  │  • Live npm install output                 │ │  │
│  │  │  • Dev server logs                         │ │  │
│  │  │  • Interactive shell (bash/jsh)            │ │  │
│  │  └─────────────────────────────────────────────┘ │  │
│  └───────────────────────────────────────────────────┘  │
│                                                          │
│  Files fetched from Supabase ──────────────────────────┐│
└────────────────────────────────────────────────────────┼┘
                                                          │
                                                          ▼
                                                   ┌─────────────┐
                                                   │  Supabase   │
                                                   │  (Storage   │
                                                   │   Only)     │
                                                   └─────────────┘
```

## Key Components

### 1. `lib/webcontainer.ts`
WebContainer lifecycle management:
- `bootWebContainer()` - Creates a new WebContainer instance
- `mountFiles()` - Loads project files into the container
- `installDependencies()` - Runs `npm install`
- `runDevServer()` - Starts `npm run dev` and captures preview URL
- `createShell()` - Creates an interactive shell for terminal UI
- `destroyWebContainer()` - Cleanup on unmount

### 2. `components/Terminal.tsx`
Terminal UI component using xterm.js:
- Renders a fully-featured terminal emulator
- Connects to WebContainer shell process for bidirectional I/O
- Supports output-only mode for logs
- Auto-resizing with FitAddon

### 3. `components/WorkspacePreview.tsx`
Orchestrates the complete WebContainer lifecycle:
- Boots WebContainer
- Mounts files
- Installs dependencies (streams output to terminal)
- Starts dev server
- Provides preview iframe + terminal tabs
- State management for loading/error states

### 4. `app/app/page.tsx` (Updated)
Main workspace page:
- Fetches project files from Supabase
- Converts to FileMap format
- Renders `WorkspacePreview` component
- Code viewer (unchanged)
- Removed all server-side execution logic

## File Structure

```
LaunchIt/
├── lib/
│   └── webcontainer.ts          # WebContainer lifecycle management
├── components/
│   ├── Terminal.tsx             # xterm.js terminal component
│   └── WorkspacePreview.tsx     # Main preview orchestrator
├── app/
│   ├── app/
│   │   └── page.tsx             # Updated to use WebContainer
│   └── api/
│       └── projects/
│           └── [projectId]/
│               ├── run.deprecated/  # Old server-side execution (disabled)
│               ├── route.ts         # Project metadata API (unchanged)
│               └── chat/            # AI chat API (unchanged)
└── package.json                 # Added @webcontainer/api, @xterm/xterm
```

## Benefits

### Security
- ✅ No server-side code execution
- ✅ Each user gets isolated environment
- ✅ No shared filesystem or processes
- ✅ Sandboxed browser environment

### Scalability
- ✅ Zero server resources per preview
- ✅ Scales with browser capabilities
- ✅ No port management or process cleanup needed
- ✅ Infinite concurrent previews

### User Experience
- ✅ Faster initial load (no server round-trip)
- ✅ Real terminal with interactive shell
- ✅ Live npm install output
- ✅ Instant preview updates
- ✅ Works offline (after initial page load)

### Cost
- ✅ No server compute costs for previews
- ✅ Reduced infrastructure complexity
- ✅ No scaling concerns for preview workloads

## Limitations

### WebContainer Constraints
- ⚠️ **Node.js only** - Cannot run Python, Ruby, Go, or other runtimes
- ⚠️ **No native binaries** - Pure JavaScript/WebAssembly only
- ⚠️ **Network restrictions** - Limited outbound network access from WebContainer
- ⚠️ **Performance** - Slower than native Node.js (but acceptable for dev previews)
- ⚠️ **Memory** - Limited by browser memory (typically 2-4GB)

### Browser Requirements
- ⚠️ Requires modern browser with SharedArrayBuffer support
- ⚠️ Requires Cross-Origin-Opener-Policy and Cross-Origin-Embedder-Policy headers
- ⚠️ Chrome, Edge, Firefox supported; Safari has limitations

### Best Used For
- ✅ Next.js, React, Vue, Angular apps
- ✅ JavaScript/TypeScript packages
- ✅ Frontend-focused projects
- ✅ Educational/demo environments

### Not Suitable For
- ❌ Full-stack apps with Python/Ruby/Go backends
- ❌ Projects requiring databases (PostgreSQL, MongoDB, etc.)
- ❌ Native modules (bcrypt, sharp, etc.)
- ❌ Heavy computational workloads

## Migration Checklist

- [x] Install `@webcontainer/api`, `@xterm/xterm`, `@xterm/addon-fit`
- [x] Create `lib/webcontainer.ts` with lifecycle methods
- [x] Create `components/Terminal.tsx` with xterm.js integration
- [x] Create `components/WorkspacePreview.tsx` orchestrator
- [x] Update `app/app/page.tsx` to use WebContainer
- [x] Disable server-side execution endpoint
- [ ] Add HTTP headers for SharedArrayBuffer (if not already set)
- [ ] Test end-to-end workflow
- [ ] Update documentation

## Required HTTP Headers

For WebContainer to work, your Next.js app must serve these headers:

```javascript
// next.config.js
module.exports = {
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin',
          },
          {
            key: 'Cross-Origin-Embedder-Policy',
            value: 'require-corp',
          },
        ],
      },
    ]
  },
}
```

## Testing

1. Create a new project from the home page
2. Navigate to `/app`
3. Verify:
   - ✅ WebContainer boots successfully
   - ✅ Files are mounted
   - ✅ `npm install` runs and shows output in terminal
   - ✅ Dev server starts
   - ✅ Preview iframe loads the app
   - ✅ Terminal is interactive (can run commands)

## Rollback Plan

If you need to revert to server-side execution:

1. Rename `run.deprecated` back to `run`
2. Update `app/app/page.tsx` to call `/api/projects/[projectId]/run`
3. Remove WebContainer components
4. Restart server

## Future Enhancements

- [ ] Persist WebContainer state across page refreshes
- [ ] Add file editing capabilities
- [ ] Implement hot module replacement (HMR) monitoring
- [ ] Add resource usage monitoring
- [ ] Support for custom npm registry
- [ ] Export project as zip
- [ ] Deploy to production (Vercel, Netlify, etc.)

## References

- [WebContainer API Docs](https://webcontainers.io/guides/quickstart)
- [xterm.js Documentation](https://xtermjs.org/)
- [StackBlitz (WebContainer)](https://stackblitz.com/)

---

**Migration Date**: December 16, 2025
**Migration By**: Platform Engineering Team
