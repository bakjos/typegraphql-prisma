import { DmmfDocument } from "../dmmf/dmmf-document";
import { DMMF } from "../dmmf/types";
import { camelCase } from "../helpers";

/**
 * For one-to-many list relations, Prisma holds FK scalars on the child model.
 * Resolving via `prisma.parent.findUniqueOrThrow({ where }).children(...)` reloads the parent
 * for every GraphQL row; child-delegate `findMany({ where: { fk: root.fk } })` avoids that.
 *
 * Returns undefined for unsupported shapes (e.g. implicit many-to-many, missing back-relation FK).
 */
export function tryResolveChildFindMany(
  dmmfDocument: DmmfDocument,
  parentModel: DMMF.Model,
  relationField: DMMF.RelationField,
): { childCollectionName: string; fkWhereLines: string } | undefined {
  if (!relationField.isList || !relationField.relationName) {
    return undefined;
  }

  const childTypeName = relationField.type;
  const childModel = dmmfDocument.datamodel.models.find(
    m => dmmfDocument.getModelTypeName(m.name) === childTypeName,
  );
  if (!childModel) {
    return undefined;
  }

  const backRelation = childModel.fields.find(
    f =>
      f.relationName === relationField.relationName &&
      f.relationFromFields &&
      f.relationFromFields.length > 0 &&
      f.relationToFields &&
      f.relationToFields.length === f.relationFromFields.length,
  );
  if (!backRelation?.relationFromFields || !backRelation.relationToFields) {
    return undefined;
  }

  if (backRelation.type !== parentModel.name) {
    return undefined;
  }

  const rootArg = camelCase(parentModel.typeName);
  const fkWhereLines = backRelation.relationFromFields
    .map(
      (fkField, i) =>
        `${fkField}: ${rootArg}.${backRelation.relationToFields![i]}`,
    )
    .join(",\n");

  return {
    childCollectionName: camelCase(childModel.name),
    fkWhereLines,
  };
}
