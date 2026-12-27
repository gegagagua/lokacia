import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

// The same files the site serves (packages/ui/fonts, SIL Open Font License).
export const fontsReady = Promise.all([
  loadFont({ family: "FiraGO", url: staticFile("fonts/firago-ka-400.woff2"), weight: "400", format: "woff2" }),
  loadFont({ family: "FiraGO", url: staticFile("fonts/firago-site-500.woff2"), weight: "500", format: "woff2" }),
]);
