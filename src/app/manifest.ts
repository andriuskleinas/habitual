import type { MetadataRoute } from "next";

/** Lets the website be added to a home screen, for anyone without the app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Habitual",
    short_name: "Habitual",
    description: "Build habits with a buddy watching.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#FDFDFF",
    theme_color: "#FDFDFF",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
