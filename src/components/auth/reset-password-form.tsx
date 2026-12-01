"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { resetPasswordSchema, type ResetPasswordInput } from "@/lib/auth/schema";
import {
  resetPasswordAction,
  completeForcedPasswordChangeAction,
} from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, CheckCircle2, Loader2, Lock, ShieldCheck } from "lucide-react";

interface ResetPasswordFormProps {
  mode?: "recovery" | "forced";
  userEmail?: string;
}

export function ResetPasswordForm({
  mode = "recovery",
  userEmail,
}: ResetPasswordFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = async (data: ResetPasswordInput) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res =
        mode === "forced"
          ? await completeForcedPasswordChangeAction(data)
          : await resetPasswordAction(data);

      if (res.error) {
        setErrorMessage(res.error);
        setIsSubmitting(false);
        return;
      }

      setSuccessMessage(res.message || "Password updated! Redirecting...");
      router.push(res.redirectTo || "/portal");
      router.refresh();
    } catch {
      setErrorMessage("Failed to update password. Please try again.");
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="w-full max-w-md mx-auto border-border/60 shadow-2xl backdrop-blur-md bg-card/95">
      <CardHeader className="space-y-2 text-center">
        <div className="mx-auto mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-600 text-white shadow-lg shadow-blue-600/25">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <CardTitle className="text-xl font-bold">
          {mode === "forced" ? "Set Your New Password" : "Create New Password"}
        </CardTitle>
        <CardDescription className="text-xs">
          {mode === "forced"
            ? `Welcome${userEmail ? ` (${userEmail})` : ""}! For your security, please replace your temporary password before entering the portal.`
            : "Choose a strong new password (at least 8 characters, 1 uppercase letter, and 1 number)."}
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
            <Label htmlFor="new-password" className="text-xs font-semibold">
              New Password
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 z-10 pointer-events-none h-4 w-4 text-muted-foreground" />
              <PasswordInput
                id="new-password"
                placeholder="Min. 8 chars, 1 uppercase, 1 digit"
                autoComplete="new-password"
                className="pl-9 h-10"
                disabled={isSubmitting}
                {...register("password")}
              />
            </div>
            {errors.password && (
              <p className="text-xs text-red-500 font-medium">{errors.password.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm-password" className="text-xs font-semibold">
              Confirm New Password
            </Label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 z-10 pointer-events-none h-4 w-4 text-muted-foreground" />
              <PasswordInput
                id="confirm-password"
                placeholder="Re-enter your new password"
                autoComplete="new-password"
                className="pl-9 h-10"
                disabled={isSubmitting}
                {...register("confirmPassword")}
              />
            </div>
            {errors.confirmPassword && (
              <p className="text-xs text-red-500 font-medium">{errors.confirmPassword.message}</p>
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
                Saving Password...
              </>
            ) : (
              "Save Password & Continue"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
