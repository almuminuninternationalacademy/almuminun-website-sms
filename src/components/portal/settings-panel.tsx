"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { changePasswordSchema, type ChangePasswordInput } from "@/lib/auth/schema";
import { changePasswordAction, signOutAction } from "@/lib/auth/actions";
import type { Profile } from "@/lib/auth/session";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, CheckCircle2, KeyRound, Loader2, Lock, LogOut, User } from "lucide-react";

interface SettingsPanelProps {
  profile: Profile;
  userEmail: string;
}

export function SettingsPanel({ profile, userEmail }: SettingsPanelProps) {
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isSigningOut, startSignOut] = React.useTransition();
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  const handleSignOut = () => {
    startSignOut(async () => {
      await signOutAction();
    });
  };

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (data: ChangePasswordInput) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await changePasswordAction(data);
      if (res.error) {
        setErrorMessage(res.error);
      } else {
        setSuccessMessage(res.message || "Your password has been changed successfully.");
        reset();
      }
    } catch {
      setErrorMessage("Failed to update password. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Account Settings</h1>
        <p className="text-xs text-muted-foreground mt-1">
          View your portal profile and update your account password.
        </p>
      </div>

      {/* Account Overview */}
      <Card className="border-border/70 shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <User className="h-4 w-4 text-blue-600" />
            <span>Profile Summary</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Institutional account details managed by Al-Muminun International Academy.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <span className="text-muted-foreground block">Full Name</span>
            <span className="font-semibold text-foreground">{profile.full_name}</span>
          </div>
          <div>
            <span className="text-muted-foreground block">Email Address</span>
            <span className="font-semibold text-foreground">{userEmail || "—"}</span>
          </div>
          {(profile.role === "parent" || profile.phone) && (
            <div>
              <span className="text-muted-foreground block">Phone Number</span>
              <span className="font-semibold text-foreground font-mono">
                {profile.phone || "Not set"}
              </span>
            </div>
          )}
          <div>
            <span className="text-muted-foreground block">Account Role</span>
            <Badge variant="secondary" className="uppercase text-[10px] font-bold mt-0.5">
              {profile.role}
            </Badge>
          </div>
          {profile.job_title && (
            <div>
              <span className="text-muted-foreground block">Designation</span>
              <span className="font-semibold text-foreground">{profile.job_title}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card className="border-border/70 shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-blue-600" />
            <span>Change Password</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Enter your current password and choose a new password (min. 8 characters, 1 uppercase letter, and 1 number).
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

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-md">
            <div className="space-y-1.5">
              <Label htmlFor="settings-current-password" className="text-xs font-semibold">
                Current Password
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 z-10 pointer-events-none h-4 w-4 text-muted-foreground" />
                <PasswordInput
                  id="settings-current-password"
                  autoComplete="current-password"
                  className="pl-9 h-9 text-xs"
                  disabled={isSubmitting}
                  {...register("currentPassword")}
                />
              </div>
              {errors.currentPassword && (
                <p className="text-xs text-red-500 font-medium">{errors.currentPassword.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-new-password" className="text-xs font-semibold">
                New Password
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 z-10 pointer-events-none h-4 w-4 text-muted-foreground" />
                <PasswordInput
                  id="settings-new-password"
                  autoComplete="new-password"
                  className="pl-9 h-9 text-xs"
                  disabled={isSubmitting}
                  {...register("newPassword")}
                />
              </div>
              {errors.newPassword && (
                <p className="text-xs text-red-500 font-medium">{errors.newPassword.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-confirm-password" className="text-xs font-semibold">
                Confirm New Password
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 z-10 pointer-events-none h-4 w-4 text-muted-foreground" />
                <PasswordInput
                  id="settings-confirm-password"
                  autoComplete="new-password"
                  className="pl-9 h-9 text-xs"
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
              disabled={isSubmitting || isSigningOut}
              className="h-9 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  Updating Password...
                </>
              ) : (
                "Update Password"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Session / Log out */}
      <Card className="border-red-500/30 bg-red-500/[0.03] shadow-xs">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold flex items-center gap-2 text-red-700 dark:text-red-400">
            <LogOut className="h-4 w-4" />
            <span>Session</span>
          </CardTitle>
          <CardDescription className="text-xs">
            Sign out of your Al-Muminun portal session on this browser. You will be returned to the sign-in page.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="destructive"
            onClick={handleSignOut}
            disabled={isSigningOut || isSubmitting}
            className="h-9 text-xs font-semibold gap-2 cursor-pointer"
          >
            {isSigningOut ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Logging out...
              </>
            ) : (
              <>
                <LogOut className="h-3.5 w-3.5" />
                <span>Log out</span>
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
