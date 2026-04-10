import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default function generateArtifactsDirPath(folderSuffix: string): string {
  const randomNumber = Math.random().toFixed(18).slice(2);
  return path.join(
    __dirname,
    "../artifacts",
    `${randomNumber}-${folderSuffix}`,
  );
}
