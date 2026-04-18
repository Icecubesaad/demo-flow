import React from "react";
import { registerRoot, Composition } from "remotion";
import { DemoVideo, DemoVideoProps } from "./compositions/DemoVideo";
import { EventLog } from "./types";

const RemotionRoot: React.FC = () => {
  // Default event log for preview — will be overridden at render time
  const defaultEventLog: EventLog = {
    events: [],
    duration: 10000,
    viewport: { width: 1920, height: 1080 },
    url: "https://example.com",
  };

  return (
    <>
      <Composition
        id="DemoVideo"
        component={DemoVideo as unknown as React.FC<Record<string, unknown>>}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          eventLog: defaultEventLog,
          videoSrc: "",
          windowTitle: "DemoFlow AI",
        }}
      />
    </>
  );
};

registerRoot(RemotionRoot);
