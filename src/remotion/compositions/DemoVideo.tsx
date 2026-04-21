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

  // Original recording viewport — used for normalizing click coordinates
  const recordingViewport = eventLog.viewport;

  // Size the Mac window frame to match the recording's aspect ratio
  // so the video fills the entire content area without gaps or cropping
  const padding = 60;
  const titleBarHeight = 40;
  const recordingAspect = recordingViewport.width / recordingViewport.height;

  // Calculate frame dimensions: content area must have the same aspect as the recording
  // contentWidth / contentHeight = recordingAspect
  // contentWidth = frameWidth, contentHeight = frameHeight - titleBarHeight
  // So: frameWidth / (frameHeight - titleBarHeight) = recordingAspect
  const maxFrameWidth = width - padding * 2;
  const maxFrameHeight = height - padding * 2;

  let frameWidth: number;
  let frameHeight: number;

  // Try fitting to max width first
  const frameHeightForMaxWidth = maxFrameWidth / recordingAspect + titleBarHeight;
  if (frameHeightForMaxWidth <= maxFrameHeight) {
    frameWidth = maxFrameWidth;
    frameHeight = frameHeightForMaxWidth;
  } else {
    // Fit to max height instead
    frameHeight = maxFrameHeight;
    frameWidth = (frameHeight - titleBarHeight) * recordingAspect;
  }

  // Content area exactly matches the recording aspect ratio
  const contentWidth = frameWidth;
  const contentHeight = frameHeight - titleBarHeight;

  return (
    <AbsoluteFill>
      {/* Gradient background */}
      <GradientBackground />

      {/* Mac window frame centered */}
      <div
        style={{
          position: "absolute",
          left: (width - frameWidth) / 2,
          top: (height - frameHeight) / 2,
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
