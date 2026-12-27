// Only the authoring workspace lacks @kit/ui. TypeScript resolves it from the selected host.
module.exports = {
  hooks: {
    readPackage(pkg) {
      if (
        [
          '@kit/kanban',
          '@kit/data-table',
          '@kit/filters',
          '@kit/entity-picker',
          '@kit/money-input',
          '@kit/properties',
          '@kit/editor',
          '@kit/timeline',
          '@kit/importer',
          '@kit/calendar',
          '@kit/metrics',
          '@kit/notification-center',
          '@kit/workflow-builder',
          '@kit/inbox',
        ].includes(pkg.name)
      )
        delete pkg.dependencies['@kit/ui'];
      // Resolve chart types and runtime from the same host as ChartContainer.
      if (pkg.name === '@kit/metrics') delete pkg.dependencies.recharts;
      return pkg;
    },
  },
};
