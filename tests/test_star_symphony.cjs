// node tests/test_star_symphony.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dir = path.join(__dirname, '../custom-skins');
const store = require(path.join(dir, 'wallpaper-store.js'));
const id = 'star-symphony';
const skins = [];
const events = [];
const window = {dispatchEvent: event => events.push(event.type)};
const run = file => vm.runInNewContext(fs.readFileSync(path.join(dir, file), 'utf8'),
  {window, CustomEvent, AgpSkins: { register: skin => skins.push(skin) }});
run('chinese-skins.js');
run('wallpapers/inline-art-bundle.js');
const skin = skins.find(s => s.id === id);
assert.equal(skins.filter(s => s.id === id).length, 1);
assert.equal(store.sanitizeConfig({preset:id}).preset, id);
const art = path.join(dir,'wallpapers');
let balance = 0;
const g = {
  save() { balance++; }, restore() { balance--; },
  createLinearGradient() { return {addColorStop() {}}; }
};
for (const method of 'translate scale beginPath moveTo lineTo roundRect arc ellipse closePath quadraticCurveTo bezierCurveTo fill stroke'.split(' ')) {
  g[method] = (...args) => assert.ok(args.every(Number.isFinite), method);
}
for (const theme of ['light','dark']) {
  const key = id + ':' + theme;
  assert.ok(store.listAvailableAssets(art).includes(key));
  assert.equal(store.detectImageMime(fs.readFileSync(path.join(art,id+'-'+theme+'.webp'))),'image/webp');
  assert.equal(store.detectImageMime(Buffer.from(window.__AGP_WP_INLINE_ART__[key].split(',')[1],'base64')),'image/webp');
  const size = {ox:32,oy:110,cardW:720,cardH:100};
  const inst = skin.init({g,size,palette:skin.palettes[theme],intensity:0.7});
  inst.tick(0); inst.onFocus(); inst.onHover(160,140); inst.onCaret(95,145);
  inst.onInput(1,1); inst.tick(1/30);
  assert.equal(inst.count(),1);
  assert.equal(events.pop(),"agp-symphony-note");
  inst.onInput(0,-1); inst.onLeave(); inst.onSubmit();
  assert.equal(events.pop(),'agp-symphony-chord');
  inst.resize({...size,cardW:280,cardH:176});
  for (let i=0; i<90; i++) inst.tick(1/30);
  assert.equal(inst.count(),0);
  inst.onBlur(); inst.destroy();
  assert.equal(balance,0);
}
console.log('Star Symphony skin and asset checks passed');
