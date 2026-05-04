import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";

export const GradientBackground: React.FC = () => {
  return (
    <AbsoluteFill>
      {/* macOS Big Sur wallpaper as background */}
      <Img
        src={staticFile("mac-frame.jpg")}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
        }}
      />
      {/* Subtle dark overlay to make the window frame pop */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          background:
            "radial-gradient(ellipse at center, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.5) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};
