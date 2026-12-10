import { expect } from '@playwright/test';
// Reads and edits the source through the page's editor (Ace or the plain fallback),
// the way a person would: focus, select all, type.
export const getSource = page => page.locator('#source').evaluate(node => node.calendarEditor.value);
export const selected = page => page.locator('#source').evaluate(node => node.calendarEditor.selection().text);
export const caretLine = page => page.locator('#source').evaluate(node => node.calendarEditor.selection().line);
export const focusSource = page => page.locator('#source').evaluate(node => node.calendarEditor.focus());
// A dialog that just closed may hand focus back to its button, so typing waits
// until the editor has focus and retries until the text is really there.
export async function setSource(page, text) {
  await expect(async () => {
    await focusSource(page);
    expect(await page.locator('#source').evaluate(node => node.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Delete');
    if (text) await page.keyboard.insertText(text);
    expect(await getSource(page)).toBe(text);
  }).toPass({ timeout: 10000 });
}
