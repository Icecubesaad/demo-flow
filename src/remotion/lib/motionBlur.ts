import { useCurrentFrame, useVideoConfig } from "remotion";

/**
 * Returns N evenly-spaced sub-frame times (in milliseconds) around the current frame.
 * Used to render a layer N times per output frame and average them for motion blur.
 *
 * When samples=1, returns just the current frame time (no blur).
 */
export function useSubFrameTimesMs(samples: number): number[] {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frameDurationMs = 1000 / fps;
  const out: number[] = [];
  for (let i = 0; i < samples; i++) {
    // Sample range: [frame - 0.5, frame + 0.5] frames in ms
    const t = (frame - 0.5 + (i + 0.5) / samples) * frameDurationMs;
    out.push(t);
  }
  return out;
}
