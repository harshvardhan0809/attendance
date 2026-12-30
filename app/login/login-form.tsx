"use client";

import { useActionState, useState } from "react";
import { loginAction } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, null);
  // React resets the form after every attempt. Keeping these in state means a
  // wrong password does not clear them.
  const [username, setUsername] = useState("");
  const [remember, setRemember] = useState(false);
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Username
        <input
          name="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          required
          autoFocus
          className="field"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Password
        <input name="password" type="password" autoComplete="current-password" required className="field" />
      </label>
      <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="remember"
          defaultChecked={remember}
          onChange={(e) => setRemember(e.target.checked)}
          className="size-5"
        />
        Keep me logged in for 30 days
      </label>
      {state && (
        <p role="alert" className="rounded-md bg-red-100 px-3 py-2 text-sm text-red-900">
          {state.error}
        </p>
      )}
      <button disabled={pending} className="btn btn-primary">
        {pending ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}
