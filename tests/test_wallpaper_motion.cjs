// node tests/test_wallpaper_motion.cjs
// 直接执行壁纸的逐帧逻辑，跳过桌面插件挂载和实际绘图。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '../custom-skins/chinese-wallpaper.js'), 'utf8');
const functions = ['wpScale','computeCoverUv','imgToScreen','makeRand','readingAlpha','fxEdgeMask',
  'drawDragonfly','buildFxState','addRipple','touchPond','renderFxFrame'];
const load = new Function('artActiveSource', 'readingBox', 'lastSideW', 'ensureSpriteSheet', 'ensureFxMistSprite',
  'drawGlowDot', 'drawBendingKoi', 'koiLeafOverlay', 'glArtDims', 'glRippleBuf',
  src.slice(src.indexOf("  var ART_PRESET_SET"),src.indexOf("  function prefersReducedMotion")) +
  functions.map(name => src.match(new RegExp('  function ' + name + '\\([\\s\\S]*?\\n  }'))[0]).join('\n') +
  '\nreturn {buildFxState, renderFxFrame, readingAlpha, touchPond}');
const noop = () => {};
const g = {};
for (const method of 'clearRect save restore drawImage rotate scale translate beginPath arc ellipse stroke fill moveTo lineTo quadraticCurveTo bezierCurveTo closePath'.split(' ')) g[method] = noop;
const box = {left: 452, right: 1220, top: 722, bottom: 810};
const buf = new Float32Array(16);
const {buildFxState,renderFxFrame,readingAlpha,touchPond} = load('inline',box,320,()=>true,()=>true,noop,noop,null,[1600,900],buf);
assert.equal(readingAlpha(800,765,1362,834),0.025);
assert.equal(readingAlpha(1120,400,1362,834),0.1);
assert.equal(readingAlpha(1350,400,1362,834),1);
assert.equal(readingAlpha(100,400,1362,834),0.38);

