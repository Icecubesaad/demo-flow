import Link from "next/link";

interface LogoProps {
  href?: string;
  variant?: "light" | "dark";
  showWord?: boolean;
}

export function Logo({ href = "/", variant = "light", showWord = true }: LogoProps) {
  const isDark = variant === "dark";
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group">
      <span
        className="relative w-9 h-9 rounded-xl flex items-center justify-center font-display font-extrabold text-white text-[15px] tracking-tight overflow-hidden"
        style={{
          background:
            "linear-gradient(135deg, #ea2804 0%, #ec4899 50%, #7c3aed 100%)",
          boxShadow: "0 6px 18px rgb(234 40 4 / 0.28)",
        }}
      >
        <span className="relative z-10">DF</span>
        <span className="absolute -inset-1 bg-white/10 blur-lg" />
      </span>
      {showWord && (
        <span
          className="font-display text-[18px] font-bold tracking-tight"
          style={{ color: isDark ? "var(--on-dark)" : "var(--ink)" }}
        >
          DemoFlow
        </span>
      )}
    </Link>
  );
}
