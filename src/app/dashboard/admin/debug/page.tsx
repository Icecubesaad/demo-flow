import Link from "next/link";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { createAdminClient } from "@/lib/supabase-admin";
import DashboardNavbar from "@/components/dashboard-navbar";

export default async function AdminDebugPage() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user || user.email !== process.env.DEMOFLOW_ADMIN_EMAIL) {
    return (
      <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
        <DashboardNavbar />
        <main className="max-w-3xl mx-auto px-6 py-16">
          <h1 className="text-display-md">Not available</h1>
          <p className="mt-3 text-body-md text-[var(--charcoal)]">This debug surface is restricted to the configured DemoFlow admin.</p>
        </main>
      </div>
    );
  }

  const admin = createAdminClient();
  const { data: jobs } = await admin
    .from("jobs")
    .select("id, user_id, status, progress, url, description, error_code, failure_category, failure_details, diagnostic_trace_url, site_classification, duration_ms, worker_heartbeat_at, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
      <DashboardNavbar />
      <main className="max-w-[1280px] mx-auto px-6 py-10">
        <div className="mb-8">
          <h1 className="text-display-md">Run Debug</h1>
          <p className="mt-2 text-body-md text-[var(--charcoal)]">Latest jobs, failure taxonomy, site classification, and trace pointers.</p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--surface-card)]">
          <table className="w-full text-left text-body-sm">
            <thead className="bg-[var(--surface-bone)] text-caption-md uppercase tracking-[0.1em] text-[var(--charcoal)]">
              <tr>
                <th className="p-4">Job</th>
                <th className="p-4">Status</th>
                <th className="p-4">Failure</th>
                <th className="p-4">Classification</th>
                <th className="p-4">Trace</th>
                <th className="p-4">Created</th>
              </tr>
            </thead>
            <tbody>
              {(jobs ?? []).map((job) => {
                const classification = typeof job.site_classification === "string"
                  ? job.site_classification
                  : job.site_classification?.kind;
                return (
                  <tr key={job.id} className="border-t border-[var(--hairline)] align-top">
                    <td className="p-4 max-w-[320px]">
                      <Link href={`/dashboard/jobs/${job.id}`} className="font-mono text-caption-md text-[var(--primary)]">{job.id}</Link>
                      <div className="mt-1 truncate text-[var(--charcoal)]">{job.url}</div>
                      <div className="mt-1 line-clamp-2 text-caption-md text-[var(--charcoal)]">{job.description}</div>
                    </td>
                    <td className="p-4">
                      <div className="font-mono">{job.status}</div>
                      <div className="text-caption-md text-[var(--charcoal)]">{job.progress}%</div>
                    </td>
                    <td className="p-4 max-w-[280px]">
                      <div className="font-mono">{job.error_code || "-"}</div>
                      <div className="text-caption-md text-[var(--charcoal)]">{job.failure_category || "-"}</div>
                      <div className="mt-1 line-clamp-2 text-caption-md text-[var(--charcoal)]">{job.failure_details || ""}</div>
                    </td>
                    <td className="p-4 font-mono text-caption-md">{classification || "-"}</td>
                    <td className="p-4 font-mono text-caption-md break-all">{job.diagnostic_trace_url || "-"}</td>
                    <td className="p-4 text-caption-md text-[var(--charcoal)]">{new Date(job.created_at).toLocaleString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
