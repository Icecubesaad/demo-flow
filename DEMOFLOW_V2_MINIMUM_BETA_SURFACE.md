# DemoFlow V2 — Minimum Reliable Beta Surface

**Status:** Proposed scoped beta surface  
**Audience:** Engineering, product, design, and operations  
**Purpose:** Define the smallest reliable V2 beta that can understand a user's demo intent, operate across common websites and SaaS dashboards, produce a polished video, and fail clearly when a site or workflow is outside the supported envelope.

---

## 1. Beta Product Thesis

DemoFlow V2 Beta should not try to automate every website or every possible web app.

The beta should prove this narrower promise:

> DemoFlow V2 can generate polished demo videos for standard websites and SaaS dashboards by understanding the user's demo goal, dynamically navigating the UI, handling common loading, modal, scroll, and auth states, and producing clear diagnostics when a flow is unsupported.

The minimum reliable beta surface is therefore not a tiny product. It is a focused product surface designed around the most common and valuable demo workflows.

---

## 2. Supported Website Surface

### Strongly Supported

These should work well in beta:

- marketing websites,
- landing pages,
- docs and help centers,
- simple SaaS dashboards,
- AI chat or AI generation flows,
- ecommerce/product browsing flows,
- forms and signup-like flows,
- standard internal apps using normal HTML controls,
- websites with normal scrolling, modals, dropdowns, and loaders.

### Supported With Limitations

These should be supported on a best-effort basis, with clear diagnostics when reliability drops:

- authenticated SaaS dashboards,
- dashboards with nested panels,
- iframe-embedded widgets,
- virtualized tables and lists,
- apps with sticky headers or overlays,
- sites with moderate animation,
- AI apps with streaming output.

### Explicitly Not Reliable for Beta

These should not be part of the beta reliability promise:

- CAPTCHA or bot-protected sites,
- heavily fingerprinted or anti-automation sites,
- canvas-native apps such as Figma-style editors,
- complex maps, whiteboards, design tools, or games,
- sites requiring arbitrary downloaded document parsing,
- native desktop automation outside the browser,
- closed-shadow-root-heavy apps,
- websites with aggressive anti-bot defenses.

If DemoFlow encounters one of these, it should fail clearly instead of looping or pretending to succeed.

---

## 3. Target User Experience

A beta user should be able to enter:

- a URL,
- a demo goal,
- optional product context,
- optional audience/use case,
- optional auth/session setup.

Example prompts:

```text
Create a demo showing how this product helps users generate a landing page.
```

```text
Show the dashboard analytics page and highlight the revenue chart.
```

```text
Demonstrate how to search for a customer, open their profile, and show the activity timeline.
```

```text
Show how the AI chatbot answers a support question.
```

DemoFlow should then:

1. understand the user's demo goal,
2. turn it into a short narrative plan,
3. browse the target site,
4. identify relevant UI elements,
5. perform the needed actions,
6. wait through loaders or streaming content,
7. capture meaningful product moments,
8. produce a polished video,
9. explain what failed if it cannot complete the demo.

---

## 4. Demo Intent Planner

To understand what the user wants in a demo, V2 Beta needs a lightweight demo planner before browser execution.

The planner should convert the user's prompt into:

```ts
interface DemoPlan {
  goal: string;
  targetAudience?: string;
  narrative: DemoStep[];
  successCriteria: string[];
  visualPriorities: string[];
  constraints: string[];
}
```

Example:

```ts
{
  goal: "Demonstrate AI chatbot generating a landing page",
  narrative: [
    {
      intent: "Open the chatbot interface",
      visualGoal: "Show where the chatbot is located"
    },
    {
      intent: "Enter a prompt asking for a landing page",
      visualGoal: "Show the prompt being typed"
    },
    {
      intent: "Wait for generated result",
      visualGoal: "Preserve the meaningful AI generation moment"
    },
    {
      intent: "Highlight final landing page output",
      visualGoal: "Zoom or dwell on the generated result"
    }
  ],
  successCriteria: [
    "A generated landing page or preview is visible",
    "The final output is captured clearly"
  ],
  visualPriorities: [
    "chat input",
    "streaming response",
    "final generated preview"
  ],
  constraints: [
    "Do not click unrelated navigation unless needed"
  ]
}
```

The planner does not need perfect long-horizon autonomy. Its job is to give the runtime a sense of story, intent, and visual priorities.

---

## 5. Minimum Runtime Capabilities

### 5.1 Unified Observation Layer

This is required for beta.

