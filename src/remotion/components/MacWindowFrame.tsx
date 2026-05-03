import React from "react";
import { Img, staticFile } from "remotion";

interface MacWindowFrameProps {
  title?: string;
  children: React.ReactNode;
  width: number;
  height: number;
}

export const MacWindowFrame: React.FC<MacWindowFrameProps> = ({
  title,
  children,
  width,
  height,
}) => {
  const titleBarHeight = 32;
  const borderRadius = 10;

  return (
    <div
      style={{
        width,
        height,
        borderRadius,
        overflow: "hidden",
        boxShadow: "0 25px 80px rgba(0,0,0,0.6), 0 10px 30px rgba(0,0,0,0.4)",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#1E1E1E",
      }}
    >
      {/* Title bar */}
      <div
        style={{
          height: titleBarHeight,
          backgroundColor: "#2D2D2D",
          display: "flex",
          alignItems: "center",
          paddingLeft: 14,
          paddingRight: 14,
          flexShrink: 0,
          position: "relative",
          borderTopLeftRadius: borderRadius,
          borderTopRightRadius: borderRadius,
        }}
      >
        {/* Traffic lights */}
        <div style={{ display: "flex", gap: 7, alignItems: "center" }}>
          <div
            style={{
              width: 11,
              height: 11,
              borderRadius: "50%",
              backgroundColor: "#FF5F57",
            }}
          />
          <div
            style={{
              width: 11,
              height: 11,
              borderRadius: "50%",
              backgroundColor: "#FEBC2E",
            }}
          />
          <div
            style={{
              width: 11,
              height: 11,
              borderRadius: "50%",
              backgroundColor: "#28C840",
            }}
          />
        </div>

        {/* Title text */}
        {title && (
          <div
            style={{
              position: "absolute",
              left: "50%",
              transform: "translateX(-50%)",
              color: "#999",
              fontSize: 12,
              fontFamily: "-apple-system, BlinkMacSystemFont, sans-serif",
              whiteSpace: "nowrap",
            }}
          >
            {title}
          </div>
        )}
      </div>

      {/* Content area */}
      <div
        style={{
          flex: 1,
          overflow: "hidden",
          borderBottomLeftRadius: borderRadius,
          borderBottomRightRadius: borderRadius,
          position: "relative",
        }}
      >
        {children}
      </div>
    </div>
  );
};
