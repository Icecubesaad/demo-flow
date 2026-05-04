# DemoFlow — Implementation Plan v2 (`optimized` branch)

**Audience:** GLM 5.1 (the coding agent that will implement this).
**Scope:** Five upgrades on top of the working PoC. Each section below is independently shippable. Implement them in the order given (1 → 5). Do **not** start a later phase until the previous phase compiles, the dev server runs (`npm run dev`), and a smoke test produces a video.

**Branch:** `optimized` (already created).
**Working dir:** `c:\Users\saadq\OneDrive\Documents\code\startups\DemoFlow\demoflow`

---

## Ground rules (read first)

1. **Do not delete or weaken existing tests, helpers, or the cursor/zoom math** in `src/remotion/lib/cursorPath.ts` or `src/remotion/components/ZoomTransform.tsx`. The cursor easing is hand-tuned and the user is happy with it.
2. **Read `AGENTS.md` first.** Project uses Next.js 16.2.4 + React 19.2.4 — these are bleeding-edge. If a Next API behaves unexpectedly, consult `node_modules/next/dist/docs/` before guessing.
3. **All five phases run on Windows (PowerShell).** Do **not** suggest `cd && cmd` chains. Use `cwd` explicitly when running commands. Path separators in code must use `path.join()`, never raw `\`.
4. **Never commit `.env.local`.** It is gitignored. Only mutate `.env.example` (create if missing).
5. **One phase = one commit.** Commit message format: `phase N: <short summary>`. Run `npm run lint` and `npx tsc --noEmit` before each commit.
6. **Logging convention:** prefix every console.log with `[Phase N]` or the existing component tag (`[Executor]`, `[Scout]`, `[Recording]`, `[Render]`, `[LLM]`). Do not remove existing logs.
7. **Do not change the public API** of `/api/generate`, `/api/status`, `/api/download` unless a phase explicitly says so. The dashboard at `src/app/dashboard/page.tsx` must keep working unchanged after each phase.
8. **If you get stuck, stop and write your blocker to `progress.txt`** in the repo root. Do not invent workarounds that change the architecture.

---

## Current architecture (so you understand what you're modifying)

Pipeline entry point: `src/app/api/generate/route.ts` → `runPipeline()`:

1. `generateScript(url, description)` → `src/lib/llm.ts` → returns `StepInstruction[]`
2. `executeFlow(jobId, steps, onProgress)` → `src/lib/executor.ts` → two passes:
   - **Scout pass** (`scoutPass`): headless, uses `resolveElementWithAI` from `src/lib/llm.ts` to map descriptions → Playwright `Locator`, builds `CursorWaypoint[]` with `{x, y, timestamp, type}`.
   - **Recording pass** (`recordingPass`): headless + `recordVideo`, replays using cached coords via `page.mouse.click(x, y)`. Returns `retimedWaypoints` with timestamps aligned to the recording timeline.
3. `renderCinematicVideo(jobId, eventLog, rawVideoPath)` → `src/lib/render.ts`:
   - `convertWebmToMp4()` ffmpeg remux (Playwright webm → mp4 with proper metadata)
   - copies mp4 + events.json to `public/jobs/<jobId>/`
   - `bundle()` Remotion entry `src/remotion/index.tsx`
   - `renderMedia()` at 1920×1080×30fps using composition `DemoVideo`
4. `applyMotionBlur` is **disabled** (currently just `fs.copyFileSync`).

Remotion composition (`src/remotion/compositions/DemoVideo.tsx`):
- `GradientBackground` → `MacWindowFrame` → `ZoomTransform` (CSS scale + translate using bezier easing) → `Video` + `CursorOverlay` (drawn on top with native cursor suppressed via `addInitScript` CSS injection in `recordingPass`).

Job store (`src/lib/job-store.ts`): in-memory `Map<string, Job>`. Status enum: `generating_script | executing_flow | rendering_video | applying_motion_blur | complete | error`. Do not change these enum names without updating the dashboard simultaneously.

---

## Phase 1 — Vision-grounded element resolution

**Goal:** Replace the free OpenRouter text-only resolver with one paid frontier vision model (default: **`gpt-4.1-mini`**) that takes a screenshot + DOM bounding-box hints and returns pixel coordinates instead of a Playwright locator. This is the single biggest reliability win.

### Why mini, not full GPT-4.1
~5× cheaper ($0.40/M in, $1.60/M out vs $2/$8). Vision quality on coordinate-pointing tasks is empirically ≥90% of full GPT-4.1. Add `MODEL_TIER` env var so we can swap without code changes.

### 1.1 — Dependencies & env

```bash
npm install sharp@^0.34.0
```
(`openai` is already installed.)

Add to `.env.local` (DO NOT commit):
```
OPENAI_API_KEY=sk-...
DEMOFLOW_MODEL_TIER=mini   # values: mini | full | sonnet
```

Create or update `.env.example`:
```
OPENROUTER_API_KEY=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
DEMOFLOW_MODEL_TIER=mini
BROWSERBASE_API_KEY=
BROWSERBASE_PROJECT_ID=
```

### 1.2 — Create `src/lib/vision-resolver.ts` (NEW FILE)

Exports a single function:

```ts
export interface VisionResolveResult {
  x: number;          // in original recording-viewport coords (1920×1080 or whatever VIEWPORT is)
  y: number;
  confidence: number; // 0..1, model self-reported
  reasoning?: string; // short, for logs
}

