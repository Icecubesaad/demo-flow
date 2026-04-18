import ffmpeg from "fluent-ffmpeg";
import path from "path";
import fs from "fs";

export async function applyMotionBlur(
  inputPath: string,
  outputPath: string
): Promise<string> {
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Input video not found: ${inputPath}`);
  }

  const outputDir = path.dirname(outputPath);
  fs.mkdirSync(outputDir, { recursive: true });

  try {
    return await new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .outputOptions([
          "-vf",
          "minterpolate='mi_mode=mci:mc_mode=aobmc:vsbmc=1:fps=60'",
          "-c:v",
          "libx264",
          "-preset",
          "fast",
          "-crf",
          "18",
          "-an",
        ])
        .output(outputPath)
        .on("end", () => resolve(outputPath))
        .on("error", (err) => reject(new Error(`FFmpeg error: ${err.message}`)))
        .run();
    });
  } catch (err) {
    // FFmpeg motion blur is optional — if it fails, just copy the rendered video
    console.warn(`[MotionBlur] FFmpeg failed, using rendered video as final: ${(err as Error).message}`);
    fs.copyFileSync(inputPath, outputPath);
    return outputPath;
  }
}
