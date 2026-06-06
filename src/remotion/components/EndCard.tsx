import React from "react";
import { AbsoluteFill, useCurrentFrame, interpolate } from "remotion";

interface EndCardProps {
  url: string;
}

export const EndCard: React.FC<EndCardProps> = ({ url }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 15], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Clean up URL for display
  const displayUrl = url.replace(/^https?:\/\//, "").replace(/\/+$/, "");

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0f0f23",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        opacity,
      }}
    >
      <div
        style={{
          color: "#ffffff",
          fontSize: 28,
          fontWeight: 600,
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          marginBottom: 12,
          textAlign: "center",
          padding: "0 40px",
          wordBreak: "break-all",
        }}
      >
        {displayUrl}
      </div>
      <div
        style={{
          color: "#a0a0b0",
          fontSize: 14,
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          letterSpacing: 1,
          textTransform: "uppercase",
        }}
      >
        Generated with DemoFlow
      </div>
    </AbsoluteFill>
  );
};
