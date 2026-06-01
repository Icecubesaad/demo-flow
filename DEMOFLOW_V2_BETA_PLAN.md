# DemoFlow V2 — Real-Time Agentic Demo Engine

## Beta-Ready Product, Architecture, and Execution Plan

**Status:** Proposed final V2 plan for implementation and beta launch  
**Audience:** Engineering, product, design, and operations  
**Primary goal:** Ship a robust DemoFlow V2 that can reliably generate premium demo videos across a wide range of modern websites and SaaS apps, then safely expose it to beta users.

---

## 1. Executive Summary

DemoFlow V2 should evolve from a mostly static, pre-resolved automation pipeline into a **real-time, frame-aware, multimodal browser agent** that can:

- perceive the current state of a live website,
- decide the next micro-action dynamically,
- wait naturally for loaders, AI streams, and route transitions,
- recover from rerenders and obstructions,
- record rich cinematic metadata for premium post-processing,
- and fail clearly when a website is blocked or unsupported.

The correct product target is **not** “works on every website.” No web agent is reliably universal today. The correct target is:

> **Works well on most modern sites, degrades gracefully on hard sites, and clearly reports why a run failed or was unsupported.**

This plan prioritizes the highest-value capabilities first:

1. Unified observation layer
2. Real-time sense-think-act loop
3. Obstruction handling
4. Scroll intelligence
5. Stale-target recovery and verification
6. Frame and popup support
7. Auth/session persistence
8. Rich event logging for premium Remotion output
9. Shadow DOM support
10. Canvas/WebGL fallback mode
11. Evaluation harness and beta readiness checks

---

## 2. Why This Plan Is the Best Approach

This plan is optimized for **real-world robustness**, not benchmark theatrics.

### It is grounded in what modern browser automation actually needs
Validated themes from public sources:

- **Playwright best practices** emphasize user-visible behavior, resilient locators, auto-waiting, and isolation rather than brittle DOM assumptions.  
  <https://playwright.dev/docs/best-practices>
- **Gemini 3 Flash** officially supports `thinking_level` and `media_resolution`, which are major cost and latency levers for a multimodal agent.  
  <https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/gemini/3-flash>
- **Gemini 3 Flash Preview pricing** is officially listed at **$0.50 / 1M input tokens** and **$3.00 / 1M output tokens** for text/image/video input.  
  <https://cloud.google.com/vertex-ai/generative-ai/pricing>
- Recent iframe work from **Stagehand** shows that practical web-agent compatibility depends heavily on:
  - combined frame-aware accessibility trees,
  - frame-scoped element IDs,
  - cross-origin iframe handling,
  - and deep locators across frame boundaries.  
  <https://www.browserbase.com/blog/taming-iframes-a-stagehand-update>  
  <https://github.com/browserbase/stagehand/pull/778>
- Recent web-agent evaluation work shows that real-world success rates drop when evaluation becomes broader, noisier, and more realistic. Clean benchmark scores alone are not enough.  
  <https://arxiv.org/pdf/2504.01382>  
  <https://arxiv.org/html/2603.29020v1>  
  <https://arxiv.org/abs/2604.16385>

### It aligns with what DemoFlow actually needs
DemoFlow is not just a browser agent. It is a **browser agent plus premium demo-video renderer**. That means the runtime must optimize for:

- correctness,
- recoverability,
- visual elegance,
- event logging,
- camera-friendly metadata,
- and low enough cost to support beta users.

---

## 3. Product Vision for V2

### What V2 should feel like
A user enters a prompt like:

> “Showcase our AI chatbot generating a landing page and highlight the final output.”

DemoFlow V2 should:

1. open the target site,
2. authenticate if needed,
3. dynamically understand the live UI,
4. wait naturally for busy states,
5. interact fluidly and robustly,
6. capture the run in one premium pass,
7. produce cinematic zooms, cursor movement, and intelligent camera dwell,
8. trim dead time,
9. and return a polished video plus run diagnostics.

