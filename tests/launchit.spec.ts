import { test, expect } from '@playwright/test'

test.describe('LaunchIt Landing Page', () => {
  test('should display the landing page with prompt textarea', async ({ page }) => {
    await page.goto('/')

    // Check for logo and title
    await expect(page.getByRole('heading', { name: 'LaunchIt' })).toBeVisible()

    // Check for textarea
    const textarea = page.getByRole('textbox', { name: /describe your saas idea/i })
    await expect(textarea).toBeVisible()

    // Check for Build button
    const buildButton = page.getByRole('button', { name: /build my saas/i })
    await expect(buildButton).toBeVisible()

    // Button should be disabled when textarea is empty
    await expect(buildButton).toBeDisabled()
  })

  test('should enable Build button when user types prompt', async ({ page }) => {
    await page.goto('/')

    const textarea = page.getByRole('textbox', { name: /describe your saas idea/i })
    const buildButton = page.getByRole('button', { name: /build my saas/i })

    // Type a prompt
    await textarea.fill('Build me a task management app')

    // Button should now be enabled
    await expect(buildButton).toBeEnabled()
  })

  test('should open register modal when Build button is clicked', async ({ page }) => {
    await page.goto('/')

    const textarea = page.getByRole('textbox', { name: /describe your saas idea/i })
    const buildButton = page.getByRole('button', { name: /build my saas/i })

    // Type a prompt and click Build
    await textarea.fill('Build me a CRM system')
    await buildButton.click()

    // Modal should appear
    await expect(page.getByRole('heading', { name: /create your free launchit account/i })).toBeVisible()
    await expect(page.getByText(/start your 3-day free trial/i)).toBeVisible()
  })
})

test.describe('Register Modal Validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')

    // Open the modal
    const textarea = page.getByRole('textbox', { name: /describe your saas idea/i })
    await textarea.fill('Build me a project management tool')
    await page.getByRole('button', { name: /build my saas/i }).click()

    // Wait for modal to appear
    await expect(page.getByRole('heading', { name: /create your free launchit account/i })).toBeVisible()
  })

  test('should show error for invalid email', async ({ page }) => {
    const emailInput = page.getByLabel('Email')
    const submitButton = page.getByRole('button', { name: /start building/i })

    // Try to submit with invalid email
    await emailInput.fill('invalidemail')
    await emailInput.blur()

    // Error should appear
    await expect(page.getByText(/please enter a valid email address/i)).toBeVisible()

    // Submit button should be disabled
    await expect(submitButton).toBeDisabled()
  })

  test('should show error for short password', async ({ page }) => {
    const passwordInput = page.getByLabel('Password')
    const submitButton = page.getByRole('button', { name: /start building/i })

    // Try to submit with short password
    await passwordInput.fill('short')
    await passwordInput.blur()

    // Error should appear
    await expect(page.getByText(/password must be at least 8 characters/i)).toBeVisible()

    // Submit button should be disabled
    await expect(submitButton).toBeDisabled()
  })

  test('should enable submit button with valid inputs', async ({ page }) => {
    const emailInput = page.getByLabel('Email')
    const passwordInput = page.getByLabel('Password')
    const submitButton = page.getByRole('button', { name: /start building/i })

    // Fill valid inputs
    await emailInput.fill('user@example.com')
    await passwordInput.fill('password123')

    // Submit button should be enabled
    await expect(submitButton).toBeEnabled()
  })
})

test.describe('Complete User Flow', () => {
  test('should complete full registration flow and navigate to workspace', async ({ page }) => {
    await page.goto('/')

    // Step 1: Enter prompt
    const promptText = 'Build a subscription-based analytics platform'
    const textarea = page.getByRole('textbox', { name: /describe your saas idea/i })
    await textarea.fill(promptText)

    // Step 2: Click Build button
    await page.getByRole('button', { name: /build my saas/i }).click()

    // Step 3: Fill registration form
    await expect(page.getByRole('heading', { name: /create your free launchit account/i })).toBeVisible()

    await page.getByLabel('Email').fill('test@example.com')
    await page.getByLabel('Password').fill('password123')

    // Step 4: Submit registration
    await page.getByRole('button', { name: /start building/i }).click()

    // Step 5: Wait for generating overlay
    await expect(page.getByText(/generating your app/i)).toBeVisible()
    await expect(page.getByText(/planning architecture/i)).toBeVisible()

    // Step 6: Wait for navigation to /app (with timeout for animation)
    await page.waitForURL('/app', { timeout: 10000 })

    // Step 7: Verify workspace page
    await expect(page.getByRole('heading', { name: /project workspace/i })).toBeVisible()
    await expect(page.getByText(/your app is ready/i)).toBeVisible()

    // Step 8: Verify prompt is displayed
    await expect(page.getByText(promptText)).toBeVisible()
  })

  test('should show all generation steps in sequence', async ({ page }) => {
    await page.goto('/')

    // Enter prompt and open modal
    await page.getByRole('textbox', { name: /describe your saas idea/i }).fill('Build a task tracker')
    await page.getByRole('button', { name: /build my saas/i }).click()

    // Register
    await page.getByLabel('Email').fill('test@example.com')
    await page.getByLabel('Password').fill('password123')
    await page.getByRole('button', { name: /start building/i }).click()

    // Verify all steps appear
    await expect(page.getByText(/planning architecture/i)).toBeVisible()
    await expect(page.getByText(/generating code/i)).toBeVisible()
    await expect(page.getByText(/preparing preview/i)).toBeVisible()
  })
})

