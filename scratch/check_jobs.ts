import { createAdminClient } from "../src/lib/supabase-admin";
import * as dotenv from "dotenv";
import * as path from "path";

// Load .env.local
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

async function main() {
  console.log("Supabase URL:", process.env.NEXT_PUBLIC_SUPABASE_URL);
  const supabase = createAdminClient();
  const { data: jobs, error } = await supabase
    .from("jobs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(5);

  if (error) {
    console.error("Error fetching jobs:", error);
    return;
  }

  console.log("Recent Jobs:");
  for (const job of jobs) {
    console.log(`- ID: ${job.id}`);
    console.log(`  Status: ${job.status}`);
    console.log(`  Progress: ${job.progress}%`);
    console.log(`  Description: ${job.description.slice(0, 100)}...`);
    console.log(`  Error Code: ${job.error_code}`);
    console.log(`  Error Message: ${job.error_message}`);
    console.log(`  Created At: ${job.created_at}`);
    console.log(`  Updated At: ${job.updated_at}`);
    console.log("-----------------------------------------");
  }
}

main().catch(console.error);