### V2 success definition
A V2 run is successful when it:

- completes the requested task or the intended narrative slice,
- avoids obvious robotic failures,
- records enough metadata for visually premium editing,
- and reports high-quality diagnostics if anything goes wrong.

---

## 4. Explicit Non-Goals for Beta

These are intentionally out of scope for initial beta unless they become blockers:

- defeating anti-bot systems or CAPTCHA solving,
- broad stealth/fingerprint spoofing work,
- full support for every canvas-native design app,
- arbitrary desktop/native system automation outside the browser,
- perfect cross-browser parity,
- complete support for closed shadow roots,
- open-web autonomous research workflows across dozens of domains.

If the system hits these conditions, it should fail clearly, not loop or hallucinate.

---

## 5. Core Architectural Shift

### V1 mindset
- partially plan upfront,
- resolve targets ahead of execution,
- replay actions,
- post-process the result.

### V2 mindset
- observe current page state in real time,
- choose the next micro-action dynamically,
- verify actionability before acting,
- recover after failures or rerenders,
- record rich metadata while executing.

### Core loop
```ts
while (!goalComplete && stepBudgetRemaining) {
  const observation = await observePage();

  if (observation.pageState.blocked) {
    await resolveObstacleOrFail();
    continue;
  }

  if (observation.pageState.busy || observation.pageState.streaming) {
    await dwellAndObserve();
    continue;
  }

  const action = await decideNextAction(observation, history);
  const verifiedTarget = await verifyTarget(action, observation);
  const result = await executeAction(verifiedTarget);
  await verifyOutcome(result, observation);
  await logTimelineEvent(result);
}
```

---

## 6. Final Recommended System Architecture

```mermaid
graph TD
    A[User Goal] --> B[Planner]
    B --> C[Runtime Agent Loop]

    C --> D[Observation Layer]
    D --> D1[Screenshot]
    D --> D2[Accessibility Tree]
    D --> D3[DOM Geometry]
    D --> D4[Frame Graph]
    D --> D5[Obstruction Detector]
    D --> D6[Scroll State]
    D --> D7[Network and Mutation Sensors]

    C --> E[Decision Engine]
    E --> E1[Action Proposal]
    E --> E2[Wait/Dwell]
    E --> E3[Recovery]
    E --> E4[Replan]

    C --> F[Execution Engine]
    F --> F1[Mouse]
    F --> F2[Keyboard]
    F --> F3[Scroll]
    F --> F4[Hover]
    F --> F5[Upload/Select/Drag]
    F --> F6[Tab/Popup Control]

    F --> G[Verification Layer]
    G --> G1[Target Validation]
    G --> G2[Outcome Validation]
    G --> G3[Stale Target Recovery]

    F --> H[Recording Layer]
    H --> H1[events.json]
    H --> H2[Video Capture]
    H --> H3[Camera Metadata]

    H --> I[Remotion Premium Post]
```

---

## 7. Key V2 Design Principles

### 7.1 Observe like a multimodal browser, not like a scraper
Every decision step should consume a **unified observation object**, not a single brittle representation.

### 7.2 Prefer user-visible semantics
Use:
- roles,
- labels,
- visible text,
- frame ownership,
- geometry,
- screenshot context.

Do not overfit to CSS selectors or internal DOM trivia.

### 7.3 Every action must be verifiable
Clicks, typing, and scrolls should be followed by an explicit success check.

### 7.4 Every failure must be classifiable
If something fails, the run should classify why:
- blocked by modal,
- target stale,
- route still changing,
- wrong frame,
- unsupported canvas,
- auth required,
- bot protection, etc.

### 7.5 Humanization is secondary to correctness
Organic mouse motion and cinematic polish matter, but only after the engine is reliable.

---

## 8. Unified Observation Layer

This is the most important implementation step.

### Objective
Construct a standard observation object for each turn that merges:

- screenshot,
- visible interactive elements,
- accessibility tree,
- DOM geometry,
- frame graph,
- obstruction state,
- scroll state,
- page activity state,
- and run context.

### Proposed shape
```ts
interface RuntimeObservation {
  url: string;
  timestampMs: number;
  screenshot: Buffer;
  targetCrop?: Buffer;
  interactiveElements: InteractiveNode[];
  a11yTree: A11yNode[];
  frameGraph: FrameNode[];
  obstructions: Obstruction[];
  scrollContainers: ScrollContainerState[];
  pageState: {
    isBusy: boolean;
    isStreaming: boolean;
    routeChanging: boolean;
    domMutating: boolean;
    blocked: boolean;
  };
  runContext: {
    stepIndex: number;
    recentActions: ActionRecord[];
    goal: string;
  };
}
```

### Why it matters
A robust web agent cannot rely on only:
- vision,
- or only DOM,
- or only a11y.

It needs all three.

### Acceptance criteria
- Every decision call receives the same normalized observation object.
- Observation serialization is compact enough to control cost.
- The model can reason over frame ownership, visibility, and obstruction state.

---

## 9. Page Sensors and Readiness Model

### Required sensors

#### Network sensor
Tracks active requests and identifies “page still busy” periods.

#### DOM mutation sensor
Detects:
- streaming text,
- loader churn,
- route transitions,
- animation-heavy updates,
- newly mounted content.

#### Actionability sensor
Verifies a target is:
- visible,
- enabled,
- attached,
- stable,
- not covered,
- in the expected frame,
- and not currently animating.

### Readiness rule
The agent should not click just because a node exists. It should click only when the page is plausibly interactive.

### Acceptance criteria
- No action occurs on obviously unstable or loading targets.
- AI streaming text regions are detected and naturally dwelled on.
- Route transitions are not mistaken for failures.

---

## 10. Obstruction Resolver

This is one of the highest-value reliability upgrades.

### Obstructions to support
- cookie banners,
- modals,
- onboarding tours,
- location/language prompts,
- sticky headers,
- newsletter popups,
- chat widgets,
- full-page interstitials.

### Detection heuristics
- large fixed or sticky elements,
- high z-index overlays,
- viewport coverage,
- focus traps,
- backdrop layers,
- pointer interception.

### Resolution actions
- click visible dismiss,
- press Escape,
- accept/reject cookie choice,
- click outside,
- scroll target into unobstructed space,
- temporarily hide recorder-irrelevant overlays if and only if safe and internal.

### Acceptance criteria
- Common cookie banners are resolved automatically.
- Sticky obstruction over a target is recognized before click.
- Persistent blockers are surfaced as explicit run failures.

---

## 11. Scroll Intelligence

This is necessary for modern dashboards and docs.

### Must support
- window scroll,
- nested scroll panels,
- modals with internal scroll,
- virtualized lists,
- infinite scroll,
- horizontal carousels,
- table panes.

### Core logic
- detect likely scrollable container for the target,
- scroll incrementally,
- verify content delta after scroll,
- abort useless repeated scroll loops,
- trigger replan if no progress.

### Required action primitives
- `scrollWindow(direction, amount)`
- `scrollContainer(containerId, direction, amount)`
- `pageDown`
- `pageUp`
- `horizontalScroll`
- `scrollIntoViewWithOffset`

### Acceptance criteria
- The agent can navigate inside nested containers.
- Scroll loops are detected and cut off.
- Virtualized lists reveal new items and are not treated as static.

---

## 12. Frame-Aware Interaction Layer

This is a major compatibility unlock.

### Must support
- same-origin iframes,
- nested iframes,
- cross-origin iframes,
- OOPIFs,
- iframe-local accessibility trees,
- frame-local target routing.

### Requirements
- Build a frame graph every step.
- Use globally unique element IDs like `frameOrdinal-backendNodeId`.
- Route actions through the owning frame.
- Preserve frame ownership in event logs.