export async function resolveElementWithVision(
  page: import("playwright").Page,
  description: string,
  opts?: { previousFailure?: string }
): Promise<VisionResolveResult | null>;
```

**Implementation requirements:**

1. **Capture viewport screenshot** via `page.screenshot({ type: "jpeg", quality: 80, fullPage: false })`.
2. **Downscale** to 1024px wide using `sharp(buffer).resize({ width: 1024, fit: "inside" }).jpeg({ quality: 75 }).toBuffer()`. Capture `scaleFactor = originalWidth / 1024` so we can map model coords back to native.
3. **Get DOM hints** via `page.evaluate()`. Reuse the structure from `getPageElements()` in `executor.ts` but **also include** `boundingClientRect` and a stable `index` field. Cap at 80 elements. Format as JSON array of `{ idx, tag, role, text, name, placeholder, href, type, x, y, w, h }` where `x/y/w/h` are in original viewport coords.
4. **Build the prompt** (see exact text below).
5. **Call OpenAI** with `response_format: { type: "json_object" }`, model selected by `DEMOFLOW_MODEL_TIER`:
   - `mini` → `gpt-4.1-mini`
   - `full` → `gpt-4.1`
   - `sonnet` → fall through to Anthropic SDK (Claude Sonnet 4.5) — **stub for now**, throw `Error("sonnet tier not implemented yet")`.
6. **Parse JSON** strictly: `{ "x": number, "y": number, "confidence": number, "reasoning": string }`. If model returns coords in 1024-wide space, multiply by `scaleFactor`. The prompt must instruct the model to return original-viewport coords directly to avoid this ambiguity — but defensively support both.
7. **Validate** that `0 <= x < viewportWidth` and `0 <= y < viewportHeight`. If out of bounds, return null.
8. **Retry once** on JSON parse failure with `opts.previousFailure` injected into the prompt.
9. **Timeouts:** 15s per call. Use `AbortController`. On timeout, return null.
10. **Log:** `[Vision] resolved "${description}" → (${x}, ${y}) conf=${confidence} reason="${reasoning}"`.

#### Prompt template (use exactly, in `vision-resolver.ts` as a const)

System message:
```
You are a UI element locator. Given a screenshot of a webpage and a list of DOM elements with their bounding boxes, you return the exact pixel coordinates to click for the element described by the user. Always return JSON.
```

User message — text part:
```
TASK: Find the element matching: "${description}"

VIEWPORT: ${viewportWidth} × ${viewportHeight} (original, native resolution)

DOM HINTS (subset of interactive elements with bounding boxes in original viewport coordinates):
${JSON.stringify(hints)}

INSTRUCTIONS:
1. Look at the screenshot AND the DOM hints together.
2. Pick the single best matching element.
3. Return the CENTER point of that element in ORIGINAL VIEWPORT coordinates (not screenshot pixels).
4. If multiple elements could match, prefer: visible > above-the-fold > styled as a primary action > matches text exactly.
5. If no element matches, set confidence to 0 and pick the closest fallback.
${opts?.previousFailure ? `\nPREVIOUS ATTEMPT FAILED: ${opts.previousFailure}\nTry a different element this time.` : ""}

