import { strutKeys } from "@strut/core";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  LocaleSwitcher,
  SegmentedControl,
  StrutLogo,
  ThemeSwitcher,
  ToastProvider,
  useToast,
} from "@strut/ui-web";
import { Link, useNavigate } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { queryClient, strutHooks } from "../lib/api-client";
import { authClient, extractAuthErrorCode } from "../lib/auth-client";
import { usePreferences, useT } from "../lib/preferences";

export function LoginPage() {
  return (
    <ToastProvider>
      <LoginForm />
    </ToastProvider>
  );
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
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const activeTab = allowSignUp ? tab : "signin";

  const completeAuth = async (title: string) => {
    await queryClient.invalidateQueries({ queryKey: strutKeys.me });
    toast({ title });
    await navigate({ to: "/dashboard" });
  };

  const signInWith = async (targetEmail: string, targetPassword: string) => {
    setError(null);
    setPending(true);
    try {
      const res = await authClient.signIn.email({
        email: targetEmail,
        password: targetPassword,
      });
      if (res.error) {
        const code = extractAuthErrorCode(res.error);
        const msg = t(`error.${code}` as Parameters<typeof t>[0]);
        setError(msg);
        toast({ title: t("common.errorTitle"), description: msg });
        return;
      }
      await completeAuth(t("auth.welcomeBack"));
    } finally {
      setPending(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (activeTab === "signin") {
      await signInWith(email, password);
      return;
    }
    setError(null);
    setPending(true);
    try {
      const res = await authClient.signUp.email({ name, email, password });
      if (res.error) {
        const code = extractAuthErrorCode(res.error);
        const msg = t(`error.${code}` as Parameters<typeof t>[0]);
        setError(msg);
        toast({ title: t("common.errorTitle"), description: msg });
        return;
      }
      await completeAuth(t("auth.accountCreated"));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface p-4">
      <div className="mb-6 flex w-full max-w-[400px] items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <StrutLogo size={20} className="text-text-primary" />
          <span className="text-sm font-semibold tracking-tight text-text-primary">
            {settings?.appName ?? t("app.name")}
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeSwitcher value={theme} onChange={setTheme} />
          <LocaleSwitcher value={locale} onChange={setLocale} />
        </div>
      </div>

      <Card className="w-full max-w-[400px]">
        <CardHeader className="space-y-3">
          {allowSignUp ? (
            <SegmentedControl
              value={activeTab}
              onChange={(v) => {
                setTab(v);
                setError(null);
              }}
              options={[
                { value: "signin", label: t("auth.signIn") },
                { value: "signup", label: t("auth.signUp") },
              ]}
            />
          ) : (
            <h1 className="text-lg font-semibold">{t("auth.signIn")}</h1>
          )}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-3">
            {activeTab === "signup" ? (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1 block text-xs font-medium text-text-muted"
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
                className="mb-1 block text-xs font-medium text-text-muted"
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
                className="mb-1 block text-xs font-medium text-text-muted"
              >
                {t("auth.password")}
              </label>
              <Input
                id="auth-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error ? (
              <p className="rounded-xl bg-destructive-soft px-3 py-2 text-xs text-destructive">
                {error}
              </p>
            ) : null}
            <Button type="submit" pill disabled={pending} className="w-full">
              {pending
                ? activeTab === "signin"
                  ? t("auth.signingIn")
                  : t("auth.creatingAccount")
                : activeTab === "signin"
                  ? t("auth.signIn")
                  : t("auth.signUp")}
            </Button>
          </form>

          <div className="mt-5 border-t border-border-hairline pt-4">
            <p className="mb-2 text-xs font-medium text-text-muted">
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
        </CardContent>
      </Card>
    </div>
  );
}