### Why this matters
Modern apps routinely place key flows inside iframes:
- auth,
- support,
- payment,
- embedded products,
- editors,
- consent tools.

### Acceptance criteria
- Agent can click and type in nested iframes.
- Cross-origin iframe content is observable enough to act on.
- Bounding boxes and camera metadata are correct for frame-contained elements.

---

## 13. Shadow DOM Support

### Support target
- open shadow roots: yes
- closed shadow roots: partial / vision-first fallback

### Requirements
- flatten open shadow DOM into observation layer,
- preserve host/component ancestry,
- include visible text and geometry,
- support deep locator behavior where possible.

### Acceptance criteria
- Open shadow-root inputs and buttons can be located and used.
- Closed-shadow zones are classified with elevated uncertainty, not silently ignored.

---

## 14. Stale-Target Recovery and Outcome Verification

This is essential for React/Next/SaaS apps with frequent rerenders.

### Track on every target
- role,
- accessible name,
- text,
- frame id,
- bbox,
- screenshot crop,
- selector candidates,
- confidence.

### Before execution
- verify target still exists,
- verify target still matches semantic identity,
- re-ground if target moved or rerendered.

### After execution
Verify one or more success conditions:
- value changed,
- route changed,
- menu opened,
- dialog appeared,
- loader started,
- target selected,
- expected panel became visible.

### Acceptance criteria
- Rerenders no longer cause silent no-op clicks.
- Equivalent targets can be re-acquired after reflow.
- Failures become classified, not mysterious.

---

## 15. Expanded Action Set

Current browser-agent action spaces often fail because they are too small.

### Required V2 actions
- click
- double click
- right click
- hover
- focus
- type
- paste
- clear field
- press key
- select option
- drag and drop
- drag slider
- scroll
- go back
- open/switch/close tab
- upload file
- wait
- answer
- replan

### Acceptance criteria
- Hover menus can be opened.
- Comboboxes and dropdowns can be selected.
- File upload works for supported web upload controls.
- Keyboard-first flows are possible.

---

## 16. Popup, Multi-Tab, and Download Orchestrator

### Must support
- OAuth popups,
- external auth tabs,
- new-tab documentation/product flows,
- PDF/report downloads,
- external preview tabs.

### Requirements
- monitor page and popup creation,
- decide whether to stay, switch, extract, or close,
- preserve parent-child relationships,
- parse supported downloaded documents where helpful.

### Acceptance criteria
- Common OAuth/new-tab flows do not break the run.
- Download outcomes are logged and optionally parsed.

---

## 17. Auth and Session Persistence

This is mandatory for valuable SaaS demos.

### Supported modes
- no auth,
- cookies import,
- storage state import,
- interactive auth handoff,
- persistent browser context.

### Requirements
- dashboard support for auth mode selection,
- executor support for loading session state,
- browser context reuse where safe,
- validation that auth succeeded before run.

### Acceptance criteria
- User can supply auth safely.
- Auth state can persist across setup and recording.
- Expired auth is reported clearly.

---

## 18. Canvas / WebGL / Rich Graphics Mode

### What this phase is for
Handle sites where DOM/a11y are insufficient:
- maps,
- design tools,
- charts,
- whiteboards,
- custom editors,
- graphics-heavy apps.

### Strategy
- detect canvas-heavy regions,
- switch to vision-first targeting,
- use OCR where needed,
- prefer keyboard shortcuts when possible,
- mark uncertainty explicitly,
- fail clearly when interaction becomes unreliable.

### Acceptance criteria
- Map-style apps can be partially navigated when obvious controls exist.
- Opaque canvas-only apps do not trigger useless loops.

---

## 19. Premium Humanized Execution Engine

Once correctness is strong, layer in realism.

### Required behaviors
- bezier mouse paths,
- variable typing speed,
- hover dwell,
- small hesitation timing,
- natural wait windows,
- smooth scroll motion.

### Rule
Humanization should never reduce reliability. It should wrap a correct action engine.