for (const [w,h] of [[1362,834],[1280,800],[1920,1080],[1024,768]]) {
  for (const dark of [false,true]) {
    for (const preset of ['rain-ripple','peach-blossom','ink-wash','ink-koi','bamboo-wind',
      'plum-snow','celadon-tea','orchid-pavilion','autumn-egret','pine-moon','suzhou-garden',
      'wisteria-courtyard','ginkgo-bell','persimmon-eaves','cloud-terrace','osmanthus-moon']) {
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

// 宽屏和竖屏按同一比例缩放，不能拉伸 WebGL 背景导致前景精灵错位。
{
  const resize = new Function('glCanvasEl','window','state','glStateDirty',
    src.match(/  function syncGlCanvasSize\([\s\S]*?\n  }/)[0] +
    '\nsyncGlCanvasSize(window.innerWidth,window.innerHeight);');
  for (const [width,height] of [[1440,900],[2200,840],[1100,1600],[3840,2160]]) {
    for(const gentle of [false,true]) {
      const canvas={};
      resize(canvas,{innerWidth:width,innerHeight:height,devicePixelRatio:2},{gentle},false);
      assert.ok(Math.abs(canvas.width/canvas.height/(width/height)-1)<0.002);
      assert.ok(canvas.width*canvas.height <= (gentle ? 1600*900 : 3840*2160)*1.002);
      if (width===3840&&!gentle) assert.deepEqual([canvas.width,canvas.height],[3840,2160]);
    }
  }
}

// 回首、两次理羽和还原各帧，纹理修改必须局限于头颈区。静止时不能继续上传纹理。
{
  const code=src.slice(src.indexOf('  function egretPose('),src.indexOf('  function drawGlFrame('));
  const build=new Function('document','glArtImgObj','glTexArt','glDarkMode',code+'\nreturn {egretPose,updateEgret}');
  for (const width of [2560,3840]) for (const dark of [0,1]) {
    let depth=0, uploads=0;
    const ctx={...g,save(){depth++},restore(){depth--},clip:noop,setTransform:noop,
      createLinearGradient(){return {addColorStop:noop}}};
    const doc={createElement(){return ctx.canvas={getContext:()=>ctx}}};
    const gl={activeTexture:noop,bindTexture:noop,texSubImage2D(a,b,x,y,d,e,tile) {
      uploads++;
      for(const n of [x,y,tile.width,tile.height]) assert.ok(Number.isInteger(n));
      assert.ok(x>=width*0.72 && x+tile.width<width*0.90);
      assert.ok(y>=width*0.25 && y+tile.height<width*0.38);
    }};
    const {egretPose,updateEgret}=build(doc,{naturalWidth:width},0,dark);
    let closed=false, strokes=0;
    for(let i=0;i<18*30;i++) {
      const t=i/30, pose=egretPose(t);
      updateEgret(gl,t);
      assert.equal(depth,0);
      if (!pose) continue;
      if(pose.blink>0.6&&!closed) {
        strokes++;
        const tx=pose.x+pose.dx, ty=pose.y+pose.dy;
        assert.ok(tx>600&&tx<690&&ty>355&&ty<425);
      }
      closed=pose.blink>0.6;
    }
    assert.equal(strokes,2);
    assert.ok(uploads>190&&uploads<205);
    assert.equal(egretPose(11),null);
    assert.deepEqual(egretPose(4.5),egretPose(22.5));
  }
}

// 云壑晨岚使用图集下排三帧白鹤，不能裁到上排春燕或相邻帧。
{
  const frames = new Set();
  const st = buildFxState('cloud-terrace',1440,900,false);
  const ctx = {...g,drawImage(...args) {
    if(args.length!==9) return;
    const [,x,y,w,h,,,dw,dh]=args;
    assert.equal(y,128);
    assert.equal(w,192);
    assert.equal(h,128);
    assert.ok(Math.abs(dw/dh-1.5)<1e-6);
    frames.add(x);
  }};
  for (let i=1;i<=1200;i++) renderFxFrame(ctx,st,1/30,i/30);
  assert.deepEqual([...frames].sort((a,b)=>a-b),[0,192,384]);
}

// 鼠标只对开放水面生效，连续移动节流，输入框区域不激起水波。
{
  const koi = buildFxState('ink-koi',1362,834,false);
  renderFxFrame(g,koi,1/30,0);
  koi.rings.length = 0;
  touchPond(koi,110,590,0);
  touchPond(koi,790,770,10);
  assert.equal(koi.rings.length,0);
  const fish = koi.fish[0];
  touchPond(koi,fish.x + 36,fish.y,100);
  assert.equal(koi.touch.fish,fish);
  touchPond(koi,fish.x + 48,fish.y,200);
  assert.equal(koi.rings.length,1);
  for (let i=1;i<=45;i++) renderFxFrame(g,koi,1/30,i/30);
  assert.ok(fish.shiftX>0 && Number.isFinite(fish.heading));
  for (let i=46;i<=180;i++) renderFxFrame(g,koi,1/30,i/30);
  assert.ok(Math.abs(fish.shiftX)<0.01 && Math.abs(fish.shiftY)<0.01);
}

// 落到石阶的银杏叶短暂停留，下一轮重新从树冠出发。
{
  const st = buildFxState('ginkgo-bell',1280,800,false);
  const leaf = st.items.find(o=>o.kind==='ginkgo');
  leaf.y = leaf.floorY;
  const x = leaf.x;
  for (let i=1;i<=45;i++) renderFxFrame(g,st,1/30,i/30);
  assert.equal(leaf.x,x);
  assert.equal(leaf.y,leaf.floorY);
  for (let i=46;i<=92;i++) renderFxFrame(g,st,1/30,i/30);
  assert.ok(leaf.y<st.h/2 && leaf.settled===0);
}

// 枫叶和柿叶分占图集的两行，各自使用三个不同的切片。
for (const [preset,row] of [['autumn-egret',0],['persimmon-eaves',72]]) {
  const seen = new Set();
  const ctx = {...g, drawImage(sheet,x,y,w,h,...rest) {
    if (rest.length!==4) return;
    assert.deepEqual([y,w,h],[row,72,72]);
    seen.add(x);
  }};
  renderFxFrame(ctx,buildFxState(preset,1600,900,false),1/30,1/30);
  assert.deepEqual([...seen].sort((a,b)=>a-b),[0,72,144]);
}

// 桨尖、檐滴、梅枝与溪水各自独立计时，落点不随波纹继续移动。
{
  const rain=buildFxState('rain-ripple',1600,900,true);
  const plum=buildFxState('plum-snow',1600,900,false);
  let strokes=0, drips=0, snow=0, eaves=0;
  for (let i=1;i<=30*18;i++) {
    const t=i/30;
    renderFxFrame(g,rain,1/30,t);
    if(rain.rings.some(r=>r.age<=1/30&&r.duration===2.3&&Math.abs(r.x/1600-0.921)<0.001)) {
      strokes++;
      assert.ok([buf[0],buf[4]].some(x=>Math.abs(x-0.921)<0.001));
    }
    renderFxFrame(g,plum,1/30,t);
    if(rain.eaves.some(d=>d.wait<=0)) eaves++;
    if(plum.snowShed.wait<0) snow++;
    if(plum.rings.some(r=>r.age<=1/30&&r.x/1600>0.26&&r.x/1600<0.332&&r.y===900*0.885)) drips++;
  }
  assert.equal(strokes,3);
  assert.ok(eaves>70&&snow>50&&drips>3);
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
  'plum-snow','celadon-tea','orchid-pavilion','autumn-egret','pine-moon','suzhou-garden',
  'wisteria-courtyard','ginkgo-bell','persimmon-eaves','cloud-terrace','osmanthus-moon']) {
  const st = fallback.buildFxState(preset,1280,800,false);
  for (let i=1;i<=300;i++) fallback.renderFxFrame(g,st,1/30,i/30);
}
console.log('Wallpaper motion checks passed');
