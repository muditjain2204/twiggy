import { cpSync, copyFileSync } from "node:fs";
cpSync("web", "dist", { recursive: true });
for (const font of ["dm-sans", "bricolage-grotesque"]) {
  copyFileSync(
    "node_modules/@fontsource-variable/" +
      font +
      "/files/" +
      font +
      "-latin-wght-normal.woff2",
    "dist/" + font + ".woff2",
  );
}
copyFileSync("node_modules/lucide/dist/umd/lucide.min.js", "dist/icons.js");