### Acceptance criteria
- Cursor motion looks organic.
- Typing speed feels non-robotic.
- Dwell timing matches UI state rather than constant delay.

---

## 20. Rich Recording Metadata and Remotion Integration

This is where DemoFlow becomes premium.

### Expand `events.json`
Each logged event should include:
- event type,
- label,
- semantic target info,
- role,
- frame id,
- timestamp,
- duration where relevant,
- bbox,
- zoom hint,
- confidence,
- obstruction resolved?,
- hover start/end,
- camera dwell reason,
- scroll container,
- target crop id.

### Why this matters
Better runtime metadata yields:
- better auto-zoom,
- better camera pans,
- better emphasis timing,
- better dead-time trimming,
- better final polish.

### Acceptance criteria
- Remotion receives sufficient metadata to create stable camera moves.
- Frame-contained and scroll-contained interactions map correctly to video coordinates.

---

## 21. Dead-Time Trimming and Cinematic Timing

### Keep and improve
- preserve meaningful pauses,
- speed-ramp dead time,
- maintain action clarity,
- preserve sync for narration if narration is layered later.

### Acceptance criteria
- Output feels fast but not rushed.
- Wait time around important AI generation or visual changes is preserved.

---

## 22. Cost Strategy for Gemini 3 Flash Preview

## Official pricing assumptions
Using official public pricing:
- **Input:** $0.50 / 1M tokens
- **Output:** $3.00 / 1M tokens

Source:  
<https://cloud.google.com/vertex-ai/generative-ai/pricing>

### Important Gemini 3 facts that affect cost
- `thinking_level` affects output token usage and cost.
- `media_resolution` affects image token usage and latency.
- Gemini 3 Flash docs list **default image resolution tokens = 1120**.

Sources:  
<https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/gemini/3-flash>  
<https://docs.cloud.google.com/vertex-ai/generative-ai/docs/start/get-started-with-gemini-3>

### Recommended model policy
#### Default decision calls
- `thinking_level = low` or `minimal`
- one image only unless a crop is necessary
- compact structured JSON output

#### Recovery / stuck-state calls
- `thinking_level = medium`
- include only recent actions and the relevant crop or screenshot

#### Initial planning call
- `thinking_level = medium`
- mostly text, minimal images

#### Verification calls
- very short prompt,
- low thinking,
- hard output cap.

### Estimated model-only cost per video
#### Lean run
- ~14 image turns
- compact text context
- low thinking
- **Estimated cost:** ~$0.03/video

#### Typical run
- ~20–25 multimodal turns
- moderate verification/recovery
- low thinking most of the time
- **Estimated cost:** ~$0.05–$0.06/video

#### Hard run
- ~35+ turns
- several recovery loops
- some medium-thinking replans
- **Estimated cost:** ~$0.10–$0.12/video

### Practical beta planning assumption
For budgeting, assume:
- **normal successful run:** $0.05/video model cost
- **difficult successful run:** $0.12/video model cost ceiling target
- **failed run budget cutoff:** configurable, likely 2x target successful cost

### Cost controls required before beta
- cap max steps,
- cap max replans,
- cap per-call output tokens,
- prefer one image per call,
- log token usage per step,
- terminate obviously stuck runs early.

---

## 23. Proposed Codebase Mapping

These are the likely primary ownership areas for implementation.

### Core runtime and orchestration
- `src/lib/executor.ts`
- `src/app/api/generate/route.ts`

### Model prompts and invocation policy
- `src/lib/llm.ts`
- `src/lib/model-config.ts`

### Vision, verification, multimodal grounding
- `src/lib/vision-resolver.ts`
- new: `src/lib/runtime-observation.ts`
- new: `src/lib/obstruction-resolver.ts`
- new: `src/lib/frame-graph.ts`
- new: `src/lib/scroll-manager.ts`
- new: `src/lib/action-verifier.ts`

