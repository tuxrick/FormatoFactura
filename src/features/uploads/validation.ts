import {
  ACCEPTED_CONTENT_TYPES,
  ACCEPTED_EXTENSIONS,
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_LABEL,
} from "./constants";

export interface FileDescriptor {
  name: string;
  type: string;
  size: number;
}

function hasAcceptedExtension(name: string): boolean {
  const lowerName = name.toLowerCase();
  return ACCEPTED_EXTENSIONS.some((extension) => lowerName.endsWith(extension));
}

function hasAcceptedContentType(type: string): boolean {
  return (ACCEPTED_CONTENT_TYPES as readonly string[]).includes(type);
}

/**
 * Shared by the browser and the server. Returns a short reason in Spanish
 * when the file cannot be accepted, or null when it can.
 */
export function getRejectionReason(file: FileDescriptor): string | null {
  // Browsers leave `type` empty for some files, so the extension decides then.
  const typeIsAccepted = file.type
    ? hasAcceptedContentType(file.type)
    : hasAcceptedExtension(file.name);

  if (!typeIsAccepted || !hasAcceptedExtension(file.name)) {
    return "Formato no admitido";
  }
  if (file.size === 0) {
    return "Archivo vacío";
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `Supera ${MAX_FILE_SIZE_LABEL}`;
  }
  return null;
}
