import { SourceFile } from "ts-morph";
import {
  generateGraphQLFieldsImport,
  generateGraphQLInfoImport,
} from "./imports";
import { GeneratorOptions } from "./options";

export function generateHelpersFile(
  sourceFile: SourceFile,
  options: GeneratorOptions,
) {
  generateGraphQLInfoImport(sourceFile);
  generateGraphQLFieldsImport(sourceFile);

  sourceFile.addStatements(/* ts */ `
    export function transformInfoIntoPrismaArgs(info: GraphQLResolveInfo): Record<string, any> {
      const fields: Record<string, any> = graphqlFields(
        // suppress GraphQLResolveInfo types issue
        info as any,
        {},
        {
          excludedFields: ['__typename'],
          processArguments: true,
        }
      );
      return transformFields(fields);
    }
  `);

  sourceFile.addStatements(/* ts */ `
    function transformFields(fields: Record<string, any>): Record<string, any> {
      return Object.fromEntries(
        Object.entries(fields)
          .map<[string, any]>(([key, value]) => {
            if (Object.keys(value).length === 0) {
              return [key, true];
            }
            if ("__arguments" in value) {
              return [key, Object.fromEntries(
                value.__arguments.map((argument: object) => {
                  const [[key, { value }]] = Object.entries(argument);
                  return [key, value];
                })
              )];
            }
            return [key, transformFields(value)];
          }),
      );
    }
  `);

  sourceFile.addStatements(/* ts */ `
    export function getPrismaFromContext(context: any) {
      const prismaClient = context["${options.contextPrismaKey}"];
      if (!prismaClient) {
        throw new Error("Unable to find Prisma Client in GraphQL context. Please provide it under the \`context[\\"${options.contextPrismaKey}\\"]\` key.");
      }
      return prismaClient;
    }
  `);

  sourceFile.addStatements(/* ts */ `
    export function transformCountFieldIntoSelectRelationsCount(_count: object) {
      return {
        include: {
          _count: {
            select: {
              ...Object.fromEntries(
                Object.entries(_count).filter(([_, v]) => v != null)
              ),
            }
          },
        },
      }
    }
  `);

  sourceFile.addStatements(/* ts */ `
    export function isDefaultRelationListArgs(args: unknown): boolean {
      if (args === undefined || args === null) {
        return true;
      }
      if (typeof args !== "object" || Array.isArray(args)) {
        return false;
      }
      return Object.values(args as Record<string, unknown>).every(
        v => v === undefined || v === null,
      );
    }
  `);

  sourceFile.addStatements(/* ts */ `
    export function getRelationListLoader(
      ctx: any,
      parentModelTypeName: string,
      relationFieldName: string,
    ):
      | { load: (key: unknown) => Promise<unknown> }
      | undefined {
      const loaders = ctx?.loaders;
      if (!loaders || typeof loaders !== "object") {
        return undefined;
      }
      const key =
        parentModelTypeName + "Relations_" + relationFieldName;
      const loader = (loaders as Record<string, unknown>)[key];
      if (
        loader &&
        typeof loader === "object" &&
        typeof (loader as { load?: unknown }).load === "function"
      ) {
        return loader as { load: (key: unknown) => Promise<unknown> };
      }
      return undefined;
    }
  `);

  sourceFile.addStatements(/* ts */ `
    export function mergeRelationListFindManyArgs(
      fkWhere: Record<string, unknown>,
      relationArgs: Record<string, unknown> | undefined,
      _count: Record<string, any> | undefined,
    ): Record<string, unknown> {
      const rel = relationArgs ?? {};
      const { where: relWhere, ...rest } = rel;
      const countPart =
        _count && transformCountFieldIntoSelectRelationsCount(_count);
      const mergedWhere =
        relWhere !== undefined && relWhere !== null
          ? { AND: [fkWhere, relWhere] }
          : fkWhere;
      return {
        ...rest,
        where: mergedWhere,
        ...(countPart ?? {}),
      };
    }
  `);
}
