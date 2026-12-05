// TypeDoc writes the reference of blockr.graph's TypeScript into
// vignettes/articles/typescript, as Markdown pages that pkgdown builds into
// articles of blockr.graph's site, with the options that blockr.ui offers every
// package as `@blockr/ui/docs`.
// Run: npm run docs

import { typedocOptions } from "@blockr/ui/docs";

// The package does not ship declarations for other packages, so its
// reference has no entry.
// It documents the module that core mounts, the module of the DAG plugin's
// class, srcts/modules/graph.
export default typedocOptions({
  reference: {},
  modules: {
    title: "The DAG's module",
    description:
      "The module of the DAG plugin's class, which core mounts, " +
      "with the major of core's JS API that it was built against and its default export.",
    pages: [
      {
        title: "DAG plugin",
        description: "The module of the DAG plugin's class, whose default export is the class without its id.",
        modules: ["graph"],
      },
    ],
  },
  // The type of the DAG's state, which the default of the class's state has.
  // No entry exports it, so the page names it without a link, and the client
  // guide describes the state.
  intentionallyNotExported: ["GraphState"],
});
