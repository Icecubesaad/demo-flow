import React from "react";

export const GradientBackground: React.FC = () => {
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        background:
          "radial-gradient(ellipse at center, #2D1B69 0%, #1a1a2e 50%, #0f0f1a 100%)",
      }}
    />
  );
};
