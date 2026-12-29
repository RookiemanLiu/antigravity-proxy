// node tests/test_wallpaper_motion.cjs
// 直接执行壁纸的逐帧逻辑，跳过桌面插件挂载和实际绘图。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../custom-skins/chinese-wallpaper.js'), 'utf8');
const functions = ['wpScale','computeCoverUv','imgToScreen','makeRand','readingAlpha','fxEdgeMask',
  'drawDragonfly','buildFxState','addRipple','renderFxFrame'];
const load = new Function('artActiveSource', 'readingBox', 'lastSideW', 'ensureSpriteSheet', 'ensureFxMistSprite',
  'drawGlowDot', 'drawBendingKoi', 'koiLeafOverlay', 'glArtDims', 'glRippleBuf',
  src.slice(src.indexOf("  var ART_PRESET_SET"),src.indexOf("  function prefersReducedMotion")) +
  functions.map(name => src.match(new RegExp('  function ' + name + '\\([\\s\\S]*?\\n  }'))[0]).join('\n') +
  '\nreturn {buildFxState, renderFxFrame, readingAlpha}');
const noop = () => {};
const g = {};
for (const method of 'clearRect save restore drawImage rotate scale translate beginPath arc ellipse stroke fill moveTo lineTo quadraticCurveTo bezierCurveTo closePath'.split(' ')) g[method] = noop;
const box = {left: 452, right: 1220, top: 722, bottom: 810};
const buf = new Float32Array(16);
const {buildFxState,renderFxFrame,readingAlpha} = load('inline',box,320,()=>true,()=>true,noop,noop,null,[1600,900],buf);
assert.equal(readingAlpha(800,765,1362,834),0.025);
assert.equal(readingAlpha(1120,400,1362,834),0.1);
assert.equal(readingAlpha(1350,400,1362,834),1);
assert.equal(readingAlpha(100,400,1362,834),0.38);

for (const [w,h] of [[1362,834],[1280,800],[1920,1080],[1024,768]]) {
  for (const dark of [false,true]) {
    for (const preset of ['rain-ripple','peach-blossom','ink-wash','ink-koi','bamboo-wind',
      'plum-snow','celadon-tea','orchid-pavilion','autumn-egret','pine-moon','suzhou-garden']) {
      const st = buildFxState(preset,w,h,dark);
      const pts = st.items.filter(a => a.kind === 'rain' || a.kind === 'petal');
      const quarters = [0,0,0,0];
      let closest = Infinity, events = 0;
      for (let i=1;i<=180*30;i++) {
        const first = st.rings?.[0];
        const x = first?.x, y = first?.y;
        renderFxFrame(g,st,1/30,i/30);
        if (first) {
          assert.equal(first.x,x);
          assert.equal(first.y,y);
        }
        if (st.rings?.length) {
          const maxRings = preset === 'rain-ripple' ? 28 : 8;
          assert.ok(st.rings.length <= maxRings && buf.every(Number.isFinite));
          if (st.rings.at(-1).age <= 1/30) events++;
        }
        if (st.fish) {
          for (const [k,f] of st.fish.entries()) {
            for (let j=0;j<k;j++) closest = Math.min(closest,Math.hypot(f.x-st.fish[j].x,f.y-st.fish[j].y));
          }
        }
        if (i>120*30 && i%30===0) {
          for (const a of pts) if (a.x>=0 && a.x<w && a.y>=0 && a.y<h) quarters[Math.floor(a.x/w*4)]++;
        }
      }
      if (pts.length) {
        const count = pts.filter(a => a.x<w/4).length;
        console.log(w,preset,dark?'dark':'light','last minute',quarters.join('/'),'left at 180s',count,'rings',events);
        assert.ok(quarters[0]>0 && quarters[3]>0);
      }
      if (st.fish) {
        console.log('minimum fish separation',closest.toFixed(1));
        assert.ok(closest > 25*st.sc);
      }
      if (st.rings) assert.ok(events > 0);
    }
  }
}

// 头像与琴弦在不同裁切比例下都应留在窗口中，键入与发送光效都应自行结束。
for (const [w,h] of [[1362,834],[1024,768],[800,1000],[1920,1080],[2560,1080]]) {
  for (const dark of [false,true]) {
    const st = buildFxState('star-symphony',w,h,dark);
    const {ox,oy,sx,sy} = st.cover;
    assert.ok(ox < 0.746 && ox + sx > 0.94 && oy < 0.19 && oy + sy > 0.62);
    st.pulse = 1;
    st.chord = 0;
    for (let i=0;i<180;i++) renderFxFrame(g,st,1/30,i/30);
    assert.equal(st.pulse,0);
    assert.equal(st.chord,1);
  }
}

const fallback = load('vector',null,-1,()=>null,()=>null,noop,noop,null,[1600,900],buf);
for (const preset of ['rain-ripple','peach-blossom','ink-wash','ink-koi','bamboo-wind',
  'plum-snow','celadon-tea','orchid-pavilion','autumn-egret','pine-moon','suzhou-garden']) {
  const st = fallback.buildFxState(preset,1280,800,false);
  for (let i=1;i<=300;i++) fallback.renderFxFrame(g,st,1/30,i/30);
}
console.log('Wallpaper motion checks passed');
