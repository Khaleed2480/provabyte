const tails = new Map<string, Promise<unknown>>();

// Runs jobs with the same key one after another, inside this process.
export function withLock<T>(key: string, job: () => Promise<T>): Promise<T> {
  const run = (tails.get(key) ?? Promise.resolve()).then(job, job);
  const tail = run.catch(() => {}).finally(() => {
    if (tails.get(key) === tail) tails.delete(key);
  });
  tails.set(key, tail);
  return run;
}
