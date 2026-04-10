import "reflect-metadata";
import { promises as fs } from "fs";
import DataLoader from "dataloader";

import generateArtifactsDirPath from "../helpers/artifacts-dir";
import { generateCodeFromSchema } from "../helpers/generate-code";
import loadGeneratedModule from "../helpers/load-generated-module";

const minimalGraphQLResolveInfo = {
  fieldNodes: [],
  fragments: {},
  rootValue: {},
  operation: { selectionSet: { selections: [] } },
} as unknown as import("graphql").GraphQLResolveInfo;

describe("relationResolverStrategy runtime behavior", () => {
  const prismaSchema = /* prisma */ `
    model User {
      id    Int    @id @default(autoincrement())
      name  String?
      posts Post[]
    }
    model Post {
      id       Int  @id @default(autoincrement())
      title    String
      author   User @relation(fields: [authorId], references: [id])
      authorId Int
    }
  `;

  describe("prisma-default", () => {
    let outputDirPath: string;

    beforeEach(async () => {
      outputDirPath = generateArtifactsDirPath("strategy-prisma-default");
      await fs.mkdir(outputDirPath, { recursive: true });
      await generateCodeFromSchema(prismaSchema, {
        outputDirPath,
        relationResolverStrategy: "prisma-default",
      });
    });

    it("should call user.findUniqueOrThrow when resolving User.posts", async () => {
      const { UserRelationsResolver } = await loadGeneratedModule<{
        UserRelationsResolver: new () => {
          posts: (
            root: { id: number },
            ctx: unknown,
            info: unknown,
            args?: unknown,
          ) => Promise<unknown>;
        };
      }>(outputDirPath + "/resolvers/relations/User/UserRelationsResolver.ts");

      const findUniqueOrThrow = jest.fn().mockReturnValue({
        posts: jest.fn().mockResolvedValue([]),
      });
      const ctx = {
        prisma: {
          user: { findUniqueOrThrow },
          post: { findMany: jest.fn() },
        },
      };

      const resolver = new UserRelationsResolver();
      await resolver.posts(
        { id: 42 },
        ctx,
        minimalGraphQLResolveInfo,
        undefined,
      );

      expect(findUniqueOrThrow).toHaveBeenCalledWith({
        where: { id: 42 },
      });
      expect(ctx.prisma.post.findMany).not.toHaveBeenCalled();
    });
  });

  describe("child-find-many", () => {
    let outputDirPath: string;

    beforeEach(async () => {
      outputDirPath = generateArtifactsDirPath("strategy-child-find-many");
      await fs.mkdir(outputDirPath, { recursive: true });
      await generateCodeFromSchema(prismaSchema, {
        outputDirPath,
        relationResolverStrategy: "child-find-many",
      });
    });

    it("should call post.findMany with FK constraint, not user.findUniqueOrThrow", async () => {
      const { UserRelationsResolver } = await loadGeneratedModule<{
        UserRelationsResolver: new () => {
          posts: (
            root: { id: number },
            ctx: unknown,
            info: unknown,
            args?: unknown,
          ) => Promise<unknown>;
        };
      }>(outputDirPath + "/resolvers/relations/User/UserRelationsResolver.ts");

      const findMany = jest.fn().mockResolvedValue([]);
      const findUniqueOrThrow = jest.fn();
      const ctx = {
        prisma: {
          user: { findUniqueOrThrow },
          post: { findMany },
        },
      };

      const resolver = new UserRelationsResolver();
      await resolver.posts(
        { id: 7 },
        ctx,
        minimalGraphQLResolveInfo,
        undefined,
      );

      expect(findUniqueOrThrow).not.toHaveBeenCalled();
      expect(findMany).toHaveBeenCalled();
      const callArg = findMany.mock.calls[0][0];
      expect(callArg.where).toEqual({ authorId: 7 });
    });
  });

  describe("loader-or-fallback with dataloader", () => {
    let outputDirPath: string;

    beforeEach(async () => {
      outputDirPath = generateArtifactsDirPath("strategy-loader-dataloader");
      await fs.mkdir(outputDirPath, { recursive: true });
      await generateCodeFromSchema(prismaSchema, {
        outputDirPath,
        relationResolverStrategy: "loader-or-fallback",
      });
    });

    it("should use ctx.loaders.UserRelations_posts DataLoader when args are default", async () => {
      const { UserRelationsResolver } = await loadGeneratedModule<{
        UserRelationsResolver: new () => {
          posts: (
            root: { id: number },
            ctx: unknown,
            info: unknown,
            args?: unknown,
          ) => Promise<unknown>;
        };
      }>(outputDirPath + "/resolvers/relations/User/UserRelationsResolver.ts");

      const batchedKeys: number[] = [];
      const loader = new DataLoader<number, unknown>(async keys => {
        batchedKeys.push(...keys);
        return keys.map(() => []);
      });

      const findUniqueOrThrow = jest.fn();
      const findMany = jest.fn();
      const ctx = {
        prisma: {
          user: { findUniqueOrThrow },
          post: { findMany },
        },
        loaders: {
          UserRelations_posts: loader,
        },
      };

      const resolver = new UserRelationsResolver();

      await Promise.all([
        resolver.posts(
          { id: 1 },
          ctx,
          minimalGraphQLResolveInfo,
          undefined,
        ),
        resolver.posts(
          { id: 2 },
          ctx,
          minimalGraphQLResolveInfo,
          undefined,
        ),
      ]);

      expect(findUniqueOrThrow).not.toHaveBeenCalled();
      expect(findMany).not.toHaveBeenCalled();
      expect(batchedKeys.sort((a, b) => a - b)).toEqual([1, 2]);
    });

    it("should fall back to findMany when no loader is registered", async () => {
      const { UserRelationsResolver } = await loadGeneratedModule<{
        UserRelationsResolver: new () => {
          posts: (
            root: { id: number },
            ctx: unknown,
            info: unknown,
            args?: unknown,
          ) => Promise<unknown>;
        };
      }>(outputDirPath + "/resolvers/relations/User/UserRelationsResolver.ts");

      const findMany = jest.fn().mockResolvedValue([]);
      const ctx = {
        prisma: {
          user: { findUniqueOrThrow: jest.fn() },
          post: { findMany },
        },
        loaders: {},
      };

      const resolver = new UserRelationsResolver();
      await resolver.posts(
        { id: 99 },
        ctx,
        minimalGraphQLResolveInfo,
        undefined,
      );

      expect(findMany).toHaveBeenCalled();
    });
  });
});
