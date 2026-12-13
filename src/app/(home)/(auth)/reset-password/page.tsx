"use client";

import Link from "next/link";
import { useState } from "react";

export default function ResetPasswordPage() {
  const [status, setStatus] = useState<"idle" | "saving" | "done">("idle");
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const newPassword = String(data.get("password"));
    const token = new URLSearchParams(window.location.search).get("token");
    if (newPassword !== data.get("confirm")) return setError("Passwords do not match.");
    if (!token) return setError("This reset link is invalid or expired.");

    setStatus("saving");
    setError("");
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPassword, token }),
    }).catch(() => null);

    if (res?.ok) return setStatus("done");
    setStatus("idle");
    setError("Could not reset the password. The link may have expired.");
  }

  const input = "w-full h-11 rounded-xl border border-gray-200 px-4 text-sm outline-none focus:border-indigo-500";

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-100 p-8 shadow-sm space-y-4">
        <h1 className="text-2xl font-bold">Set a new password</h1>
        {status === "done" ? (
          <p>
            Password updated. <Link href="/sign-in" className="text-indigo-600 underline">Sign in</Link>
          </p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3">
            <input className={input} type="password" name="password" minLength={8} required placeholder="New password" />
            <input className={input} type="password" name="confirm" minLength={8} required placeholder="Confirm password" />
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <button disabled={status === "saving"} className="w-full h-11 rounded-xl bg-indigo-600 text-white font-semibold disabled:opacity-60">
              {status === "saving" ? "Saving..." : "Reset password"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
