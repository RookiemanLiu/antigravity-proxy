// node tests/test_chinese_wallpaper.cjs
// 使用实际预览包、桌面资源清单及输入框皮肤，覆盖中式十六景共用约定。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dir = path.join(__dirname, '../custom-skins');
const art = path.join(dir, 'wallpapers');
const store = require(path.join(dir, 'wallpaper-store.js'));
const read = name => fs.readFileSync(path.join(dir,name),'utf8');
const source = read('chinese-wallpaper.js');
const installed = read('apply-skins.ps1');
const allowed = new RegExp(installed.match(/const WP_ALLOWED_RE = \/(.+)\/;/)[1]);
const assets = new Set(store.listAvailableAssets(art));
const scenes = [...source.matchAll(/\{ id: "([^"]+)", group: "chinese"/g)].map(m => m[1]);
assert.equal(new Set(scenes).size,16);
const skins = [];
const window = {Image: class { naturalWidth = 100; }};
const context = vm.createContext({window,AgpSkins:{register:s=>skins.push(s)}});
vm.runInContext(read('chinese-skins.js'),context);
vm.runInContext(read('wallpapers/inline-art-bundle.js'),context);
const match = skins.find(s=>s.id==='wallpaper-match');
assert.ok(match);
const thumbs = window.__AGP_WP_INLINE_ART__;
const image = data => Buffer.from(data.split(',')[1],'base64');
const declarations = source.slice(source.indexOf('  var THEME_PRESETS'),source.indexOf('  function prefersReducedMotion'));
const fn = name => source.match(new RegExp('  function '+name+'\\([\\s\\S]*?\\n  }'))[0];
const calls = [];
const api = {window, state:{enabled:true,preset:'ginkgo-bell',gentle:true,animated:true,opacity:0.9,blur:0,mode:'blend',fit:'cover'},
  document:{cookie:''}, CK_WP:'test', previewPreset:'',artBlobUrls:{},artBridgeMiss:{},bridgeAssets:null,artGen:0,
  requestBridgeArt:(id,dark)=>calls.push([id,dark]),prefersReducedMotion:()=>false,currentSkinId:()=> 'bamboo-wind'};
vm.runInNewContext(declarations+['clamp','ckWrite','ckRead','effectivePreset','wantsUhdArt','resolveChineseArt','saveConfig','hydrateFromBridge'].map(fn).join('\n'),api);
api.ckWrite();
const saved = api.document.cookie;
assert.equal(api.ckRead().gentle,true);
api.document.cookie='test=1|ink-wash|0.42|0|blend|cover|1';
assert.equal(api.ckRead().gentle,false);
assert.equal(store.sanitizeConfig({gentle:true}).gentle,true);
assert.equal(store.sanitizeConfig({blur:5},{gentle:true}).gentle,true);
assert.equal(store.sanitizeConfig({gentle:'yes'}).gentle,false);
api.document.cookie=saved;
let depth = 0, draws = 0;
const g = {save(){depth++},restore(){depth--},createLinearGradient(){return {addColorStop(){}}}};
for(const method of 'stroke fill scale translate rotate beginPath moveTo lineTo ellipse arc roundRect quadraticCurveTo bezierCurveTo drawImage'.split(' ')){
  g[method]=(...args)=>{
    if (method==='drawImage') args.shift();
    assert.ok(args.every(Number.isFinite),method);
    draws++;
  };
}
let scene;
window.__AGP_WALLPAPER__={getMatchedScene:()=>scene};
const input=match.init({g,size:{ox:32,oy:110,cardW:650,cardH:98},theme:'light',intensity:0.7});
for(const id of scenes) {
  scene=id;
  assert.equal(store.sanitizeConfig({preset:id}).preset,id);
  assert.ok(assets.has(id+':mask'));
  assert.notEqual(thumbs[id+':light'],thumbs[id+':dark']);
  for(const theme of ['light','dark']){
    const key=id+':'+theme;
    assert.ok(allowed.test('/v1/wallpaper/asset?id='+id+'&theme='+theme), key);
    assert.ok(assets.has(key),key);
    assert.ok(thumbs[key].startsWith('data:image/avif;base64,'),key);
    const frame = image(thumbs[key]);
    assert.equal(frame.toString('ascii',4,12),'ftypavif');
    const ispe = frame.indexOf('ispe');
    assert.ok(ispe>0,key);
    const w = frame.readUInt32BE(ispe+8), h = frame.readUInt32BE(ispe+12);
    assert.equal(w*9,h*16,key);
    assert.ok(w >= (id==='persimmon-eaves' ? 1440 : theme==='dark' ? 1024 : 1216),key);
    for (const [suffix, width, height] of [['',2560,1440],['-4k',3840,2160]]) {
      const variant = theme+suffix;
      assert.ok(assets.has(id+':'+variant));
      assert.ok(allowed.test('/v1/wallpaper/asset?id='+id+'&theme='+variant));
      const buf = fs.readFileSync(path.join(art,id+'-'+variant+'.webp'));
      assert.equal(store.detectImageMime(buf),'image/webp');
      assert.equal(buf.toString('ascii',12,16),'VP8 ');
      assert.deepEqual([buf.readUInt16LE(26),buf.readUInt16LE(28)],[width,height],id+' '+variant);
      assert.ok(buf.length < 12*1024*1024);
    }
    api.previewPreset=id;
    const preview=api.resolveChineseArt(api.effectivePreset(),theme==='dark');
    assert.equal(preview.url,thumbs[key]);
    assert.equal(preview.synthDark,false);
    assert.equal(api.state.preset,'ginkgo-bell');
    assert.equal(api.document.cookie,saved);
    input.onTheme({},theme);
    input.onIntensity(0.6);
    input.resize({ox:32,oy:110,cardW:theme==='dark'?270:650,cardH:102});
    input.onInput(); input.onSubmit();
    const before=draws;
    input.tick(0,0);
    input.tick(1/30,2);
    assert.ok(draws>before,id);
    assert.equal(depth,0);
  }
}
assert.deepEqual(calls,[]);
for(const invalid of ['ink-koi&theme=mask-4k','star-symphony&theme=light-4k','sprites&theme=koi-4k']){
  assert.ok(!allowed.test('/v1/wallpaper/asset?id='+invalid));
}
assert.equal(store.detectImageMime(image(window.__AGP_WP_INLINE_SPRITES__.ginkgo)),'image/webp');
assert.ok(allowed.test('/v1/wallpaper/asset?id=sprites&theme=ginkgo'));
assert.ok(assets.has('sprites:autumn'));
assert.ok(allowed.test('/v1/wallpaper/asset?id=sprites&theme=autumn'));
assert.deepEqual(image(window.__AGP_WP_INLINE_SPRITES__.autumn),fs.readFileSync(path.join(art,'sprites-autumn.webp')));
api.previewPreset='';
assert.equal(api.resolveChineseArt('ginkgo-bell',true).source,'inline');
assert.deepEqual(calls,[['ginkgo-bell',true]]);
api.artBlobUrls['ginkgo-bell:light']='blob:day';
assert.equal(api.resolveChineseArt('ginkgo-bell',true).source,'inline');
api.artBridgeMiss['ginkgo-bell:dark']=Date.now();
assert.equal(api.resolveChineseArt('ginkgo-bell',true).url,thumbs['ginkgo-bell:dark']);
api.bridgeAssets=['ginkgo-bell:light'];
const oldBridge=api.resolveChineseArt('ginkgo-bell',true);
assert.equal(oldBridge.url,'blob:day');
assert.equal(oldBridge.paperNight,true);
api.previewPreset='ginkgo-bell';
assert.equal(api.resolveChineseArt('ginkgo-bell',true).source,'inline');
api.previewPreset='';
api.artBlobUrls['ginkgo-bell:dark']='blob:bell';
assert.equal(api.resolveChineseArt('ginkgo-bell',true).url,'blob:bell');
delete thumbs['celadon-tea:dark'];
assert.equal(api.resolveChineseArt('celadon-tea',true).paperNight,true);
assert.equal(api.effectivePreset(),'ginkgo-bell');
api.state.preset='follow';
assert.equal(api.effectivePreset(),'bamboo-wind');
// 刷新时，较旧的桌面配置不能覆盖刚点选但尚未完成落盘的场景。
async function verifyReload() {
  const writes = [];
  const disk = {config:{preset:'celadon-tea',enabled:true,animated:false},updatedAt:1};
  Object.assign(api, {destroyed:false,userTouched:false,bridgeAssets:null,renderWallpaper(){},refreshOpenMenu(){},
    bridgeCall(path,opts) {
      assert.equal(path,'/v1/wallpaper');
      if(opts.method==='POST') writes.push(opts);
      return Promise.resolve({ok:true,json:disk});
    }
  });
  api.state.preset='ink-koi';
  api.saveConfig();
  assert.equal(writes.length,1);
  assert.equal(writes[0].keepalive,true);
  assert.equal(writes[0].body.config.preset,'ink-koi');
  assert.ok(api.ckRead().changedAt>disk.updatedAt);
  await api.hydrateFromBridge();
  assert.equal(api.state.preset,'ink-koi');
  assert.equal(writes.length,2);
  disk.updatedAt=api.ckRead().changedAt+1;
  await api.hydrateFromBridge();
  assert.equal(api.state.preset,'celadon-tea');
  assert.equal(api.state.animated,false);
  assert.equal(writes.length,2);
  const stale = api.hydrateFromBridge();
  api.artGen++;
  api.bridgeHydrated=false;
  await stale;
  assert.equal(api.bridgeHydrated,false);
}
async function verifyResolution() {
  const requests = [];
  const screen = {innerWidth:1920,innerHeight:1080,devicePixelRatio:2,__AGP_WP_INLINE_ART__:thumbs};
  const ctx = {
    window:screen, state:{enabled:true,preset:'ginkgo-bell',animated:true,gentle:false},
    artGen:0, artBlobUrls:{}, artFetching:{}, artBridgeMiss:{}, artRetryKeys:{}, artIdbChecked:{},
    previewPreset:'', destroyed:false, bridgeAssets:null, isDark:()=>true,
    idbGetArtBlob:()=>Promise.resolve(null), idbPutArtBlob(){}, renderWallpaper(){},
    URL:{createObjectURL:s=>'blob:'+s},
    bridgeCall(url) {
      const theme = url.split('theme=')[1];
      requests.push(theme);
      return Promise.resolve({ok:theme!=='dark-4k',blob:theme});
    }
  };
  vm.runInNewContext(declarations+['effectivePreset','wantsUhdArt','requestBridgeArt','resolveChineseArt'].map(fn).join('\n'),ctx);
  const resolve = dark => ctx.resolveChineseArt(ctx.state.preset,dark);
  const flush = () => new Promise(r=>setImmediate(r));
  ctx.previewPreset=ctx.state.preset;
  assert.equal(resolve(true).source,'inline');
  await flush();
  assert.deepEqual(requests,[]);
  ctx.previewPreset='';
  resolve(true); resolve(true);
  await flush();
  assert.deepEqual(requests,['dark-4k','dark']);
  assert.equal(resolve(true).url,'blob:dark');
  resolve(false); await flush();
  assert.equal(resolve(false).url,'blob:light-4k');
  ctx.state.gentle=true;
  resolve(false); await flush();
  assert.equal(resolve(false).url,'blob:light');
  ctx.state.gentle=false;
  assert.equal(resolve(false).url,'blob:light-4k');
  screen.devicePixelRatio=1;
  assert.equal(resolve(false).url,'blob:light');
  screen.innerHeight=1550;
  assert.equal(resolve(false).url,'blob:light-4k');
  assert.deepEqual(requests,['dark-4k','dark','light-4k','light']);
}
// 启动时无桥、临时失败、旧版桥缺图和跨场景返回不能混为一种状态。
async function verifyBridgeRecovery() {
  const flush = () => new Promise(r=>setImmediate(r));
  const preset = 'persimmon-eaves';
  const key = preset+':dark';
  const requests = [];
  const ctx = {
    window:{innerWidth:1273,innerHeight:811,devicePixelRatio:1,__AGP_WP_INLINE_ART__:thumbs},
    state:{enabled:true,preset,animated:true,gentle:false}, document:{visibilityState:'visible'},
    artGen:0, artBlobUrls:{[preset+':light']:'blob:day'}, artFetching:{}, artBridgeMiss:{}, artRetryKeys:{}, artIdbChecked:{},
    previewPreset:'',destroyed:false,bridgeAssets:null,isDark:()=>true,renderWallpaper(){},
    idbGetArtBlob:async()=>null, idbPutArtBlob(){}, URL:{createObjectURL:b=>'blob:'+b}
  };
  vm.runInNewContext(declarations+['bridgeCall','effectivePreset','wantsUhdArt','requestBridgeArt','resolveChineseArt','retryCurrentArt'].map(fn).join('\n'),ctx);
  const resolve = () => ctx.resolveChineseArt(preset,true);
  assert.equal(resolve().url,thumbs[key]);
  await flush();
  assert.equal(resolve().url,thumbs[key]);
  assert.deepEqual(Object.keys(ctx.artRetryKeys),[]);
  let status=503;
  ctx.window.__agpSummary={wallpaperFetch:async url=>{
    requests.push(url.split('theme=')[1]);
    return status===200 ? {ok:true,blob:'night'} : {ok:false,status};
  }};
  ctx.bridgeAssets=[key,preset+':light'];
  ctx.artBridgeMiss={};
  resolve(); await flush();
  assert.equal(resolve().url,thumbs[key]);
  assert.deepEqual(requests,['dark']);
  ctx.document.visibilityState='hidden';
  ctx.retryCurrentArt();
  ctx.document.visibilityState='visible';
  ctx.previewPreset='ink-wash';
  ctx.retryCurrentArt();
  await flush();
  assert.equal(requests.length,1);
  ctx.previewPreset='';
  status=200;
  ctx.retryCurrentArt(); await flush();
  assert.equal(resolve().url,'blob:night');
  assert.deepEqual(requests,['dark','dark']);
  delete ctx.artBlobUrls[key];
  for(const [code,expected] of [[404,1],[503,2],[0,2]]){
    requests.length=0;
    ctx.artBridgeMiss={};
    status=code;
    resolve(); await flush();
    ctx.retryCurrentArt(); await flush();
    ctx.retryCurrentArt(); await flush();
    assert.equal(requests.length,expected);
    assert.equal(resolve().url,thumbs[key]);
  }
  requests.length=0;
  ctx.artBridgeMiss={};
  resolve(); await flush();
  ctx.state.preset='ink-wash';
  ctx.retryCurrentArt(); await flush();
  assert.deepEqual(requests,['dark']);
  ctx.state.preset=preset;
  ctx.artBridgeMiss={};
  ctx.artIdbChecked={};
  ctx.idbGetArtBlob=async k=>k===key?'cached':null;
  delete ctx.window.__agpSummary;
  resolve(); await flush();
  assert.equal(resolve().url,'blob:cached');
}
// 部署脚本的真实加载路径必须跳过上一版本的 HTTP 图片缓存，避免旧图再次写入 IndexedDB。
async function verifyCachePolicy() {
  const method = installed.split('/* === AGP_CUSTOM_WALLPAPER_API_START === */').at(-1)
    .split('/* === AGP_CUSTOM_WALLPAPER_API_END === */')[0];
  const requests = [];
  const api = vm.runInNewContext('({'+method+'})',{
    state:{bridges:[{port:18746,token:'test'}],bridgeIdx:0},
    fetch:async (url,init)=>{
      requests.push([new URL(url).searchParams.get('theme'), init.cache]);
      return {ok:true,status:200,blob:async()=>new Blob(['new'])};
    }
  });
  for (const variant of ['light','dark-4k','mask']) {
    const result = await api.wallpaperFetch('/v1/wallpaper/asset?id=ink-wash&theme='+variant,{raw:true});
    assert.equal(await result.blob.text(),'new');
    assert.deepEqual(requests.at(-1),[variant,'no-store']);
  }
}
Promise.all([verifyReload(),verifyResolution(),verifyBridgeRecovery(),verifyCachePolicy()]).then(()=>{
  console.log('16 scenes, 32 offline frames, 64 HD assets, preview, DPI, power saving, bridge recovery and reload passed');
}).catch(error=>{
  console.error(error);
  process.exitCode=1;
});
