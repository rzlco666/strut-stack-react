import { Eye, EyeSlash } from "@gravity-ui/icons";
import { isTranslationKey } from "@strut/core";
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
import { useActionState, useEffect, useRef, useState } from "react";
import { LoginShowcasePanel } from "../components/auth/LoginShowcasePanel";
import { LoginSocialRow } from "../components/auth/LoginSocialRow";
import {
  queryClient,
  setClientWorkspaceId,
  strutHooks,
} from "../lib/api-client";
import {
  authClient,
  extractAuthErrorCode,
  useAuthSession,
} from "../lib/auth-client";
import { loadDisplayFonts } from "../lib/font-loader";
import { usePreferences, useT } from "../lib/preferences";

export function LoginPage() {
  return <LoginForm />;
}

function resolveAuthError(
  authErr: { code?: string | undefined; message?: string | undefined },
  t: ReturnType<typeof useT>["t"],
) {
  const code = extractAuthErrorCode(authErr);
  const key = `error.${code}`;
  if (isTranslationKey(key)) return t(key);
  return authErr.message || t("error.UNAUTHORIZED");
}

function useLoginRedirect(
  isSessionPending: boolean,
  hasUser: boolean,
  redirectedRef: React.RefObject<boolean>,
) {
  const { t } = useT();
  const { toast } = useToast();
  const navigate = useNavigate();
  useEffect(() => {
    if (isSessionPending || !hasUser || redirectedRef.current) return;
    redirectedRef.current = true;
    toast({
      title: t("auth.alreadySignedIn"),
      description: t("auth.alreadySignedInDesc"),
    });
    void navigate({ to: "/dashboard", replace: true });
  }, [isSessionPending, hasUser, redirectedRef, navigate, toast, t]);
}

function useQuickSignIn(
  completeAuth: (title: string) => Promise<void>,
  setQuickError: (msg: string | null) => void,
  setQuickPending: (v: boolean) => void,
) {
  const { t } = useT();
  const { toast } = useToast();
  return async (targetEmail: string, targetPassword: string) => {
    setQuickError(null);
    setQuickPending(true);
    try {
      const res = await authClient.signIn.email({
        email: targetEmail,
        password: targetPassword,
      });
      if (res.error) {
        const msg = resolveAuthError(res.error, t);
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
}

function resolveSubmitLabel(
  pending: boolean,
  activeTab: "signin" | "signup",
  t: ReturnType<typeof useT>["t"],
) {
  if (pending) {
    return activeTab === "signin"
      ? t("auth.signingIn")
      : t("auth.creatingAccount");
  }
  return activeTab === "signin" ? t("auth.signIn") : t("auth.signUp");
}

function PasswordEyeIcon({ show }: { show: boolean }) {
  return show ? <EyeSlash className="h-4 w-4" /> : <Eye className="h-4 w-4" />;
}

function LoginForm() {
  useEffect(() => {
    void loadDisplayFonts();
  }, []);

  const { theme, setTheme, locale, setLocale } = usePreferences();
  const { t } = useT();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { data: settings } = strutHooks.usePublicSettings();
  const { data: session, isPending: isSessionPending } = useAuthSession();
  const redirectedRef = useRef(false);
  const allowSignUp = settings?.allowPublicSignUp ?? false;

  useLoginRedirect(isSessionPending, Boolean(session?.user), redirectedRef);

  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickPending, setQuickPending] = useState(false);

  const activeTab = allowSignUp ? tab : "signin";

  const completeAuth = async (title: string) => {
    redirectedRef.current = true;
    setClientWorkspaceId(null);
    queryClient.clear();
    await queryClient.invalidateQueries({ queryKey: strutKeys.me });
    toast({ title });
    await navigate({ to: "/dashboard" });
  };

  // resolved at module scope via resolveAuthError(err, t)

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
        const msg = resolveAuthError(res.error, t);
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

  const signInWith = useQuickSignIn(
    completeAuth,
    setQuickError,
    setQuickPending,
  );

  if (isSessionPending || session?.user) {
    return null;
  }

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
                  <PasswordEyeIcon show={showPassword} />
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
              {resolveSubmitLabel(pending, activeTab, t)}
            </Button>
          </form>

          {import.meta.env.DEV ? (
            <div className="mt-6 rounded-card border border-border-hairline bg-surface-secondary/50 p-3">
              <p className="mb-2 text-meta font-medium text-text-muted">
                {t("auth.demoAccountsTitle")}
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {[
                  {
                    email: "platform.admin@strut.dev",
                    pass: "Admin123!",
                    label: "Raka Pratama · Platform Super Admin",
                    sub: "All 3 tenants",
                  },
                  {
                    email: "multi.tenant@strut.dev",
                    pass: "Member123!",
                    label: "Nadia Kusuma · Multi-Tenant",
                    sub: "Acme Admin · Nova Member",
                  },
                  {
                    email: "acme.admin@strut.dev",
                    pass: "Admin123!",
                    label: "Budi Santoso · Acme Logistics",
                    sub: "Tenant Admin",
                  },
                  {
                    email: "nova.manager@strut.dev",
                    pass: "Member123!",
                    label: "Siti Rahma · Nova Fintech",
                    sub: "Manager",
                  },
                  {
                    email: "karya.member@strut.dev",
                    pass: "Member123!",
                    label: "Deni Wijaya · Karya Health",
                    sub: "Member",
                  },
                ].map((acc) => (
                  <Button
                    key={acc.email}
                    variant="secondary"
                    size="sm"
                    disabled={pending}
                    onClick={() => signInWith(acc.email, acc.pass)}
                    className="h-auto justify-between py-1.5 text-left"
                  >
                    <span className="truncate font-medium">{acc.label}</span>
                    <span className="shrink-0 text-[11px] text-text-muted">
                      {acc.sub}
                    </span>
                  </Button>
                ))}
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