Each runtime step should observe:

- screenshot,
- visible text,
- visible interactive elements,
- accessibility summary,
- DOM geometry,
- current URL,
- scroll state,
- page state,
- recent actions,
- active demo step.

Minimum shape:

```ts
interface RuntimeObservation {
  url: string;
  screenshot: Buffer;
  interactiveElements: InteractiveNode[];
  visibleText: string[];
  a11ySummary: A11yNode[];
  scrollState: ScrollState;
  pageState: {
    isLoading: boolean;
    isStreaming: boolean;
    hasModal: boolean;
    routeChanging: boolean;
  };
  recentActions: ActionRecord[];
  activeDemoStep: DemoStep;
}
```

The model should not act from screenshot alone or DOM alone. It needs a combined, compact view of the page.

### 5.2 Real-Time Micro-Action Loop

The runtime should not pre-resolve all actions and replay them blindly.

Minimum loop:

```ts
while (!demoComplete && stepBudgetRemaining) {
  const observation = await observePage();
  const action = await decideNextAction(observation, activeDemoStep);
  const verifiedTarget = await verifyTarget(action, observation);
  const result = await executeAction(verifiedTarget);
  const outcome = await verifyOutcome(result, observation);
  await logDemoEvent(result, outcome);
}
```

Required decision branches:

- act,
- wait,
- scroll,
- recover,
- replan,
- finish,
- fail with reason.

### 5.3 Actionability Checks

Before clicking, typing, or selecting, DemoFlow should verify that the target is:

- visible,
- enabled,
- attached,
- not covered,
- in or scrollable into the viewport,
- stable enough to interact with,
- still semantically consistent with the intended target.

This prevents blind clicks, stale target interactions, and many modern React/Next rerender failures.

### 5.4 Outcome Verification

Every meaningful action should have an expected outcome and a verification step.

| Action | Example Verification |
| --- | --- |
| Click navigation item | URL changed or expected panel appeared |
| Type prompt | Input value changed |
| Submit form | Loader appeared, route changed, or result changed |
| Open dropdown | Menu became visible |
| Scroll | Viewport or content changed |
| Wait for AI generation | Streaming stopped or final content became visible |

Without outcome verification, the agent will hallucinate progress.

### 5.5 Page Readiness Handling

The agent should understand when not to act.

Minimum readiness signals:

- recent network activity,
- rapid DOM mutation,
- visible loader or spinner,
- route transition,
- streaming AI text,
- unstable target geometry,
- obvious animation or transition.

The agent should wait naturally during meaningful loading or generation moments, then continue once the page is plausibly interactive.

### 5.6 Obstruction Handling

Common websites contain obstructions. Beta should handle the common cases.

Minimum obstruction support:

- cookie banners,
- modal dialogs,
- newsletter popups,
- chat widgets,
- onboarding overlays,
- sticky headers,
- sticky bottom bars.

Minimum resolution actions:

- click obvious close/dismiss buttons,
- accept or reject common cookie prompts,
- press Escape,
- click outside when safe,
- scroll target into unobstructed space,
- fail with `OBSTRUCTION_UNRESOLVED` when persistent.

### 5.7 Scroll Intelligence

Scroll support is mandatory for normal websites and dashboards.

Minimum scroll support:

- window scroll,
- scroll to visible text or element,
- nested dashboard panel scroll,
- modal scroll areas,
- table or panel scroll areas,
- repeated-scroll dead-end detection,
- scroll events recorded for video metadata.

Beta does not need perfect infinite-scroll intelligence, but it must avoid useless scroll loops.

### 5.8 Basic Dashboard Support

For beta, dashboard support should cover standard SaaS patterns.

Supported dashboard patterns:

- sidebar navigation,
- top navigation,
- cards,
- charts,
- tables,
- filters,
- search inputs,
- dropdowns,
- modals,
- settings pages,
- AI/chat panels.

Not required for beta:

- complex drag/drop dashboards,
- canvas chart editing,
- spreadsheet-like grid editing,
- highly virtualized enterprise tables,
- destructive admin workflows,
- financial or irreversible actions.

The beta dashboard promise should be:

> DemoFlow can navigate and showcase standard dashboard screens, search or filter basic data, open detail pages, and highlight important UI states.

---

## 6. Minimum Auth and Session Support

Dashboards require auth, but the beta implementation should be conservative.

Supported beta auth modes:

1. no auth,
2. user-provided cookies or storage state,
3. interactive auth handoff.

Minimum requirements:

