import fs from "fs";
import path from "path";

/**
 * Returns the true project root directory ('demoflow').
 *
 * Next.js Turbopack dev server might infer the parent directory as the workspace root
 * if multiple lockfiles exist. When it does, Next.js API route sub-processes inherit the
 * parent directory as their current working directory (CWD), while the main background worker
 * inherits the shell's CWD ('demoflow').
 *
 * This function detects that mismatch and ensures all internal file operations (jobs database,
 * video recordings, audit logs) consistently target the correct 'demoflow' folder.
 */
export function getProjectRoot(): string {
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, "demoflow", "package.json"))) {
    return path.join(cwd, "demoflow");
  }
  return cwd;
}
