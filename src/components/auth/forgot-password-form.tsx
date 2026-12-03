"use client";

import * as React from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  forgotPasswordIdentifierSchema,
  type ForgotPasswordIdentifierInput,
} from "@/lib/auth/schema";
import { requestPasswordResetAction } from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail, KeyRound } from "lucide-react";

export function ForgotPasswordForm() {
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordIdentifierInput>({
    resolver: zodResolver(forgotPasswordIdentifierSchema),
    defaultValues: { identifier: "" },
  });

  const onSubmit = async (data: ForgotPasswordIdentifierInput) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await requestPasswordResetAction(data);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setSuccessMessage(
          res.message ||
            "If an account exists for that email or phone number, a password reset link has been sent to the registered email address."
        );
      }
    } catch {
      setErrorMessage("Unable to process your request right now. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="w-full max-w-md mx-auto border-border/60 shadow-2xl backdrop-blur-md bg-card/95">
      <CardHeader className="space-y-2 text-center">
        <div className="mx-auto mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-600 text-white shadow-lg shadow-blue-600/25">
          <KeyRound className="h-6 w-6" />
        </div>
        <CardTitle className="text-xl font-bold">Reset Your Password</CardTitle>
        <CardDescription className="text-xs">
          Enter your email address (or registered Nigerian phone number for Parents). We&apos;ll send a link to set a new password.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {errorMessage && (
          <div className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="forgot-identifier" className="text-xs font-semibold">
              Email Address or Phone Number
            </Label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="forgot-identifier"
                type="text"
                inputMode="email"
                placeholder="e.g. you@example.com or 08031234567"
                autoComplete="username"
                className="pl-9 h-10"
                disabled={isSubmitting}
                {...register("identifier")}
              />
            </div>
            {errors.identifier && (
              <p className="text-xs text-red-500 font-medium">{errors.identifier.message}</p>
            )}
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-10 font-semibold bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 text-white cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Sending Reset Link...
              </>
            ) : (
              "Send Password Reset Link"
            )}
          </Button>
        </form>

        <p className="text-[11px] text-center text-muted-foreground pt-1">
          If you don&apos;t have an email on your account, contact the school office to reset your password.
        </p>
      </CardContent>

      <CardFooter className="flex items-center justify-center gap-4 border-t border-border/50 pt-4 text-xs">
        <Link href="/login" className="text-muted-foreground hover:text-foreground flex items-center gap-1">
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Staff Login</span>
        </Link>
        <span className="text-muted-foreground/40">•</span>
        <Link href="/login/parent" className="text-blue-600 dark:text-blue-400 hover:underline">
          Parent Login
        </Link>
      </CardFooter>
    </Card>
  );
}
