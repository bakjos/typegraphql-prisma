# Relation field resolvers and batching (Prisma 7+)

## Problem: redundant parent `findUniqueOrThrow`

Generated `@FieldResolver` methods for Prisma relations historically resolved list fields with:

```ts
prisma.parent
  .findUniqueOrThrow({ where: { id: root.id } })
  .children({ ...args });
```

For each GraphQL row (e.g. each `SafetyCase` in a list), this **reloads the parent** even though `@Root()` already carries the identifiers. That yields **O(N) parent queries** for N parents when resolving the same relation field, before counting child queries.

Execution uses **graphql-js** (not Apollo-specific): field resolvers run in a well-defined order, but without batching each call still issues its own Prisma work.

## Generator option: `relationResolverStrategy`

Set in the `typegraphql` generator block in `schema.prisma`:

```prisma
generator typegraphql {
  provider = "typegraphql-prisma"
  output   = "..."
  relationResolverStrategy = "prisma-default" // default
}
```

| Value | Behavior |
|-------|----------|
| `prisma-default` | **Legacy**: always `findUniqueOrThrow` on the parent delegate, then the relation method. Compatible with existing apps. |
| `child-find-many` | For **one-to-many list** relations (FK on the child), emit `prisma.<child>.findMany({ where: { fk: root.id }, ...mergedArgs })` via `mergeRelationListFindManyArgs`, avoiding the parent reload. |
| `loader-or-fallback` | For **list** relations: if GraphQL args are “default empty” (`isDefaultRelationListArgs`) **and** `getRelationListLoader` finds a loader on context, use `loader.load(parentKey)`; otherwise same as `child-find-many` when that shape is supported, else fall back to `prisma-default`. |

Unsupported shapes (e.g. implicit many-to-many without a single child FK row) **fall back** to `prisma-default` for that field.

## Context loaders (`loader-or-fallback`)

Register loaders on **`context.loaders`** using this key:

```txt
`${ParentModelTypeName}Relations_${relationFieldName}`
```

Example: model type `SafetyCase`, field `drugs` → key `SafetyCaseRelations_drugs`.

`relationFieldName` matches the generated resolver method name (including `@TypeGraphQL.field` alias when set).

The loader’s `load` key should match the parent identifier: scalar id (`root.id`) or a composite object `{ field1: root.field1, ... }` aligned with the parent PK/unique used in Prisma.

**Batchability:** the loader path is only used when `isDefaultRelationListArgs(args)` is true (all argument properties are `undefined`/`null`). If the client passes `where`, `orderBy`, `take`, `skip`, `cursor`, etc., resolvers fall back to direct Prisma so semantics stay correct (typically **not** batchable the same way).

## Child `findMany` alone is not O(1) SQL

Switching to `findMany` on the child delegate removes redundant **parent** queries and makes successive calls **uniform** (same SQL shape, different parent id). **True** sub-linear SQL usually needs:

- **DataLoader** (or similar) batching `load` calls into one query with `WHERE parentId IN (...)`, or  
- A **Prisma Client extension** that batches `findMany` by parent id.

graphql-js still schedules resolvers in the same macro/microtask turn in typical cases; DataLoader’s per-tick batching (and optional `setImmediate` / next tick for wider batch windows) is documented in the [DataLoader](https://github.com/graphql/dataloader) project.

## Merging `where` with foreign keys

`mergeRelationListFindManyArgs(fkWhere, relationArgs, _count)` builds:

- `where: { AND: [fkWhere, args.where] }` when the client supplied `where`, otherwise `where: fkWhere`.
- Spreads the rest of `args` (`orderBy`, `take`, `take`, `cursor`, `distinct`, …) and applies `_count` selection like the nested API.

## Typing Prisma extensions

Host apps can continue to use `Prisma.<Model>FindManyArgs` and the generated model types. This generator does not add a hard dependency on `@prisma/adapter-pg`; extensions work as with a normal Prisma 7 client.

## Migration

1. **Default unchanged:** omit `relationResolverStrategy` or set `prisma-default` — generated resolver **names** and file layout are unchanged; only bodies differ when opting in.
2. **Try `child-find-many`** for APIs heavy on list + nested list relations; re-run `prisma generate` and run tests.
3. **Custom overrides** (e.g. `SafetyCaseRelationsOverrideResolver`) can often be removed or reduced once generated code matches your DataLoader/extension setup; keep overrides for non-default GraphQL args or unsupported relations until extended.
4. **Deprecations:** treat `prisma-default` as legacy for high-traffic list graphs; consider switching the default in a future major after ecosystem feedback.
