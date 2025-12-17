"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2 } from "lucide-react"
import { signUp } from "@/lib/supabase/auth"

interface RegisterModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: (emailConfirmed: boolean) => void
  onSwitchToLogin?: () => void
}

export function RegisterModal({
  open,
  onOpenChange,
  onSuccess,
  onSwitchToLogin,
}: RegisterModalProps) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [emailError, setEmailError] = useState("")
  const [passwordError, setPasswordError] = useState("")
  const [generalError, setGeneralError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Reset form when modal opens/closes
  useEffect(() => {
    if (!open) {
      setEmail("")
      setPassword("")
      setEmailError("")
      setPasswordError("")
      setGeneralError("")
      setIsSubmitting(false)
    }
  }, [open])

  // Validate email
  const validateEmail = (value: string): boolean => {
    if (!value) {
      setEmailError("Email is required")
      return false
    }
    if (!value.includes("@")) {
      setEmailError("Please enter a valid email address")
      return false
    }
    setEmailError("")
    return true
  }

  // Validate password
  const validatePassword = (value: string): boolean => {
    if (!value) {
      setPasswordError("Password is required")
      return false
    }
    if (value.length < 8) {
      setPasswordError("Password must be at least 8 characters")
      return false
    }
    setPasswordError("")
    return true
  }

  // Handle email blur
  const handleEmailBlur = () => {
    if (email) validateEmail(email)
  }

  // Handle password blur
  const handlePasswordBlur = () => {
    if (password) validatePassword(password)
  }

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const isEmailValid = validateEmail(email)
    const isPasswordValid = validatePassword(password)

    if (!isEmailValid || !isPasswordValid) {
      return
    }

    setIsSubmitting(true)
    setGeneralError("")

    try {
      const data = await signUp(email, password)
      setIsSubmitting(false)

      // Check if user has a session (email confirmed) or needs to verify email
      const hasSession = !!data.session
      onSuccess(hasSession)
    } catch (error: any) {
      setIsSubmitting(false)
      setGeneralError(error.message || "An error occurred during registration")
    }
  }

  const isFormValid = email && password && !emailError && !passwordError

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-2xl">
            Create your free LaunchIt account
          </DialogTitle>
          <DialogDescription className="text-base">
            Start your 3-day free trial with 150 credits.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          {/* Email Field */}
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (emailError) validateEmail(e.target.value)
              }}
              onBlur={handleEmailBlur}
              className={emailError ? "border-destructive" : ""}
              disabled={isSubmitting}
              aria-invalid={!!emailError}
              aria-describedby={emailError ? "email-error" : undefined}
            />
            {emailError && (
              <p id="email-error" className="text-sm text-destructive">
                {emailError}
              </p>
            )}
          </div>

          {/* Password Field */}
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                if (passwordError) validatePassword(e.target.value)
              }}
              onBlur={handlePasswordBlur}
              className={passwordError ? "border-destructive" : ""}
              disabled={isSubmitting}
              aria-invalid={!!passwordError}
              aria-describedby={passwordError ? "password-error" : undefined}
            />
            {passwordError && (
              <p id="password-error" className="text-sm text-destructive">
                {passwordError}
              </p>
            )}
          </div>

          {/* General Error */}
          {generalError && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              {generalError}
            </div>
          )}

          {/* Submit Button */}
          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={!isFormValid || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Creating account...
              </>
            ) : (
              "Start building"
            )}
          </Button>

          {/* Subtext */}
          <p className="text-center text-sm text-muted-foreground">
            No credit card required
          </p>

          {/* Switch to Login */}
          {onSwitchToLogin && (
            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <button
                type="button"
                onClick={onSwitchToLogin}
                className="text-primary underline-offset-4 hover:underline"
              >
                Log in
              </button>
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  )
}