### Browser session/auth support
- likely under `src/lib/` near executor,
- dashboard UI in `src/app/dashboard/page.tsx`

### Remotion and premium rendering
- `src/remotion/compositions/DemoVideo.tsx`
- `src/remotion/components/ZoomTransform.tsx`
- `src/remotion/lib/cursorPath.ts`
- `src/lib/trim.ts`
- `src/lib/render.ts`

### Telemetry and job status
- job state store,
- event logging,
- run diagnostics,
- beta analytics surfaces.

---

## 24. Delivery Plan by Milestone

## Milestone A — Reliability Foundation
**Highest ROI. Must happen first.**

### Build
- unified observation layer
- page sensors
- real-time decision loop
- obstruction resolver
- scroll intelligence
- target verification and stale-target recovery
- structured run logging

### Exit criteria
- completes common SaaS flows without obvious brittle failures
- no repeated blind clicking loops
- logs meaningful failure reasons

---

## Milestone B — Real-World Compatibility

### Build
- frame graph + cross-frame routing
- popup/tab support
- auth/session persistence
- shadow DOM support

### Exit criteria
- nested iframe interactions work
- login-backed demos work with supplied session state
- tab-opening flows no longer break runs

---

## Milestone C — Premium Output Quality

### Build
- richer runtime event schema
- improved camera mapping
- cinematic dwell metadata
- dead-time trimming improvements
- humanized execution layer

### Exit criteria
- output video quality noticeably exceeds V1
- important interactions are framed well automatically

---

## Milestone D — Hard-Site Coverage and Beta Hardening

### Build
- canvas/WebGL mode
- unsupported-state reporting
- evaluation harness
- cost guardrails
- rollout controls

### Exit criteria
- hard sites fail clearly instead of flaking silently
- beta metrics are visible
- ops team can reason about quality and spend

---

## 25. Engineering Task Breakdown

## Phase 0 — Foundation and Telemetry
- [ ] extend job statuses and run diagnostics
- [ ] add per-step telemetry schema
- [ ] add token usage logging
- [ ] add failure taxonomy enums
- [ ] persist run traces for inspection

## Phase 1 — Observation Layer
- [ ] define `RuntimeObservation`
- [ ] implement screenshot capture policy
- [ ] capture visible interactive elements
- [ ] capture compact a11y representation
- [ ] capture DOM geometry for action candidates
- [ ] serialize compact multimodal prompt input

## Phase 2 — Sensors
- [ ] network watcher
- [ ] mutation observer
- [ ] route-change detection
- [ ] target stability checks
- [ ] actionability checks

## Phase 3 — Obstruction Resolver
- [ ] obstruction detector
- [ ] cookie banner handling
- [ ] modal close strategies
- [ ] sticky overlap checks
- [ ] persistent blocker reporting

## Phase 4 — Scroll Manager
- [ ] scroll container discovery
- [ ] window vs container scroll routing
- [ ] virtualized list progress detection
- [ ] repeated scroll dead-end detection
- [ ] horizontal scrolling support

## Phase 5 — Decision Loop
- [ ] replace static playback with micro-action loop
- [ ] implement `wait`, `recover`, `replan` branches
- [ ] compact action schema
- [ ] step budget and fail-fast logic

## Phase 6 — Target Verification and Recovery
- [ ] pre-action target verification
- [ ] post-action outcome verification
- [ ] semantic re-grounding
- [ ] alternate-candidate retries
- [ ] classified recovery outcomes

## Phase 7 — Frames and Popups
- [ ] frame graph builder
- [ ] frame-scoped IDs
- [ ] same-origin iframe support
- [ ] cross-origin iframe routing fallback
- [ ] popup/tab orchestration

## Phase 8 — Auth
- [ ] dashboard auth mode UI
- [ ] cookies import
- [ ] storage state import
- [ ] persistent context creation
- [ ] auth validation before run start

