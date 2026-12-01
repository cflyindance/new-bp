let readPaths: () => ReadonlySet<string> = () => new Set();

export function installPublishedPaidMenuPathReader(reader: () => ReadonlySet<string>): void {
  readPaths = reader;
}

export function getPublishedPaidMenuPaths(): ReadonlySet<string> {
  return readPaths();
}
