import pkg from "@prisma/generator-helper";

const { generatorHandler } = pkg;
import { generate } from "./prisma-generator";

generatorHandler({
  onManifest: () => ({
    defaultOutput: "node_modules/@generated/type-graphql",
    prettyName: "TypeGraphQL integration",
    requiresGenerators: ["prisma-client"],
  }),
  onGenerate: async options => {
    try {
      return await generate(options);
    } finally {
      // Exit once the response is written: Prisma ends generators with SIGTERM,
      // which sandboxed builds can deny (EACCES), leaving Prisma waiting forever.
      setImmediate(() => process.exit(0));
    }
  },
});
