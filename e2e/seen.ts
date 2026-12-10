import { expect, type Page } from '@playwright/test';

/**
 * Records, in the page, every value a <body> data-* tag takes, in order (null while it's off). For
 * states that only last a moment, like a door swinging: `expect(...).toHaveAttribute` polls, at
 * gaps that grow to a second, and on a slow machine (CI draws 3D in software) a door can finish
 * swinging between two polls. An observer sees every change. Call before `page.goto`.
 */
export async function watchTag(page: Page, tag: string): Promise<void> {
  await page.addInitScript((name) => {
    const store = window as unknown as { tagsSeen?: Record<string, (string | null)[]> };
    const all = (store.tagsSeen ??= {});
    const seen: (string | null)[] = (all[name] = []);
    const attribute = `data-${name}`;
    const watch = new MutationObserver(() => {
      const now = document.body.getAttribute(attribute);
      if (seen.at(-1) !== now) seen.push(now);
    });
    document.addEventListener('DOMContentLoaded', () => {
      watch.observe(document.body, { attributes: true, attributeFilter: [attribute] });
    });
  }, tag);
}

/** Every value the tag has taken so far (see watchTag). */
export async function tagSeen(page: Page, tag: string): Promise<(string | null)[]> {
  return page.evaluate(
    (name) =>
      (window as unknown as { tagsSeen: Record<string, (string | null)[]> }).tagsSeen[name] ?? [],
    tag,
  );
}

/**
 * Waits until the tag has taken `value`, among the values it took after the first `from` (so a
 * test can ask about a moment that may already be over by the time it looks). Pass the count from
 * `tagSeen(...).length` taken before the action, to skip what came before it.
 */
export async function expectSeen(
  page: Page,
  tag: string,
  value: string,
  { from = 0, timeout = 5_000 }: { from?: number; timeout?: number } = {},
): Promise<void> {
  await expect
    .poll(async () => (await tagSeen(page, tag)).slice(from), { timeout })
    .toContain(value);
}
