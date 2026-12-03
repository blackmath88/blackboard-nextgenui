import { rolldown } from "rolldown";
import { fileURLToPath } from "node:url";

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const bundle = await rolldown({
  input: path("../src/observatory/evaluation.ts"),
  platform: "browser",
  transform: {
    define: {
      "process.env.NODE_ENV": '"production"',
      "import.meta.env.DEV": "false",
      "import.meta.env.PROD": "true",
    },
  },
});
try {
  await bundle.write({
    file: path("./public/generated/evaluation.js"),
    format: "es",
    minify: true,
    codeSplitting: false,
  });
} finally {
  await bundle.close();
}