OUTPUT FORMAT (JSON only, no markdown):
{ "x": <number>, "y": <number>, "confidence": <0..1>, "reasoning": "<one sentence>" }
```

User message — image part: the downscaled JPEG as `data:image/jpeg;base64,...`, with `detail: "high"`.

### 1.3 — Wire into `executor.ts`

In `src/lib/executor.ts`:

1. **Replace the body of `resolveElement(page, description)`** so it now:
   - Calls `resolveElementWithVision(page, description)` first.
   - On success returns a synthetic `Locator`-like object — actually we no longer need a `Locator` for clicks because we'll click by coordinates. Refactor instead: change the return type of `resolveElement` to `Promise<{ x: number; y: number } | null>` and update both call sites in `scoutPass` and `recordingPass`.
   - On failure (null), fall back to the **existing** locator chain (steps 2–6 in the current `resolveElement`) — keep that code as the safety net, but wrap it: if the locator resolves, call `getLocatorCenter()` and return `{x, y}` from that.
2. **Keep `getPageElements()`** but make it produce the richer hint format described in 1.2.3 (or extract a new `getPageElementHints()` and have the legacy `getPageElements()` call it and stringify a slimmer subset for backward compat).
3. **In `scoutPass`**, replace `await locator.click({ timeout: 3000 })` with `await page.mouse.click(x, y)` for the side-effect-advancing click. Replace the locator-based type with `await page.mouse.click(x, y); await page.keyboard.press("Control+a"); await page.keyboard.press("Backspace"); await page.keyboard.type(value, { delay: 50 });`. **Important:** the recording pass already does this — port the same pattern.
4. **`locatorCache`** becomes `coordCache: Map<string, {x, y}>`. Same semantics: clear on navigation, pre-resolve via `preResolve(i+1)`.
5. **`stripElementDescription`** stays — still useful as a hint to the legacy fallback.

### 1.4 — `llm.ts`: keep `generateScript` but switch its model

In `src/lib/llm.ts`:
1. Add a new function `generateScriptOpenAI(url, description)` that uses the OpenAI SDK with model `gpt-4.1-mini` (or per `MODEL_TIER`). Use `response_format: { type: "json_object" }` with a wrapper schema `{ "steps": [...] }` to dodge the array-at-top-level OpenAI quirk, then unwrap.
2. Keep `generateScript` as the public name. Internally, prefer OpenAI; fall back to OpenRouter free chain only if `OPENAI_API_KEY` is missing. Log which path was taken.
3. **Delete `resolveElementWithAI`** — superseded by `vision-resolver.ts`. Update the import in `executor.ts`.
4. Keep `getFallbackScript` and `parseSteps` and `validateStep` as-is.

### 1.5 — Acceptance criteria for Phase 1

- `npm run dev`, generate a video for `https://stripe.com` with description `"scroll through the homepage hero and click Pricing"`. The Pricing link is clicked correctly (verify in the rendered video).
- `[Vision]` logs appear in server console.
- Total LLM cost per video run is under **$0.05** (check OpenAI dashboard).
- Lint clean, `tsc --noEmit` clean.

---

## Phase 2 — Verification step in recording pass

**Goal:** Before each click in the *recording* pass, verify that the element under the cached `(x, y)` still matches the description. If not, re-resolve. Catches drift between scout and recording (lazy-loaded content, A/B variants, fonts shifting layout, etc.).

### 2.1 — Add `verifyCoordinate()` to `src/lib/vision-resolver.ts`

```ts
export interface VerifyResult {
  matches: boolean;
  newCoord?: { x: number; y: number };  // present if matches=false and re-resolution succeeded
  reason?: string;
}

export async function verifyCoordinate(
  page: import("playwright").Page,
  expectedDescription: string,
  cachedCoord: { x: number; y: number }
): Promise<VerifyResult>;
```

**Implementation:**
1. **Cheap path first (DOM check):** `page.evaluate((coord) => { const el = document.elementFromPoint(coord.x, coord.y); if (!el) return null; return { tag: el.tagName, text: (el.textContent||'').trim().slice(0,200), aria: el.getAttribute('aria-label'), placeholder: el.getAttribute('placeholder'), role: el.getAttribute('role'), href: el.getAttribute('href') }; }, cachedCoord)`.
2. **Fuzzy match** the returned element against `expectedDescription`:
   - Normalize both (lowercase, strip the same trailing words `stripElementDescription` strips).
   - If the description text appears as a substring of `text || aria || placeholder`, return `{ matches: true }`.
   - Or if the role/tag broadly matches (e.g. description mentions "button" and tag is `BUTTON` or `role=button`), return `{ matches: true }`.
