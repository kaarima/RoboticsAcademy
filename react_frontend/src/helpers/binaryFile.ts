import { isAxiosError } from "axios";

// HTTP status the backend sends when a file can't be read as text
const BINARY_NOT_SUPPORTED = 415;

export const isBinaryReadError = (e: unknown): boolean => {
  if (!(e instanceof Error) || !isAxiosError(e.cause)) {
    return false;
  }
  return e.cause.response?.status === BINARY_NOT_SUPPORTED;
};

export const binaryFilePreview = (name: string): string =>
  `${name} is a binary file and can't be previewed in the editor.\n`;
