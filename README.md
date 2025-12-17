# LaunchIt - Prompt-First SaaS Landing Page

A production-ready "prompt-first" landing page built with Next.js 14+, TypeScript, and Tailwind CSS. This project demonstrates a modern onboarding flow with reverse registration and instant user gratification.

## Features

- **Prompt-First UX**: Users can type their SaaS idea before registering
- **Rotating Placeholders**: Animated typing effect showing example prompts
- **Reverse Onboarding**: Users interact with the product before signing up
- **Form Validation**: Real-time validation for email and password
- **Generating Overlay**: Simulated progress animation after registration
- **Accessible**: Keyboard navigation and ARIA labels throughout
- **Dark Theme**: Professional IDE-like appearance

## Tech Stack

- **Next.js 14+** with App Router
- **TypeScript** for type safety
- **Tailwind CSS** for styling
- **shadcn/ui** for accessible UI components
- **Playwright** for end-to-end testing

## Brand Colors

- Background: `#0B0E14`
- Surfaces: `#111827`
- Primary text: `#F8FAFC`
- Secondary text: `#9CA3AF`
- Accent (CTA): `#3B82F6`
- Success: `#22C55E`
- Warning: `#F59E0B`
- Error: `#EF4444`

## Getting Started

### Installation

```bash
npm install
```

### Development

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build

Create a production build:

```bash
npm run build
npm start
```

## Project Structure

```
LaunchIt/
├── app/
│   ├── app/
│   │   └── page.tsx          # Workspace page (/app route)
│   ├── globals.css            # Global styles with brand colors
│   ├── layout.tsx             # Root layout
│   └── page.tsx               # Landing page
├── components/
│   ├── ui/                    # shadcn/ui components
│   │   ├── button.tsx
│   │   ├── dialog.tsx
│   │   ├── input.tsx
│   │   ├── label.tsx
│   │   └── textarea.tsx
│   ├── GeneratingOverlay.tsx  # Progress animation overlay
│   ├── PromptIdeHero.tsx      # Main hero with prompt textarea
│   └── RegisterModal.tsx      # Registration modal with validation
├── lib/
│   └── utils.ts               # Utility functions
├── tests/
│   └── launchit.spec.ts       # Playwright E2E tests
├── playwright.config.ts       # Playwright configuration
└── package.json
```

## User Flow

1. **Landing Page**: User sees an IDE-like prompt textarea with rotating example prompts
2. **Type Prompt**: User enters their SaaS idea (no blocking, full interaction)
3. **Click "Build my SaaS"**: Opens registration modal while preserving the prompt
4. **Register**: User enters email and password with real-time validation
5. **Generating Overlay**: Shows animated progress steps (6-10 seconds)
6. **Workspace Page**: Navigates to `/app` with prompt preserved in localStorage

## Testing

### Run E2E Tests

```bash
# Install Playwright browsers (first time only)
npx playwright install

# Run tests
npm run test:e2e

# Run tests in UI mode
npx playwright test --ui

# Run tests in headed mode
npx playwright test --headed
```

### Test Coverage

The Playwright tests cover:
- Landing page rendering and interactions
- Form validation (invalid email, short password)
- Complete user flow from prompt to workspace
- Generation step animations
- Keyboard accessibility
- Focus management in modal

## Validation Rules

- **Email**: Must contain "@" symbol
- **Password**: Minimum 8 characters
- Submit button is disabled until all validations pass

## Accessibility

- Keyboard navigation support
- Focus trapping in modal
- ARIA labels on form fields
- Error messages linked to inputs
- Semantic HTML throughout

## Future Enhancements

- Code editor interface
- Live preview functionality
- One-click deployment
- Real authentication backend
- Project management features

## License

MIT
