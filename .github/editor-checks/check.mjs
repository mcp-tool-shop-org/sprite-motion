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

// Ordinary asset punctuation must survive import, selection and autosave.
const assetName = `Scout's "Pike" & Guard <Large>`;
const boneName = `Palm<Left>&"A"'s`;
const roleName = `Glove <Left> & "Grip"`;
const characterId = 'person-' + assetName;
const libraryId = 'item-' + assetName;
const weaponId = 'slot-' + assetName;
const jsonFile = data => ({
  name: 'punctuation.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)),
});

async function check2dAssets(page) {
  const skeleton = {
    name: assetName, facing: 'Front & <Left>', bbox: { x: [-1,1], z: [0,2] },
    bones: [{ name: boneName, head: [0,0,1], tail: [0,0,1.5], deform: true }],
  };
  await page.locator('#fileSkel').setInputFiles(jsonFile(skeleton));
  await page.waitForFunction(label => document.querySelector('#svg [data-bone]')?.dataset.bone === label, boneName);
  assert.equal(await page.locator('.charcard.active .nm').textContent(), assetName);
  await page.locator('#pickBone').selectOption({ value: boneName });
  assert.equal(await page.locator('#pickBone').inputValue(), boneName);
  const src = await page.evaluate(() => document.createElement('canvas').toDataURL());
  await page.locator('#fileProject').setInputFiles(jsonFile({
    format: 'sprite-motion.project', version: 3, activeChar: characterId,
    library: [{ id: libraryId, name: assetName, src, aspect: 1 }],
    characters: [{ id: characterId, name: assetName, skeleton,
      weapons: [{ id: weaponId, libId: libraryId, bone: boneName, rotationDeg: 12.5,
        offset: [0.25,0], scale: 0.8, depthY: 0.01 }] }],
  }));
  async function checkSelection() {
    const button = page.locator('[data-selw]');
    await button.waitFor();
    for (const [key,id] of [
      ['cid', characterId], ['delchar', characterId], ['nm', characterId],
      ['lib', libraryId], ['dellib', libraryId], ['selw', weaponId], ['wid', weaponId], ['bone', boneName],
    ]) {
      assert.equal(await page.locator('[data-' + key + ']').getAttribute('data-' + key), id, key);
    }
    await button.click();
    assert.equal(await page.locator('.insp-title .chip').textContent(), boneName);
    assert.equal(await page.locator('.insp-title .chip > *').count(), 0);
    assert.equal(await page.locator('#wp-bone').inputValue(), boneName);
    assert.equal(await page.locator('#wp-rotn').inputValue(), '12.5');
    assert.equal(await page.locator('#svg [data-rot]').getAttribute('data-rot'), weaponId);
    assert.equal(await page.locator('#svg [data-scl]').getAttribute('data-scl'), weaponId);
  }
  await checkSelection();
  await page.waitForFunction(id => JSON.parse(localStorage.getItem('spritemotion.session.v2'))?.activeChar === id, characterId);
  await page.reload();
  await page.locator('#rsRestore').click();
  await checkSelection();
}

async function check3dAssets(page) {
  // Minimal embedded glTF with a named joint. No external files or textures.
  const rig = {
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ name: 'Root', children: [1] }, { name: boneName, translation: [0,1,0] }],
    skins: [{ joints: [0,1] }],
  };
  const glb = Buffer.from(JSON.stringify(rig)).toString('base64');
  await page.locator('#fileProj').setInputFiles(jsonFile({
    format: 'sprite-motion.project3d', version: 4, activeCharId: characterId,
    library: [{ id: libraryId, name: assetName, isBox: true }],
    characters: [{ id: characterId, name: assetName, glb, selectedBone: boneName,
      roleMap: { [roleName]: boneName }, roleConfirmed: true }],
  }));
  await page.waitForFunction(name => window.__sm.activeChar()?.name === name, assetName);
  assert.equal(await page.locator('.pickChar').textContent(), assetName);
  assert.equal(await page.locator('#vp-readout .am').first().textContent(), boneName);
  assert.equal(await page.locator('#vp-readout .hl').first().textContent(), '[' + roleName + ']');
  assert.equal(await page.locator('#vp-readout span > *').count(), 0);
  assert.equal(await page.locator('#libList .nm').textContent(), assetName);
  await page.locator('#libList [data-place]').click();
  assert.equal(await page.locator('#wBone').textContent(), boneName);
  assert.equal(await page.locator('#inspector .kv .v').first().textContent(), assetName);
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
    if (name.endsWith('-3d')) {
      page.on('console', message => {
        if (['warning', 'error'].includes(message.type())) console.log(message.text().slice(0, 300));
      });
      await page.waitForFunction(() => window.__sm?.activeChar());
      // A valid, padded glTF file whose base64 form exceeds localStorage limits.
      const triangle = Buffer.from(new Float32Array([0,0,0, 1,0,0, 0,1,0]).buffer);
      const buffer = Buffer.from(JSON.stringify({
        asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
        meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
        accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0,0,0], max: [1,1,0] }],
        bufferViews: [{ buffer: 0, byteLength: triangle.length }],
        buffers: [{ byteLength: triangle.length, uri: 'data:application/octet-stream;base64,' + triangle.toString('base64') }],
      }).padEnd(4 * 1024 * 1024, ' '));
      await page.evaluate(() => {
        window.largeEncodes = 0;
        const encode = window.btoa;
        window.btoa = text => {
          if (text.length > 1024 * 1024) window.largeEncodes++;
          return encode(text);
        };
      });
      await page.locator('#fileWeapon').setInputFiles({ name: 'triangle.gltf', mimeType: 'model/gltf+json', buffer });
      const storedSize = await page.evaluate(async () => {
        const db = await new Promise((resolve, reject) => {
          const open = indexedDB.open('sprite-motion-3d');
          open.onsuccess = () => resolve(open.result);
          open.onerror = () => reject(open.error);
        });
        try {
          const deadline = performance.now() + 15000;
          do {
            const draft = await new Promise((resolve, reject) => {
              const get = db.transaction('drafts').objectStore('drafts').get('current');
              get.onsuccess = () => resolve(get.result);
              get.onerror = () => reject(get.error);
            });
            const model = draft?.library.find(asset => asset.name === 'triangle');
            if (model?.glb instanceof Blob) return model.glb.size;
            await new Promise(done => setTimeout(done, 150));
          } while (performance.now() < deadline);
          throw new Error('No committed triangle blob. ' + document.querySelector('#toast').textContent);
        } finally { db.close(); }
      });
      assert.equal(storedSize, buffer.length);
      console.log('Committed binary bytes', storedSize);
      assert.equal(await page.evaluate(() => window.largeEncodes), 0);
      await page.reload();
      await page.waitForFunction(() => window.__sm);
      console.log('Restored assets', await page.evaluate(() => window.__sm.LIB.map(asset => asset.name)));
      assert.deepEqual(errors, []);
      await page.waitForFunction(() => window.__sm.LIB.some(asset => asset.name === 'triangle'));
      const download = page.waitForEvent('download');
      await page.locator('#btnSave').click();
      const exported = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
      const model = exported.library.find(asset => asset.name === 'triangle');
      assert.ok(Buffer.from(model.glb, 'base64').equals(buffer));
      console.log('Binary draft restored and portable project export matched the original bytes');
    }
    if (name.endsWith('-3d')) await check3dAssets(page);
    else await check2dAssets(page);
    console.log(name + ' preserved asset punctuation and selection');
    assert.deepEqual(errors, []);
    console.log(name + ' passed accessible name and contrast checks');
    await page.close();
  }
} finally {
  await browser.close();
}
