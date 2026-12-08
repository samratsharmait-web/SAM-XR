import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowUpRight, Eye, EyeOff, Sparkles } from "lucide-react";
import { useApp } from "../context/AppContext";
import { ErrorBox } from "../components/UI";
export default function Auth({ register = false }: { register?: boolean }) {
  const { user, signIn } = useApp(),
    navigate = useNavigate(),
    location = useLocation();
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (user) return <Navigate to="/dashboard" replace />;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signIn(register ? "register" : "login", {
        email,
        password,
        ...(register ? { name } : {}),
      });
      const from = location.state?.from;
      navigate(
        typeof from === "string" &&
          from.startsWith("/") &&
          !from.startsWith("//")
          ? from
          : "/dashboard",
        { replace: true },
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-page">
      <div className="auth-intro">
        <span className="eyebrow">YOUR PERSONAL DISCOVERY SPACE</span>
        <h1>
          Good questions
          <br />
          deserve a <em>home.</em>
        </h1>
        <p>
          Save the useful things. Follow the interesting threads. Make space for
          your next idea.
        </p>
        <div className="auth-decoration">
          <span>SAM-XR</span>
          <Sparkles size={42} />
        </div>
      </div>
      <section className="auth-card panel">
        <h2>{register ? "Make room for curiosity." : "Welcome back."}</h2>
        <p className="muted">
          {register
            ? "Create your SAM-XR account."
            : "Your next discovery is waiting."}
        </p>
        <form onSubmit={submit} className="stack">
          {error && <ErrorBox message={error} />}{" "}
          {register && (
            <label>
              Your name
              <input
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                required
              />
            </label>
          )}
          <label>
            Email address
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              required
            />
          </label>
          <label>
            Password
            <div className="password-input">
              <input
                aria-label="Password"
                type={show ? "text" : "password"}
                autoComplete={register ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={register ? 10 : 1}
                maxLength={128}
                required
              />
              <button
                type="button"
                className="icon-button"
                aria-label={show ? "Hide password" : "Show password"}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {register && (
              <span className="fine-print">Use at least 10 characters.</span>
            )}
          </label>
          <button className="button primary" disabled={busy}>
            {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
            <ArrowUpRight size={17} />
          </button>
        </form>
        <p className="auth-switch">
          {register ? "Already have an account?" : "New to SAM-XR?"}{" "}
          <Link to={register ? "/login" : "/register"} state={location.state}>
            {register ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </section>
    </div>
  );
}
