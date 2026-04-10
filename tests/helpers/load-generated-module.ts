import { pathToFileURL } from "url";

/** Load a generated TypeScript module (ESM) from an absolute path. */
export default async function loadGeneratedModule<T = Record<string, any>>(
  absolutePath: string,
): Promise<T> {
  const href = pathToFileURL(absolutePath).href;
  return (await import(href)) as T;
}