3. **Mismatch path:** call `resolveElementWithVision(page, expectedDescription, { previousFailure: "cached coord landed on " + JSON.stringify(domHit) })`. If it succeeds, return `{ matches: false, newCoord: {...} }`.
4. **If re-resolve also fails:** return `{ matches: false, reason: "re-resolution failed" }` — caller decides whether to abort or click anyway.

### 2.2 — Wire into `recordingPass` in `executor.ts`

For each `click` and `type` step in `recordingPass`:

```ts
const wp = consumeWaypoint();
if (!wp) { /* existing skip path */ break; }

const verify = await verifyCoordinate(page, target, { x: wp.x, y: wp.y });
let clickX = wp.x, clickY = wp.y;
if (!verify.matches) {
  if (verify.newCoord) {
    clickX = verify.newCoord.x;
    clickY = verify.newCoord.y;
    console.log(`[Recording] Coord drift detected for "${target}", re-resolved to (${clickX}, ${clickY})`);
    // ALSO update the retimedWaypoint so cursor + zoom follow the corrected position
    const lastRetimed = retimedWaypoints[retimedWaypoints.length - 1];
    if (lastRetimed) { lastRetimed.x = clickX; lastRetimed.y = clickY; }
  } else {
    console.warn(`[Recording] Verify failed and re-resolve failed for "${target}", clicking cached coord anyway`);
  }
}
await page.mouse.move(clickX, clickY, { steps: 20 });
// ... rest as before, using clickX/clickY
```

### 2.3 — Performance guardrails

- Add a job-level kill switch: `process.env.DEMOFLOW_VERIFY_DISABLE === "1"` → skip verification entirely.
- Verification calls add ~100ms (DOM check) per action and ~3-5s only when re-resolution fires. This is acceptable.

### 2.4 — Acceptance criteria for Phase 2

- Run a flow on `https://news.ycombinator.com` with description `"click the third story headline"`. Manually edit the cached waypoint in scout to be wrong by 200px. The recording pass logs `Coord drift detected` and clicks the correct headline.
- The corrected coordinate is reflected in the cursor overlay in the final video (cursor lands on the correct element, not on empty space).

---

## Phase 3 — 2× capture and downscale in Remotion

**Goal:** Capture the browser at high resolution and let Remotion downscale, so zoomed-in shots stay crisp. Default target: **2560×1440** (not 4K — see "performance reality" in the chat plan; 4K triples render time for marginal quality gain).

### 3.1 — Make the capture viewport configurable

In `src/lib/executor.ts`:
1. Replace the top-level constant:
   ```ts
   const VIEWPORT = { width: 1920, height: 1080 };
   ```
   with:
   ```ts
   const CAPTURE_PRESETS = {
     hd:  { width: 1920, height: 1080 },
     qhd: { width: 2560, height: 1440 },
     uhd: { width: 3840, height: 2160 },
   } as const;
   const CAPTURE_TIER = (process.env.DEMOFLOW_CAPTURE_TIER ?? "qhd") as keyof typeof CAPTURE_PRESETS;
   const VIEWPORT = CAPTURE_PRESETS[CAPTURE_TIER];
   ```
2. Use `VIEWPORT` everywhere it's already used. The browser context is already created with `viewport: VIEWPORT` and `recordVideo: { dir, size: VIEWPORT }` — these will pick it up automatically.
3. **Important:** The vision-resolver downscales screenshots to 1024px wide for token efficiency. This stays — it's independent of capture resolution. Just verify that `scaleFactor` is computed against the actual `VIEWPORT.width`, not a hard-coded 1920.

### 3.2 — Update Remotion composition for high-res input

