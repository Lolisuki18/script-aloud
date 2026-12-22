"use client";

import dynamic from "next/dynamic";

// The studio starts from what this browser saved, so it cannot be rendered on the server.
export const StudioLoader = dynamic(() => import("./studio").then((m) => m.Studio), {
  ssr: false,
  loading: () => <div className="min-h-screen" />,
});