- user can authenticate in a browser session,
- DemoFlow can reuse that session for the run,
- auth material is handled securely,
- secrets and cookies are never logged,
- expired auth fails clearly,
- sessions are isolated per user and per job,
- users can revoke or delete saved session material.

Example auth failure:

```text
DemoFlow could not access the dashboard because the saved session appears to be expired. Please reconnect your account session and try again.
```

Auth/session support is a trust boundary and should be treated as a security product surface, not only an executor feature.

---

## 7. Minimum Action Set

### Required for Beta

- click,
- type,
- paste,
- clear field,
- press key,
- hover,
- select dropdown option,
- scroll window,
- scroll container,
- wait,
- go back,
- replan,
- finish,
- fail with reason.

### Nice, But Not Beta-Critical

- drag and drop,
- slider interaction,
- file upload,
- right click,
- double click,
- download parsing,
- complex tab orchestration,
- canvas-targeted clicks,
- advanced keyboard shortcut planning.

If specific beta customers require upload, drag/drop, or sliders, those should be added based on demand rather than included in the baseline beta promise.

---

## 8. Minimum Model Roles

The model should operate through constrained schemas rather than unconstrained browser-driving prompts.

### 8.1 Demo Planner

Input:

- user prompt,
- starting URL,
- optional product/site context.

Output:

- short demo plan,
- narrative steps,
- success criteria,
- visual priorities,
- constraints.

### 8.2 Runtime Decision Model

Input:

- current observation,
- active demo step,
- recent actions,
- retry/recovery context.

Output:

```ts
interface RuntimeDecision {
  action:
    | "click"
    | "type"
    | "paste"
    | "clear"
    | "pressKey"
    | "hover"
    | "selectOption"
    | "scroll"
    | "wait"
    | "goBack"
    | "replan"
    | "finish"
    | "fail";
  target?: TargetDescriptor;
  text?: string;
  key?: string;
  reason: string;
  expectedOutcome: string;
  confidence: number;
}
```

### 8.3 Verifier

Input:

- previous action,
- before observation,
- after observation,
- expected outcome.

Output:

```ts
interface VerificationResult {
  success: boolean;
  reason: string;
  nextRecommendation?: "continue" | "retry" | "replan" | "fail";
}
```

This separation keeps the system controllable, debuggable, and easier to improve.

---

## 9. Minimum Recording and Video Surface

The beta video does not need advanced cinematic editing, but it must look clearly better than a raw screen recording.

Minimum output quality:

- smooth cursor overlay,
- camera zoom on active target,
- dwell on important moments,
- trim obvious dead time,
- preserve meaningful waits,
- highlight final result,
- avoid misframing targets,
- record interaction metadata.

Minimum event schema:

```ts
interface DemoEvent {
  type:
    | "click"
    | "type"
    | "scroll"
    | "wait"
    | "navigation"
    | "highlight"
    | "recovery"
    | "finish"
    | "failure";
  timestampMs: number;
  durationMs?: number;
  label: string;
  target?: {
    role?: string;
    text?: string;
    bbox?: BoundingBox;
    confidence: number;
  };
  demoStepId?: string;
  visualIntent?: string;
  dwellReason?: string;
}
```

The event log should record not only what happened, but why the moment mattered visually.

Example:

```ts
{
  type: "wait",
  label: "Waiting for AI response",
  dwellReason: "Preserve product generation moment",
  visualIntent: "Show AI actively producing content"
}
```

This metadata is what allows Remotion to produce better zooms, dwell timing, pacing, and final polish.

---

## 10. Minimum Failure Taxonomy

Failure classification is part of the beta product surface.

Minimum failure reasons:

- `AUTH_REQUIRED`,
- `AUTH_EXPIRED`,
- `TARGET_NOT_FOUND`,
- `TARGET_NOT_ACTIONABLE`,
- `PAGE_STILL_LOADING`,
- `OBSTRUCTION_UNRESOLVED`,
- `IFRAME_UNSUPPORTED`,
- `CANVAS_UNSUPPORTED`,
- `BOT_PROTECTION_DETECTED`,
- `STEP_BUDGET_EXCEEDED`,
- `MODEL_UNCERTAIN`,
- `USER_GOAL_UNCLEAR`,
- `UNSUPPORTED_WORKFLOW`.

A beta user should not see only:

```text
Something went wrong.
```

They should see actionable messages such as:

```text
DemoFlow could not complete the demo because the primary interaction appears to be inside an unsupported canvas-based editor.
```

or:

