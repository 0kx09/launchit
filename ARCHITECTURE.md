# LaunchIt Architecture: Preview vs Deploy

## Overview

LaunchIt uses a **dual-stack architecture** that separates preview and deployment:

- **Preview Stack**: Vite + React (runs in WebContainer)
- **Deploy Stack**: Next.js App Router (production-ready)

This separation exists because Next.js App Router has compatibility issues with WebContainers (AsyncLocalStorage/workUnitAsyncStorage errors), while Vite provides a fast, stable preview environment.

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────┐
│                    User Prompt                          │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────┐
│              AI Code Generation (Claude)                │
│  Generates: Vite + React project                       │
│  - src/main.tsx                                         │
│  - src/App.tsx                                          │
│  - src/components/                                      │
│  - vite.config.ts                                       │
│  - package.json (Vite)                                  │
└────────────────────┬────────────────────────────────────┘
                     │
         ┌───────────┴───────────┐
         │                       │
         ▼                       ▼
┌──────────────────┐    ┌──────────────────┐
│   PREVIEW PATH   │    │   DEPLOY PATH    │
│                  │    │                  │
│ WebContainer     │    │ Conversion       │
│ + Vite Dev       │    │ Layer            │
│ + Live Preview   │    │                  │
│ + Terminal       │    │ Vite React →    │
│                  │    │ Next.js App      │
│                  │    │ Router           │
└──────────────────┘    └──────────────────┘
         │                       │
         └───────────┬───────────┘
                     │
                     ▼
         ┌───────────────────────┐
         │   Production Deploy   │
         │   (Next.js)           │
         └───────────────────────┘
```

---

## Preview Stack (WebContainer)

### Technology Stack
- **Build Tool**: Vite 5+
- **Framework**: React 18
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Icons**: Lucide React
- **Runtime**: WebContainer (browser-based Node.js)

### File Structure
```
/
├── package.json          # Vite dependencies
├── vite.config.ts        # Vite configuration
├── tsconfig.json         # TypeScript config
├── tailwind.config.js    # Tailwind config
├── postcss.config.js     # PostCSS config
├── index.html           # Entry HTML
└── src/
    ├── main.tsx         # React entry point
    ├── App.tsx          # Main app component
    ├── index.css        # Global styles
    └── components/      # React components
        └── ...
```

### Key Files

#### `package.json`
```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  },
  "devDependencies": {
    "vite": "^5.0.0",
    "@vitejs/plugin-react": "^4.2.0"
  }
}
```

#### `vite.config.ts`
```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: true  // Required for WebContainer
  }
})
```

#### `src/main.tsx`
```typescript
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
```

### Why Vite for Preview?

1. **WebContainer Compatibility**: No AsyncLocalStorage issues
2. **Fast HMR**: Instant hot module replacement
3. **Simple Setup**: Minimal configuration needed
4. **Browser-First**: Designed for client-side development
5. **No Server Components**: Pure client-side React

---

## Deploy Stack (Next.js)

### Technology Stack
- **Framework**: Next.js 15+ (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Deployment**: Vercel, Netlify, or self-hosted

### File Structure (After Conversion)
```
/
├── package.json          # Next.js dependencies
├── next.config.js       # Next.js configuration
├── tsconfig.json         # TypeScript config
├── tailwind.config.ts    # Tailwind config
├── postcss.config.js     # PostCSS config
└── app/
    ├── layout.tsx       # Root layout
    ├── page.tsx         # Home page
    ├── globals.css      # Global styles
    └── ...
└── components/          # Shared components
    └── ...
```

### Conversion Process

The conversion layer (`lib/deploy/nextjs/converter.ts`) transforms:

1. **package.json**: Vite → Next.js dependencies
2. **Entry Point**: `src/main.tsx` → `app/layout.tsx` + `app/page.tsx`
3. **Components**: `src/components/` → `components/`
4. **Styles**: `src/index.css` → `app/globals.css`
5. **Config**: `vite.config.ts` → `next.config.js`
6. **Imports**: Update all import paths
7. **Client Directives**: Add `"use client"` where needed

---

## Code Flow

### 1. Generation Phase
```
User Prompt → Claude AI → Vite + React Code → Database
```

### 2. Preview Phase
```
Database → WebContainer → npm install → vite dev → Preview URL
```

### 3. Deploy Phase (Future)
```
Database → Converter → Next.js Files → Build → Deploy
```

---

## Key Components

### `lib/preview/webcontainer.ts`
Handles WebContainer lifecycle for preview:
- `bootPreviewContainer()` - Boot WebContainer
- `mountPreviewFiles()` - Mount files
- `installPreviewDependencies()` - npm install
- `runViteDev()` - Start Vite dev server
- `createPreviewShell()` - Interactive terminal

### `lib/deploy/nextjs/converter.ts`
Converts preview files to Next.js:
- `convertViteToNextJS()` - Main conversion function
- Handles file structure transformation
- Updates imports and dependencies
- Creates Next.js-specific files

### `components/WorkspacePreview.tsx`
Orchestrates preview environment:
- Manages WebContainer lifecycle
- Provides terminal UI
- Shows preview iframe
- Handles errors and loading states

---

## Limitations & Considerations

### Preview Limitations
- ✅ Pure client-side React (no SSR)
- ✅ No API routes in preview
- ✅ No server components
- ✅ No Next.js-specific features

### Deploy Considerations
- ⚠️ Conversion may require manual adjustments
- ⚠️ Server components need to be added separately
- ⚠️ API routes need to be created manually
- ⚠️ Metadata API needs manual configuration

### Future Improvements
- [ ] AI-assisted conversion improvements
- [ ] Automatic API route generation
- [ ] Server component detection and conversion
- [ ] Metadata extraction from HTML
- [ ] One-click deployment integration

---

## Migration Notes

### For Existing Projects
Existing projects generated with Next.js will continue to work, but new projects will use Vite for preview.

### For Developers
- Preview code is in `lib/preview/`
- Deploy conversion is in `lib/deploy/nextjs/`
- Both stacks share the same component structure
- Styles and components are compatible between stacks

---

## Benefits of This Architecture

1. **Stable Preview**: No WebContainer compatibility issues
2. **Fast Development**: Vite's instant HMR
3. **Production Ready**: Next.js for deployment
4. **Separation of Concerns**: Preview vs deploy logic
5. **Future Proof**: Easy to add deployment features

---

## References

- [Vite Documentation](https://vitejs.dev/)
- [Next.js App Router](https://nextjs.org/docs/app)
- [WebContainer API](https://webcontainers.io/)
- [React 18](https://react.dev/)


