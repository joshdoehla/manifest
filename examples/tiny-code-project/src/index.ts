export async function handleRequest(path: string): Promise<string> {
  if (path === "/health") {
    return "ok";
  }

  return `redirect:${path}`;
}
