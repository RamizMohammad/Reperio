import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { validationLines } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useDocumentTitle } from "@/lib/hooks";

function safeNext(v: string | null): string {
  return v && v.startsWith("/") && !v.startsWith("//") ? v : "/dashboard";
}

export function LoginPage() {
  const { login } = useAuth();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  useDocumentTitle("Sign in");
  return (
    <div className="page max-w-md py-16">
      <h1 className="font-serif text-3xl">Sign in</h1>
      <p className="mt-2 text-sm text-graphite">Save manuals, keep your repair progress and send contributions.</p>
      <form
        className="mt-6 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr([]);
          try { await login(email, password); nav(safeNext(sp.get("next")), { replace: true }); }
          catch (x) { setErr(validationLines(x)); }
          finally { setBusy(false); }
        }}
      >
        <div><label htmlFor="l-email" className="label">Email</label><input id="l-email" type="email" autoComplete="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label htmlFor="l-pw" className="label">Password</label><input id="l-pw" type="password" autoComplete="current-password" required className="input" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        {err.length > 0 && <p role="alert" className="text-sm text-danger">{err.join(" ")}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Signing in" : "Sign in"}</button>
      </form>
      <p className="mt-4 text-sm">New here? <Link to={`/register${sp.get("next") ? `?next=${encodeURIComponent(sp.get("next")!)}` : ""}`}>Create an account</Link></p>
    </div>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  useDocumentTitle("Create account");
  return (
    <div className="page max-w-md py-16">
      <h1 className="font-serif text-3xl">Create an account</h1>
      <form
        className="mt-6 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr([]);
          try { await register(email, password, name); nav(safeNext(sp.get("next")), { replace: true }); }
          catch (x) { setErr(validationLines(x)); }
          finally { setBusy(false); }
        }}
      >
        <div><label htmlFor="r-name" className="label">Display name</label><input id="r-name" required maxLength={80} className="input" autoComplete="nickname" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><label htmlFor="r-email" className="label">Email</label><input id="r-email" type="email" autoComplete="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div>
          <label htmlFor="r-pw" className="label">Password</label>
          <input id="r-pw" type="password" autoComplete="new-password" required minLength={10} className="input" aria-describedby="r-pw-h" value={password} onChange={(e) => setPassword(e.target.value)} />
          <p id="r-pw-h" className="mt-1 text-xs text-graphite">At least 10 characters.</p>
        </div>
        {err.length > 0 && <ul role="alert" className="text-sm text-danger">{err.map((x, i) => <li key={i}>{x}</li>)}</ul>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Creating account" : "Create account"}</button>
      </form>
      <p className="mt-4 text-sm">Already have an account? <Link to="/login">Sign in</Link></p>
    </div>
  );
}
