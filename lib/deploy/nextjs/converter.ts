/**
 * Vite React → Next.js App Router Converter
 * 
 * Converts preview files (Vite + React) to deployable Next.js App Router format.
 * 
 * This conversion handles:
 * - Moving components from src/ to app/
 * - Converting main.tsx to layout.tsx and page.tsx
 * - Adapting routing logic
 * - Updating imports
 * - Converting package.json
 */

export interface FileMap {
  [path: string]: string
}

export interface ConversionResult {
  files: FileMap
  warnings: string[]
}

/**
 * Convert Vite React preview files to Next.js App Router format
 */
export function convertViteToNextJS(previewFiles: FileMap): ConversionResult {
  const nextFiles: FileMap = {}
  const warnings: string[] = []

  // Convert package.json
  if (previewFiles['package.json']) {
    try {
      const packageJson = JSON.parse(previewFiles['package.json'])
      
      // Remove Vite-specific dependencies
      delete packageJson.devDependencies?.vite
      delete packageJson.devDependencies?.['@vitejs/plugin-react']
      
      // Add Next.js dependencies
      packageJson.dependencies = {
        ...packageJson.dependencies,
        next: '^15.0.0',
      }
      
      packageJson.devDependencies = {
        ...packageJson.devDependencies,
        '@types/node': '^20.11.0',
      }
      
      // Update scripts
      packageJson.scripts = {
        dev: 'next dev',
        build: 'next build',
        start: 'next start',
        lint: 'next lint',
      }
      
      // Remove type: module (Next.js handles this)
      delete packageJson.type
      
      nextFiles['package.json'] = JSON.stringify(packageJson, null, 2)
    } catch (error) {
      warnings.push('Failed to convert package.json: ' + (error instanceof Error ? error.message : 'Unknown error'))
      // Use a default Next.js package.json
      nextFiles['package.json'] = createDefaultNextJSPackageJson()
    }
  } else {
    warnings.push('package.json not found, using default')
    nextFiles['package.json'] = createDefaultNextJSPackageJson()
  }

  // Convert vite.config.ts to next.config.js
  if (previewFiles['vite.config.ts']) {
    nextFiles['next.config.js'] = createNextJSConfig()
  } else {
    nextFiles['next.config.js'] = createNextJSConfig()
  }

  // Convert src/main.tsx → app/layout.tsx and app/page.tsx
  let appComponent = ''
  let mainContent = ''
  
  if (previewFiles['src/main.tsx']) {
    // Extract App component import
    const mainContent = previewFiles['src/main.tsx']
    const appImportMatch = mainContent.match(/import\s+App\s+from\s+['"](.+?)['"]/)
    
    if (appImportMatch) {
      const appPath = appImportMatch[1]
      // Convert src/App.tsx to app/page.tsx
      if (previewFiles[`src/${appPath}`] || previewFiles['src/App.tsx']) {
        const appFile = previewFiles[`src/${appPath}`] || previewFiles['src/App.tsx']
        appComponent = convertReactComponentToNextJS(appFile)
      }
    }
  }

  // Create app/layout.tsx
  nextFiles['app/layout.tsx'] = createNextJSLayout()

  // Create app/page.tsx from App.tsx
  if (appComponent) {
    nextFiles['app/page.tsx'] = appComponent
  } else if (previewFiles['src/App.tsx']) {
    nextFiles['app/page.tsx'] = convertReactComponentToNextJS(previewFiles['src/App.tsx'])
  } else {
    warnings.push('App.tsx not found, creating default page')
    nextFiles['app/page.tsx'] = createDefaultNextJSPage()
  }

  // Convert src/index.css → app/globals.css
  if (previewFiles['src/index.css']) {
    nextFiles['app/globals.css'] = previewFiles['src/index.css']
  } else {
    nextFiles['app/globals.css'] = createDefaultGlobalCSS()
  }

  // Copy components (move from src/components/ to components/)
  const componentFiles = Object.keys(previewFiles).filter(path => 
    path.startsWith('src/components/') || path.startsWith('src/component/')
  )
  
  for (const srcPath of componentFiles) {
    const destPath = srcPath.replace(/^src\//, '')
    let content = previewFiles[srcPath]
    
    // Update imports in component files
    content = updateImportsForNextJS(content, srcPath)
    
    nextFiles[destPath] = content
  }

  // Copy other src files (utilities, hooks, etc.)
  const otherSrcFiles = Object.keys(previewFiles).filter(path => 
    path.startsWith('src/') && 
    !path.startsWith('src/components/') && 
    !path.startsWith('src/component/') &&
    path !== 'src/main.tsx' &&
    path !== 'src/App.tsx' &&
    path !== 'src/index.css'
  )
  
  for (const srcPath of otherSrcFiles) {
    const destPath = srcPath.replace(/^src\//, 'lib/')
    let content = previewFiles[srcPath]
    
    // Update imports
    content = updateImportsForNextJS(content, srcPath)
    
    nextFiles[destPath] = content
  }

  // Copy config files
  if (previewFiles['tsconfig.json']) {
    nextFiles['tsconfig.json'] = convertTSConfig(previewFiles['tsconfig.json'])
  } else {
    nextFiles['tsconfig.json'] = createDefaultTSConfig()
  }

  if (previewFiles['tailwind.config.js']) {
    nextFiles['tailwind.config.ts'] = previewFiles['tailwind.config.js']
  } else if (previewFiles['tailwind.config.ts']) {
    nextFiles['tailwind.config.ts'] = previewFiles['tailwind.config.ts']
  } else {
    nextFiles['tailwind.config.ts'] = createDefaultTailwindConfig()
  }

  if (previewFiles['postcss.config.js']) {
    nextFiles['postcss.config.js'] = previewFiles['postcss.config.js']
  } else {
    nextFiles['postcss.config.js'] = createDefaultPostCSSConfig()
  }

  // Copy index.html metadata if needed (for metadata API)
  if (previewFiles['index.html']) {
    // Extract title and meta tags for Next.js metadata
    const htmlContent = previewFiles['index.html']
    const titleMatch = htmlContent.match(/<title>(.*?)<\/title>/)
    if (titleMatch) {
      warnings.push(`Found title "${titleMatch[1]}" in index.html - consider adding metadata to app/layout.tsx`)
    }
  }

  return {
    files: nextFiles,
    warnings
  }
}

/**
 * Convert React component to Next.js format
 */
function convertReactComponentToNextJS(componentCode: string): string {
  let converted = componentCode

  // Add "use client" directive if component uses hooks or browser APIs
  if (componentCode.includes('useState') || 
      componentCode.includes('useEffect') || 
      componentCode.includes('useCallback') ||
      componentCode.includes('useRef') ||
      componentCode.includes('window') ||
      componentCode.includes('document')) {
    converted = '"use client"\n\n' + converted
  }

  // Update imports from src/ to relative paths or @/ aliases
  converted = converted.replace(/from\s+['"]src\//g, 'from \'@/')
  converted = converted.replace(/from\s+['"]\.\/src\//g, 'from \'@/')
  converted = converted.replace(/from\s+['"]\.\.\/src\//g, 'from \'@/')

  return converted
}

/**
 * Update imports in file content for Next.js
 */
function updateImportsForNextJS(content: string, filePath: string): string {
  let updated = content

  // Update src/ imports to @/ aliases or relative paths
  updated = updated.replace(/from\s+['"]src\//g, 'from \'@/')
  
  // Update relative imports based on file location
  if (filePath.startsWith('src/components/')) {
    // Components can use @/ for other components
    updated = updated.replace(/from\s+['"]\.\.\/\.\.\/src\//g, 'from \'@/')
    updated = updated.replace(/from\s+['"]\.\.\/src\//g, 'from \'@/')
  }

  return updated
}

/**
 * Create Next.js layout.tsx
 */
function createNextJSLayout(): string {
  return `import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "Generated App",
  description: "Generated application",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
`
}

/**
 * Create default Next.js page.tsx
 */
function createDefaultNextJSPage(): string {
  return `export default function Home() {
  return (
    <main className="min-h-screen p-8">
      <h1 className="text-2xl font-bold">Welcome</h1>
      <p>Your app is ready to deploy!</p>
    </main>
  )
}
`
}

/**
 * Create Next.js config
 */
function createNextJSConfig(): string {
  return `/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
}

module.exports = nextConfig
`
}

/**
 * Convert TSConfig for Next.js
 */
function convertTSConfig(viteTSConfig: string): string {
  try {
    const config = JSON.parse(viteTSConfig)
    
    // Update for Next.js
    config.compilerOptions = {
      ...config.compilerOptions,
      target: 'ES2017',
      lib: ['dom', 'dom.iterable', 'esnext'],
      allowJs: true,
      skipLibCheck: true,
      strict: true,
      noEmit: true,
      esModuleInterop: true,
      module: 'esnext',
      moduleResolution: 'bundler',
      resolveJsonModule: true,
      isolatedModules: true,
      jsx: 'preserve',
      incremental: true,
      plugins: [
        {
          name: 'next'
        }
      ],
      paths: {
        '@/*': ['./*']
      }
    }
    
    config.include = ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts']
    config.exclude = ['node_modules']
    
    return JSON.stringify(config, null, 2)
  } catch {
    return createDefaultTSConfig()
  }
}

function createDefaultTSConfig(): string {
  return JSON.stringify({
    compilerOptions: {
      target: 'ES2017',
      lib: ['dom', 'dom.iterable', 'esnext'],
      allowJs: true,
      skipLibCheck: true,
      strict: true,
      noEmit: true,
      esModuleInterop: true,
      module: 'esnext',
      moduleResolution: 'bundler',
      resolveJsonModule: true,
      isolatedModules: true,
      jsx: 'preserve',
      incremental: true,
      plugins: [{ name: 'next' }],
      paths: {
        '@/*': ['./*']
      }
    },
    include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'],
    exclude: ['node_modules']
  }, null, 2)
}

function createDefaultTailwindConfig(): string {
  return `import type { Config } from "tailwindcss"

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}

export default config
`
}

function createDefaultPostCSSConfig(): string {
  return `module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
`
}

function createDefaultGlobalCSS(): string {
  return `@tailwind base;
@tailwind components;
@tailwind utilities;
`
}

function createDefaultNextJSPackageJson(): string {
  return JSON.stringify({
    name: 'generated-app',
    version: '0.1.0',
    private: true,
    scripts: {
      dev: 'next dev',
      build: 'next build',
      start: 'next start',
      lint: 'next lint',
    },
    dependencies: {
      next: '^15.0.0',
      react: '^18.2.0',
      'react-dom': '^18.2.0',
    },
    devDependencies: {
      typescript: '^5.3.3',
      '@types/node': '^20.11.0',
      '@types/react': '^18.2.48',
      '@types/react-dom': '^18.2.18',
      tailwindcss: '^3.4.1',
      postcss: '^8.4.33',
      autoprefixer: '^10.4.17',
    },
  }, null, 2)
}


