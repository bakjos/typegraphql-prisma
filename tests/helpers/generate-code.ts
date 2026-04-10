import path from "path";
import { fileURLToPath } from "url";
import generateCode from "../../src/generator/generate-code";
import type {
  ExternalGeneratorOptions,
  InternalGeneratorOptions,
} from "../../src/generator/options";
import getPrismaClientDmmfFromPrismaSchema from "./dmmf";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

type SupportedPreviewFeatures = "fullTextSearchPostgres";

interface GenerateCodeFromSchemaOptions
  extends Omit<
    ExternalGeneratorOptions & InternalGeneratorOptions,
    "prismaClientPath"
  > {
  previewFeatures?: SupportedPreviewFeatures[];
  prismaClientPath?: string;
}

export async function generateCodeFromSchema(
  schema: string,
  options: GenerateCodeFromSchemaOptions,
  provider?: string,
): Promise<void> {
  await generateCode(
    await getPrismaClientDmmfFromPrismaSchema(
      schema,
      options.previewFeatures,
      provider,
    ),
    {
      prismaClientPath: path.resolve(__dirname, "./prisma-client-mock"),
      ...options,
    },
  );
}
