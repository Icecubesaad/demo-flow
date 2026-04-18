import React from "react";
import {
  AbsoluteFill,
  useVideoConfig,
  Video,
  staticFile,
} from "remotion";
import { GradientBackground } from "../components/GradientBackground";
import { MacWindowFrame } from "../components/MacWindowFrame";
import { ZoomTransform } from "../components/ZoomTransform";
import { CursorOverlay } from "../components/CursorOverlay";
import { EventLog } from "../types";

export interface DemoVideoProps {
  eventLog: EventLog;
  videoSrc: string;
  windowTitle?: string;
}

export const DemoVideo: React.FC<DemoVideoProps> = ({
  eventLog,
  videoSrc,
  windowTitle,
}) => {
  const { width, height } = useVideoConfig();

  // Window frame dimensions with generous padding
  const padding = 60;
  const frameWidth = width - padding * 2;
  const frameHeight = height - padding * 2;
  const titleBarHeight = 40;
  const contentWidth = frameWidth;
  const contentHeight = frameHeight - titleBarHeight;

  // Original recording viewport — used for normalizing click coordinates
  const recordingViewport = eventLog.viewport;
  const scaleX = contentWidth / recordingViewport.width;
  const scaleY = contentHeight / recordingViewport.height;

  return (
    <AbsoluteFill>
      {/* Gradient background */}
      <GradientBackground />

      {/* Mac window frame centered */}
      <div
        style={{
          position: "absolute",
          left: padding,
          top: padding,
          width: frameWidth,
          height: frameHeight,
        }}
      >
        <MacWindowFrame
          title={windowTitle || eventLog.url}
          width={frameWidth}
          height={frameHeight}
        >
          {/* Zoom transform wraps the inner content (video + cursor) */}
          <ZoomTransform
            events={eventLog.events}
            durationMs={eventLog.duration}
            viewportWidth={contentWidth}
            viewportHeight={contentHeight}
            recordingWidth={recordingViewport.width}
            recordingHeight={recordingViewport.height}
          >
            {/* Raw browser recording */}
            <Video
              src={staticFile(videoSrc)}
              style={{
                width: contentWidth,
                height: contentHeight,
                objectFit: "cover",
              }}
            />

            {/* Cursor overlay on top of the video */}
            <CursorOverlay
              events={eventLog.events}
              durationMs={eventLog.duration}
              viewportWidth={contentWidth}
              viewportHeight={contentHeight}
              recordingWidth={recordingViewport.width}
              recordingHeight={recordingViewport.height}
            />
          </ZoomTransform>
        </MacWindowFrame>
      </div>
    </AbsoluteFill>
  );
};