In `src/remotion/index.tsx`:
1. Keep the `Composition` width/height at `1920×1080` (output is still 1080p — we're downscaling).
2. The `defaultProps.eventLog.viewport` stays at 1920×1080 for preview only.

In `src/remotion/compositions/DemoVideo.tsx`:
- The component already uses `eventLog.viewport` to compute `recordingViewport` and aspect-ratio-correct frame sizing. It will scale automatically because `<Video />` is rendered into `contentWidth × contentHeight` regardless of source resolution. **No code change needed** as long as `eventLog.viewport` reflects the actual capture resolution (it already does — it's set in `executeFlow` from the `VIEWPORT` constant).

### 3.3 — Verify ffmpeg remux preserves resolution

In `src/lib/render.ts`, `convertWebmToMp4()` already uses `-crf 18 -pix_fmt yuv420p` and does not force a scale. ✅ no change.

### 3.4 — Performance: cache the Remotion bundle

Currently `bundle()` runs every job. That's 15-25s of overhead. Cache it:

In `src/lib/render.ts`:
```ts
let cachedBundleLocation: string | null = null;
let cachedBundlePromise: Promise<string> | null = null;

async function getBundle(): Promise<string> {
  if (cachedBundleLocation) return cachedBundleLocation;
  if (cachedBundlePromise) return cachedBundlePromise;
  cachedBundlePromise = bundle({
    entryPoint: path.join(process.cwd(), "src", "remotion", "index.tsx"),
    publicDir: path.join(process.cwd(), "public"),
  }).then(loc => { cachedBundleLocation = loc; return loc; });
  return cachedBundlePromise;
}
```
Then use `await getBundle()` in `renderCinematicVideo`. Invalidate on file change is **not** required for now — server restart picks up changes.

### 3.5 — Acceptance criteria for Phase 3

- `DEMOFLOW_CAPTURE_TIER=qhd npm run dev` produces a 2560×1440 raw recording (verify with `ffprobe videos/<jobId>/raw.webm`).
- The final mp4 in `videos/<jobId>/final.mp4` is 1920×1080.
- Zoomed-in shots in the final video are visibly sharper than before (compare screenshots at 200% scale).
- Second video of the same job runs ≥10s faster due to cached bundle.

---

## Phase 4 — Per-frame motion blur in Remotion (cursor + zoom layers only)

**Goal:** Add motion blur to the *cursor* and *zoom transform* — not the underlying browser video. This is the cheapest path to "Screen Studio feel" without 4× render time. Replaces the disabled FFmpeg `minterpolate` pipeline.

### 4.1 — Why cursor/zoom only

The browser video already has its own perceived motion (UI updates per frame). Applying motion blur to the whole frame makes UI text smear. Real Screen Studio motion-blurs only the simulated camera move (zoom + pan). We mirror that.

### 4.2 — Sub-frame sampling helper

Create `src/remotion/lib/motionBlur.ts` (NEW):

```ts
import { useCurrentFrame, useVideoConfig } from "remotion";

/**
 * Returns N evenly-spaced sub-frame times (in seconds) around the current frame.
 * Used to render a layer N times per output frame and average them.
 */
export function useSubFrames(samples: number): number[] {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frameDurationS = 1 / fps;
  const out: number[] = [];
  for (let i = 0; i < samples; i++) {
    // Sample range: [frame - 0.5, frame + 0.5] frames in seconds
    const t = (frame - 0.5 + (i + 0.5) / samples) * frameDurationS;
    out.push(t);
  }
  return out;
}

/**
 * Compute the cursor and zoom state at an arbitrary time (ms) — pure function.
 * Refactor of computeCursorState already takes ms, so this is just a wrapper.
 */
```

### 4.3 — Refactor `ZoomTransform` and `CursorOverlay` to support sub-frame rendering

The current components use `useCurrentFrame()` directly. Refactor so the math is **also** callable with an explicit `currentMs` argument:

In `src/remotion/components/ZoomTransform.tsx`:
1. Extract a pure helper `computeZoomState(currentMs, events, durationMs, viewportWidth, viewportHeight, recordingWidth, recordingHeight) => { scale, zoomCenterX, zoomCenterY }`. Move the entire scale/zoomCenter computation out of the component body into this helper.
2. The component renders the result — same JSX as today.

In `src/remotion/components/CursorOverlay.tsx`:
1. Same pattern: extract `computeCursorRender(currentMs, events, ...) => { x, y, clickScale, visible }`.

### 4.4 — Add motion-blurred wrapper components

Create `src/remotion/components/BlurredZoomTransform.tsx` (NEW):

```tsx
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { computeZoomState } from "./ZoomTransform"; // exported helper from 4.3

const SAMPLES = Number(process.env.DEMOFLOW_MOTION_BLUR_SAMPLES ?? "4");

export const BlurredZoomTransform: React.FC<ZoomTransformProps> = (props) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // Sample N sub-frames around current frame
  const samples: number[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    samples.push(((frame - 0.5 + (i + 0.5) / SAMPLES) / fps) * 1000); // ms
  }

  const opacity = 1 / SAMPLES;
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden" }}>
      {samples.map((ms, idx) => {
        const { scale, zoomCenterX, zoomCenterY } = computeZoomState(ms, props.events, props.durationMs, props.viewportWidth, props.viewportHeight, props.recordingWidth, props.recordingHeight);
        const tx = (1 - scale) * zoomCenterX;
        const ty = (1 - scale) * zoomCenterY;
        return (
          <div
            key={idx}
            style={{
              position: "absolute", inset: 0,
              transform: `scale(${scale}) translate(${tx/scale}px, ${ty/scale}px)`,
              transformOrigin: "0 0",
              opacity,
              mixBlendMode: "normal",
              pointerEvents: "none",
            }}
          >
            {props.children}
          </div>
        );
      })}
    </div>
  );
};
```

**Critical caveat:** the children include the `<Video />` element. Rendering the video N times per frame would 4× decode cost. To avoid this, the **video stays in a single non-blurred layer** and the blur applies only to the **transform**. Restructure: Pass the video as `videoChild` and the cursor as `cursorChild` props instead of `children`. Render the video once, then overlay N transforms of just the cursor + a transparent positioning layer. **This is the trickiest piece — read carefully.**

Revised structure for `DemoVideo.tsx`:
```tsx
<MacWindowFrame ...>
  <BlurredCameraLayer    // applies sub-frame zoom transform to its content
    events={events}
    durationMs={duration}
    viewportWidth={contentWidth}
    viewportHeight={contentHeight}
    recordingWidth={recordingViewport.width}
    recordingHeight={recordingViewport.height}
  >
    <Video src={...} style={{ width: contentWidth, height: contentHeight, objectFit: "cover" }}/>
    <BlurredCursorLayer    // sub-frame cursor sampling for natural motion blur on cursor only
      events={events}
      durationMs={duration}
      viewportWidth={contentWidth}
      viewportHeight={contentHeight}
      recordingWidth={recordingViewport.width}
      recordingHeight={recordingViewport.height}
    />
  </BlurredCameraLayer>
</MacWindowFrame>
```

Where `BlurredCameraLayer` is the existing `ZoomTransform` but using sub-frame sampling on the *transform* only (single child rendered once, but the wrapping transform is averaged across N stacked div layers each at `opacity=1/N`). For the camera, even though we only have one video, applying N slightly-different-transformed copies *of the same video element* visually produces motion blur on the zoom motion. To avoid N video decodes:
- **Use a single `<Video>` outside the stack** with no blur. Then add a thin **shadow layer** on top: an empty colored div sampled N times that visually drags slightly during fast zooms. Skip this if it looks artifact-y.

**Pragmatic recommendation for first pass:** implement `BlurredCursorLayer` only (cursor motion blur). Skip camera motion blur for now — note in code comments that camera blur is a future enhancement. The cursor motion blur alone gives ~70% of the perceived "Screen Studio feel" at near-zero render cost.

### 4.5 — Wire into `DemoVideo.tsx`

Replace `<CursorOverlay ... />` with `<BlurredCursorLayer ... />`. Keep the existing `ZoomTransform` for the camera (no blur for now). Confirm output looks right.

### 4.6 — Env knob

```
DEMOFLOW_MOTION_BLUR_SAMPLES=4   # 1 disables, 4 default, 8 cinematic but slow
```

### 4.7 — Acceptance criteria for Phase 4

- With `DEMOFLOW_MOTION_BLUR_SAMPLES=4`, the cursor leaves a soft trail during fast moves between targets in the rendered mp4. Inspect a frame where the cursor is mid-flight.
- Setting `DEMOFLOW_MOTION_BLUR_SAMPLES=1` produces output identical to pre-Phase-4 (regression check).
- Render time at samples=4 increases by ≤30% vs samples=1 (because we're only blurring the cursor layer, not the video).

---

## Phase 5 — Persistent browser context + auth handoff

**Goal:** Let users demo logged-in apps. Three modes, in increasing power:

- **Mode A (cookie paste):** user pastes a cookie JSON blob. Free, fast, ships first.
- **Mode B (storage state upload):** user uploads a Playwright `storageState.json` file (cookies + localStorage + sessionStorage). Captured by a tiny helper script we ship.
- **Mode C (Browserbase persistent context):** paid tier. User logs in once inside Browserbase's hosted browser, we reuse the session by `contextId`.

Implement A and B fully. Stub C behind a feature flag.

### 5.1 — Extend the job request

Update `src/app/api/generate/route.ts`:

```ts
// Body now accepts:
{
  url: string;
  description: string;
  auth?: {
    mode: "none" | "cookies" | "storageState" | "browserbase";
    cookies?: Array<{ name: string; value: string; domain: string; path?: string; expires?: number; httpOnly?: boolean; secure?: boolean; sameSite?: "Strict"|"Lax"|"None" }>;
    storageState?: object;          // Playwright StorageState shape
    browserbaseContextId?: string;
  };
  captureTier?: "hd" | "qhd" | "uhd";   // override env default
}
```

Pass `auth` through `runPipeline` → `executeFlow` → `scoutPass` and `recordingPass`.

### 5.2 — Apply auth in the executor

In `src/lib/executor.ts`, add an `AuthOptions` type. Both passes' `chromium.launch` + `browser.newContext` accept it:

```ts
async function makeContext(browser: Browser, auth?: AuthOptions): Promise<BrowserContext> {
  const opts: any = { viewport: VIEWPORT };
  if (auth?.mode === "storageState" && auth.storageState) {
    opts.storageState = auth.storageState;
  }
  const ctx = await browser.newContext(opts);
  if (auth?.mode === "cookies" && auth.cookies?.length) {
    await ctx.addCookies(auth.cookies);
  }
  return ctx;
}
```

For `recordingPass`, also pass `recordVideo: { dir: jobDir, size: VIEWPORT }` into `opts`. Refactor the inline `newContext` calls in both `scoutPass` and `recordingPass` to use `makeContext`.

### 5.3 — Validation

Create `src/lib/auth-validate.ts` (NEW):

```ts
export function validateCookies(cookies: unknown): {
  ok: boolean;
  errors: string[];
  cleaned?: Cookie[];
};
export function validateStorageState(state: unknown): {
  ok: boolean;
  errors: string[];
  cleaned?: object;
};
```

Reject:
- Cookies with no `name` or `value` or `domain`.
- Cookies whose `domain` doesn't match the target URL's host (warn, but don't reject — sometimes you need 3rd-party cookies).
- StorageState with no `cookies` AND no `origins` arrays.

Return a list of human-readable errors that the API surfaces back to the dashboard.

### 5.4 — Browserbase stub (Mode C)

Create `src/lib/browserbase.ts` (NEW). Exports:

```ts
export async function connectBrowserbase(contextId: string): Promise<{ wsEndpoint: string; cleanup: () => Promise<void>; }>;
```

Implementation: gated behind `process.env.BROWSERBASE_API_KEY`. If not set, throw `Error("Browserbase not configured")`. Otherwise call Browserbase REST API to create a session bound to `contextId` and return a `wsEndpoint` that Playwright connects to via `chromium.connectOverCDP(wsEndpoint)`. **Stub the actual API call** with a `TODO(impl)` and a clear comment — this requires a paid account, leave it pluggable but do not break the build.

In `executor.ts`, when `auth.mode === "browserbase"`, replace `chromium.launch()` with `chromium.connectOverCDP(wsEndpoint)`. Skip `recordVideo` from the Browserbase context options — instead, request the recording from Browserbase's session API at the end of the recording pass (TODO comment for now; for the stub, throw `not_implemented` if mode is `browserbase`).

### 5.5 — Dashboard UI (`src/app/dashboard/page.tsx`)

Add a collapsible **"Authentication (optional)"** section above the Generate button. Three radio options:
- **None** (default)
- **Paste cookies** — textarea accepts JSON array of cookies. Show a help link: *"How to export cookies from Chrome DevTools"*.
- **Upload storage state** — file input accepting `.json`.

Below the radios, when something is entered, show a green "Auth configured ✓" badge.

State:
```ts
type AuthMode = "none" | "cookies" | "storageState";
const [authMode, setAuthMode] = useState<AuthMode>("none");
const [cookiesText, setCookiesText] = useState("");
const [storageStateFile, setStorageStateFile] = useState<File | null>(null);
```

In `handleGenerate`, build the `auth` payload accordingly. Validate JSON client-side first; show inline error if malformed. Send through the same POST.

Style consistent with existing dashboard (white/5 backgrounds, white/10 borders, purple/blue accent).

### 5.6 — Helper script for users (Mode B)

Add `scripts/capture-auth.mjs` (NEW). A 30-line Node script the user runs locally:

```bash
node scripts/capture-auth.mjs https://your-app.com
```

It launches a real (headed) Playwright Chromium, navigates to the URL, lets the user log in manually, waits for them to press Enter in the terminal, then dumps `auth/storageState.json`. Document this in `README.md` under a new section `### Logged-in demos`.

### 5.7 — Documentation

In the **same `README.md`**, add a section:

```
## Logged-in demos

DemoFlow can demo apps that require login via three modes...
```

Document all three modes with copy-pasteable examples.

### 5.8 — Acceptance criteria for Phase 5

- A demo of `https://github.com/<your-username>` shows you logged in, with avatar visible (storageState mode).
- A demo of a cookie-protected site works via the cookie paste UI.
- Without auth (Mode None), behavior is identical to before Phase 5 (regression check).
- The Browserbase mode throws a clear "not configured" error rather than crashing when `BROWSERBASE_API_KEY` is unset.

---

## Cross-cutting tasks (do during whichever phase touches the relevant area)

### CC-1 — Move job store off in-memory (do alongside Phase 5)

The current `Map` in `src/lib/job-store.ts` is wiped on every Next.js server restart and on every Vercel cold start. Replace with a file-backed JSON store under `videos/_jobs/<id>.json` for now (no DB yet). Same API. Atomic writes via `fs.writeFile` to a tempfile + `fs.rename`. List = read directory.

### CC-2 — Status enum extension (do during Phase 1)

Add new statuses `verifying` (between `executing_flow` and `rendering_video`) — optional. Update the dashboard's `STATUS_LABELS`, `STATUS_STEPS`, and step renderer to include them. Keep backward compatibility — old jobs without the new status still render.

### CC-3 — Cost telemetry (do during Phase 1)

Add `src/lib/cost-tracker.ts`. Exports `trackOpenAICall(jobId, model, usage)`. Persists per-job token counts + computed USD cost to `videos/<jobId>/cost.json`. Surfaces `totalCostUsd` on the job record. Show on dashboard: *"This video used $0.043 in API calls"*.

### CC-4 — Cleanup `test-*.ts` and `test-stagehand*.js` (do during Phase 1)

These are dev scratch files. Move to `scratch/` dir (gitignored) or delete. They reference Stagehand which is no longer in the pipeline.

### CC-5 — Update `package.json` scripts

Add:
```json
"typecheck": "tsc --noEmit",
"dev:remotion": "remotion preview src/remotion/index.tsx"
```

---

## Suggested commit sequence

1. `phase 1: vision-grounded element resolution via gpt-4.1-mini`
2. `phase 1: cost telemetry + cleanup test scratch`
3. `phase 2: pre-click verification with re-resolution`
4. `phase 3: configurable capture resolution + cached remotion bundle`
5. `phase 4: cursor-layer motion blur via sub-frame sampling`
6. `phase 5: cookie + storageState auth handoff`
7. `phase 5: dashboard auth UI`
8. `phase 5: file-backed job store + browserbase stub`

---

## Final smoke test (run after all phases)

```
DEMOFLOW_CAPTURE_TIER=qhd
DEMOFLOW_MODEL_TIER=mini
DEMOFLOW_MOTION_BLUR_SAMPLES=4
OPENAI_API_KEY=sk-...
```

1. Anonymous demo: `https://stripe.com` + `"scroll homepage, click Pricing, scroll, click Contact sales"`. Output: ≤4 min, ≥1080p, cursor has soft trail, zoom feels smooth.
2. Logged-in demo: `https://github.com/notifications` with storageState. Output: shows your real notifications.
3. Cost: ≤$0.06 for the 6-action Stripe demo per `cost.json`.

When all three pass, merge `optimized` → `main`.

---

## When in doubt

- Read `AGENTS.md`.
- Read the existing function being modified end-to-end before changing it.
- Prefer minimal upstream fixes over downstream workarounds.
- Don't delete or weaken the cursor/zoom math.
- If a third-party API surface is unclear, check `node_modules/<pkg>/dist/` typings.
- Stop and write to `progress.txt` if blocked.
