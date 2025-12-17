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
import { signIn } from "@/lib/supabase/auth"

interface LoginModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
  onSwitchToRegister?: () => void
}

export function LoginModal({
  open,
  onOpenChange,
  onSuccess,
  onSwitchToRegister,
}: LoginModalProps) {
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
      await signIn(email, password)
      setIsSubmitting(false)
      onSuccess()
    } catch (error: any) {
      setIsSubmitting(false)
      setGeneralError(error.message || "Invalid email or password")
    }
  }

  const isFormValid = email && password && !emailError && !passwordError

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-2xl">Welcome back</DialogTitle>
          <DialogDescription className="text-base">
            Log in to your LaunchIt account
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 mt-4">
          {/* Email Field */}
          <div className="space-y-2">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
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
              aria-describedby={emailError ? "login-email-error" : undefined}
            />
            {emailError && (
              <p id="login-email-error" className="text-sm text-destructive">
                {emailError}
              </p>
            )}
          </div>

          {/* Password Field */}
          <div className="space-y-2">
            <Label htmlFor="login-password">Password</Label>
            <Input
              id="login-password"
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
              aria-describedby={
                passwordError ? "login-password-error" : undefined
              }
            />
            {passwordError && (
              <p id="login-password-error" className="text-sm text-destructive">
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
                Logging in...
              </>
            ) : (
              "Log in"
            )}
          </Button>

          {/* Switch to Register */}
          {onSwitchToRegister && (
            <p className="text-center text-sm text-muted-foreground">
              Don't have an account?{" "}
              <button
                type="button"
                onClick={onSwitchToRegister}
                className="text-primary underline-offset-4 hover:underline"
              >
                Sign up
              </button>
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  )
}
