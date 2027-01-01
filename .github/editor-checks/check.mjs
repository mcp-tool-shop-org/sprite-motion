import { chromium } from 'playwright-core';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const three = resolve('node_modules/three');
const browser = await chromium.launch({
  channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

async function checkControls(page, label) {
  const missing = await page.locator('input, select, textarea, img').evaluateAll(nodes => nodes
    .filter(el => el.tagName === 'IMG' ? !el.hasAttribute('alt') :
      !(el.getAttribute('aria-label')?.trim() || el.labels?.[0]?.textContent.trim()))
    .map(el => el.id || el.className || el.tagName));
  assert.deepEqual(missing, [], label + ' unnamed controls: ' + missing);
  const violations = await page.evaluate(async () => {
    const result = await window.axe.run(document, {
      runOnly: ['color-contrast', 'label', 'image-alt', 'select-name'],
    });
    return result.violations.flatMap(rule => rule.nodes.map(n => [n.target, n.failureSummary]));
  });
  assert.deepEqual(violations, [], label + ' ' + JSON.stringify(violations.slice(0, 10)));
}

try {
  for (const name of ['sprite-motion', 'sprite-motion.slim', 'sprite-motion-3d']) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const html = readFileSync('../../app/' + name + '.html', 'utf8');
    // Check the templates too, including inspector states with no bundled model.
    for (const [tag] of html.matchAll(/<(?:input|textarea|select)\b[^>]*>/g)) {
      if (tag.includes("id=\"'+id+'\"") && html.includes("<label for=\"'+id+'\"")) continue;
      assert.match(tag, /aria-label="[^"]+"/);
    }
    const url = 'https://editor.test/' + name + '.html';
    await page.route('**/*', route => {
      const requested = route.request().url();
      if (requested === url) return route.fulfill({ contentType: 'text/html', body: html });
      const prefix = 'https://cdn.jsdelivr.net/npm/three@0.160.0/';
      if (!requested.startsWith(prefix)) return route.abort();
      const path = resolve(three, requested.slice(prefix.length));
      if (!path.startsWith(three + sep) || !path.endsWith('.js')) return route.abort();
      return route.fulfill({ path, contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    await page.goto(url);
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    await checkControls(page, name);
    if (!name.endsWith('-3d')) {
      await page.locator('#btnSample').click();
      // Both asynchronous image callbacks redraw the inspector.
      await page.locator('.charcard.active .thumb img').waitFor();
      await page.locator('[data-lib]').first().waitFor();
      const frame = await page.evaluate(() => {
        const svg = document.querySelector('#svg');
        const stage = document.querySelector('#stage');
        const sprite = svg.querySelector('[data-layer="sprite"] image');
        const weapon = svg.querySelector('[data-wid]');
        const matrix = svg.getScreenCTM.bind(svg);
        const bounds = stage.getBoundingClientRect.bind(stage);
        let reads = 0;
        svg.getScreenCTM = () => { reads++; return matrix(); };
        stage.getBoundingClientRect = () => { reads++; return bounds(); };
        try {
          const oldView = svg.getAttribute('viewBox');
          svg.dispatchEvent(new WheelEvent('wheel', { deltaY: 40, clientX: 650, clientY: 360 }));
          const result = {
            moved: svg.getAttribute('viewBox') !== oldView,
            spriteRetained: sprite?.isConnected && !!sprite.getAttribute('href'),
            reads,
          };
          const joint = svg.querySelector('[data-bone]');
          weapon?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
          result.weaponSelected = !!document.querySelector('#wp-bone');
          result.jointRetained = joint?.isConnected;
          return result;
        } finally {
          delete svg.getScreenCTM;
          delete stage.getBoundingClientRect;
        }
      });
      assert.ok(frame.moved && frame.spriteRetained && frame.weaponSelected && frame.jointRetained, JSON.stringify(frame));
      assert.ok(frame.reads > 0 && frame.reads <= 5, JSON.stringify(frame));
      console.log(name, 'zoom geometry reads', frame.reads);
      await page.locator('[data-bone]').first().dispatchEvent('pointerdown', { clientX: 600, clientY: 400 });
      await page.mouse.up();
      for (const endpoint of ['head', 'tail']) {
        for (const axis of 'XYZ') {
          const field = page.getByRole('textbox', { name: 'Bone ' + endpoint + ' ' + axis, exact: true });
          assert.equal(await field.count(), 1);
        }
      }
      await checkControls(page, name + ' bone inspector');
      const pick=page.locator('#pickBone');
      await pick.focus();
      await page.keyboard.press('End');
      assert.equal(await page.locator('#bn-hx').count(), 1);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'pickBone');
      const canvas=page.locator('#svg');
      const snap=page.locator('[data-tg="snap"]');
      const before=await snap.getAttribute('class');
      await page.locator('#btnSample').focus();
      await page.keyboard.press('s');
      assert.equal(await snap.getAttribute('class'), before);
      await canvas.focus();
      await page.keyboard.press('s');
      assert.notEqual(await snap.getAttribute('class'), before);
      const box=await canvas.getAttribute('viewBox');
      await page.keyboard.press('ArrowRight');
      assert.notEqual(await canvas.getAttribute('viewBox'), box);
      await page.locator('#btnAddSampleChar').click();
      await page.locator('.charcard .thumb img').nth(1).waitFor();
      const first=page.locator('.charcard button.thumb').first();
      await first.press('Enter');
      assert.equal(await first.getAttribute('aria-pressed'), 'true');
      assert.ok(await first.evaluate(el => document.activeElement === el));
    } else {
      await page.locator('#btnDemo').click();
      const bone=page.locator('button.brow').first();
      await bone.press('Enter');
      assert.equal(await bone.getAttribute('aria-pressed'), 'true');
      assert.ok(await bone.evaluate(el => document.activeElement === el));
      const view=page.locator('canvas[aria-label^="3D viewport"]');
      const badge=page.locator('#viewSeg button.on');
      const before=await badge.textContent();
      await page.locator('#btnDemo').press('v');
      assert.equal(await badge.textContent(), before);
      await view.press('v');
      assert.notEqual(await badge.textContent(), before);
      await view.press('ArrowUp');
      await checkControls(page, name + ' demo inspector');
    }
    assert.deepEqual(errors, []);
    console.log(name + ' passed accessible name and contrast checks');
    await page.close();
  }
} finally {
  await browser.close();
}
