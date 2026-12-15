import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { ArrowUpRight } from "lucide-react";
import { db } from "./store";
import { client } from "./admin/data";
import Workspace from "./admin/Workspace";
import "./admin/admin.css";

function SignIn({
  recover,
  signedIn,
  denied,
  onRecovered,
}: {
  recover: boolean;
  signedIn: boolean;
  denied: boolean;
  onRecovered: () => void;
}) {
  const [msg, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email")),
      password = String(data.get("password"));
    const reset =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
      "reset";
    setBusy(true);
    try {
      const res = recover
        ? await client.auth.updateUser({ password })
        : reset
          ? await client.auth.resetPasswordForEmail(email, {
              redirectTo: location.origin + "/admin",
            })
          : await client.auth.signInWithPassword({ email, password });
      setMessage(
        res.error?.message ||
          (reset ? "Check your email for a reset link." : ""),
      );
      if (!res.error && recover) onRecovered();
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="studio sign-in">
      <div className="sign-in-photo">
        <img src="/media/hero.webp" alt="" />
      </div>
      <div className="sign-in-panel">
        <span className="wordmark">JEEN</span>
        <h1>{recover ? "Reset password" : "Owner sign-in"}</h1>
        {db ? (
          <>
            {denied && !recover && (
              <p role="alert">
                Owner access required. Sign in with the store owner account.
              </p>
            )}
            <form onSubmit={submit}>
              {!recover && (
                <label>
                  Email
                  <input
                    required
                    type="email"
                    name="email"
                    autoComplete="email"
                  />
                </label>
              )}
              <label>
                Password
                <input
                  name="password"
                  required={recover}
                  type="password"
                  autoComplete={recover ? "new-password" : "current-password"}
                />
              </label>
              <button className="primary" disabled={busy}>
                {recover ? "Save new password" : "Sign in"}
              </button>
              {!recover && (
                <button className="plain" disabled={busy} value="reset">
                  Reset password
                </button>
              )}
            </form>
            {signedIn && (
              <button onClick={() => client.auth.signOut()}>Sign out</button>
            )}
            <p role="status">{msg}</p>
          </>
        ) : (
          <p>
            Connect Supabase to enable owner sign-in. The setup guide is
            included with the project.
          </p>
        )}
        <Link to="/" className="store-link">
          View store <ArrowUpRight size={16} />
        </Link>
      </div>
    </main>
  );
}

export default function Admin() {
  const [user, setUser] = useState<User | null>();
  const [role, setRole] = useState<{ id: string; allowed: boolean }>();
  const [recover, setRecover] = useState(false);
  useEffect(() => {
    document.title = "JEEN · Store admin";
    if (!db) return;
    const sub = db.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (event === "PASSWORD_RECOVERY") setRecover(true);
      if (!session) {
        setRole(undefined);
        setRecover(false);
      }
    });
    return () => sub.data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!user) return;
    let live = true;
    client.rpc("is_owner").then(({ data, error }) => {
      if (live) setRole({ id: user.id, allowed: !error && data === true });
    });
    return () => {
      live = false;
    };
  }, [user]);
  if (db && (user === undefined || (user && role?.id !== user.id && !recover)))
    return (
      <main className="studio checking" role="status">
        Checking access…
      </main>
    );
  if (!db || !user || !role?.allowed || recover)
    return (
      <SignIn
        recover={recover}
        signedIn={!!user}
        denied={!!user && role?.allowed === false}
        onRecovered={() => setRecover(false)}
      />
    );
  return <Workspace key={user.id} user={user} />;
}
