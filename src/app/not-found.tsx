import Link from "next/link";
import { AlertCircle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center text-white px-6" style={{ backgroundColor: 'var(--canvas)' }}>
      <div className="w-16 h-16 rounded-lg flex items-center justify-center mb-6" style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--hairline)' }}>
        <AlertCircle className="w-8 h-8" style={{ color: 'var(--mute)' }} />
      </div>
      <h1 className="font-heading text-3xl font-extrabold mb-2" style={{ color: 'var(--on-dark)' }}>Page not found</h1>
      <p className="text-sm mb-8 max-w-sm text-center" style={{ color: 'var(--mute)' }}>
        The page you&apos;re looking for doesn&apos;t exist or has been moved.
      </p>
      <Link
        href="/"
        className="px-6 py-3 rounded-lg transition-all font-heading font-bold text-sm"
        style={{ backgroundColor: 'var(--on-dark)', color: 'var(--canvas)' }}
      >
        Back to home
      </Link>
    </div>
  );
}
