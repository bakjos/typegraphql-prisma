import pkg from "@prisma/generator-helper";

const { generatorHandler } = pkg;
import { generate } from "./prisma-generator";

generatorHandler({
  onManifest: () => ({
    defaultOutput: "node_modules/@generated/type-graphql",
    prettyName: "TypeGraphQL integration",
    requiresGenerators: ["prisma-client"],
  }),
  onGenerate: generate,
});
