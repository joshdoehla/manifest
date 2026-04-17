export function recordClick(code: string, sessionHash: string) {
  return { code, sessionHash, recorded: true };
}
