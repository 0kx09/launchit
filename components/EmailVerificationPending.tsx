"use client"

import { Mail, ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"

interface EmailVerificationPendingProps {
  onBackToHome: () => void
}

export function EmailVerificationPending({ onBackToHome }: EmailVerificationPendingProps) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="max-w-md w-full space-y-8 text-center">
        <div className="flex justify-center">
          <div className="rounded-full bg-primary/10 p-6">
            <Mail className="w-12 h-12 text-primary" />
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">
            Check your email
          </h1>
          <p className="text-muted-foreground text-lg">
            We've sent you a verification link to confirm your email address.
          </p>
        </div>

        <div className="space-y-4 text-left bg-muted/50 p-6 rounded-lg">
          <div className="space-y-2">
            <h2 className="font-semibold">Next steps:</h2>
            <ol className="space-y-2 text-sm text-muted-foreground list-decimal list-inside">
              <li>Open your email inbox</li>
              <li>Find the email from LaunchIt</li>
              <li>Click the verification link</li>
              <li>You'll be redirected back to start building your app</li>
            </ol>
          </div>
        </div>

        <div className="space-y-3 text-sm text-muted-foreground">
          <p>
            Didn't receive the email? Check your spam folder or contact support.
          </p>
        </div>

        <Button
          onClick={onBackToHome}
          variant="outline"
          className="w-full"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Home
        </Button>
      </div>
    </div>
  )
}
