export async function simulateAdminNetwork<T>(data: T, delayMs = 120): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, delayMs));
  return JSON.parse(JSON.stringify(data)) as T;
}

export function readAdminStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return JSON.parse(JSON.stringify(fallback)) as T;
    }
    return JSON.parse(raw) as T;
  } catch {
    return JSON.parse(JSON.stringify(fallback)) as T;
  }
}

export function writeAdminStorage<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}
