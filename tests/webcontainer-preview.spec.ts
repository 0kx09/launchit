import { test, expect } from '@playwright/test'

test.describe('WebContainer Preview System', () => {
  test.setTimeout(180000) // 3 minutes for full WebContainer workflow

  test('should boot WebContainer and run preview for existing project', async ({ page }) => {
    // Navigate to workspace page
    await page.goto('http://localhost:3000/app')

    // Wait for page to load
    await page.waitForLoadState('networkidle')

    // Check if we have a project loaded
    const hasProject = await page.locator('text=Live Preview').isVisible({ timeout: 5000 }).catch(() => false)

    if (!hasProject) {
      console.log('No project found, skipping WebContainer test')
      test.skip()
      return
    }

    // Click "Live Preview" button if not already on preview tab
    const previewButton = page.locator('button:has-text("Live Preview")')
    const isPreviewActive = await previewButton.getAttribute('class').then(c => c?.includes('bg-primary') || c?.includes('default'))

    if (!isPreviewActive) {
      await previewButton.click()
      console.log('Clicked Live Preview button')
    }

    // Wait for terminal to be visible
    await expect(page.locator('.terminal-container')).toBeVisible({ timeout: 10000 })
    console.log('Terminal container is visible')

    // Check for "Terminal ready" message
    await expect(page.locator('text=Terminal ready')).toBeVisible({ timeout: 15000 })
    console.log('Terminal is ready')

    // Wait for WebContainer boot message
    const bootMessage = page.locator('text=Booting WebContainer')
    await expect(bootMessage).toBeVisible({ timeout: 10000 })
    console.log('WebContainer booting...')

    // Wait for files mounted message
    await expect(page.locator('text=Files mounted successfully')).toBeVisible({ timeout: 20000 })
    console.log('Files mounted successfully')

    // Wait for npm install to start
    await expect(page.locator('text=Installing dependencies')).toBeVisible({ timeout: 10000 })
    console.log('npm install started...')

    // Wait for npm install to complete (this can take 30-60 seconds)
    await expect(page.locator('text=Dependencies installed successfully')).toBeVisible({ timeout: 90000 })
    console.log('npm install completed')

    // Wait for dev server to start
    await expect(page.locator('text=Starting development server')).toBeVisible({ timeout: 10000 })
    console.log('Dev server starting...')

    // Wait for server ready message
    await expect(page.locator('text=Development server started')).toBeVisible({ timeout: 60000 })
    console.log('Dev server ready')

    // Check for preview ready indicator
    await expect(page.locator('text=Preview is now ready')).toBeVisible({ timeout: 5000 })
    console.log('Preview is ready!')

    // Switch to Preview tab
    const previewTab = page.locator('button:has-text("Preview")')
    await previewTab.click()
    console.log('Switched to Preview tab')

    // Wait for iframe to be present
    const iframe = page.frameLocator('iframe[title="App Preview"]')
    await expect(iframe.locator('body')).toBeVisible({ timeout: 20000 })
    console.log('Preview iframe loaded')

    // Verify iframe has content (at minimum HTML structure)
    const iframeContent = await iframe.locator('body').innerHTML()
    expect(iframeContent.length).toBeGreaterThan(0)
    console.log('Preview has content')

    // Check terminal tab still works
    const terminalTab = page.locator('button:has-text("Terminal")')
    await terminalTab.click()
    await expect(page.locator('.terminal-container')).toBeVisible()
    console.log('Terminal tab still works')

    // Take screenshot of final state
    await page.screenshot({ path: 'tests/screenshots/webcontainer-success.png', fullPage: true })
    console.log('Screenshot saved')
  })

  test('should handle WebContainer errors gracefully', async ({ page }) => {
    // Navigate to workspace page
    await page.goto('http://localhost:3000/app')
    await page.waitForLoadState('networkidle')

    // Check if error handling UI exists
    const hasErrorHandling = await page.locator('text=Preview Failed').isVisible({ timeout: 1000 }).catch(() => false)

    if (hasErrorHandling) {
      // Verify error message is displayed
      await expect(page.locator('text=Preview Failed')).toBeVisible()
      console.log('Error handling UI is working')

      // Check for reload button
      await expect(page.locator('button:has-text("Reload Page")')).toBeVisible()
      console.log('Reload button is present')
    } else {
      console.log('No errors encountered (expected in normal flow)')
    }
  })

  test('should display terminal output correctly', async ({ page }) => {
    await page.goto('http://localhost:3000/app')
    await page.waitForLoadState('networkidle')

    const hasProject = await page.locator('text=Live Preview').isVisible({ timeout: 5000 }).catch(() => false)
    if (!hasProject) {
      test.skip()
      return
    }

    // Wait for terminal
    await expect(page.locator('.terminal-container')).toBeVisible({ timeout: 10000 })

    // Check terminal has content
    const terminalContent = await page.locator('.terminal-container').textContent()
    expect(terminalContent).toBeTruthy()
    expect(terminalContent!.length).toBeGreaterThan(0)
    console.log('Terminal has output:', terminalContent!.substring(0, 100))
  })

  test('should switch between Preview and Code views', async ({ page }) => {
    await page.goto('http://localhost:3000/app')
    await page.waitForLoadState('networkidle')

    const hasProject = await page.locator('text=View Code').isVisible({ timeout: 5000 }).catch(() => false)
    if (!hasProject) {
      test.skip()
      return
    }

    // Click View Code
    await page.locator('button:has-text("View Code")').click()
    console.log('Switched to Code view')

    // Verify code viewer is visible
    await expect(page.locator('text=Generated Code')).toBeVisible()
    await expect(page.locator('pre code')).toBeVisible()
    console.log('Code viewer is visible')

    // Click Live Preview
    await page.locator('button:has-text("Live Preview")').click()
    console.log('Switched back to Live Preview')

    // Verify preview is visible again
    await expect(page.locator('.terminal-container')).toBeVisible({ timeout: 10000 })
    console.log('Preview is visible again')
  })

  test('should display status indicators correctly', async ({ page }) => {
    await page.goto('http://localhost:3000/app')
    await page.waitForLoadState('networkidle')

    const hasProject = await page.locator('text=Live Preview').isVisible({ timeout: 5000 }).catch(() => false)
    if (!hasProject) {
      test.skip()
      return
    }

    // Click Live Preview
    const previewButton = page.locator('button:has-text("Live Preview")')
    const isActive = await previewButton.getAttribute('class').then(c => c?.includes('bg-primary'))
    if (!isActive) {
      await previewButton.click()
    }

    // Check for loading state
    const hasLoadingIndicator = await page.locator('.animate-spin').isVisible({ timeout: 2000 }).catch(() => false)
    if (hasLoadingIndicator) {
      console.log('Loading indicator is visible')
    }

    // Eventually should show ready state
    await expect(page.locator('text=Ready').or(page.locator('text=Preview is now ready'))).toBeVisible({ timeout: 120000 })
    console.log('Status indicator shows ready state')
  })
})

test.describe('WebContainer Error Handling', () => {
  test('should show error if WebContainer fails to boot', async ({ page, context }) => {
    // Block WebContainer API to simulate failure
    await context.route('**/@webcontainer/api*', route => route.abort())

    await page.goto('http://localhost:3000/app')
    await page.waitForLoadState('networkidle')

    const hasProject = await page.locator('text=Live Preview').isVisible({ timeout: 5000 }).catch(() => false)
    if (!hasProject) {
      test.skip()
      return
    }

    // Click Live Preview
    await page.locator('button:has-text("Live Preview")').click()

    // Should show error eventually
    await expect(page.locator('text=Error').or(page.locator('text=Failed'))).toBeVisible({ timeout: 30000 })
    console.log('Error handling works when WebContainer fails')
  })
})
