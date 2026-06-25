const fs = require('fs');

function replaceInFile(path, from, to) {
  if (fs.existsSync(path)) {
    let content = fs.readFileSync(path, 'utf8');
    content = content.replace(from, to);
    fs.writeFileSync(path, content);
  }
}

// src/components/ui/input.tsx
replaceInFile('src/components/ui/input.tsx', 
  'export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}',
  'export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;'
);

// src/lib/browserbase.ts
replaceInFile('src/lib/browserbase.ts', 'const _contextId', 'const contextId');

// src/lib/email.ts
replaceInFile('src/lib/email.ts', 'const _jobId', 'const jobId');

// src/lib/job-worker.ts
replaceInFile('src/lib/job-worker.ts', 'const TESTING = false;', '// const TESTING = false;');

// src/lib/llm.ts
replaceInFile('src/lib/llm.ts', 'function parseSteps', '// function parseSteps');

// src/lib/run-job.ts
replaceInFile('src/lib/run-job.ts', 'const message =', '// const message =');

// src/lib/site-analyzer-worker.cjs
replaceInFile('src/lib/site-analyzer-worker.cjs', 'const { parentPort } = require(\'worker_threads\');', '/* eslint-disable @typescript-eslint/no-require-imports */\nconst { parentPort } = require(\'worker_threads\');');

// src/lib/trim.ts
replaceInFile('src/lib/trim.ts', 'export function extractSegments', 'export function _extractSegments');

// src/lib/v2/actionability.ts
replaceInFile('src/lib/v2/actionability.ts', '} catch (e) {', '} catch {');

// src/lib/v2/auth-manager.ts
replaceInFile('src/lib/v2/auth-manager.ts', 'state: any', 'state: unknown');

// src/lib/v2/diagnostics.ts
replaceInFile('src/lib/v2/diagnostics.ts', 'export function createClassifiedFailure(reason: any, message: any): any', 'export function createClassifiedFailure(reason: import("./types").FailureReason, message: string): import("./types").FailureDiagnostic');

// src/lib/v2/runtime-loop.ts
let rlContent = fs.readFileSync('src/lib/v2/runtime-loop.ts', 'utf8');
rlContent = rlContent.replace(/catch \(e\) \{/g, 'catch {');
rlContent = rlContent.replace(/export function verifyDemoCompletion\(.*: any/g, 'export function verifyDemoCompletion(args: any');
fs.writeFileSync('src/lib/v2/runtime-loop.ts', rlContent);

// src/lib/v2/runtime-observation.ts
replaceInFile('src/lib/v2/runtime-observation.ts', 'let domMetrics: any = null;', 'let domMetrics: Record<string, unknown> | null = null;');

// Fix unescaped entities manually since replacing all single quotes would break JS/TS code.