## Phase 9 — Shadow DOM
- [ ] open shadow root flattening
- [ ] host ancestry preservation
- [ ] deep-locator-aware routing
- [ ] closed-shadow fallback handling

## Phase 10 — Rich Action Set
- [ ] hover
- [ ] keypress
- [ ] select option
- [ ] upload file
- [ ] drag/drop
- [ ] slider interaction
- [ ] paste and clear-field support

## Phase 11 — Rich Recording Metadata
- [ ] extend events schema
- [ ] frame-aware bbox mapping
- [ ] dwell reason logging
- [ ] confidence and emphasis hints
- [ ] scroll-container-aware event recording

## Phase 12 — Remotion Premium Pass
- [ ] update camera interpolation logic
- [ ] hover emphasis
- [ ] scroll-follow behavior
- [ ] confidence-aware camera behavior
- [ ] trim improvements

## Phase 13 — Canvas/WebGL Mode
- [ ] canvas-heavy region detection
- [ ] OCR/vision-first fallback path
- [ ] unsupported-state classifier
- [ ] graceful error reporting

## Phase 14 — Evaluation Harness
- [ ] define website category matrix
- [ ] create repeatable smoke tasks
- [ ] build evaluation runner
- [ ] capture success/failure/cost metrics
- [ ] add stress scenarios

---

## 26. Beta Readiness Checklist

This section is the practical gate for exposing V2 to beta users.

## Product readiness
- [ ] clear beta scope documented
- [ ] explicit unsupported conditions documented
- [ ] user-facing run statuses are understandable
- [ ] user-facing errors are actionable
- [ ] pricing or usage guardrails are defined

## Runtime correctness
- [ ] common SaaS flows succeed end-to-end
- [ ] loaders and AI streaming states are handled naturally
- [ ] overlays are resolved or reported reliably
- [ ] stale-target recovery is working
- [ ] iframes do not silently break runs
- [ ] auth-backed flows work with provided session state

## Output quality
- [ ] cursor motion looks natural
- [ ] zoom and dwell behavior are visually premium
- [ ] dead-time trimming is stable
- [ ] output does not visibly jump or misframe targets

## Diagnostics and supportability
- [ ] every run has a trace
- [ ] every failed run has a classified reason
- [ ] token usage is visible per run
- [ ] cost per run can be estimated from logs
- [ ] internal team can replay or inspect failed runs quickly

## Security and privacy
- [ ] auth material is handled safely
- [ ] no secrets are written to logs
- [ ] user data retention policy is defined
- [ ] beta terms around third-party sites are defined
- [ ] video artifacts and run traces have retention controls

## Operational controls
- [ ] per-run step cap
- [ ] per-run retry cap
- [ ] per-run model cost cap
- [ ] timeouts defined
- [ ] job cancellation works
- [ ] stuck-run detection works

## Beta launch confidence
- [ ] success rate target met on curated beta-site suite
- [ ] difficult-site failure modes are intelligible
- [ ] support team has runbook
- [ ] at least one staged rollout path exists

---

## 27. Required Beta Validation Matrix

The beta suite should cover the following categories.

## Website categories
- [ ] marketing site
- [ ] standard SaaS dashboard
- [ ] AI chat app with streaming text
- [ ] ecommerce/product site
- [ ] docs/help center
- [ ] auth-backed app
- [ ] iframe-heavy site
- [ ] shadow-DOM-heavy site
- [ ] virtualized-table dashboard
- [ ] map/chart/canvas-heavy app
- [ ] multilingual or region-aware site

## Scenarios to validate
- [ ] search + click + type flow
- [ ] dropdown interaction
- [ ] modal dismissal
- [ ] infinite scroll / nested scroll
- [ ] AI generation wait state
- [ ] tab-opening link
- [ ] iframe-contained input field
- [ ] session-authenticated workflow
- [ ] rerender after submit
- [ ] slow response / network delay

## Output checks
- [ ] target correctly highlighted
- [ ] camera focuses on primary action
- [ ] no long dead silent gaps
- [ ] cursor path is smooth
- [ ] final video tells the story clearly

