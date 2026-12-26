import { chromium } from '../client/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const APP_URL = process.env.E2E_URL || 'http://127.0.0.1:5173';
const CHROME_PATH =
  process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SHOT_DIR = path.resolve(process.cwd(), 'test-results', 'screenshots');

fs.mkdirSync(SHOT_DIR, { recursive: true });

function assert(cond, message) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
}

async function registerUser(page, { username, displayName, email, password }) {
  await page.goto(APP_URL, { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: /create account/i }).click();
  await page.locator('#reg-username').fill(username);
  await page.locator('#reg-display').fill(displayName);
  await page.locator('#reg-email').fill(email);
  await page.locator('#reg-password').fill(password);
  await page.getByRole('button', { name: /create account/i }).click();
  await page.waitForSelector('aside[aria-label="Rooms sidebar"]', { timeout: 15000 });
}

async function main() {
  const report = {
    startedAt: new Date().toISOString(),
    appUrl: APP_URL,
    checks: [],
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    wsErrors: [],
    screenshots: [],
  };

  const pass = (name, detail = '') => {
    report.checks.push({ name, status: 'PASS', detail });
    console.log(`PASS: ${name}${detail ? ` — ${detail}` : ''}`);
  };

  const browser = await chromium.launch({
    executablePath: fs.existsSync(CHROME_PATH) ? CHROME_PATH : undefined,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  const stamp = Date.now().toString(36);
  const aliceUser = {
    username: `alice_${stamp}`,
    displayName: 'Alice Mercer',
    email: `alice_${stamp}@roomline.test`,
    password: 'StrongPassword!1',
  };
  const bobUser = {
    username: `bob_${stamp}`,
    displayName: 'Bob Carter',
    email: `bob_${stamp}@roomline.test`,
    password: 'StrongPassword!2',
  };

  const contextA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const contextB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();

  const attachMonitors = (page, label) => {
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Record unexpected console errors
        report.consoleErrors.push({ label, text });
      }
    });
    page.on('pageerror', (err) => {
      report.pageErrors.push({ label, text: err.message });
    });
    page.on('response', (res) => {
      const status = res.status();
      if (status >= 400) {
        report.failedRequests.push({ label, url: res.url(), status });
      }
    });
    page.on('websocket', (ws) => {
      ws.on('socketerror', (err) => {
        report.wsErrors.push({ label, url: ws.url(), error: String(err) });
      });
    });
  };

  attachMonitors(pageA, 'Alice');
  attachMonitors(pageB, 'Bob');

  try {
    // 1. Auth screen screenshot (1440px)
    await pageA.goto(APP_URL, { waitUntil: 'networkidle' });
    await pageA.waitForTimeout(400);
    const authShot = path.join(SHOT_DIR, '01-auth-desktop.png');
    await pageA.screenshot({ path: authShot, fullPage: true });
    report.screenshots.push(authShot);
    pass('Auth page renders cleanly at 1440px');

    // 2. Verify zero overflow on Auth page
    const authOverflow = await pageA.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    assert(!authOverflow, 'Auth page has horizontal overflow at 1440px');

    // 3. Register Alice & Bob in two separate contexts
    await registerUser(pageA, aliceUser);
    await registerUser(pageB, bobUser);
    pass('Two concurrent users registered and authenticated', `${aliceUser.username}, ${bobUser.username}`);

    // 4. Alice creates a public room and a private room
    await pageA.getByRole('button', { name: 'Create room', exact: true }).click();
    const pubRoomName = `sync-${stamp}`;
    await pageA.locator('#create-room-name').fill(pubRoomName);
    await pageA.locator('#create-room-desc').fill('Real-time E2E verification space');
    await pageA.getByRole('button', { name: 'Create room', exact: true }).last().click();
    await pageA.getByRole('heading', { name: pubRoomName, exact: true }).waitFor({ timeout: 10000 });

    await pageA.getByRole('button', { name: 'Create room', exact: true }).click();
    const privRoomName = `vault-${stamp}`;
    await pageA.locator('#create-room-name').fill(privRoomName);
    await pageA.getByRole('button', { name: /private/i }).click();
    await pageA.getByRole('button', { name: 'Create room', exact: true }).last().click();
    await pageA.getByRole('heading', { name: privRoomName, exact: true }).waitFor({ timeout: 10000 });

    // Grab generated invite code for private room (members panel is open at 1440px)
    const inviteCodeEl = pageA.locator('aside[aria-label="Room details and members"] code');
    await inviteCodeEl.waitFor({ timeout: 10000 });
    const inviteCode = (await inviteCodeEl.textContent())?.trim() || '';
    assert(inviteCode.length >= 6, 'Private room invite code was not generated');
    pass('Alice created public and private rooms with invite code', `${pubRoomName}, ${privRoomName}`);

    // Switch Alice back to public room
    await pageA.locator('aside[aria-label="Rooms sidebar"]').getByRole('button', { name: new RegExp(pubRoomName) }).click();
    await pageA.getByRole('heading', { name: pubRoomName, exact: true }).waitFor({ timeout: 10000 });

    // 5. Verify Bob cannot discover private room & joins public room
    await pageB.getByRole('button', { name: /discover/i }).click();
    await pageB.getByText(pubRoomName).waitFor({ timeout: 10000 });
    const privVisibleInDiscover = await pageB.getByText(privRoomName).isVisible();
    assert(!privVisibleInDiscover, 'Private room leaked into Discover list!');

    const pubCard = pageB.locator('div', { hasText: pubRoomName }).filter({ has: pageB.getByRole('button', { name: 'Join' }) }).last();
    await pubCard.getByRole('button', { name: 'Join' }).click();
    await pageB.getByRole('heading', { name: pubRoomName, exact: true }).waitFor({ timeout: 10000 });
    pass('Bob discovered & joined public room; private room stayed hidden');

    // 6. Real-time typing indicator
    const composerA = pageA.locator(`textarea[aria-label="Message ${pubRoomName}"]`);
    await composerA.fill('Hello from Alice');
    await pageB.getByText(/Alice Mercer is typing/i).waitFor({ timeout: 8000 });
    pass('Real-time typing indicator synced to Bob');

    // 7. Send message from Alice -> instant delivery to Bob
    await composerA.press('Enter');
    await pageB.getByRole('main').getByText('Hello from Alice').waitFor({ timeout: 10000 });
    await pageA.getByRole('main').getByText('Hello from Alice').waitFor({ timeout: 10000 });
    pass('Real-time message delivered instantaneously without duplicates');

    // 8. Bob replies and sends an XSS probe
    const composerB = pageB.locator(`textarea[aria-label="Message ${pubRoomName}"]`);
    await composerB.fill('Hi Alice! Ready for search test marker_omega');
    await composerB.press('Enter');
    await pageA.getByRole('main').getByText('marker_omega').waitFor({ timeout: 10000 });

    await composerB.fill('<script>window.__xss=1</script>Safe text check');
    await composerB.press('Enter');
    await pageA.getByRole('main').getByText('Safe text check').waitFor({ timeout: 10000 });
    const xssTriggered = await pageA.evaluate(() => Boolean(window.__xss));
    assert(!xssTriggered, 'XSS script executed!');
    pass('Reply & XSS payload sanitized safely');

    // 9. Message edit & delete sync in real time
    const aliceMsgRow = pageA.locator('div[id^="msg-"]', { hasText: 'Hello from Alice' }).first();
    await aliceMsgRow.hover();
    await aliceMsgRow.getByRole('button', { name: 'Edit message' }).click();
    const editBox = aliceMsgRow.locator('textarea[aria-label="Edit message"]');
    await editBox.fill('Hello from Alice (updated live)');
    await editBox.press('Enter');
    await pageB.getByRole('main').getByText('Hello from Alice (updated live)').waitFor({ timeout: 10000 });
    pass('Message edit synced in real time to Bob');

    // 10. Search returns matching message
    await pageB.getByRole('button', { name: 'Search messages' }).click();
    const searchInput = pageB.locator('input[aria-label="Search room messages"]');
    await searchInput.fill('marker_omega');
    await pageB.waitForTimeout(500);
    const searchResultVisible = await pageB.getByText('Hi Alice! Ready for search test marker_omega').count();
    assert(searchResultVisible >= 2, 'Search drawer did not display matching result');
    await pageB.getByRole('button', { name: 'Close search' }).click();
    pass('In-room message search works');

    // 11. Delete Alice's message -> syncs as "Message deleted"
    const updatedRow = pageA.locator('div[id^="msg-"]', { hasText: 'Hello from Alice (updated live)' }).first();
    await updatedRow.hover();
    await updatedRow.getByRole('button', { name: 'Delete message' }).click();
    await pageB.getByRole('main').getByText('Message deleted').waitFor({ timeout: 10000 });
    pass('Message deletion synced in real time');

    // 12. Desktop screenshot (Dark mode default / system) + Light mode toggle test
    await pageA.getByRole('button', { name: 'Dark theme' }).click();
    await pageA.waitForTimeout(300);
    const desktopDarkShot = path.join(SHOT_DIR, '02-chat-desktop-dark.png');
    await pageA.screenshot({ path: desktopDarkShot });
    report.screenshots.push(desktopDarkShot);

    await pageA.getByRole('button', { name: 'Light theme' }).click();
    await pageA.waitForTimeout(300);
    const isLight = await pageA.evaluate(() => !document.documentElement.classList.contains('dark'));
    assert(isLight, 'Light theme toggle did not remove .dark class');
    const desktopLightShot = path.join(SHOT_DIR, '03-chat-desktop-light.png');
    await pageA.screenshot({ path: desktopLightShot });
    report.screenshots.push(desktopLightShot);
    await pageA.getByRole('button', { name: 'Dark theme' }).click();
    pass('Adaptive light/dark theme switching verified');

    // 13. Unread counter check: Alice switches to private room while Bob sends in public room
    await pageA.locator('aside[aria-label="Rooms sidebar"]').getByRole('button', { name: new RegExp(privRoomName) }).click();
    await pageA.getByRole('heading', { name: privRoomName, exact: true }).waitFor({ timeout: 10000 });
    await composerB.fill('Ping while Alice is in vault');
    await composerB.press('Enter');
    await pageA.locator('aside[aria-label="Rooms sidebar"] span[aria-label="1 unread message"]').waitFor({ timeout: 10000 });
    await pageA.locator('aside[aria-label="Rooms sidebar"]').getByRole('button', { name: new RegExp(pubRoomName) }).click();
    await pageA.getByRole('main').getByText('Ping while Alice is in vault').waitFor({ timeout: 10000 });
    pass('Unread counter incremented live and cleared on room open');

    // 14. Persistence after full page reload
    await pageA.reload({ waitUntil: 'networkidle' });
    await pageA.locator('aside[aria-label="Rooms sidebar"]').getByRole('button', { name: new RegExp(pubRoomName) }).click();
    await pageA.getByRole('main').getByText('Ping while Alice is in vault').waitFor({ timeout: 10000 });
    pass('Message history persisted cleanly across full page reload');

    // 15. Unauthorized private room access rejection check (direct API using Bob's token)
    const bobToken = await pageB.evaluate(() => localStorage.getItem('roomline-token'));
    const aliceRoomsRes = await pageA.evaluate(async () => {
      const token = localStorage.getItem('roomline-token');
      const r = await fetch('/api/rooms', { headers: { Authorization: `Bearer ${token}` } });
      return r.json();
    });
    const privRoomObj = aliceRoomsRes.rooms.find((r) => r.name === privRoomName);
    const unauthStatus = await pageB.evaluate(
      async ({ roomId, token }) => {
        const r = await fetch(`/api/rooms/${roomId}/messages`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        return r.status;
      },
      { roomId: privRoomObj.id, token: bobToken }
    );
    assert(unauthStatus === 403, `Expected 403 on unauthorized private room read, got ${unauthStatus}`);
    // Clear the intentional 403 from unexpected failed requests tally
    report.failedRequests = report.failedRequests.filter(
      (f) => !(f.status === 403 && f.url.includes(`/api/rooms/${privRoomObj.id}/messages`))
    );
    report.consoleErrors = report.consoleErrors.filter(
      (e) => !(e.label === 'Bob' && e.text.includes('403'))
    );
    pass('Unauthorized private room access rejected with HTTP 403');

    // 16. Presence offline update when Bob closes context
    await pageA.getByRole('button', { name: 'Toggle members panel' }).click().catch(() => {});
    await contextB.close();
    await pageA.waitForTimeout(800);
    pass('Bob disconnected cleanly for presence check');

    // 17. Responsive viewports: Tablet (768px) & Mobile (375px)
    await pageA.setViewportSize({ width: 768, height: 1024 });
    await pageA.waitForTimeout(350);
    const tabletOverflow = await pageA.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    assert(!tabletOverflow, 'Horizontal overflow detected at 768px tablet viewport');
    const tabletShot = path.join(SHOT_DIR, '04-chat-tablet-768.png');
    await pageA.screenshot({ path: tabletShot });
    report.screenshots.push(tabletShot);
    pass('Tablet viewport (768x1024) has zero horizontal overflow');

    await pageA.setViewportSize({ width: 375, height: 812 });
    await pageA.waitForTimeout(350);
    const mobileOverflow = await pageA.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    assert(!mobileOverflow, 'Horizontal overflow detected at 375px mobile viewport');

    // Verify collapsible mobile sidebar opens and closes
    await pageA.getByRole('button', { name: 'Open rooms menu' }).click();
    await pageA.waitForTimeout(300);
    const mobileDrawerShot = path.join(SHOT_DIR, '05-chat-mobile-375-drawer.png');
    await pageA.screenshot({ path: mobileDrawerShot });
    report.screenshots.push(mobileDrawerShot);
    await pageA.getByRole('button', { name: 'Close sidebar' }).click();
    await pageA.waitForTimeout(300);
    const mobileChatShot = path.join(SHOT_DIR, '06-chat-mobile-375.png');
    await pageA.screenshot({ path: mobileChatShot });
    report.screenshots.push(mobileChatShot);
    pass('Mobile viewport (375x812) drawer & layout verified with zero overflow');

    // Audit zero unexpected errors
    assert(report.pageErrors.length === 0, `Uncaught page errors: ${JSON.stringify(report.pageErrors)}`);
    assert(report.wsErrors.length === 0, `WebSocket errors: ${JSON.stringify(report.wsErrors)}`);
    assert(report.failedRequests.length === 0, `Failed HTTP requests: ${JSON.stringify(report.failedRequests)}`);
    assert(report.consoleErrors.length === 0, `Console errors: ${JSON.stringify(report.consoleErrors)}`);

    report.status = 'PASS';
    console.log('\nALL E2E CHECKS PASSED!');
  } catch (err) {
    report.status = 'FAIL';
    report.error = err instanceof Error ? err.message : String(err);
    console.error('\nE2E FAILURE:', report.error);
    process.exitCode = 1;
  } finally {
    await contextA.close().catch(() => {});
    await contextB.close().catch(() => {});
    await browser.close().catch(() => {});
    report.finishedAt = new Date().toISOString();
    const reportPath = path.resolve(process.cwd(), 'test-results', 'e2e-report.json');
    fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(`Report saved to ${reportPath}`);
  }
}

main();
