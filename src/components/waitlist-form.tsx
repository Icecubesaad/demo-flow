"use client";

import { useState } from "react";
import { Mail } from "lucide-react";

export function WaitlistForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (!email.includes("@")) {
      setError("Please enter a valid email.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage("You're on the waitlist! We'll be in touch soon.");
        setEmail("");
      } else {
        setError(data.error || "Something went wrong.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-md mx-auto">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--mute)' }} />
          <input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={loading}
            className="w-full h-12 pl-10 pr-4 rounded-lg outline-none transition-colors"
            style={{ backgroundColor: 'var(--surface-elevated)', border: '1px solid var(--hairline)', color: 'var(--on-dark)' }}
          />
        </div>
        <button
          type="submit"
          disabled={loading || !email}
          className="h-12 px-6 rounded-lg disabled:opacity-50 transition-all font-heading font-bold text-sm whitespace-nowrap"
          style={{ backgroundColor: 'var(--on-dark)', color: 'var(--canvas)' }}
        >
          {loading ? "..." : "Join waitlist"}
        </button>
      </div>
      {message && <p className="mt-2 text-sm" style={{ color: 'var(--green)' }}>{message}</p>}
      {error && <p className="mt-2 text-sm" style={{ color: 'var(--red)' }}>{error}</p>}
    </form>
  );
}