```text
DemoFlow found the dashboard, but could not locate a visible "Revenue" section after searching the page and sidebar navigation.
```

---

## 11. Operational Guardrails

Beta needs hard limits so failed runs do not become expensive or confusing.

Required guardrails:

- per-run step cap,
- per-run time cap,
- per-run retry cap,
- per-run model cost cap,
- max consecutive failed actions,
- max consecutive scroll attempts,
- max consecutive replans,
- cancellation support,
- stuck-run detection,
- token and screenshot usage logging.

These controls should exist before external beta users are onboarded.

---

## 12. Diagnostics and Traceability

Every beta run should be inspectable.

Minimum diagnostics:

- per-step trace,
- before/after screenshots for important actions,
- selected target metadata,
- model decision JSON,
- action result,
- verification result,
- failure reason,
- token usage,
- estimated model cost,
- final run summary.

This is necessary for improving reliability quickly during beta.

---

## 13. Beta Validation Suite

The beta surface should be validated against a curated suite instead of ad hoc manual testing.

### Website Categories

Initial suite:

- 5 marketing/landing page flows,
- 5 docs/help center flows,
- 5 AI/chat/generation flows,
- 5 ecommerce/product browsing flows,
- 10 SaaS dashboard flows,
- 3 auth-backed flows,
- 3 iframe-light flows,
- 3 nested-scroll dashboard flows.

This gives roughly 35–40 flows.

### Required Scenarios

The suite should include:

- understand page layout,
- click primary CTA,
- navigate sidebar,
- search,
- type into input,
- submit prompt,
- wait for AI streaming,
- open modal,
- dismiss popup,
- use dropdown,
- scroll to section,
- open dashboard detail page,
- highlight chart/card/table,
- finish on meaningful final state.

### Initial Beta Gates

Reasonable first gates:

- 75–80% success on the curated beta suite,
- 90%+ of failed runs have classified failure reasons,
- 0 infinite loops,
- p95 model cost below the configured ceiling,
- p95 run duration below the configured limit,
- successful videos receive an average manual quality score of at least 4/5.

Over time, the reliability target should move toward 85–90% on the curated suite.

---

## 14. Included in Minimum Reliable Beta

### Product

- URL input,
- demo goal input,
- optional audience/use case,
- optional auth/session setup,
- generated video output,
- run summary,
- status/failure reason,
- basic diagnostics.

### Planning

- convert prompt into narrative demo plan,
- define success criteria,
- identify visual highlights,
- pass active demo step into runtime decisions.

### Runtime

- unified observation layer,
- real-time decision loop,
- actionability checks,
- outcome verification,
- page readiness detection,
- obstruction resolver,
- scroll manager,
- basic iframe awareness,
- basic auth/session reuse,
- step/cost/time caps.

### Actions

- click,
- type/paste,
- clear,
- keypress,
- hover,
- dropdown select,
- scroll,
- wait,
- go back,
- replan,
- finish/fail.

### Recording

- event metadata,
- target bounding boxes,
- dwell reasons,
- zoom hints,
- scroll events,
- final result highlight,
- dead-time trimming.

### Diagnostics

- failure taxonomy,
- per-step trace,
- screenshots/crops,
- token/cost logging,
- replayable/debuggable run artifacts.

### Evaluation

- curated website suite,
- dashboard suite,
- repeated smoke tests,
- success/failure/cost metrics.

---

## 15. Deferred From Minimum Reliable Beta

These are valuable but should not block the initial beta:

- full canvas/WebGL mode,
- broad cross-origin iframe support,
- closed shadow DOM support,
- downloads and document parsing,
- complex drag/drop,
- slider-heavy flows,
- advanced humanized mouse behavior,
- full multi-tab research workflows,
- arbitrary spreadsheet/grid editing,
- heavy stealth or anti-bot work,
- fully autonomous open-ended browsing across many domains.

These should be added based on beta feedback and target customer needs.

---

## 16. Final Recommended Beta Definition

DemoFlow V2 Beta is ready when it can reliably:

1. understand a user's demo goal,
2. create a short narrative plan,
3. navigate standard websites and SaaS dashboards,
4. handle common loading, modal, scroll, and auth states,
5. verify actions and outcomes in real time,
6. record rich visual metadata,
7. produce a polished video,
8. fail with clear, classified reasons when unsupported.

The goal is not to solve the entire web in beta.

The goal is to deliver a reliable, inspectable, premium demo-generation experience for the common website and dashboard patterns that users actually want to showcase.
