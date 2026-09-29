import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  functions: {
    "docs-collab": {
      name: "Docs Yjs collab",
      source: "neon/functions/docs-collab.ts",
    },
  },
});
