// Only the authoring workspace lacks @kit/ui. TypeScript resolves it from the selected host.
module.exports = {
  hooks: {
    readPackage(pkg) {
      if (pkg.name === "@kit/kanban") delete pkg.dependencies["@kit/ui"];
      return pkg;
    },
  },
};
