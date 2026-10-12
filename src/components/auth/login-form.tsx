"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
import {
  loginSchema,
  initialAdminSetupSchema,
  type LoginInput,
  type InitialAdminSetupInput,
} from "@/lib/auth/schema";
import {
  loginAction,
  initialAdminSetupAction,
  sendParentOtpAction,
  verifyParentOtpAction,
} from "@/lib/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Lock,
  Mail,
  User,
  ShieldCheck,
  Briefcase,
  AlertCircle,
  Loader2,
  KeyRound,
  HeartHandshake,
  ArrowRight,
  MailCheck,
  CheckCircle2,
} from "lucide-react";

interface LoginFormProps {
  initialSetupRequired?: boolean;
  defaultRoleTab?: "staff" | "parent";
  forcedMode?: "login" | "setup";
}

export function LoginForm({
  defaultRoleTab = "staff",
  forcedMode,
}: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  // Role Tab: staff vs parent
  const [roleTab, setRoleTab] = React.useState<"staff" | "parent">(defaultRoleTab);

  // Parent OTP state
  const [parentEmail, setParentEmail] = React.useState("");
  const [parentOtpCode, setParentOtpCode] = React.useState("");
  const [parentOtpSent, setParentOtpSent] = React.useState(false);

  // Mode: regular login vs initial setup
  const [mode, setMode] = React.useState<"login" | "setup">(forcedMode ?? "login");

  // Initial admin setup completion state (awaiting email confirmation)
  const [setupSuccessEmail, setSetupSuccessEmail] = React.useState<string | null>(null);

  // Standard Login Form
  const {
    register: registerLogin,
    handleSubmit: handleLoginSubmit,
    formState: { errors: loginErrors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  // Initial Admin Setup Form
  const {
    register: registerSetup,
    handleSubmit: handleSetupSubmit,
    formState: { errors: setupErrors },
  } = useForm<InitialAdminSetupInput>({
    resolver: zodResolver(initialAdminSetupSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      jobTitle: "Director",
    },
  });

  const onLogin = async (data: LoginInput) => {
    try {
      setIsSubmitting(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      const res = await loginAction(data);
      if (res.error) {
        setErrorMessage(res.error);
        setIsSubmitting(false);
        return;
      }

      setSuccessMessage("Authentication successful. Redirecting to your dashboard...");
      const nextUrl = searchParams.get("next") || res.redirectTo || "/portal";
      router.push(nextUrl);
      router.refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred.";
      setErrorMessage(msg);
      setIsSubmitting(false);
    }
  };

  const onSetup = async (data: InitialAdminSetupInput) => {
    try {
      setIsSubmitting(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      const res = await initialAdminSetupAction(data);
      if (res.error) {
        setErrorMessage(res.error);
        setIsSubmitting(false);
        return;
      }

      if (res.requiresEmailConfirmation) {
        setIsSubmitting(false);
        setSetupSuccessEmail(data.email);
        return;
      }

      setSuccessMessage("Administrator account initialized! Redirecting to portal...");
      router.push(res.redirectTo || "/portal/admin");
      router.refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to initialize administrator.";
      setErrorMessage(msg);
      setIsSubmitting(false);
    }
  };

  const onSendParentOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentEmail || !parentEmail.includes("@")) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      const res = await sendParentOtpAction(parentEmail);
      setIsSubmitting(false);

      if (res.error) {
        setErrorMessage(res.error);
        return;
      }

      setParentOtpSent(true);
      setSuccessMessage(res.message || "A verification code or sign-in link has been sent to your email.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to send sign-in link.";
      setErrorMessage(msg);
      setIsSubmitting(false);
    }
  };

  const onVerifyParentOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentOtpCode) {
      setErrorMessage("Please enter the verification code sent to your email.");
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMessage(null);

      const res = await verifyParentOtpAction(parentEmail, parentOtpCode);
      if (res.error) {
        setErrorMessage(res.error);
        setIsSubmitting(false);
        return;
      }

      setSuccessMessage("Verification successful! Opening Parent Portal...");
      router.push(res.redirectTo || "/portal/parent");
      router.refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Verification failed.";
      setErrorMessage(msg);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <Card className="border-border/60 shadow-2xl backdrop-blur-md bg-card/95 transition-all duration-300">
        <CardHeader className="space-y-2 pb-4 text-center">
          <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-700 via-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-600/25 ring-1 ring-white/20">
            {setupSuccessEmail ? (
              <MailCheck className="h-7 w-7 text-emerald-300" />
            ) : mode === "setup" ? (
              <ShieldCheck className="h-7 w-7 text-white" />
            ) : roleTab === "parent" ? (
              <HeartHandshake className="h-7 w-7 text-white" />
            ) : (
              <ShieldCheck className="h-7 w-7 text-white" />
            )}
          </div>

          <div className="flex items-center justify-center gap-2">
            <CardTitle className="text-2xl font-bold tracking-tight text-foreground">
              {setupSuccessEmail
                ? "Check Your Email"
                : mode === "setup"
                ? "System Initial Setup"
                : roleTab === "parent"
                ? "Parent & Guardian Portal"
                : "Staff Portal Login"}
            </CardTitle>
          </div>

          <CardDescription className="text-sm text-muted-foreground">
            {setupSuccessEmail
              ? "Please confirm your email address to activate your administrator credentials."
              : mode === "setup"
              ? "Provision the initial Director / Administrator account for Al-Muminun International Academy."
              : roleTab === "parent"
              ? "Access published term report cards, academic grades, and attendance for your enrolled children."
              : "Enter your institutional credentials to access your administrative or teaching dashboard."}
          </CardDescription>

          {/* Role Switcher Tabs (Staff vs Parent) */}
          {mode === "login" && !setupSuccessEmail && (
            <div className="flex rounded-lg bg-muted p-1 text-xs font-semibold mt-2">
              <button
                type="button"
                onClick={() => {
                  setRoleTab("staff");
                  setErrorMessage(null);
                  setSuccessMessage(null);
                }}
                className={`flex-1 py-1.5 rounded-md transition-all cursor-pointer ${
                  roleTab === "staff"
                    ? "bg-background text-foreground shadow-xs font-bold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Staff & Teachers
              </button>
              <button
                type="button"
                onClick={() => {
                  setRoleTab("parent");
                  setErrorMessage(null);
                  setSuccessMessage(null);
                }}
                className={`flex-1 py-1.5 rounded-md transition-all cursor-pointer ${
                  roleTab === "parent"
                    ? "bg-blue-600 text-white shadow-xs font-bold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Parents & Guardians
              </button>
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-4 pt-2">
          {/* Status Alert Banners */}
          {errorMessage && (
            <div
              id="login-error-alert"
              className="flex items-start gap-2.5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400 animate-in fade-in-50"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed font-medium">{errorMessage}</div>
            </div>
          )}

          {successMessage && (
            <div
              id="login-success-alert"
              className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-600 dark:text-emerald-400 animate-in fade-in-50"
            >
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed font-medium">{successMessage}</div>
            </div>
          )}

          {/* Mode Switching */}
          {mode === "login" && roleTab === "parent" ? (
            /* Parent Portal OTP / Magic Link Form */
            <div className="space-y-4">
              {!parentOtpSent ? (
                <form onSubmit={onSendParentOtp} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="parent-login-email" className="text-xs font-semibold text-foreground/90">
                      Parent Email Address
                    </Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="parent-login-email"
                        type="email"
                        required
                        placeholder="parent@example.com"
                        value={parentEmail}
                        onChange={(e) => setParentEmail(e.target.value)}
                        className="pl-9 h-10 transition-colors focus-visible:ring-blue-600"
                        disabled={isSubmitting}
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      Enter the email address registered during your child&apos;s admission.
                    </p>
                  </div>

                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-10 font-semibold bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 text-white shadow-md shadow-blue-700/20 transition-all cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Verifying Enrolment...
                      </>
                    ) : (
                      <span className="flex items-center gap-1.5">
                        <span>Send Sign-in Code / Link</span>
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    )}
                  </Button>
                </form>
              ) : (
                <form onSubmit={onVerifyParentOtp} className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="parent-otp-code" className="text-xs font-semibold text-foreground/90">
                        Enter Verification Code (OTP)
                      </Label>
                      <button
                        type="button"
                        onClick={() => setParentOtpSent(false)}
                        className="text-[11px] text-blue-600 dark:text-sky-400 hover:underline"
                      >
                        Change Email
                      </button>
                    </div>
                    <div className="relative">
                      <KeyRound className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="parent-otp-code"
                        type="text"
                        required
                        placeholder="6-digit verification code"
                        value={parentOtpCode}
                        onChange={(e) => setParentOtpCode(e.target.value)}
                        className="pl-9 h-10 font-mono tracking-widest text-center text-base"
                        disabled={isSubmitting}
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      Check your email ({parentEmail}) for the one-time code or click the sign-in link directly.
                    </p>
                  </div>

                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-10 font-semibold bg-blue-600 hover:bg-blue-500 text-white shadow-md cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Verifying...
                      </>
                    ) : (
                      "Verify & Enter Parent Portal"
                    )}
                  </Button>
                </form>
              )}

              <div className="p-3 bg-muted/40 rounded-lg text-[11px] text-muted-foreground leading-snug">
                <p>
                  <strong>Note for Parents:</strong> Parent portal access is activated exclusively once an applicant is approved and converted by the school administration. If you have not submitted an admission application for your child, please apply online first.
                </p>
              </div>
            </div>
          ) : mode === "login" ? (
            <form id="portal-login-form" onSubmit={handleLoginSubmit(onLogin)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="login-email" className="text-xs font-semibold text-foreground/90">
                  Institutional Email
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="login-email"
                    type="email"
                    placeholder="e.g. director@almuminun.edu"
                    autoComplete="email"
                    className="pl-9 h-10 transition-colors focus-visible:ring-blue-600"
                    disabled={isSubmitting}
                    {...registerLogin("email")}
                  />
                </div>
                {loginErrors.email && (
                  <p className="text-xs text-red-500 font-medium mt-1">
                    {loginErrors.email.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-password" className="text-xs font-semibold text-foreground/90">
                    Password
                  </Label>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="login-password"
                    type="password"
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="pl-9 h-10 transition-colors focus-visible:ring-blue-600"
                    disabled={isSubmitting}
                    {...registerLogin("password")}
                  />
                </div>
                {loginErrors.password && (
                  <p className="text-xs text-red-500 font-medium mt-1">
                    {loginErrors.password.message}
                  </p>
                )}
              </div>

              <Button
                id="login-submit-button"
                type="submit"
                disabled={isSubmitting}
                className="w-full h-10 font-semibold bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 text-white shadow-md shadow-blue-700/20 transition-all cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  "Sign In to Portal"
                )}
              </Button>
            </form>
          ) : setupSuccessEmail ? (
            /* Setup Confirmation Screen */
            <div className="space-y-4 py-1 text-center animate-in fade-in-50">
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 space-y-2">
                <div className="flex items-center justify-center gap-2 font-semibold text-sm text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Administrator Account Created</span>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  A verification email has been dispatched to:
                </p>
                <div className="inline-block px-3 py-1 bg-background/90 border border-border rounded-md text-xs font-mono font-medium text-foreground break-all shadow-xs">
                  {setupSuccessEmail}
                </div>
              </div>

              <div className="rounded-xl bg-muted/40 border border-border/60 p-4 text-left space-y-2">
                <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">
                  How to complete your login:
                </h4>
                <ol className="text-xs text-muted-foreground space-y-2 list-decimal list-inside leading-relaxed">
                  <li>
                    Open your email inbox and locate the confirmation message from <strong>Al-Muminun International Academy</strong>.
                  </li>
                  <li>
                    Click the <strong>Confirm your mail</strong> button or link to verify your email.
                  </li>
                  <li>
                    Once verified, log in with your email and password on the Staff Portal.
                  </li>
                </ol>
              </div>

              <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-lg text-[11px] text-blue-900 dark:text-blue-300 leading-normal text-left">
                <strong>Tab Guidance:</strong> You may now safely <strong>close this browser tab</strong>. If you prefer to stay on this screen, click below to proceed to the Staff Login screen.
              </div>

              <div className="space-y-2 pt-1">
                <Button
                  type="button"
                  onClick={() => {
                    setSetupSuccessEmail(null);
                    setMode("login");
                    setRoleTab("staff");
                    setErrorMessage(null);
                    setSuccessMessage("Email confirmation sent. Please log in after confirming your email.");
                  }}
                  className="w-full h-10 font-semibold bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 text-white shadow-md shadow-blue-700/20 cursor-pointer"
                >
                  <span className="flex items-center justify-center gap-1.5">
                    <span>Proceed to Staff Login</span>
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    window.close();
                  }}
                  className="w-full h-9 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Close This Tab
                </Button>
                <p className="text-[10px] text-muted-foreground/70">
                  (If your browser prevents closing tabs automatically, you may close this window manually)
                </p>
              </div>
            </div>
          ) : (
            /* Initial Admin Setup Form */
            <form id="portal-setup-form" onSubmit={handleSetupSubmit(onSetup)} className="space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="setup-name" className="text-xs font-semibold text-foreground/90">
                  Administrator Full Name
                </Label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="setup-name"
                    type="text"
                    placeholder="e.g. Alhaji Yusuf Abdussalam"
                    className="pl-9 h-10"
                    disabled={isSubmitting}
                    {...registerSetup("fullName")}
                  />
                </div>
                {setupErrors.fullName && (
                  <p className="text-xs text-red-500 font-medium mt-1">
                    {setupErrors.fullName.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="setup-title" className="text-xs font-semibold text-foreground/90">
                  Official Role / Job Title
                </Label>
                <div className="relative">
                  <Briefcase className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="setup-title"
                    type="text"
                    placeholder="Director"
                    className="pl-9 h-10"
                    disabled={isSubmitting}
                    {...registerSetup("jobTitle")}
                  />
                </div>
                {setupErrors.jobTitle && (
                  <p className="text-xs text-red-500 font-medium mt-1">
                    {setupErrors.jobTitle.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="setup-email" className="text-xs font-semibold text-foreground/90">
                  Administrative Email
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="setup-email"
                    type="email"
                    placeholder="director@almuminun.edu"
                    className="pl-9 h-10"
                    disabled={isSubmitting}
                    {...registerSetup("email")}
                  />
                </div>
                {setupErrors.email && (
                  <p className="text-xs text-red-500 font-medium mt-1">
                    {setupErrors.email.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="setup-password" className="text-xs font-semibold text-foreground/90">
                  Master Password (min. 8 chars, 1 uppercase, 1 digit)
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="setup-password"
                    type="password"
                    placeholder="••••••••"
                    className="pl-9 h-10"
                    disabled={isSubmitting}
                    {...registerSetup("password")}
                  />
                </div>
                {setupErrors.password && (
                  <p className="text-xs text-red-500 font-medium mt-1">
                    {setupErrors.password.message}
                  </p>
                )}
              </div>

              <Button
                id="setup-submit-button"
                type="submit"
                disabled={isSubmitting}
                className="w-full h-10 font-semibold bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white shadow-md shadow-emerald-700/20 transition-all cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Initializing Administrator...
                  </>
                ) : (
                  "Create Initial Administrator"
                )}
              </Button>
            </form>
          )}
        </CardContent>

        <CardFooter className="flex flex-col border-t border-border/40 pt-4 pb-5 text-center">
          {mode === "setup" && !setupSuccessEmail && (
            <button
              type="button"
              onClick={() => {
                setErrorMessage(null);
                setSuccessMessage(null);
                setMode("login");
              }}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 underline underline-offset-4 cursor-pointer"
            >
              ← Return to standard staff login
            </button>
          )}

          <p className="text-[11px] text-muted-foreground/80 mt-2">
            Al-Muminun International Academy • Suleja, Niger State
          </p>

          <p className="text-[10px] text-muted-foreground/70 mt-1">
            Engineered by <span className="font-medium text-foreground/80">Edgetechnical Solutions Limited</span> • Tel:{" "}
            <a href="tel:08102301860" className="text-blue-600 dark:text-blue-400 hover:underline">
              08102301860
            </a>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