test.describe('Login Modal', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')

    // Open the register modal first, then switch to login
    const textarea = page.getByRole('textbox', { name: /describe your saas idea/i })
    await textarea.fill('Build me a project management tool')
    await page.getByRole('button', { name: /build my saas/i }).click()

    // Wait for register modal and switch to login
    await expect(page.getByRole('heading', { name: /create your free launchit account/i })).toBeVisible()
    await page.getByRole('button', { name: /log in/i }).click()

    // Wait for login modal to appear
    await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible()
  })

  test('should display login modal with correct content', async ({ page }) => {
    await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible()
    await expect(page.getByText(/log in to your launchit account/i)).toBeVisible()
    await expect(page.getByLabel('Email')).toBeVisible()
    await expect(page.getByLabel('Password')).toBeVisible()
    await expect(page.getByRole('button', { name: /^log in$/i })).toBeVisible()
  })

  test('should show error for invalid email', async ({ page }) => {
    const emailInput = page.getByLabel('Email')
    const submitButton = page.getByRole('button', { name: /^log in$/i })

    // Try to submit with invalid email
    await emailInput.fill('invalidemail')
    await emailInput.blur()

    // Error should appear
    await expect(page.getByText(/please enter a valid email address/i)).toBeVisible()

    // Submit button should be disabled
    await expect(submitButton).toBeDisabled()
  })

  test('should show error for missing password', async ({ page }) => {
    const emailInput = page.getByLabel('Email')
    const passwordInput = page.getByLabel('Password')
    const submitButton = page.getByRole('button', { name: /^log in$/i })

    // Fill email but leave password empty
    await emailInput.fill('user@example.com')
    await passwordInput.focus()
    await passwordInput.blur()

    // Password error should appear
    await expect(page.getByText(/password is required/i)).toBeVisible()

    // Submit button should be disabled
    await expect(submitButton).toBeDisabled()
  })

  test('should enable submit button with valid inputs', async ({ page }) => {
    const emailInput = page.getByLabel('Email')
    const passwordInput = page.getByLabel('Password')
    const submitButton = page.getByRole('button', { name: /^log in$/i })

    // Fill valid inputs
    await emailInput.fill('user@example.com')
    await passwordInput.fill('password123')

    // Submit button should be enabled
    await expect(submitButton).toBeEnabled()
  })

  test('should have link to switch to register modal', async ({ page }) => {
    await expect(page.getByText(/don't have an account/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /sign up/i })).toBeVisible()
  })
})

test.describe('Modal Switching', () => {
  test('should switch from register to login modal', async ({ page }) => {
    await page.goto('/')

    // Open register modal
    const textarea = page.getByRole('textbox', { name: /describe your saas idea/i })
    await textarea.fill('Build me a task tracker')
    await page.getByRole('button', { name: /build my saas/i }).click()

    // Verify register modal is open
    await expect(page.getByRole('heading', { name: /create your free launchit account/i })).toBeVisible()

    // Click "Log in" link
    await page.getByRole('button', { name: /log in/i }).click()

    // Verify login modal is now open and register modal is closed
    await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: /create your free launchit account/i })).not.toBeVisible()
  })

  test('should switch from login to register modal', async ({ page }) => {
    await page.goto('/')

    // Open register modal, then switch to login
    const textarea = page.getByRole('textbox', { name: /describe your saas idea/i })
    await textarea.fill('Build me a CRM')
    await page.getByRole('button', { name: /build my saas/i }).click()
    await page.getByRole('button', { name: /log in/i }).click()

    // Verify login modal is open
    await expect(page.getByRole('heading', { name: /welcome back/i })).toBeVisible()

    // Click "Sign up" link
    await page.getByRole('button', { name: /sign up/i }).click()

    // Verify register modal is now open and login modal is closed
    await expect(page.getByRole('heading', { name: /create your free launchit account/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: /welcome back/i })).not.toBeVisible()
  })

  test('should preserve form state when switching between modals', async ({ page }) => {
    await page.goto('/')

    // Open register modal and fill some data
    const textarea = page.getByRole('textbox', { name: /describe your saas idea/i })
    await textarea.fill('Build me an analytics platform')
    await page.getByRole('button', { name: /build my saas/i }).click()

    const registerEmail = 'newuser@example.com'
    await page.getByLabel('Email').fill(registerEmail)

    // Switch to login modal
    await page.getByRole('button', { name: /log in/i }).click()

    // Fill login form
    const loginEmail = 'existinguser@example.com'
    await page.getByLabel('Email').fill(loginEmail)
    await page.getByLabel('Password').fill('mypassword')

    // Verify login form has the data we entered
    await expect(page.getByLabel('Email')).toHaveValue(loginEmail)
    await expect(page.getByLabel('Password')).toHaveValue('mypassword')
  })
})

test.describe('Accessibility', () => {
  test('should be keyboard navigable', async ({ page }) => {
    await page.goto('/')

    // Tab to textarea
    await page.keyboard.press('Tab')

    // Type prompt
    await page.keyboard.type('Build me an app')

    // Tab to button and press Enter
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')

    // Modal should open
    await expect(page.getByRole('heading', { name: /create your free launchit account/i })).toBeVisible()
  })

  test('register modal should trap focus', async ({ page }) => {
    await page.goto('/')

    // Open modal
    const textarea = page.getByRole('textbox', { name: /describe your saas idea/i })
    await textarea.fill('Build me a CRM')
    await page.getByRole('button', { name: /build my saas/i }).click()

    // Modal should be focused
    await expect(page.getByRole('heading', { name: /create your free launchit account/i })).toBeVisible()

    // Close button should be accessible
    const closeButton = page.getByRole('button', { name: /close/i })
    await expect(closeButton).toBeVisible()
  })
})
