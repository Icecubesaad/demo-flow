import React from "react";
import {
  AbsoluteFill,
  Sequence,
  useVideoConfig,
  Video,
  staticFile,
} from "remotion";
import { GradientBackground } from "../components/GradientBackground";
import { MacWindowFrame } from "../components/MacWindowFrame";
import { ZoomTransform } from "../components/ZoomTransform";
import { BlurredCursorLayer } from "../components/BlurredCursorLayer";
import { DropdownOverlay } from "../components/DropdownOverlay";
import { EndCard } from "../components/EndCard";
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
  const fps = 30;
  const contentDurationFrames = Math.max(1, Math.ceil((eventLog.duration / 1000) * fps));

  // Original recording viewport — used for normalizing click coordinates
  const recordingViewport = eventLog.viewport;

  // Size the Mac window frame to match the recording's aspect ratio.
  // We always fit to max width (full canvas minus a small margin for shadow),
  // then compute height from the aspect ratio. This gives the biggest possible view.
  const sidePadding = 16;   // just enough for the drop-shadow to show
  const topPadding = 16;
  const titleBarHeight = 32;
  const recordingAspect = recordingViewport.width / recordingViewport.height;

  // Always use full width
  const frameWidth = width - sidePadding * 2;
  // Content area height derived from aspect ratio
  const contentHeight = Math.round(frameWidth / recordingAspect);
  const frameHeight = contentHeight + titleBarHeight;

  // If the frame is too tall (unusual), fall back to height-fit
  const maxFrameHeight = height - topPadding * 2;
  const finalFrameWidth = frameHeight <= maxFrameHeight
    ? frameWidth
    : Math.round((maxFrameHeight - titleBarHeight) * recordingAspect);
  const finalContentHeight = frameHeight <= maxFrameHeight
    ? contentHeight
    : maxFrameHeight - titleBarHeight;
  const finalFrameHeight = finalContentHeight + titleBarHeight;

  const contentWidth = finalFrameWidth;

  return (
    <AbsoluteFill>
      {/* Gradient background */}
      <GradientBackground />

      {/* Mac window frame centered */}
      <div
        style={{
          position: "absolute",
          left: (width - finalFrameWidth) / 2,
          top: (height - finalFrameHeight) / 2,
          width: finalFrameWidth,
          height: finalFrameHeight,
        }}
      >
        <MacWindowFrame
          title={windowTitle || eventLog.url}
          width={finalFrameWidth}
          height={finalFrameHeight}
        >
          {/* Zoom transform wraps the inner content (video + cursor) */}
          <ZoomTransform
            events={eventLog.events}
            durationMs={eventLog.duration}
            viewportWidth={contentWidth}
            viewportHeight={finalContentHeight}
            recordingWidth={recordingViewport.width}
            recordingHeight={recordingViewport.height}
            activitySegments={eventLog.activitySegments}
          >
            {/* Raw browser recording */}
            {eventLog.trimSegments && eventLog.trimSegments.length > 0 ? (
              eventLog.trimSegments.map((seg, idx) => {
                const startFrame = Math.round(seg.trimmedStart * 30);
                const endFrame = Math.round(seg.trimmedEnd * 30);
                const durationInFrames = Math.max(1, endFrame - startFrame);
                const startFromFrames = Math.round(seg.originalStart * 30);
                const playbackRate = seg.type === "gap" ? 4 : 1;

                return (
                  <Sequence
                    key={idx}
                    from={startFrame}
                    durationInFrames={durationInFrames}
                  >
                    <Video
                      src={staticFile(videoSrc)}
                      startFrom={startFromFrames}
                      playbackRate={playbackRate}
                      style={{
                        width: contentWidth,
                        height: finalContentHeight,
                        objectFit: "cover",
                      }}
                    />
                  </Sequence>
                );
              })
            ) : (
              <Video
                src={staticFile(videoSrc)}
                style={{
                  width: contentWidth,
                  height: finalContentHeight,
                  objectFit: "cover",
                }}
              />
            )}

            {/* Dropdown menu simulator overlay */}
            <DropdownOverlay
              events={eventLog.events}
              durationMs={eventLog.duration}
              viewportWidth={contentWidth}
              viewportHeight={finalContentHeight}
              recordingWidth={recordingViewport.width}
              recordingHeight={recordingViewport.height}
            />

            {/* Cursor overlay on top of the video */}
            <BlurredCursorLayer
              events={eventLog.events}
              durationMs={eventLog.duration}
              viewportWidth={contentWidth}
              viewportHeight={finalContentHeight}
              recordingWidth={recordingViewport.width}
              recordingHeight={recordingViewport.height}
            />
          </ZoomTransform>
        </MacWindowFrame>
      </div>

      {/* End Card — last 2 seconds */}
      <Sequence
        from={contentDurationFrames}
        durationInFrames={fps * 2}
      >
        <EndCard url={eventLog.url} />
      </Sequence>
    </AbsoluteFill>
  );
};
