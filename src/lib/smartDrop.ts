export interface DroppedFolder {
  name: string;
  files: { relPath: string; size: number; file: File }[];
}

export interface DroppedPayload {
  folders: DroppedFolder[];
  files: File[];
}

export type SmartDropMode =
  | "folders"
  | "excel"
  | "html"
  | "images"
  | "docs"
  | "hex"
  | "text"
  | "3way";

function readDirectoryEntries(dirEntry: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  return new Promise((resolve) => {
    const reader = dirEntry.createReader();
    const collected: FileSystemEntry[] = [];
    const readBatch = () => {
      reader.readEntries(
        (batch) => {
          if (!batch.length) {
            resolve(collected);
            return;
          }
          collected.push(...batch);
          readBatch();
        },
        () => resolve(collected)
      );
    };
    readBatch();
  });
}

function entryToFile(fileEntry: FileSystemFileEntry): Promise<File | null> {
  return new Promise((resolve) => {
    fileEntry.file(
      (file) => resolve(file),
      () => resolve(null)
    );
  });
}

async function walkDirectory(
  dirEntry: FileSystemDirectoryEntry,
  prefix: string,
  out: { relPath: string; size: number; file: File }[]
): Promise<void> {
  const entries = await readDirectoryEntries(dirEntry);
  for (const entry of entries) {
    const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory) {
      await walkDirectory(entry as FileSystemDirectoryEntry, relPath, out);
    } else if (entry.isFile) {
      const file = await entryToFile(entry as FileSystemFileEntry);
      if (file) {
        out.push({ relPath, size: file.size, file });
      }
    }
  }
}

export async function readDroppedPayload(dataTransfer: DataTransfer): Promise<DroppedPayload> {
  const folders: DroppedFolder[] = [];
  const files: File[] = [];

  const items = Array.from(dataTransfer.items || []);
  const entries = items
    .map((item) =>
      typeof item.webkitGetAsEntry === "function" ? item.webkitGetAsEntry() : null
    )
    .filter((entry): entry is FileSystemEntry => entry !== null);

  if (entries.length > 0) {
    for (const entry of entries) {
      if (entry.isDirectory) {
        const collected: { relPath: string; size: number; file: File }[] = [];
        await walkDirectory(entry as FileSystemDirectoryEntry, "", collected);
        folders.push({ name: entry.name, files: collected });
      } else if (entry.isFile) {
        const file = await entryToFile(entry as FileSystemFileEntry);
        if (file) files.push(file);
      }
    }
    return { folders, files };
  }

  for (const file of Array.from(dataTransfer.files || [])) {
    files.push(file);
  }
  return { folders, files };
}

function getExt(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : "";
}

export function classifyDroppedMode(payload: DroppedPayload): SmartDropMode {
  if (payload.folders.length > 0) return "folders";
  const files = payload.files;
  if (files.length === 0) return "folders";
  if (files.length >= 3) return "3way";

  const exts = files.map((f) => getExt(f.name));
  if (exts.every((e) => e === "zip")) return "folders";
  if (exts.every((e) => e === "xlsx" || e === "xls" || e === "csv")) return "excel";
  if (exts.every((e) => e === "html" || e === "htm")) return "html";
  if (exts.every((e) => ["png", "jpg", "jpeg", "webp", "svg", "gif", "bmp"].includes(e))) {
    return "images";
  }
  if (exts.every((e) => e === "docx" || e === "pdf")) return "docs";
  if (
    exts.every((e) =>
      ["bin", "exe", "dll", "elf", "dat", "img", "so", "dylib", "wasm", "rom", "hex"].includes(e)
    )
  ) {
    return "hex";
  }
  return "text";
}