---

## 28. Metrics That Must Exist Before Beta

### Product metrics
- run success rate
- recoverable failure rate
- unsupported failure rate
- average run duration
- average render duration
- average user-visible quality score

### Agent metrics
- steps per run
- retries per run
- re-ground count
- obstruction resolution rate
- iframe interaction count
- popup/tab events per run

### Cost metrics
- prompt tokens per run
- output tokens per run
- screenshots per run
- model cost per run
- average cost by site category
- average cost by failure reason

### Output quality metrics
- dead-time trimmed percentage
- average zoom event count
- average dwell count
- average target confidence

---

## 29. Rollout Plan to Beta Users

## Internal dogfood
- team-only runs
- curated site set
- manual inspection of failures
- fix top 10 failure classes

## Design partner beta
- small number of trusted users
- limited website allowlist if needed
- aggressive logging
- close support loop

## Controlled public beta
- clear expectation setting
- usage caps
- known unsupported conditions documented
- cost and failure monitoring dashboards live

### Rollback rule
If any of the following happen, beta rollout pauses:
- success rate drops below target,
- cost per successful run spikes above planned ceiling,
- auth/session bugs leak into user trust issues,
- failures become hard to diagnose.

---

## 30. Beta Exit Criteria

DemoFlow V2 is ready for beta when all of the following are true:

### Reliability
- curated beta-site suite reaches target success rate
- most common blockers are auto-resolved
- stale-target and rerender issues are materially reduced

### Compatibility
- frame-heavy and auth-backed apps work in expected cases
- shadow DOM support covers common design systems
- unsupported canvas or anti-bot states fail clearly

### Cost
- average successful run cost is within target budget
- cost caps and early termination work
- token telemetry is visible and trusted

### Quality
- produced videos are clearly better than V1
- camera behavior is stable and premium
- trimmed results preserve key product moments

### Operations
- failures are inspectable
- support has a runbook
- rollback and rollout controls exist

---

## 31. Final Recommendation

The highest-value path for DemoFlow V2 is:

1. **Make the agent reliable before making it fancy.**
2. **Make the browser understanding frame-aware, obstruction-aware, and scroll-aware.**
3. **Use Gemini 3 Flash Preview conservatively with low thinking on routine turns.**
4. **Record richer metadata so the premium video layer becomes a competitive advantage.**
5. **Ship beta only after telemetry, failure taxonomy, and evaluation harness are in place.**

### The core V2 thesis
> **DemoFlow should not be just a browser bot that happens to output video.**  
> It should be a **reliable multimodal demo agent** whose runtime is purpose-built to feed a premium cinematic renderer.

That is the best path to a V2 that is both technically credible and immediately useful to beta users.

---

## 32. References Used to Validate This Plan

- Playwright Best Practices  
  <https://playwright.dev/docs/best-practices>
- Playwright Locators  
  <https://playwright.dev/docs/locators>
- Gemini 3 Flash docs  
  <https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/gemini/3-flash>
- Gemini 3 getting started and thinking guidance  
  <https://docs.cloud.google.com/vertex-ai/generative-ai/docs/start/get-started-with-gemini-3>
- Google pricing  
  <https://cloud.google.com/vertex-ai/generative-ai/pricing>
- Stagehand iframe support write-up  
  <https://www.browserbase.com/blog/taming-iframes-a-stagehand-update>
- Stagehand iframe PR  
  <https://github.com/browserbase/stagehand/pull/778>
- Online-Mind2Web / real-world evaluation warning signal  
  <https://arxiv.org/pdf/2504.01382>
- Emergence WebVoyager evaluation methodology  
  <https://arxiv.org/html/2603.29020v1>
- StressWeb robustness benchmark  
  <https://arxiv.org/abs/2604.16385>
- WebForge realism/reproducibility/scalability benchmark framing  
  <https://arxiv.org/html/2604.10988>
