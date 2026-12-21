import { useState } from "react";
import { Link } from "react-router";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Globe2,
  LockKeyhole,
  Mail,
  UserRound,
} from "lucide-react";
import BrandLogo from "./BrandLogo.jsx";
import ThemeSelector from "./ThemeSelector.jsx";
import "./auth.css";

export default function AuthForm({ signup = false, pending, error, onSubmit }) {
  const [visible, setVisible] = useState(false);
  const label = signup ? "Create account" : "Sign in";
  const fields = [
    ...(signup
      ? [
          {
            name: "fullName",
            label: "Full name",
            icon: UserRound,
            autoComplete: "name",
            placeholder: "Your full name",
            maxLength: 120,
          },
        ]
      : []),
    {
      name: "email",
      label: "Email address",
      icon: Mail,
      type: "email",
      autoComplete: "email",
      placeholder: "you@example.com",
      maxLength: 254,
    },
    {
      name: "password",
      label: "Password",
      icon: LockKeyhole,
      type: visible ? "text" : "password",
      autoComplete: signup ? "new-password" : "current-password",
      placeholder: signup ? "Choose a password" : "Enter your password",
    },
  ];
  function submit(event) {
    event.preventDefault();
    if (pending) return;
    const values = new FormData(event.currentTarget);
    const payload = {
      email: values.get("email").trim(),
      password: values.get("password"),
    };
    if (signup) payload.fullName = values.get("fullName").trim();
    onSubmit(payload);
  }

  return (
    <main className="auth-page">
      <div className="auth-wrap">
        <section className="auth-form-pane" aria-labelledby="auth-heading">
          <div className="flex items-center justify-between gap-2">
            <header className="auth-brand">
              <BrandLogo to="/" />
            </header>
            <div className="flex items-center gap-1">
              <Link
                to="/"
                className="btn btn-ghost btn-xs gap-1 rounded-full text-base-content/70"
              >
                <ArrowLeft size={13} />
                Overview
              </Link>
              <ThemeSelector />
            </div>
          </div>
          <div className="auth-form-body">
            <h1 id="auth-heading">
              {signup ? "Create your account" : "Welcome back."}
            </h1>
            <p className="auth-intro">
              {signup
                ? "Meet language partners and start a conversation."
                : "Sign in to pick up your conversations."}
            </p>
            <form onSubmit={submit} aria-busy={pending}>
              {fields.map(
                ({
                  name,
                  label: fieldLabel,
                  icon: Icon,
                  type = "text",
                  ...props
                }) => (
                  <div className="auth-field" key={name}>
                    <label htmlFor={"auth-" + name}>{fieldLabel}</label>
                    <div className="auth-input">
                      <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
                      <input
                        {...props}
                        id={"auth-" + name}
                        name={name}
                        type={type}
                        required
                        minLength={
                          signup && name === "password" ? 6 : undefined
                        }
                        aria-describedby={
                          signup && name === "password"
                            ? "password-help"
                            : undefined
                        }
                      />
                      {name === "password" && (
                        <button
                          className="auth-reveal"
                          type="button"
                          aria-label={
                            visible ? "Hide password" : "Show password"
                          }
                          onClick={() => setVisible((value) => !value)}
                        >
                          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      )}
                    </div>
                    {signup && name === "password" && (
                      <small id="password-help">
                        Use at least 6 characters.
                      </small>
                    )}
                  </div>
                ),
              )}
              {signup && (
                <label className="auth-agreement">
                  <input type="checkbox" required />
                  <span>
                    I agree to the{" "}
                    {import.meta.env.VITE_TERMS_URL ? (
                      <a
                        href={import.meta.env.VITE_TERMS_URL}
                        target="_blank"
                        rel="noreferrer"
                      >
                        terms of service
                      </a>
                    ) : (
                      "terms of service"
                    )}{" "}
                    and{" "}
                    {import.meta.env.VITE_PRIVACY_URL ? (
                      <a
                        href={import.meta.env.VITE_PRIVACY_URL}
                        target="_blank"
                        rel="noreferrer"
                      >
                        privacy policy
                      </a>
                    ) : (
                      "privacy policy"
                    )}
                    .
                  </span>
                </label>
              )}
              {error && (
                <p role="alert" className="auth-error">
                  {error.response?.data?.message ||
                    "Connection failed. Please try again."}
                </p>
              )}
              <button className="auth-submit" type="submit" disabled={pending}>
                {pending
                  ? signup
                    ? "Creating account…"
                    : "Signing in…"
                  : label}
                {pending ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : (
                  <ArrowRight size={18} aria-hidden="true" />
                )}
              </button>
            </form>
            <p className="auth-switch">
              {signup ? "Already have an account?" : "New to io.chat?"}{" "}
              <Link to={signup ? "/login" : "/signup"}>
                {signup ? "Sign in" : "Create an account"}
              </Link>
            </p>
          </div>
        </section>
        <aside className="auth-art" aria-label="Multilingual chat and calls">
          <div className="auth-print" aria-hidden="true" />
          <div className="auth-caption">
            <Globe2 size={25} strokeWidth={1.5} aria-hidden="true" />
            <p>
              Conversations
              <br />
              across languages.
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}
