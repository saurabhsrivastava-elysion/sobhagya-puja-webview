import { createFileRoute, Link } from '@tanstack/react-router';
import { KeyRound, Loader2, TriangleAlert } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { NotFound } from '@/components/layout/not-found';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { devLoginStatus, devSendOtp, devVerifyOtp } from '@/features/dev-login/server';
import { authGatewayPathToUrl } from '@/lib/env';
import { errorMessage } from '@/lib/utils';

/**
 * Development login (like the baatein webview's /internal/auth): phone + OTP, then Pooja opens through
 * the real webview login. Shown only when the server has ENABLE_DEV_LOGIN=true; see
 * src/features/dev-login/server.ts.
 */
export const Route = createFileRoute('/dev/login')({
  ssr: false,
  loader: () => devLoginStatus(),
  component: DevLogin,
});

type Step = 'phone' | 'otp' | 'opening';

function DevLogin() {
  const { enabled } = Route.useLoaderData();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!enabled) return <NotFound />;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const sendOtp = (e?: FormEvent) => {
    e?.preventDefault();
    if (!/^\d{10}$/.test(phone)) {
      setError('Enter a 10-digit mobile number.');
      return;
    }
    void run(async () => {
      await devSendOtp({ data: { phone } });
      setOtp('');
      setStep('otp');
    });
  };

  const verify = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const { activatePath } = await devVerifyOtp({ data: { phone, otp } });
      setStep('opening');
      // auth-service sets the webview cookie and redirects back to this app's home.
      window.location.assign(authGatewayPathToUrl(activatePath));
    });
  };

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-6 p-5">
      <div className="flex flex-col gap-2">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-saffron-soft text-saffron-text">
          <KeyRound className="size-6" />
        </span>
        <h1 className="font-serif text-2xl font-bold">Development login</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Sign in with a Sobhagya account to open Pooja the way the app does. A user opens the user side, an
          astrologer the partner side.
        </p>
      </div>

      <div className="flex gap-2.5 rounded-xl bg-[#fff6dd] p-3 text-[13px] leading-relaxed text-saffron-strong">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
        <p>
          This is a real login. For an astrologer it signs their Sobhagya app out (one session only), and it
          replaces the account&apos;s push token, so use test accounts. One browser profile per account.
        </p>
      </div>

      {step === 'phone' && (
        <form onSubmit={sendOtp} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="phone">Mobile number</Label>
            <Input
              id="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="98XXXXXXXX"
              maxLength={10}
              value={phone}
              disabled={busy}
              aria-invalid={Boolean(error)}
              onChange={(e) => {
                setPhone(e.target.value.replace(/\D/g, ''));
                setError(null);
              }}
            />
          </div>
          {error && <ErrorText>{error}</ErrorText>}
          <Button type="submit" size="lg" disabled={busy || phone.length !== 10}>
            {busy && <Loader2 className="animate-spin" />}
            Send OTP
          </Button>
        </form>
      )}

      {step === 'otp' && (
        <form onSubmit={verify} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="otp">OTP sent to {phone}</Label>
            <Input
              id="otp"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="••••"
              maxLength={5}
              value={otp}
              disabled={busy}
              aria-invalid={Boolean(error)}
              className="text-center text-xl font-bold tracking-[0.5em]"
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, ''));
                setError(null);
              }}
              autoFocus
            />
          </div>
          {error && <ErrorText>{error}</ErrorText>}
          <Button type="submit" size="lg" disabled={busy || otp.length < 4}>
            {busy && <Loader2 className="animate-spin" />}
            Verify and open Pooja
          </Button>
          <div className="flex justify-between">
            <Button
              type="button"
              variant="quiet"
              size="sm"
              disabled={busy}
              onClick={() => {
                setStep('phone');
                setError(null);
              }}
            >
              Change number
            </Button>
            <Button type="button" variant="quiet" size="sm" disabled={busy} onClick={() => sendOtp()}>
              Resend OTP
            </Button>
          </div>
        </form>
      )}

      {step === 'opening' && (
        <div className="flex items-center justify-center gap-2 py-6 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
          Opening Pooja…
        </div>
      )}

      <p className="text-center text-[13px] text-muted-foreground">
        Have tokens already?{' '}
        <Link to="/dev/launch" className="font-semibold text-saffron-text">
          Use the token launcher
        </Link>
      </p>
    </main>
  );
}

function ErrorText({ children }: { children: string }) {
  return (
    <p role="alert" className="rounded-lg bg-danger-soft p-2.5 text-[13px] text-danger">
      {children}
    </p>
  );
}
