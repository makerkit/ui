// Only the authoring workspace lacks @kit/ui. TypeScript resolves it from the selected host.
module.exports = {
  hooks: {
    readPackage(pkg) {
      if (
        [
          "@kit/kanban",
          "@kit/data-table",
          "@kit/filters",
          "@kit/entity-picker",
          "@kit/money-input",
          "@kit/properties",
          "@kit/editor",
          "@kit/timeline",
          "@kit/calendar",
        ].includes(pkg.name)
      )
        delete pkg.dependencies["@kit/ui"];
      return pkg;
    },
  },
};
