import { LoginForm } from "@/components/auth/login-form";

export const instant = false;

export default function LoginPage() {
  return (
    <main className="relative flex min-h-full flex-1 items-center justify-center overflow-hidden px-4 py-12">
      <div
        aria-hidden
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url(/brand/background.png)" }}
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-gradient-to-b from-[rgba(11,45,107,0.45)] to-[rgba(11,45,107,0.82)]"
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-white/15 bg-white/95 p-8 shadow-xl backdrop-blur-sm">
        <div className="flex flex-col items-center text-center">
          <img
            src="/brand/logo.png"
            alt="Mann Kanthar"
            width={112}
            height={112}
            className="h-28 w-28 rounded-2xl object-cover shadow-md"
          />
          <h1 className="mt-5 text-2xl font-bold tracking-[0.06em] text-gold">
            MANN KANTHAR
          </h1>
          <p className="mt-1 text-sm font-medium tracking-[0.2em] text-navy/70">
            Real Estate
          </p>
          <p className="mt-3 text-sm text-muted">
            Sign in with the same email and password as the phone app.
          </p>
        </div>
        <div className="mt-8">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
