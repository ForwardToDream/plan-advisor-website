interface ImportMeta {
  readonly url: string;
}

declare module 'node:fs' {
  export function readFileSync(path: string | URL, encoding: 'utf8'): string;
  export function writeFileSync(path: string | URL, data: string, encoding: 'utf8'): void;
}
