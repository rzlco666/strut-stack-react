import { Eye, EyeSlash } from "@gravity-ui/icons";
import { strutKeys } from "@strut/core/hooks";
import {
  Button,
  Input,
  LocaleSwitcher,
  SegmentedControl,
  StrutLogo,
  ThemeSwitcher,
  useToast,
} from "@strut/ui-web";
import { Link, useNavigate } from "@tanstack/react-router";
import { useActionState, useState } from "react";
import { LoginShowcasePanel } from "../components/auth/LoginShowcasePanel";
import { LoginSocialRow } from "../components/auth/LoginSocialRow";
import { queryClient, strutHooks } from "../lib/api-client";
import { authClient, extractAuthErrorCode } from "../lib/auth-client";
import { usePreferences, useT } from "../lib/preferences";

export function LoginPage() {
  return <LoginForm />;
}

function LoginForm() {
  const { theme, setTheme, locale, setLocale } = usePreferences();
  const { t } = useT();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { data: settings } = strutHooks.usePublicSettings();
  const allowSignUp = settings?.allowPublicSignUp ?? true;

  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickPending, setQuickPending] = useState(false);

  const activeTab = allowSignUp ? tab : "signin";

  const completeAuth = async (title: string) => {
    await queryClient.invalidateQueries({ queryKey: strutKeys.me });
    toast({ title });
    await navigate({ to: "/dashboard" });
  };

  const [actionError, formAction, isActionPending] = useActionState<
    string | null,
    FormData
  >(async () => {
    setQuickError(null);
    try {
      const res =
        activeTab === "signin"
          ? await authClient.signIn.email({ email, password })
          : await authClient.signUp.email({ name, email, password });
      if (res.error) {
        const code = extractAuthErrorCode(res.error);
        const msg = t(`error.${code}` as Parameters<typeof t>[0]);
        toast({ title: t("common.errorTitle"), description: msg });
        return msg;
      }
      await completeAuth(
        activeTab === "signin"
          ? t("auth.welcomeBack")
          : t("auth.accountCreated"),
      );
      return null;
    } catch {
      const msg = t("error.INTERNAL_ERROR");
      toast({ title: t("common.errorTitle"), description: msg });
      return msg;
    }
  }, null);

  const pending = isActionPending || quickPending;
  const error = actionError ?? quickError;

  const signInWith = async (targetEmail: string, targetPassword: string) => {
    setQuickError(null);
    setQuickPending(true);
    try {
      const res = await authClient.signIn.email({
        email: targetEmail,
        password: targetPassword,
      });
      if (res.error) {
        const code = extractAuthErrorCode(res.error);
        const msg = t(`error.${code}` as Parameters<typeof t>[0]);
        setQuickError(msg);
        toast({ title: t("common.errorTitle"), description: msg });
        return;
      }
      await completeAuth(t("auth.welcomeBack"));
    } catch {
      const msg = t("error.INTERNAL_ERROR");
      setQuickError(msg);
      toast({ title: t("common.errorTitle"), description: msg });
    } finally {
      setQuickPending(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-surface text-text-primary lg:grid-cols-2">
      <div className="flex flex-col justify-between p-6 sm:p-10">
        <header className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-control bg-primary-bg text-primary-fg">
              <StrutLogo size={15} />
            </span>
            <span className="text-body font-semibold tracking-tight text-text-primary">
              {settings?.appName ?? t("app.name")}
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeSwitcher value={theme} onChange={setTheme} />
            <LocaleSwitcher value={locale} onChange={setLocale} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[390px] py-8">
          <div className="mb-6 space-y-1.5">
            <h1 className="font-display text-[36px] leading-[1.06] tracking-[-0.02em] text-text-primary">
              {activeTab === "signin"
                ? t("auth.heroTitle")
                : t("auth.signUpTitle")}
            </h1>
            <p className="text-body text-text-secondary">
              {activeTab === "signin"
                ? t("auth.heroSubtitle")
                : t("auth.signUpSubtitle")}
            </p>
          </div>

          {allowSignUp ? (
            <div className="mb-5">
              <SegmentedControl
                value={activeTab}
                onChange={(v) => {
                  setTab(v);
                  setQuickError(null);
                }}
                options={[
                  { value: "signin", label: t("auth.signIn") },
                  { value: "signup", label: t("auth.signUp") },
                ]}
              />
            </div>
          ) : null}

          <LoginSocialRow
            disabled={pending}
            onProviderClick={(provider) =>
              toast({ title: provider, description: t("auth.ssoDevNote") })
            }
          />

          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-border-hairline" />
            <span className="text-meta text-text-muted">
              {t("auth.orEmail")}
            </span>
            <span className="h-px flex-1 bg-border-hairline" />
          </div>

          <form action={formAction} className="space-y-3.5">
            {activeTab === "signup" ? (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1.5 block text-meta font-medium text-text-secondary"
                >
                  {t("auth.name")}
                </label>
                <Input
                  id="auth-name"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            ) : null}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1.5 block text-meta font-medium text-text-secondary"
              >
                {t("auth.email")}
              </label>
              <Input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1.5 block text-meta font-medium text-text-secondary"
              >
                {t("auth.password")}
              </label>
              <div className="relative">
                <Input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword
                      ? t("auth.hidePassword")
                      : t("auth.showPassword")
                  }
                  className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-text-muted transition-colors hover:text-text-primary"
                >
                  {showPassword ? (
                    <EyeSlash className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error ? (
              <p className="rounded-control bg-destructive-soft px-3 py-2 text-meta text-destructive">
                {error}
              </p>
            ) : null}

            <Button
              type="submit"
              size="lg"
              disabled={pending}
              className="w-full"
            >
              {pending
                ? activeTab === "signin"
                  ? t("auth.signingIn")
                  : t("auth.creatingAccount")
                : activeTab === "signin"
                  ? t("auth.signIn")
                  : t("auth.signUp")}
            </Button>
          </form>

          {import.meta.env.DEV ? (
            <div className="mt-6 rounded-card border border-border-hairline bg-surface-secondary/50 p-3">
              <p className="mb-2 text-meta font-medium text-text-muted">
                {t("auth.quickDev")}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pending}
                  onClick={() => signInWith("admin@strut.dev", "Admin123!")}
                >
                  {t("auth.signInAdmin")}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pending}
                  onClick={() => signInWith("member@strut.dev", "Member123!")}
                >
                  {t("auth.signInMember")}
                </Button>
              </div>
            </div>
          ) : null}
        </main>

        <footer className="text-meta text-text-muted">
          Protected by Better Auth · Session cookies + CSRF origin guard
        </footer>
      </div>

      <LoginShowcasePanel />
    </div>
  );
}
