# DemoFlow V2 Beta Surface Status

Short answer: **no, not fully**.

If you mean **“did this patch fix the remaining concrete stabilization issues you listed?”** — **yes**.  
If you mean **“is V2 now fully compliant with `DEMOFLOW_V2_MINIMUM_BETA_SURFACE.md` as written?”** — **not yet**.

## What is now aligned

These items from your follow-up list are fixed:

- `scrollMetadata` is preserved through `runtime-loop` and used for guardrails/event metadata  
  - `src/lib/v2/runtime-loop.ts`
- scroll verification now supports target container scrolls, not just `window.scrollY`  
  - `src/lib/v2/outcome-verifier.ts`
- no-op click verification is tightened and no longer defaults to success  
  - `src/lib/v2/outcome-verifier.ts`
- final-step completion now updates `completedStepIds` consistently  
  - `src/lib/v2/runtime-loop.ts`
- `tsconfig.tsbuildinfo` was reverted out of the patch
- completion verification got a conservative keyword-matching improvement  
  - `src/lib/v2/completion-verifier.ts`

So the **specific runtime stabilization issues** you called out are addressed.

---

## Why I would not say “everything is according to the beta surface”

### 1. `RuntimeObservation` still does not match the beta spec closely enough

Spec requires the runtime step to observe screenshot, DOM geometry, and active demo step in the minimum shape.

Current code:

- `RuntimeObservation` has `screenshotBase64?` and it is often omitted
- runtime loop explicitly calls observation with `includeScreenshot: false`
- it stores `activeDemoStepId`, not the full active demo step
- geometry exists on interactive nodes, but there is no explicit top-level DOM geometry field matching the spec language

Files:
- `src/lib/v2/types.ts`
- `src/lib/v2/runtime-observation.ts`
- `src/lib/v2/runtime-loop.ts`

So this is **close**, but not a strict match to section `5.1` / `14`.

### 2. The decision/event surface is still not an exact match

The spec’s minimum loop includes a **recover** branch, and the event schema includes `"recovery"`.

Current code:

- `RuntimeDecision.action` does **not** include `"recover"`
- `DemoEvent.type` does **not** include `"recovery"`

File:
- `src/lib/v2/types.ts`

You do have recovery-like behavior via obstruction handling and replanning, but it is **not modeled as the explicit beta-surface branch/schema the doc describes**.

### 3. Recording schema is still slightly off from the written beta schema

Spec example uses:

- `target.bbox`
- `"recovery"` event type

Current code uses:

- `target.boundingBox`
- no `"recovery"` event type

File:
- `src/lib/v2/types.ts`

That may be acceptable internally, but **not literally “according to spec”**.

### 4. Diagnostics/traceability still look under the written minimum

The doc calls for:

- per-step trace
- before/after screenshots for important actions
- screenshots/crops
- replayable/debuggable artifacts

Current V2 does have:

- per-step diagnostics
- decision/verification logging
- trace output

But from the current code, I **do not see a strong implementation of before/after screenshots or crops for important actions**. In fact, observation defaults to no screenshot for performance.

Files:
- `src/lib/v2/runtime-observation.ts`
- `src/lib/v2/runtime-loop.ts`

So this is another **partial match**, not a full one.

### 5. Evaluation suite is well below the beta document’s validation bar

The spec asks for a curated suite of roughly **35–40 flows** across categories.

Current `eval-suite.ts` has:

- `SMOKE_SCENARIOS`: 2
- `REALWORLD_SCENARIOS`: 3
- default export uses smoke only

File:
- `src/lib/v2/eval-suite.ts`

So the evaluation surface is **not yet according to section 13 / 14**.

### 6. “Basic iframe awareness” is not really implemented yet

The spec includes basic iframe awareness in the minimum runtime.

Current V2 appears to have:

- `IFRAME_UNSUPPORTED` in failure taxonomy
- failure mapping if a reason string mentions iframe

But I only found iframe references in:
- `src/lib/v2/types.ts`
- `src/lib/v2/runtime-loop.ts`

That suggests **classification exists**, but not real iframe detection/awareness logic.

### 7. Validation is still incomplete relative to beta readiness

What I verified:

- `npm run typecheck` ✅ passes

What I also ran:

- `npm run lint` ❌ fails, mostly due existing unrelated repo issues

That means I would not sign off “beta surface fully complete” yet.

---

## My honest assessment

### Answer: **No, not fully**

It is **much closer**, and the follow-up patch cleaned up real runtime correctness issues, especially around:

- scroll intelligence
- action outcome verification
- completion consistency

But against the **full document as written**, there are still material gaps in:

- observation contract fidelity
- explicit recover/recovery modeling
- diagnostics screenshot/crop coverage
- iframe awareness
- validation suite breadth

---

## Best concise framing

I’d describe the current state as:

> **The core V2 stabilization runtime is now in much better shape and the specific remaining bugs from this pass are fixed, but V2 is still not fully at the complete “Minimum Reliable Beta Surface” defined in the spec.**

If you want, I can do a **targeted spec-gap audit** next and give you a short checklist of the remaining items needed to truthfully say “yes, this matches `DEMOFLOW_V2_MINIMUM_BETA_SURFACE.md`.**
