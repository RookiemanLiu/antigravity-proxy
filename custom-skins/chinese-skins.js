/**
 * 自定义输入框动画皮肤包（6 套）
 *   1. ink-wash       · 水墨丹青（浓淡远山松亭 · 装裱角花 · 墨韵流岚 · 醒目朱砂印与挥毫）
 *   2. ink-koi        · 墨池锦鲤（碧波双环框 · 荷叶粉荷 · 3 尾高对比朱红/玄金锦鲤绕框悠游）
 *   3. bamboo-wind    · 竹影清风（左右 6 竿苍翠墨竹 · 茂密叶簇摇曳 · 翠叶纷飞拂风）
 *   4. peach-blossom  · 桃源落英（左右双枝盛放桃花 · 嫣红绯粉高对比花瓣 · 拂袖漫天飞花）
 *   5. star-symphony · 星穹交响（蓝晶弦乐与金色星轨）
 *   6. wallpaper-match · 跟随壁纸（中式十六景）
 *
 * 约定：与 Antigravity-Proxy 原生 input-skins.js 保持同一宿主接口、单 Canvas 2D、双主题适配与减少动效静态帧。
 */

// 联动是可独立选择的输入框皮肤，沿用宿主的开关、持久化和减少动效设置。
(function () {
  "use strict";
  var styles = {
    "ink-wash": ["#4b6471", "#afcbd2", "ridge"],
    "ink-koi": ["#317a76", "#8bd2c2", "koi"],
    "bamboo-wind": ["#457459", "#98c497", "bamboo"],
    "peach-blossom": ["#bb6381", "#efa5bc", "petal"],
    "rain-ripple": ["#487e99", "#83bbcf", "ripple"],
    "plum-snow": ["#af445a", "#f0a2ad", "plum"],
    "celadon-tea": ["#578d88", "#92c8be", "smoke"],
    "orchid-pavilion": ["#628060", "#bad098", "orchid"],
    "autumn-egret": ["#b05d39", "#eba673", "maple"],
    "pine-moon": ["#396866", "#98cabe", "moon"],
    "suzhou-garden": ["#568079", "#a6c6bf", "ripple"],
    "wisteria-courtyard": ["#81619e", "#c2a3de", "wisteria"],
    "ginkgo-bell": ["#a86c28", "#f2bf68", "ginkgo"],
    "persimmon-eaves": ["#b75129", "#f2985c", "fruit"],
    "cloud-terrace": ["#527b83", "#9db8dc", "ridge"],
    "osmanthus-moon": ["#a87929", "#e5bf70", "osmanthus"]
  };
  AgpSkins.register({
    id: "wallpaper-match",
    name: "跟随壁纸",
    group: "中式意境",
    hint: "输入框配色与边饰随中式壁纸切换",
    swatch: "linear-gradient(135deg,#37796e,#c69b4d,#9872aa)",
    init: function (api) {
      var g = api.g, size = api.size, dark = api.theme === "dark";
      var intensity = api.intensity, flash = 0;
      var sheets = {};
      function sprite(key) {
        if (!sheets[key]) {
          var atlas = window.__AGP_WP_INLINE_SPRITES__;
          if (!atlas || !atlas[key]) return null;
          var img = new window.Image();
          img.onload = function () { if (window.AgpSkins) window.AgpSkins.invalidate(); };
          img.src = atlas[key];
          sheets[key] = img;
        }
        return sheets[key].naturalWidth ? sheets[key] : null;
      }
      return {
        resize: function (next) { size = next; },
        onTheme: function (_, theme) { dark = theme === "dark"; },
        onIntensity: function (v) { intensity = v; },
        onInput: function () { flash = 0.32; },
        onSubmit: function () { flash = 1; },
        tick: function (dt, time) {
          var wall = window.__AGP_WALLPAPER__;
          var id = wall && wall.getMatchedScene ? wall.getMatchedScene() : "";
          var style = styles[id];
          if (!style) return;
          var t = dt > 0 ? time : 0;
          flash = dt ? Math.max(0, flash - dt * 1.4) : 0;
          var x = size.ox, y = size.oy, w = size.cardW;
          var ink = style[dark ? 1 : 0], motif = style[2];
          g.save();
          g.translate(x, y);
          g.lineCap = "round";
          g.lineWidth = 1.1;
          g.strokeStyle = g.fillStyle = ink;
          // 边线亮点只沿上边缘缓慢流动，不穿过输入文字。
          var shimmer = 0.5 + 0.33 * Math.sin(t * 0.36);
          var edge = g.createLinearGradient(0, 0, w, 0);
          edge.addColorStop(0, ink + "82");
          edge.addColorStop(shimmer - 0.16, ink + "46");
          edge.addColorStop(shimmer, ink);
          edge.addColorStop(shimmer + 0.16, ink + "46");
          edge.addColorStop(1, ink + "82");
          g.strokeStyle = edge;
          g.globalAlpha = Math.min(1, 0.45 + intensity * 0.4 + flash * 0.34);
          g.beginPath();
          g.roundRect(0, 0, w, size.cardH, Math.min(24, size.cardH / 2));
          g.stroke();
          g.strokeStyle = ink;
          var sw = Math.min(1, w / 360);
          g.scale(sw, sw);
          // 各景点缀集中在左侧上沿，避开右侧的装扮按钮。
          var i, u;
          if (motif === "ginkgo" || motif === "bamboo" || motif === "petal" || motif === "koi" || motif === "maple") {
            var sheet = sprite(motif === "maple" ? "autumn" : motif === "bamboo" || motif === "petal" ? "nature" : motif);
            if (sheet && motif === "koi") {
              g.translate(62 + 30 * Math.sin(t * 0.45), -10 + 2 * Math.sin(t));
              g.scale(Math.cos(t * 0.45) >= 0 ? 1 : -1, 1);
              g.drawImage(sheet, 0, 0, 384, 128, -27, -9, 54, 18);
            } else if (sheet) {
              for (i = 0; i < 3; i++) {
                var d = motif === "ginkgo" ? 96 : motif === "maple" ? 72 : 128;
                var len = (motif === "petal" ? 16 : 24) - i * 3;
                g.save();
                g.translate(28 + i * 20, -10 - Math.sin(i + t * 0.8) * 4);
                g.rotate(-0.75 + i * 0.63 + Math.sin(t + i) * 0.25);
                g.drawImage(sheet, (motif === "bamboo" ? i % 2 : i) * d, motif === "bamboo" ? 128 : 0, d, d, -len / 2, -len / 2, len, len);
                g.restore();
              }
            }
          } else if (motif === "smoke" || motif === "ridge" || motif === "ripple" || motif === "moon") {
            if (motif === "moon") {
              g.beginPath(); g.arc(50, -17, 6, 0, Math.PI * 2); g.fill();
              // 松梢从月下探入，针叶只在枝尖轻颤。
              g.beginPath(); g.moveTo(83, -2); g.quadraticCurveTo(81, -14, 61, -19); g.stroke();
              for (i = 0; i < 8; i++) {
                u = -2.9 + i * 0.32 + Math.sin(t * 1.6 + i) * 0.08;
                g.beginPath(); g.moveTo(65, -18); g.lineTo(65 + 10 * Math.cos(u), -18 + 9 * Math.sin(u)); g.stroke();
              }
            } else if (id === "cloud-terrace") {
              var drift = Math.sin(t * 0.4) * 10;
              g.beginPath(); g.moveTo(21 + drift, -6);
              g.bezierCurveTo(29 + drift, -5, 32 + drift, -14, 46 + drift, -9);
              g.quadraticCurveTo(58 + drift, -6, 74 + drift, -9); g.stroke();
            } else if (id === "suzhou-garden") {
              var bird = sprite("birds");
              if (bird) {
                var flap = (Math.floor(t * 4) % 4);
                g.drawImage(bird, (flap === 3 ? 1 : flap) * 192, 0, 192, 128, 36 + 13 * Math.sin(t * 0.56), -29, 30, 20);
              }
            }
            for (i = 0; i < 3; i++) {
              u = Math.sin(t * 0.75 + i * 1.3);
              g.globalAlpha = (0.64 - i * 0.15) * intensity;
              g.beginPath();
              if (motif === "smoke") {
                g.moveTo(30 + i * 8, 0);
                g.bezierCurveTo(12 + i * 8, -14, 52 + u * 6, -22, 34 + i * 6 + u * 9, -36 - i * 3);
              } else if (motif === "ridge") {
                g.moveTo(14 + i * 28, -2);
                g.quadraticCurveTo(47 + i * 28 + u * 4, -32 + i * 6, 76 + i * 28, -2);
              } else {
                g.ellipse(50, -4, (i + 1) * 9 + u * 2, (i + 1) * 1.9, 0, 0, Math.PI * 2);
              }
              g.stroke();
            }
          } else {
            // 枝梗承托花序或丹柿，桂花映圆窗，红梅衬细雪。
            var vine = motif === "wisteria";
            if (motif === "osmanthus") {
              g.beginPath(); g.arc(54, -8, 17, Math.PI * 0.86, Math.PI * 2.14); g.stroke();
              g.beginPath(); g.arc(54, -8, 14, Math.PI * 0.86, Math.PI * 2.14); g.stroke();
            } else if (motif === "plum") {
              g.save();
              g.fillStyle = dark ? "#ddf2ff" : "#92b4cd";
              for (i = 0; i < 5; i++) {
                var snow = (i * 0.38 + t * 0.24) % 1;
                g.globalAlpha = Math.sin(Math.PI * snow) * intensity;
                g.beginPath(); g.arc(29 + i * 15 + Math.sin(t + i) * 3, -31 + snow * 28, 1.6, 0, 2 * Math.PI); g.fill();
              }
              g.restore();
            }
            g.beginPath(); g.moveTo(12, -1);
            g.quadraticCurveTo(38, vine ? -42 : -22, 90, vine ? -32 : -12);
            g.stroke();
            for (i = 0; i < 4; i++) {
              g.save();
              g.translate(28 + i * 16, vine ? -18 - i * 4 : -9 - i * 1.3);
              g.rotate(0.15 * Math.sin(t * 0.9 + i));
              if (vine) {
                for (var j = 0; j < 5; j++) {
                  g.beginPath(); g.ellipse(j % 2 ? 2 : -2, j * 4, 3 - j * 0.32, 3.6, 0.2, 0, Math.PI * 2); g.fill();
                }
              } else if (motif === "fruit") {
                g.beginPath(); g.ellipse(0, 4, 6, 5, 0, 0, Math.PI * 2); g.fill();
                var autumn = sprite("autumn");
                if (autumn && i % 2) g.drawImage(autumn, (i % 3) * 72, 72, 72, 72, -9, -14, 15, 15);
              } else {
                var petals = motif === "osmanthus" ? 4 : 5;
                var radius = motif === "orchid" ? 5 : motif === "plum" ? 3 : 2;
                for (var k = 0; k < petals; k++) {
                  g.rotate(Math.PI * 2 / petals);
                  g.beginPath(); g.ellipse(0, -radius, radius * 0.62, radius, 0, 0, Math.PI * 2); g.fill();
                }
              }
              g.restore();
            }
          }
          g.restore();
        }
      };
    }
  });
})();

/**
 * 自定义皮肤一 · 水墨丹青（强化版）
 *
 * 形态：三层高对比「墨分五色」水墨远山 + 山腰迎客松与飞檐凉亭剪影 + 装裱回纹角线 + 醒目朱砂「墨」方印 + 远雁与墨尘。
 * 交互：打字在光标旁晕开墨漪；指针拂过拨动山岚并落墨；发送时自左向右挥出一笔浓墨飞白大笔触 + 飞溅墨星，朱砂方印盖章发亮。
 */
(function () {
  "use strict";

  var CARD_RADIUS = 26;

  function makeRandom(seed) {
    var s = seed | 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  AgpSkins.register({
    id: "ink-wash",
    name: "水墨丹青",
    group: "中式意境",
    hint: "浓淡远山松亭 · 墨韵流岚 · 挥毫飞白与朱砂方印",
    swatch: "linear-gradient(150deg,#dcd8cc 0%,#3c4b54 55%,#c4322b 100%)",

    palettes: {
      light: {
        inkFar: "78,94,108",
        inkMid: "46,60,72",
        inkNear: "26,34,42",
        pine: "34,48,44",
        mist: "220,224,226",
        mistTint: "98,116,130",
        frame: "66,80,92",
        gold: "178,136,64",
        inkDrop: "36,46,56",
        brush: "24,30,36",
        seal: "198,42,36",
        sealText: "255,248,242",
        bird: "34,42,50",
        alpha: 0.96
      },
      dark: {
        inkFar: "118,144,170",
        inkMid: "148,176,202",
        inkNear: "184,208,230",
        pine: "146,196,174",
        mist: "178,202,226",
        mistTint: "122,156,188",
        frame: "152,180,206",
        gold: "228,186,104",
        inkDrop: "200,222,242",
        brush: "232,242,252",
        seal: "232,78,68",
        sealText: "24,18,18",
        bird: "212,228,244",
        alpha: 0.96
      }
    },

    init: function (api) {
      var g = api.g;
      var size = api.size;
      var palette = api.palette;
      var intensity = api.intensity;

      var rnd = makeRandom(202612151);
      var clouds = [];
      var birds = [];
      var motes = [];
      var blooms = [];
      var strokes = [];
      var splatters = [];
      var hover = null;
      var caret = { on: false, x: 0, y: 0 };
      var sealPulse = 0;
      var sealStamp = 0;
      var lastBloomAt = 0;
      var lastHoverAt = 0;
      var lastLen = 0;
      var framePath = null;
      var frameKey = "";
      var mistSprite = null;
      var mistKey = "";
      var mountainSprite = null;
      var mountainKey = "";
      var goldGrad = null;
      var goldKey = "";

      function ensureFrame() {
        var key = size.ox + ":" + size.baseY + ":" + size.cardW + ":" + size.cardH;
        if (framePath && frameKey === key) return;
        var p = new Path2D();
        if (typeof p.roundRect === "function") p.roundRect(size.ox - 1.5, size.baseY - 1.5, size.cardW + 3, size.cardH + 3, CARD_RADIUS + 1.5);
        else p.rect(size.ox - 1.5, size.baseY - 1.5, size.cardW + 3, size.cardH + 3);
        framePath = p;
        frameKey = key;
      }

      function buildMistSprite() {
        var key = palette.mist + "|" + palette.mistTint;
        if (mistSprite && mistKey === key) return mistSprite;
        var c = document.createElement("canvas");
        c.width = 160;
        c.height = 56;
        var cx = c.getContext("2d");
        var grad = cx.createRadialGradient(80, 28, 6, 80, 28, 80);
        grad.addColorStop(0, "rgba(" + palette.mistTint + ",0.34)");
        grad.addColorStop(0.55, "rgba(" + palette.mist + ",0.16)");
        grad.addColorStop(1, "rgba(" + palette.mist + ",0)");
        cx.fillStyle = grad;
        cx.fillRect(0, 0, 160, 56);
        mistSprite = c;
        mistKey = key;
        return mistSprite;
      }

      function spawnMote(m, initial) {
        m.x = size.ox + 16 + rnd() * Math.max(40, size.cardW - 32);
        m.y = initial ? (size.baseY - 4 - rnd() * 78) : (size.baseY + 2);
        m.vx = (rnd() - 0.35) * 9;
        m.vy = -(7 + rnd() * 11);
        m.r = 1.2 + rnd() * 2.0;
        m.a = 0.28 + rnd() * 0.36;
        m.ph = rnd() * 6.28;
        return m;
      }

      function seed() {
        clouds = [];
        birds = [];
        motes = [];
        blooms = [];
        strokes = [];
        splatters = [];
        for (var i = 0; i < 6; i++) {
          clouds.push({
            x: size.ox + (size.cardW / 5) * i + (rnd() - 0.5) * 32,
            y: size.baseY - 12 - rnd() * 44,
            vx: 4.5 + rnd() * 5.5,
            w: 130 + rnd() * 96,
            h: 26 + rnd() * 18,
            ph: rnd() * Math.PI * 2,
            pushX: 0
          });
        }
        for (var b = 0; b < 5; b++) {
          birds.push({
            x: size.ox + size.cardW * (0.14 + b * 0.11) + rnd() * 18,
            y: size.baseY - 58 - rnd() * 34,
            vx: 9 + rnd() * 6,
            span: 6.2 + rnd() * 3.4,
            ph: rnd() * Math.PI * 2,
            flap: 2.5 + rnd() * 1.2
          });
        }
        for (var m = 0; m < 14; m++) motes.push(spawnMote({}, true));
        blooms.push({ x: size.ox + size.cardW * 0.28, y: size.baseY - 14, r: 5, maxR: 24, life: 0.35, max: 1.5, kind: "ink" });
        blooms.push({ x: size.ox + size.cardW * 0.64, y: size.baseY - 18, r: 4, maxR: 20, life: 0.55, max: 1.5, kind: "ink" });
      }

      function addBloom(x, y, maxR, kind) {
        if (blooms.length >= 26) blooms.shift();
        blooms.push({
          x: x, y: y, r: 3, maxR: maxR, life: 0,
          max: kind === "seal" ? 1.25 : (1.15 + rnd() * 0.55),
          kind: kind || "ink"
        });
      }

      /** 绘制书画装裱边框与四角回纹点缀 */
      function drawFrame(baseVis) {
        ensureFrame();
        g.save();
        g.strokeStyle = "rgba(" + palette.frame + "," + (0.34 * baseVis).toFixed(3) + ")";
        g.lineWidth = 1.6;
        g.stroke(framePath);

        // 顶沿一缕极细泥金高光丝线（按尺寸+色板缓存渐变，避免每帧分配）
        var l = size.ox + CARD_RADIUS;
        var r = size.ox + size.cardW - CARD_RADIUS;
        if (r > l + 20) {
          var gk = l + ":" + r + ":" + palette.gold + ":" + baseVis.toFixed(2);
          if (!goldGrad || goldKey !== gk) {
            var gg = g.createLinearGradient(l, 0, r, 0);
            gg.addColorStop(0, "rgba(" + palette.gold + ",0)");
            gg.addColorStop(0.22, "rgba(" + palette.gold + "," + (0.42 * baseVis).toFixed(3) + ")");
            gg.addColorStop(0.5, "rgba(" + palette.gold + "," + (0.58 * baseVis).toFixed(3) + ")");
            gg.addColorStop(0.78, "rgba(" + palette.gold + "," + (0.42 * baseVis).toFixed(3) + ")");
            gg.addColorStop(1, "rgba(" + palette.gold + ",0)");
            goldGrad = gg;
            goldKey = gk;
          }
          g.strokeStyle = goldGrad;
          g.lineWidth = 1.3;
          g.beginPath();
          g.moveTo(l, size.baseY - 1.5);
          g.lineTo(r, size.baseY - 1.5);
          g.stroke();
        }
        g.restore();
      }

      /** 离屏缓存三层水墨远山 + 松影 + 飞檐凉亭（2x HiDPI，60fps 仅 1 次 drawImage） */
      function ensureMountainSprite() {
        var w = Math.max(96, size.cardW - 24);
        var key = w + "|" + palette.inkFar + "|" + palette.inkMid + "|" + palette.inkNear + "|" + palette.pine;
        if (mountainSprite && mountainKey === key) return mountainSprite;
        var padH = 104;
        var dpr = 2;
        var c = document.createElement("canvas");
        c.width = Math.round((w + 8) * dpr);
        c.height = Math.round(padH * dpr);
        var mg = c.getContext("2d");
        if (!mg) return null;
        mg.setTransform(dpr, 0, 0, dpr, 0, 0);
        var l = 4;
        var by = padH - 4;

        var gFar = mg.createLinearGradient(0, by - 94, 0, by);
        gFar.addColorStop(0, "rgba(" + palette.inkFar + ",0.38)");
        gFar.addColorStop(0.62, "rgba(" + palette.inkFar + ",0.18)");
        gFar.addColorStop(1, "rgba(" + palette.inkFar + ",0)");
        mg.fillStyle = gFar;
        mg.beginPath();
        mg.moveTo(l, by);
        mg.bezierCurveTo(l + w * 0.10, by - 58, l + w * 0.22, by - 90, l + w * 0.37, by - 46);
        mg.bezierCurveTo(l + w * 0.52, by - 88, l + w * 0.70, by - 72, l + w * 0.87, by - 28);
        mg.quadraticCurveTo(l + w * 0.95, by - 16, l + w, by);
        mg.closePath();
        mg.fill();

        var gMid = mg.createLinearGradient(0, by - 66, 0, by);
        gMid.addColorStop(0, "rgba(" + palette.inkMid + ",0.50)");
        gMid.addColorStop(0.70, "rgba(" + palette.inkMid + ",0.20)");
        gMid.addColorStop(1, "rgba(" + palette.inkMid + ",0)");
        mg.fillStyle = gMid;
        mg.beginPath();
        mg.moveTo(l + w * 0.04, by);
        mg.bezierCurveTo(l + w * 0.18, by - 36, l + w * 0.33, by - 64, l + w * 0.49, by - 30);
        mg.bezierCurveTo(l + w * 0.65, by - 58, l + w * 0.80, by - 48, l + w * 0.97, by);
        mg.closePath();
        mg.fill();

        mg.strokeStyle = "rgba(" + palette.inkNear + ",0.42)";
        mg.lineWidth = 1.35;
        mg.beginPath();
        mg.moveTo(l + w * 0.12, by - 16);
        mg.bezierCurveTo(l + w * 0.25, by - 52, l + w * 0.36, by - 62, l + w * 0.49, by - 30);
        mg.bezierCurveTo(l + w * 0.64, by - 56, l + w * 0.78, by - 46, l + w * 0.90, by - 14);
        mg.stroke();

        var gNear = mg.createLinearGradient(0, by - 32, 0, by + 2);
        gNear.addColorStop(0, "rgba(" + palette.inkNear + ",0.58)");
        gNear.addColorStop(0.80, "rgba(" + palette.inkNear + ",0.20)");
        gNear.addColorStop(1, "rgba(" + palette.inkNear + ",0)");
        mg.fillStyle = gNear;
        mg.beginPath();
        mg.moveTo(l + 4, by);
        mg.bezierCurveTo(l + w * 0.09, by - 28, l + w * 0.21, by - 30, l + w * 0.34, by - 10);
        mg.quadraticCurveTo(l + w * 0.42, by - 2, l + w * 0.49, by);
        mg.closePath();
        mg.fill();

        var px = l + w * 0.16, py = by - 22;
        mg.strokeStyle = "rgba(" + palette.pine + ",0.68)";
        mg.lineWidth = 2.0;
        mg.lineCap = "round";
        mg.beginPath(); mg.moveTo(px, py + 8); mg.quadraticCurveTo(px - 3, py - 4, px + 8, py - 14); mg.stroke();
        mg.fillStyle = "rgba(" + palette.pine + ",0.66)";
        var crowns = [
          { x: px + 9, y: py - 15, rx: 12, ry: 3.6 },
          { x: px - 1, y: py - 11, rx: 9, ry: 3.0 },
          { x: px + 17, y: py - 11, rx: 8.5, ry: 2.8 }
        ];
        for (var ci = 0; ci < crowns.length; ci++) {
          mg.beginPath(); mg.ellipse(crowns[ci].x, crowns[ci].y, crowns[ci].rx, crowns[ci].ry, -0.1, 0, Math.PI * 2); mg.fill();
        }

        var ex = l + w * 0.74, ey = by - 28;
        mg.fillStyle = "rgba(" + palette.inkNear + ",0.62)";
        mg.beginPath(); mg.moveTo(ex - 15, ey - 8); mg.quadraticCurveTo(ex - 5, ey - 10, ex, ey - 18); mg.quadraticCurveTo(ex + 5, ey - 10, ex + 15, ey - 8); mg.closePath(); mg.fill();
        mg.beginPath(); mg.moveTo(ex - 20, ey); mg.quadraticCurveTo(ex - 8, ey - 3, ex, ey - 10); mg.quadraticCurveTo(ex + 8, ey - 3, ex + 20, ey); mg.closePath(); mg.fill();
        mg.fillRect(ex - 9, ey, 2.2, 11);
        mg.fillRect(ex + 6.8, ey, 2.2, 11);

        mountainSprite = { canvas: c, w: w + 8, h: padH };
        mountainKey = key;
        return mountainSprite;
      }

      function drawMountains(time, baseVis) {
        var sp = ensureMountainSprite();
        if (!sp) return;
        g.save();
        g.globalAlpha = clamp01(baseVis);
        g.drawImage(sp.canvas, size.ox + 8, size.baseY + 5 - sp.h, sp.w, sp.h);
        g.restore();
      }

      /** 醒目朱砂方印 */
      function drawSeal(baseVis) {
        if (size.cardW < 180) return;
        var sx = size.ox + size.cardW - 44;
        var sy = size.baseY - 34;
        var scale = 1 + sealStamp * 0.26;
        var a = clamp01((0.84 + sealPulse * 0.16) * baseVis);

        g.save();
        g.translate(sx, sy);
        g.scale(scale, scale);

        // 朱砂外晕（常驻极淡微红，发送时明显扩散）
        var glowR = 18 + sealPulse * 14;
        var glow = g.createRadialGradient(0, 0, 4, 0, 0, glowR);
        glow.addColorStop(0, "rgba(" + palette.seal + "," + (0.18 + 0.36 * sealPulse).toFixed(3) + ")");
        glow.addColorStop(1, "rgba(" + palette.seal + ",0)");
        g.fillStyle = glow;
        g.beginPath();
        g.arc(0, 0, glowR, 0, Math.PI * 2);
        g.fill();

        var half = 11;
        g.fillStyle = "rgba(" + palette.seal + "," + a.toFixed(3) + ")";
        g.beginPath();
        if (typeof g.roundRect === "function") g.roundRect(-half, -half, half * 2, half * 2, 3);
        else g.rect(-half, -half, half * 2, half * 2);
        g.fill();

        // 内框留白边 + 篆意「墨」
        g.strokeStyle = "rgba(" + palette.sealText + "," + (a * 0.92).toFixed(3) + ")";
        g.lineWidth = 1.25;
        g.lineCap = "round";
        g.strokeRect(-half + 2.2, -half + 2.2, half * 2 - 4.4, half * 2 - 4.4);
        g.beginPath();
        g.moveTo(-5.2, -5.8); g.lineTo(5.2, -5.8);
        g.moveTo(-4.8, -5.8); g.lineTo(-4.8, -1.2); g.lineTo(4.8, -1.2); g.lineTo(4.8, -5.8);
        g.moveTo(0, -5.8); g.lineTo(0, 6.0);
        g.moveTo(-5.5, 2.2); g.lineTo(5.5, 2.2);
        g.moveTo(-6.0, 6.0); g.lineTo(6.0, 6.0);
        g.stroke();
        g.restore();
      }

      var inst = {
        resize: function (s) { size = s; framePath = null; mountainSprite = null; mountainKey = ""; goldGrad = null; goldKey = ""; seed(); },
        onTheme: function (p) { palette = p; mistSprite = null; mistKey = ""; mountainSprite = null; mountainKey = ""; goldGrad = null; goldKey = ""; },
        onIntensity: function (v) { intensity = v; },
        onFocus: function () { sealPulse = Math.min(1, sealPulse + 0.55); },
        onBlur: function () { caret.on = false; },
        onCaret: function (x, y) { caret.on = true; caret.x = x; caret.y = y; },
        onInput: function (len, delta) {
          var now = performance.now();
          if (caret.on && typeof delta === "number" && delta > 0 && now - lastBloomAt > 80) {
            lastBloomAt = now;
            addBloom(caret.x + (rnd() - 0.5) * 10, caret.y - 6, 16 + rnd() * 12, "ink");
          } else if (len === 0 && lastLen > 2) {
            addBloom(size.ox + size.cardW * 0.5, size.baseY - 6, 30, "ink");
          }
          lastLen = len;
        },
        onSubmit: function () {
          sealPulse = 1;
          sealStamp = 1;
          addBloom(size.ox + size.cardW - 44, size.baseY - 34, 34, "seal");
          strokes.push({ life: 0, max: 1.15, yOff: -6 - rnd() * 6, amp: 8 + rnd() * 5 });
          for (var i = 0; i < 12; i++) {
            splatters.push({
              x: size.ox + 36 + rnd() * Math.max(40, size.cardW - 72),
              y: size.baseY - 4 - rnd() * 14,
              vx: 35 + rnd() * 85,
              vy: -(20 + rnd() * 48),
              r: 1.3 + rnd() * 2.2,
              life: 0,
              max: 0.75 + rnd() * 0.55
            });
          }
        },
        onHover: function (x, y) {
          hover = { x: x, y: y };
          var now = performance.now();
          if (y < size.baseY + 12 && y > size.baseY - 82 && now - lastHoverAt > 180) {
            lastHoverAt = now;
            addBloom(x, Math.min(size.baseY - 2, y), 20 + rnd() * 10, "ink");
          }
        },
        onLeave: function () { hover = null; },

        tick: function (dt, time) {
          if (!size.cardW) return;
          var baseVis = palette.alpha * (0.72 + 0.28 * intensity);

          if (dt > 0) {
            sealPulse = Math.max(0, sealPulse - dt * 0.75);
            sealStamp = Math.max(0, sealStamp - dt * 3.2);
          }

          drawFrame(baseVis);
          drawMountains(time, baseVis);

          // 流动山岚薄雾
          var ms = buildMistSprite();
          for (var i = 0; i < clouds.length; i++) {
            var c = clouds[i];
            if (dt > 0) {
              c.x += c.vx * dt * (0.7 + 0.45 * intensity);
              if (hover && Math.abs(hover.x - c.x) < 76 && Math.abs(hover.y - c.y) < 42) {
                c.pushX += (c.x >= hover.x ? 1 : -1) * 44 * dt;
              }
              c.pushX *= Math.pow(0.22, dt);
              c.x += c.pushX * dt;
              if (c.x - c.w * 0.5 > size.ox + size.cardW + 24) {
                c.x = size.ox - c.w * 0.5 - 12;
                c.y = size.baseY - 12 - rnd() * 42;
              }
            }
            var edgeFade = clamp01(Math.min((c.x - size.ox + 22) / 50, (size.ox + size.cardW - c.x + 22) / 50));
            g.globalAlpha = clamp01((0.82 + 0.18 * Math.sin(time * 0.6 + c.ph)) * baseVis * edgeFade);
            g.drawImage(ms, c.x - c.w * 0.5, c.y - c.h * 0.5, c.w, c.h);
          }
          g.globalAlpha = 1;

          // 缓升墨韵微尘
          for (var mi = 0; mi < motes.length; mi++) {
            var mt = motes[mi];
            if (dt > 0) {
              mt.x += (mt.vx + Math.sin(time * 0.9 + mt.ph) * 6) * dt;
              mt.y += mt.vy * dt;
              if (mt.y < 10 || mt.x < size.ox - 16 || mt.x > size.ox + size.cardW + 16) spawnMote(mt, false);
            }
            var mFade = clamp01((mt.y - 10) / 28) * clamp01((size.baseY + 4 - mt.y) / 14);
            g.fillStyle = "rgba(" + palette.inkMid + "," + (mt.a * baseVis * mFade).toFixed(3) + ")";
            g.beginPath();
            g.arc(mt.x, mt.y, mt.r, 0, Math.PI * 2);
            g.fill();
          }

          // 清晰远雁编队
          g.save();
          g.lineCap = "round";
          for (var bi = 0; bi < birds.length; bi++) {
            var bd = birds[bi];
            if (dt > 0) {
              bd.x += bd.vx * dt;
              bd.y += Math.sin(time * 1.1 + bd.ph) * 2.8 * dt;
              if (bd.x > size.ox + size.cardW - 14) {
                bd.x = size.ox + 16;
                bd.y = size.baseY - 56 - rnd() * 34;
              }
            }
            var bxFade = clamp01(Math.min((bd.x - size.ox) / 30, (size.ox + size.cardW - bd.x) / 42));
            var ba = 0.62 * baseVis * bxFade;
            if (ba <= 0.01) continue;
            var flapY = Math.sin(time * bd.flap + bd.ph) * (bd.span * 0.42);
            g.strokeStyle = "rgba(" + palette.bird + "," + ba.toFixed(3) + ")";
            g.lineWidth = 1.35;
            g.beginPath();
            g.moveTo(bd.x - bd.span, bd.y - flapY);
            g.quadraticCurveTo(bd.x - bd.span * 0.45, bd.y - bd.span * 0.42 - flapY * 0.4, bd.x, bd.y);
            g.quadraticCurveTo(bd.x + bd.span * 0.45, bd.y - bd.span * 0.42 - flapY * 0.4, bd.x + bd.span, bd.y - flapY);
            g.stroke();
          }
          g.restore();

          // 墨漪 / 朱砂印晕
          for (var k = blooms.length - 1; k >= 0; k--) {
            var bm = blooms[k];
            if (dt > 0) {
              bm.life += dt;
              if (bm.life >= bm.max) { blooms.splice(k, 1); continue; }
            }
            var t = clamp01(bm.life / bm.max);
            var ease = 1 - Math.pow(1 - t, 2.3);
            var rad = bm.r + (bm.maxR - bm.r) * ease;
            var col = bm.kind === "seal" ? palette.seal : palette.inkDrop;
            var alpha = (1 - t) * (bm.kind === "seal" ? 0.52 : 0.30) * baseVis;
            var rg = g.createRadialGradient(bm.x, bm.y, 0, bm.x, bm.y, rad);
            rg.addColorStop(0, "rgba(" + col + "," + (alpha * 0.78).toFixed(3) + ")");
            rg.addColorStop(0.55, "rgba(" + col + "," + (alpha * 0.38).toFixed(3) + ")");
            rg.addColorStop(1, "rgba(" + col + ",0)");
            g.fillStyle = rg;
            g.beginPath();
            g.arc(bm.x, bm.y, rad, 0, Math.PI * 2);
            g.fill();

            g.strokeStyle = "rgba(" + col + "," + (alpha * 0.85).toFixed(3) + ")";
            g.lineWidth = 1.1;
            g.beginPath();
            g.arc(bm.x, bm.y, rad * 0.86, 0, Math.PI * 2);
            g.stroke();
          }

          // 回车挥毫浓墨大笔触 + 飞溅墨星
          for (var si = strokes.length - 1; si >= 0; si--) {
            var st = strokes[si];
            if (dt > 0) {
              st.life += dt;
              if (st.life >= st.max) { strokes.splice(si, 1); continue; }
            }
            var p = clamp01(st.life / st.max);
            var head = clamp01(p * 1.5);
            var fade = 1 - clamp01((p - 0.32) / 0.68);
            var xStart = size.ox + CARD_RADIUS;
            var span = Math.max(40, size.cardW - CARD_RADIUS * 2);
            var xEnd = xStart + span * head;
            var sy = size.baseY + st.yOff;

            g.save();
            g.lineCap = "round";
            for (var band = 0; band < 3; band++) {
              var lw = band === 0 ? 4.4 : (band === 1 ? 1.8 : 1.0);
              var ba2 = (band === 0 ? 0.68 : 0.38) * fade * baseVis;
              var oy2 = (band - 1) * 2.4;
              var sg = g.createLinearGradient(xStart, 0, xEnd, 0);
              sg.addColorStop(0, "rgba(" + palette.brush + ",0)");
              sg.addColorStop(0.18, "rgba(" + palette.brush + "," + ba2.toFixed(3) + ")");
              sg.addColorStop(0.84, "rgba(" + palette.brush + "," + (ba2 * 0.78).toFixed(3) + ")");
              sg.addColorStop(1, "rgba(" + palette.brush + ",0)");
              g.strokeStyle = sg;
              g.lineWidth = lw;
              g.beginPath();
              g.moveTo(xStart, sy + oy2);
              g.bezierCurveTo(
                xStart + (xEnd - xStart) * 0.34, sy + oy2 - st.amp,
                xStart + (xEnd - xStart) * 0.68, sy + oy2 + st.amp * 0.65,
                xEnd, sy + oy2 - 2
              );
              g.stroke();
            }
            g.restore();
          }
          for (var sp = splatters.length - 1; sp >= 0; sp--) {
            var pt = splatters[sp];
            if (dt > 0) {
              pt.life += dt;
              if (pt.life >= pt.max) { splatters.splice(sp, 1); continue; }
              pt.vy += 90 * dt;
              pt.x += pt.vx * dt;
              pt.y += pt.vy * dt;
            }
            var sa = (1 - clamp01(pt.life / pt.max)) * 0.72 * baseVis;
            g.fillStyle = "rgba(" + palette.brush + "," + sa.toFixed(3) + ")";
            g.beginPath();
            g.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
            g.fill();
          }

          drawSeal(baseVis);
        },

        count: function () { return clouds.length + birds.length + motes.length + blooms.length + strokes.length; },
        destroy: function () {
          clouds = []; birds = []; motes = []; blooms = []; strokes = []; splatters = [];
          mistSprite = null; mountainSprite = null; goldGrad = null; framePath = null;
        }
      };

      seed();
      return inst;
    }
  });
})();

/**
 * 自定义皮肤二 · 墨池锦鲤（强化版）
 *
 * 形态：碧玉墨池双层水波边框、翠绿荷叶与盛开粉荷、3 尾大尺寸高对比锦鲤（朱红绯鲤 + 玄墨黄金鲤 + 赤红小锦鲤）绕输入框悠游。
 * 交互：鼠标靠近逗鱼摆尾加速并在池面荡开清漪；打字起水纹；发送时锦鲤竞游并激起大片双环水波。
 */
(function () {
  "use strict";

  var CARD_RADIUS = 26;

  function makeRandom(seed) {
    var s = seed | 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function sampleTrack(s, l, t, w, h, r) {
    var rr = Math.max(4, Math.min(r, w * 0.45, h * 0.45));
    var topLen = Math.max(0, w - rr * 2);
    var sideLen = Math.max(0, h - rr * 2);
    var arcLen = Math.PI * 0.5 * rr;
    var total = topLen * 2 + sideLen * 2 + arcLen * 4;
    if (total <= 1) return { x: l, y: t, angle: 0, nx: 0, ny: -1 };
    var d = ((s % total) + total) % total;

    if (d < topLen) return { x: l + rr + d, y: t, angle: 0, nx: 0, ny: -1 };
    d -= topLen;
    if (d < arcLen) {
      var a1 = -Math.PI * 0.5 + d / rr;
      return { x: l + w - rr + Math.cos(a1) * rr, y: t + rr + Math.sin(a1) * rr, angle: a1 + Math.PI * 0.5, nx: Math.cos(a1), ny: Math.sin(a1) };
    }
    d -= arcLen;
    if (d < sideLen) return { x: l + w, y: t + rr + d, angle: Math.PI * 0.5, nx: 1, ny: 0 };
    d -= sideLen;
    if (d < arcLen) {
      var a2 = d / rr;
      return { x: l + w - rr + Math.cos(a2) * rr, y: t + h - rr + Math.sin(a2) * rr, angle: a2 + Math.PI * 0.5, nx: Math.cos(a2), ny: Math.sin(a2) };
    }
    d -= arcLen;
    if (d < topLen) return { x: l + w - rr - d, y: t + h, angle: Math.PI, nx: 0, ny: 1 };
    d -= topLen;
    if (d < arcLen) {
      var a3 = Math.PI * 0.5 + d / rr;
      return { x: l + rr + Math.cos(a3) * rr, y: t + h - rr + Math.sin(a3) * rr, angle: a3 + Math.PI * 0.5, nx: Math.cos(a3), ny: Math.sin(a3) };
    }
    d -= arcLen;
    if (d < sideLen) return { x: l, y: t + h - rr - d, angle: -Math.PI * 0.5, nx: -1, ny: 0 };
    d -= sideLen;
    var a4 = Math.PI + d / rr;
    return { x: l + rr + Math.cos(a4) * rr, y: t + rr + Math.sin(a4) * rr, angle: a4 + Math.PI * 0.5, nx: Math.cos(a4), ny: Math.sin(a4) };
  }

  function trackLength(w, h, r) {
    var rr = Math.max(4, Math.min(r, w * 0.45, h * 0.45));
    return Math.max(0, w - rr * 2) * 2 + Math.max(0, h - rr * 2) * 2 + Math.PI * 2 * rr;
  }

  AgpSkins.register({
    id: "ink-koi",
    name: "墨池锦鲤",
    group: "中式意境",
    hint: "碧波荷塘水框 · 3 尾朱红玄金锦鲤绕框悠游 · 触水成漪",
    swatch: "linear-gradient(150deg,#b8d8d4 0%,#2d7a74 52%,#d93826 100%)",

    palettes: {
      light: {
        waterBorder: "38,122,126",
        waterGlow: "64,158,158",
        ripple: "32,118,128",
        pad: "46,112,78",
        padEdge: "30,82,56",
        padVein: "132,186,148",
        lotusOuter: "234,116,152",
        lotusInner: "252,186,206",
        lotusCore: "232,178,56",
        koiCrimsonBody: "224,62,40",
        koiCrimsonMark: "252,242,232",
        koiCrimsonFin: "238,112,86",
        koiCrimsonOutline: "152,32,20",
        koiInkBody: "36,48,58",
        koiInkGold: "226,164,54",
        koiInkFin: "86,112,128",
        koiInkOutline: "22,30,36",
        shadow: "28,68,74",
        alpha: 0.96
      },
      dark: {
        waterBorder: "78,188,196",
        waterGlow: "96,216,222",
        ripple: "112,216,228",
        pad: "54,142,102",
        padEdge: "94,192,146",
        padVein: "154,224,186",
        lotusOuter: "248,136,174",
        lotusInner: "255,204,222",
        lotusCore: "248,202,88",
        koiCrimsonBody: "246,84,60",
        koiCrimsonMark: "255,244,234",
        koiCrimsonFin: "255,144,116",
        koiCrimsonOutline: "178,44,28",
        koiInkBody: "194,214,228",
        koiInkGold: "246,192,82",
        koiInkFin: "144,186,212",
        koiInkOutline: "76,102,122",
        shadow: "10,20,28",
        alpha: 0.96
      }
    },

    init: function (api) {
      var g = api.g;
      var size = api.size;
      var palette = api.palette;
      var intensity = api.intensity;

      var rnd = makeRandom(202612152);
      var fishes = [];
      var ripples = [];
      var hover = null;
      var caret = { on: false, x: 0, y: 0 };
      var boost = 0;
      var lastRippleAt = 0;
      var lastCaretAt = 0;
      var lastHoverAt = 0;
      var borderPath = null;
      var outerPath = null;
      var borderKey = "";
      // 预分配 7 节脊柱缓冲，消除 60fps 每帧临时数组与对象 GC 分配
      var KOI_SEGS = 7;
      var koiPts = [], koiLeft = [], koiRight = [];
      for (var _ki = 0; _ki < KOI_SEGS; _ki++) {
        koiPts.push({ x: 0, y: 0, nx: 0, ny: 0, angle: 0 });
        koiLeft.push({ x: 0, y: 0 });
        koiRight.push({ x: 0, y: 0 });
      }
      var KOI_WIDTHS = [0.70, 1.0, 0.94, 0.74, 0.50, 0.27, 0.12];

      function ensureBorder() {
        var key = size.ox + ":" + size.baseY + ":" + size.cardW + ":" + size.cardH;
        if (borderPath && borderKey === key) return;
        var p1 = new Path2D();
        var p2 = new Path2D();
        if (typeof p1.roundRect === "function") {
          p1.roundRect(size.ox - 1.5, size.baseY - 1.5, size.cardW + 3, size.cardH + 3, CARD_RADIUS + 1.5);
          p2.roundRect(size.ox - 5.5, size.baseY - 5.5, size.cardW + 11, size.cardH + 11, CARD_RADIUS + 5.5);
        } else {
          p1.rect(size.ox - 1.5, size.baseY - 1.5, size.cardW + 3, size.cardH + 3);
          p2.rect(size.ox - 5.5, size.baseY - 5.5, size.cardW + 11, size.cardH + 11);
        }
        borderPath = p1;
        outerPath = p2;
        borderKey = key;
      }

      function addRipple(x, y, maxR, strong) {
        if (ripples.length >= 30) ripples.shift();
        ripples.push({
          x: x, y: y, maxR: maxR, life: 0,
          max: strong ? 1.35 : (0.95 + rnd() * 0.45),
          strong: !!strong
        });
      }

      function seed() {
        var perim = trackLength(size.cardW + 24, size.cardH + 24, CARD_RADIUS + 12);
        fishes = [
          // 主锦鲤：醒目朱红赤金锦鲤（顺时针，最显眼）
          { kind: "crimson", dist: perim * 0.08, dir: 1, baseSpeed: 34, speedBoost: 0, len: 42, width: 7.4, lane: 11.5, ph: 0.2, wag: 6.4 },
          // 二号：玄墨黄金锦鲤（逆时针，高对比墨金配色）
          { kind: "ink", dist: perim * 0.42, dir: -1, baseSpeed: 29, speedBoost: 0, len: 37, width: 6.6, lane: 15.5, ph: 2.1, wag: 5.6 },
          // 三号：灵动小红鲤（顺时针，错位伴游）
          { kind: "crimson", dist: perim * 0.72, dir: 1, baseSpeed: 38, speedBoost: 0, len: 30, width: 5.6, lane: 14.0, ph: 4.3, wag: 7.2 }
        ];
        ripples = [
          { x: size.ox + size.cardW * 0.22, y: size.baseY - 12, maxR: 26, life: 0.35, max: 1.2, strong: true },
          { x: size.ox + size.cardW * 0.74, y: size.baseY - 10, maxR: 22, life: 0.55, max: 1.2, strong: false }
        ];
      }

      /** 绘制立体荷叶与盛开粉白荷花 */
      function drawLotusCorner(time, baseVis) {
        var pads = [
          { x: size.ox + 28, y: size.baseY - 16, r: 16.5, notch: -0.55, ph: 0.2 },
          { x: size.ox + 54, y: size.baseY - 26, r: 10.5, notch: 0.85, ph: 1.4 },
          { x: size.ox + size.cardW - 36, y: size.baseY - 16, r: 14.0, notch: 2.35, ph: 2.5 }
        ];
        g.save();
        for (var i = 0; i < pads.length; i++) {
          var pd = pads[i];
          var sway = Math.sin(time * 0.8 + pd.ph) * 0.08;
          var dy = Math.sin(time * 0.95 + pd.ph) * 1.2;
          g.save();
          g.translate(pd.x, pd.y + dy);
          g.rotate(pd.notch + sway);
          g.fillStyle = "rgba(" + palette.pad + "," + (0.64 * baseVis).toFixed(3) + ")";
          g.strokeStyle = "rgba(" + palette.padEdge + "," + (0.55 * baseVis).toFixed(3) + ")";
          g.lineWidth = 1.0;
          g.beginPath();
          g.moveTo(0, 0);
          g.arc(0, 0, pd.r, 0.20, Math.PI * 2 - 0.20);
          g.closePath();
          g.fill();
          g.stroke();

          g.strokeStyle = "rgba(" + palette.padVein + "," + (0.56 * baseVis).toFixed(3) + ")";
          g.lineWidth = 0.85;
          for (var v = 0; v < 5; v++) {
            var va = 0.7 + v * 1.0;
            g.beginPath();
            g.moveTo(0, 0);
            g.lineTo(Math.cos(va) * pd.r * 0.82, Math.sin(va) * pd.r * 0.82);
            g.stroke();
          }
          g.restore();
        }

        // 左上大荷叶旁盛开一朵粉红荷花
        var lx = size.ox + 34;
        var ly = size.baseY - 22 + Math.sin(time * 0.95 + 0.2) * 1.2;
        g.save();
        g.translate(lx, ly);
        g.rotate(Math.sin(time * 0.6) * 0.06);
        for (var o = 0; o < 7; o++) {
          var oa = (o * Math.PI * 2) / 7;
          g.save();
          g.rotate(oa);
          g.fillStyle = "rgba(" + palette.lotusOuter + "," + (0.86 * baseVis).toFixed(3) + ")";
          g.beginPath();
          g.moveTo(0, 0);
          g.quadraticCurveTo(-4.2, -5.5, 0, -11.5);
          g.quadraticCurveTo(4.2, -5.5, 0, 0);
          g.fill();
          g.restore();
        }
        for (var n = 0; n < 5; n++) {
          var na = (n * Math.PI * 2) / 5 + 0.35;
          g.save();
          g.rotate(na);
          g.fillStyle = "rgba(" + palette.lotusInner + "," + (0.92 * baseVis).toFixed(3) + ")";
          g.beginPath();
          g.moveTo(0, 0);
          g.quadraticCurveTo(-2.8, -4.0, 0, -7.8);
          g.quadraticCurveTo(2.8, -4.0, 0, 0);
          g.fill();
          g.restore();
        }
        g.fillStyle = "rgba(" + palette.lotusCore + "," + (0.95 * baseVis).toFixed(3) + ")";
        g.beginPath();
        g.arc(0, 0, 2.8, 0, Math.PI * 2);
        g.fill();
        g.restore();
        g.restore();
      }

      /** 7 节脊柱高对比锦鲤 */
      function drawKoi(fish, time, baseVis) {
        var pad = fish.lane;
        var l = size.ox - pad;
        var t = size.baseY - pad;
        var w = size.cardW + pad * 2;
        var h = size.cardH + pad * 2;
        var r = CARD_RADIUS + pad;

        var segs = KOI_SEGS;
        var step = fish.len / (segs - 1);
        var pts = koiPts;
        var wagSpeed = fish.wag + fish.speedBoost * 4.2;

        for (var i = 0; i < segs; i++) {
          var d = fish.dist - fish.dir * i * step;
          var sp = sampleTrack(d, l, t, w, h, r);
          var ratio = i / (segs - 1);
          var sway = Math.sin(time * wagSpeed + fish.ph - i * 0.85) * (0.5 + ratio * ratio * 5.2);
          var pt = pts[i];
          pt.x = sp.x + sp.nx * sway;
          pt.y = sp.y + sp.ny * sway;
          pt.nx = sp.nx;
          pt.ny = sp.ny;
          pt.angle = sp.angle + (fish.dir < 0 ? Math.PI : 0);
        }

        var leftPts = koiLeft;
        var rightPts = koiRight;
        for (var j = 0; j < segs; j++) {
          var hw = fish.width * KOI_WIDTHS[j];
          leftPts[j].x = pts[j].x + pts[j].nx * hw;
          leftPts[j].y = pts[j].y + pts[j].ny * hw;
          rightPts[j].x = pts[j].x - pts[j].nx * hw;
          rightPts[j].y = pts[j].y - pts[j].ny * hw;
        }

        var isCrimson = fish.kind === "crimson";
        var bodyCol = isCrimson ? palette.koiCrimsonBody : palette.koiInkBody;
        var markCol = isCrimson ? palette.koiCrimsonMark : palette.koiInkGold;
        var finCol = isCrimson ? palette.koiCrimsonFin : palette.koiInkFin;
        var outCol = isCrimson ? palette.koiCrimsonOutline : palette.koiInkOutline;
        var a = clamp01(0.95 * baseVis);

        g.save();
        // 池底投影（增强立体漂浮感）
        g.save();
        g.translate(2.5, 4.0);
        g.fillStyle = "rgba(" + palette.shadow + "," + (0.24 * baseVis).toFixed(3) + ")";
        g.beginPath();
        g.moveTo(pts[0].x, pts[0].y);
        for (var s1 = 0; s1 < segs; s1++) g.lineTo(leftPts[s1].x, leftPts[s1].y);
        for (var s2 = segs - 1; s2 >= 0; s2--) g.lineTo(rightPts[s2].x, rightPts[s2].y);
        g.closePath();
        g.fill();
        g.restore();

        // 飘逸胸鳍
        var p1 = pts[1];
        var finWave = Math.sin(time * wagSpeed * 0.75 + fish.ph) * 0.25;
        g.fillStyle = "rgba(" + finCol + "," + (0.62 * a).toFixed(3) + ")";
        for (var side = -1; side <= 1; side += 2) {
          g.save();
          g.translate(p1.x + p1.nx * side * fish.width * 0.78, p1.y + p1.ny * side * fish.width * 0.78);
          g.rotate(p1.angle + side * (2.22 + finWave));
          g.beginPath();
          g.ellipse(5.2, 0, 6.5, 2.7, 0, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }

        // 长纱双叉尾鳍
        var tail = pts[segs - 1];
        var preTail = pts[segs - 2];
        var tailAng = Math.atan2(tail.y - preTail.y, tail.x - preTail.x);
        g.fillStyle = "rgba(" + finCol + "," + (0.72 * a).toFixed(3) + ")";
        for (var ts = -1; ts <= 1; ts += 2) {
          g.save();
          g.translate(tail.x, tail.y);
          g.rotate(tailAng + ts * 0.34);
          g.beginPath();
          g.moveTo(0, 0);
          g.quadraticCurveTo(6.5, ts * 3.8, 12.0, ts * 2.5);
          g.quadraticCurveTo(5.6, ts * 0.4, 0, 0);
          g.fill();
          g.restore();
        }

        // 鱼身主体 + 极细轮廓线（保证白底黑底都边缘锐利）
        g.fillStyle = "rgba(" + bodyCol + "," + a.toFixed(3) + ")";
        g.strokeStyle = "rgba(" + outCol + "," + (0.52 * a).toFixed(3) + ")";
        g.lineWidth = 0.85;
        g.beginPath();
        var headTipX = pts[0].x + Math.cos(pts[0].angle) * (fish.width * 0.62);
        var headTipY = pts[0].y + Math.sin(pts[0].angle) * (fish.width * 0.62);
        g.moveTo(headTipX, headTipY);
        for (var li = 0; li < segs; li++) g.lineTo(leftPts[li].x, leftPts[li].y);
        for (var ri = segs - 1; ri >= 0; ri--) g.lineTo(rightPts[ri].x, rightPts[ri].y);
        g.closePath();
        g.fill();
        g.stroke();

        // 醒目锦鲤背斑（红白花斑 / 玄墨金斑）
        g.fillStyle = "rgba(" + markCol + "," + (0.90 * a).toFixed(3) + ")";
        g.beginPath();
        g.ellipse(pts[2].x, pts[2].y, fish.width * 0.86, fish.width * 0.56, pts[2].angle, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.arc(pts[4].x, pts[4].y, fish.width * 0.44, 0, Math.PI * 2);
        g.fill();

        // 两枚微型鱼眼点睛
        g.fillStyle = "rgba(" + outCol + "," + a.toFixed(3) + ")";
        for (var es = -1; es <= 1; es += 2) {
          g.beginPath();
          g.arc(pts[0].x + pts[0].nx * es * (fish.width * 0.48), pts[0].y + pts[0].ny * es * (fish.width * 0.48), 1.0, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
        return pts[0];
      }

      var inst = {
        resize: function (s) { size = s; borderPath = null; outerPath = null; seed(); },
        onTheme: function (p) { palette = p; },
        onIntensity: function (v) { intensity = v; },
        onFocus: function () { boost = Math.min(1, boost + 0.45); },
        onBlur: function () { caret.on = false; },
        onCaret: function (x, y) { caret.on = true; caret.x = x; caret.y = y; },
        onInput: function (len, delta) {
          var now = performance.now();
          boost = Math.min(1, boost + 0.35);
          if (caret.on && typeof delta === "number" && delta > 0 && now - lastCaretAt > 100) {
            lastCaretAt = now;
            addRipple(caret.x, caret.y - 4, 15 + rnd() * 9, false);
          }
        },
        onSubmit: function () {
          boost = 1;
          for (var i = 0; i < fishes.length; i++) fishes[i].speedBoost = 1;
          addRipple(size.ox + size.cardW * 0.22, size.baseY - 6, 36, true);
          addRipple(size.ox + size.cardW * 0.52, size.baseY - 6, 32, true);
          addRipple(size.ox + size.cardW * 0.80, size.baseY - 6, 34, true);
        },
        onHover: function (x, y) {
          hover = { x: x, y: y };
          var now = performance.now();
          if (now - lastHoverAt > 200) {
            lastHoverAt = now;
            var inCard = x > size.ox + 16 && x < size.ox + size.cardW - 16 && y > size.baseY + 14 && y < size.baseY + size.cardH - 14;
            if (!inCard) addRipple(x, y, 22 + rnd() * 10, false);
          }
        },
        onLeave: function () { hover = null; },

        tick: function (dt, time) {
          if (!size.cardW) return;
          ensureBorder();
          var baseVis = palette.alpha * (0.72 + 0.28 * intensity);
          if (dt > 0) boost = Math.max(0, boost - dt * 0.72);

          // 碧玉墨池双层水波边框
          var breath = 0.5 + 0.5 * Math.sin(time * 1.1);
          g.save();
          g.strokeStyle = "rgba(" + palette.waterGlow + "," + ((0.18 + 0.12 * breath + 0.20 * boost) * baseVis).toFixed(3) + ")";
          g.lineWidth = 5.5;
          g.stroke(outerPath);
          g.strokeStyle = "rgba(" + palette.waterBorder + "," + ((0.42 + 0.16 * breath + 0.22 * boost) * baseVis).toFixed(3) + ")";
          g.lineWidth = 1.8;
          g.stroke(borderPath);
          g.restore();

          drawLotusCorner(time, baseVis);

          var now = performance.now();
          for (var fi = 0; fi < fishes.length; fi++) {
            var f = fishes[fi];
            var pad = f.lane;
            var perim = trackLength(size.cardW + pad * 2, size.cardH + pad * 2, CARD_RADIUS + pad);
            if (dt > 0) {
              f.speedBoost = Math.max(0, f.speedBoost - dt * 0.85);
              var spd = f.baseSpeed * (0.78 + 0.45 * intensity) * (1 + f.speedBoost * 1.55 + boost * 0.5);
              f.dist = (f.dist + f.dir * spd * dt + perim) % perim;
            }
            var head = drawKoi(f, time, baseVis);
            if (hover && dt > 0) {
              var dx = hover.x - head.x;
              var dy = hover.y - head.y;
              if (dx * dx + dy * dy < 48 * 48) {
                f.speedBoost = Math.min(1, f.speedBoost + dt * 3.0);
              }
            }
            if (dt > 0 && now - lastRippleAt > 420 && fi < 2) {
              lastRippleAt = now;
              addRipple(head.x, head.y, 18 + rnd() * 9, false);
            }
          }

          // 清晰双环青碧水波涟漪
          g.save();
          for (var ri = ripples.length - 1; ri >= 0; ri--) {
            var rp = ripples[ri];
            if (dt > 0) {
              rp.life += dt;
              if (rp.life >= rp.max) { ripples.splice(ri, 1); continue; }
            }
            var p = clamp01(rp.life / rp.max);
            var ease = 1 - Math.pow(1 - p, 2.2);
            var rad = 3.5 + rp.maxR * ease;
            var ra = (1 - p) * (rp.strong ? 0.62 : 0.44) * baseVis;
            g.strokeStyle = "rgba(" + palette.ripple + "," + ra.toFixed(3) + ")";
            g.lineWidth = rp.strong ? 1.5 : 1.1;
            g.beginPath();
            g.arc(rp.x, rp.y, rad, 0, Math.PI * 2);
            g.stroke();

            if (p > 0.14) {
              var p2 = clamp01((p - 0.14) / 0.86);
              var rad2 = 2.5 + rp.maxR * 0.68 * (1 - Math.pow(1 - p2, 2));
              g.strokeStyle = "rgba(" + palette.ripple + "," + (ra * 0.65).toFixed(3) + ")";
              g.lineWidth = 0.85;
              g.beginPath();
              g.arc(rp.x, rp.y, rad2, 0, Math.PI * 2);
              g.stroke();
            }
          }
          g.restore();
        },

        count: function () { return fishes.length + ripples.length; },
        destroy: function () { fishes = []; ripples = []; borderPath = null; outerPath = null; }
      };

      seed();
      return inst;
    }
  });
})();

/**
 * 自定义皮肤三 · 竹影清风（强化版）
 *
 * 形态：清雅翠竹边框 + 左右 6 竿苍翠墨竹（清晰竹节 + 茂密「个字/介字」竹叶簇）+ 纷飞停歇的鲜明翠竹叶。
 * 交互：鼠标拂过竹林触发明显弹性偏摆与惊落翠叶；打字微风阵阵；发送时清风扫过全林倾摆、竹叶漫空。
 */
(function () {
  "use strict";

  var CARD_RADIUS = 26;

  function makeRandom(seed) {
    var s = seed | 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function cornerDrop(xLocal, cardW) {
    var r = CARD_RADIUS;
    if (xLocal < r) {
      var dx = r - xLocal;
      return r - Math.sqrt(Math.max(0, r * r - dx * dx));
    }
    if (xLocal > cardW - r) {
      var dx2 = xLocal - (cardW - r);
      return r - Math.sqrt(Math.max(0, r * r - dx2 * dx2));
    }
    return 0;
  }

  AgpSkins.register({
    id: "bamboo-wind",
    name: "竹影清风",
    group: "中式意境",
    hint: "左右 6 竿苍翠墨竹摇曳 · 茂密竹叶飘落 · 拂风听竹",
    swatch: "linear-gradient(150deg,#cce6cf 0%,#3c8a52 55%,#1b4d2c 100%)",

    palettes: {
      light: {
        border: "54,126,76",
        stalkFar: "82,138,96",
        stalkNear: "34,94,54",
        node: "18,58,34",
        leafFar: "76,138,90",
        leafNear: "30,96,52",
        leafBright: "56,138,72",
        alpha: 0.96
      },
      dark: {
        border: "88,186,124",
        stalkFar: "68,144,98",
        stalkNear: "108,204,144",
        node: "178,240,198",
        leafFar: "82,168,116",
        leafNear: "126,222,160",
        leafBright: "168,242,190",
        alpha: 0.96
      }
    },

    init: function (api) {
      var g = api.g;
      var size = api.size;
      var palette = api.palette;
      var intensity = api.intensity;

      var rnd = makeRandom(202612153);
      var stalks = [];
      var leaves = [];
      var caretLeaves = [];
      var hover = null;
      var lastHoverX = 0;
      var hoverVel = 0;
      var gust = 0;
      var caret = { on: false, x: 0, y: 0 };
      var lastCaretAt = 0;
      var lastRustleAt = 0;
      var borderPath = null;
      var borderKey = "";
      // 复用竹竿节点缓冲，避免 60fps 每帧新建对象
      var stalkPts = [];
      for (var _si = 0; _si < 6; _si++) stalkPts.push({ x: 0, y: 0, ang: 0 });

      function ensureBorder() {
        var key = size.ox + ":" + size.baseY + ":" + size.cardW + ":" + size.cardH;
        if (borderPath && borderKey === key) return;
        var p = new Path2D();
        if (typeof p.roundRect === "function") p.roundRect(size.ox - 1.5, size.baseY - 1.5, size.cardW + 3, size.cardH + 3, CARD_RADIUS + 1.5);
        else p.rect(size.ox - 1.5, size.baseY - 1.5, size.cardW + 3, size.cardH + 3);
        borderPath = p;
        borderKey = key;
      }

      function buildStalks() {
        var l = size.ox;
        var r = size.ox + size.cardW;
        var by = size.baseY;
        stalks = [
          // 左侧 3 竿（远中近层次饱满）
          {
            baseX: l - 4, baseY: by + 22, len: 112, baseAngle: -1.36, segs: 4,
            far: true, bend: 0, bendVel: 0, ph: 0.2,
            clusters: [
              { seg: 2, angles: [-0.45, -0.05, 0.35], sizes: [20, 26, 18] },
              { seg: 3, angles: [-0.65, -0.22, 0.18], sizes: [22, 28, 20] },
              { seg: 4, angles: [-0.82, -0.36, 0.08], sizes: [18, 24, 17] }
            ]
          },
          {
            baseX: l + 12, baseY: by + 12, len: 98, baseAngle: -1.20, segs: 4,
            far: false, bend: 0, bendVel: 0, ph: 1.3,
            clusters: [
              { seg: 1, angles: [-0.25, 0.18], sizes: [18, 22] },
              { seg: 2, angles: [-0.42, 0.02, 0.42], sizes: [22, 29, 20] },
              { seg: 3, angles: [-0.62, -0.18, 0.24], sizes: [24, 31, 21] },
              { seg: 4, angles: [-0.80, -0.35, 0.10], sizes: [20, 26, 18] }
            ]
          },
          {
            baseX: l + 32, baseY: by + 4, len: 74, baseAngle: -1.04, segs: 3,
            far: false, bend: 0, bendVel: 0, ph: 2.4,
            clusters: [
              { seg: 2, angles: [-0.30, 0.14, 0.52], sizes: [19, 25, 17] },
              { seg: 3, angles: [-0.55, -0.12, 0.28], sizes: [21, 27, 18] }
            ]
          },
          // 右侧 3 竿（向左回望呼应）
          {
            baseX: r + 4, baseY: by + 22, len: 108, baseAngle: -1.80, segs: 4,
            far: true, bend: 0, bendVel: 0, ph: 0.9,
            clusters: [
              { seg: 2, angles: [2.75, 3.16, 3.56], sizes: [20, 26, 18] },
              { seg: 3, angles: [2.52, 2.94, 3.36], sizes: [22, 28, 19] },
              { seg: 4, angles: [2.36, 2.80], sizes: [18, 24] }
            ]
          },
          {
            baseX: r - 14, baseY: by + 10, len: 94, baseAngle: -1.96, segs: 4,
            far: false, bend: 0, bendVel: 0, ph: 2.1,
            clusters: [
              { seg: 2, angles: [2.70, 3.10, 3.50], sizes: [21, 28, 19] },
              { seg: 3, angles: [2.46, 2.88, 3.30], sizes: [23, 30, 20] },
              { seg: 4, angles: [2.28, 2.72, 3.12], sizes: [19, 25, 17] }
            ]
          },
          {
            baseX: r - 36, baseY: by + 4, len: 68, baseAngle: -2.10, segs: 3,
            far: false, bend: 0, bendVel: 0, ph: 3.3,
            clusters: [
              { seg: 2, angles: [2.62, 3.04, 3.45], sizes: [18, 24, 16] },
              { seg: 3, angles: [2.38, 2.80], sizes: [20, 26] }
            ]
          }
        ];
      }

      function spawnLeaf(x, y, burst) {
        if (leaves.length >= 36) leaves.shift();
        var fromLeft = x !== undefined ? false : rnd() < 0.62;
        leaves.push({
          x: x !== undefined ? x : (fromLeft ? (size.ox + 10 + rnd() * 120) : (size.ox + size.cardW - 120 + rnd() * 110)),
          y: y !== undefined ? y : (size.baseY - 62 - rnd() * 44),
          vx: burst ? (42 + rnd() * 68) : (14 + rnd() * 20),
          vy: burst ? (-12 + rnd() * 22) : (14 + rnd() * 14),
          len: 14 + rnd() * 10,
          rot: (rnd() - 0.5) * 1.4,
          spin: (rnd() - 0.5) * 2.0,
          sway: 1.5 + rnd() * 1.5,
          ph: rnd() * Math.PI * 2,
          life: 0,
          max: burst ? (2.0 + rnd() * 1.2) : (4.2 + rnd() * 2.2),
          far: rnd() < 0.32,
          rested: false
        });
      }

      function seed() {
        buildStalks();
        leaves = [];
        caretLeaves = [];
        for (var i = 0; i < 14; i++) {
          spawnLeaf(
            size.ox + 26 + rnd() * Math.max(40, size.cardW - 52),
            size.baseY - 6 - rnd() * 76,
            false
          );
          leaves[leaves.length - 1].life = rnd() * 1.6;
        }
      }

      /** 国画竹叶（饱满叶身 + 微弧叶尖 + 浅叶脉） */
      function drawLeafShape(x, y, len, angle, color, alpha) {
        if (alpha <= 0.01) return;
        var w = len * 0.21;
        g.save();
        g.translate(x, y);
        g.rotate(angle);
        g.fillStyle = "rgba(" + color + "," + clamp01(alpha).toFixed(3) + ")";
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(len * 0.36, -w, len, 0);
        g.quadraticCurveTo(len * 0.36, w, 0, 0);
        g.closePath();
        g.fill();
        g.restore();
      }

      function drawStalk(st, dt, time, baseVis) {
        var breeze = Math.sin(time * 1.05 + st.ph) * 0.065 + Math.sin(time * 2.3 + st.ph * 1.7) * 0.022 + gust * 0.20;
        if (dt > 0) {
          var force = -st.bend * 16 - st.bendVel * 3.8;
          st.bendVel += force * dt;
          st.bend += st.bendVel * dt;
        }
        var totalBend = breeze + st.bend;
        var segLen = st.len / st.segs;
        var pts = stalkPts;
        pts[0].x = st.baseX; pts[0].y = st.baseY; pts[0].ang = st.baseAngle;

        for (var i = 1; i <= st.segs; i++) {
          var prev = pts[i - 1];
          var t = i / st.segs;
          var ang = st.baseAngle + totalBend * (t * t * 1.55) + (st.baseAngle < -1.57 ? -0.06 : 0.06) * t;
          pts[i].x = prev.x + Math.cos(ang) * segLen;
          pts[i].y = prev.y + Math.sin(ang) * segLen;
          pts[i].ang = ang;
        }

        if (hover && dt > 0 && Math.abs(hoverVel) > 20) {
          var mid = pts[Math.min(2, st.segs)];
          var dx = hover.x - mid.x;
          var dy = hover.y - mid.y;
          if (dx * dx + dy * dy < 68 * 68) {
            st.bendVel += Math.max(-3.0, Math.min(3.0, hoverVel * 0.0028));
            var now = performance.now();
            if (now - lastRustleAt > 180) {
              lastRustleAt = now;
              var topPt = pts[st.segs];
              spawnLeaf(topPt.x, topPt.y, false);
              spawnLeaf(mid.x, mid.y, false);
            }
          }
        }

        var stalkCol = st.far ? palette.stalkFar : palette.stalkNear;
        var leafCol = st.far ? palette.leafFar : palette.leafNear;
        var alphaBase = (st.far ? 0.58 : 0.88) * baseVis;

        g.save();
        g.lineCap = "round";
        for (var s = 0; s < st.segs; s++) {
          var p0 = pts[s];
          var p1 = pts[s + 1];
          var lw = (st.far ? 2.4 : 3.8) * (1 - s * 0.14);
          var a1 = alphaBase * (1 - s * 0.06);
          // 仅底节 s===0 需要透明渐入渐变，中高节直接用纯色，每帧省掉 16 次 createLinearGradient
          if (s === 0) {
            var sg = g.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
            sg.addColorStop(0, "rgba(" + stalkCol + ",0)");
            sg.addColorStop(0.28, "rgba(" + stalkCol + "," + a1.toFixed(3) + ")");
            sg.addColorStop(1, "rgba(" + stalkCol + "," + (a1 * 0.92).toFixed(3) + ")");
            g.strokeStyle = sg;
          } else {
            g.strokeStyle = "rgba(" + stalkCol + "," + (a1 * 0.96).toFixed(3) + ")";
          }
          g.lineWidth = lw;
          g.beginPath();
          g.moveTo(p0.x, p0.y);
          g.lineTo(p1.x, p1.y);
          g.stroke();

          if (s >= 1) {
            var nx = -Math.sin(p0.ang);
            var ny = Math.cos(p0.ang);
            g.strokeStyle = "rgba(" + palette.node + "," + clamp01(alphaBase * 1.15).toFixed(3) + ")";
            g.lineWidth = 1.6;
            g.beginPath();
            g.moveTo(p0.x - nx * (lw * 0.85 + 1.4), p0.y - ny * (lw * 0.85 + 1.4));
            g.lineTo(p0.x + nx * (lw * 0.85 + 1.4), p0.y + ny * (lw * 0.85 + 1.4));
            g.stroke();
          }
        }

        for (var ci = 0; ci < st.clusters.length; ci++) {
          var cl = st.clusters[ci];
          var anchor = pts[Math.min(cl.seg, st.segs)];
          var flutter = Math.sin(time * 2.5 + st.ph + ci * 1.2) * 0.11 + gust * 0.28;
          for (var li = 0; li < cl.angles.length; li++) {
            var la = cl.angles[li] + totalBend * 0.95 + flutter;
            var col = (!st.far && li === 1) ? palette.leafBright : leafCol;
            drawLeafShape(anchor.x, anchor.y, cl.sizes[li], la, col, alphaBase * (1.0 - li * 0.08));
          }
        }
        g.restore();
      }

      var inst = {
        resize: function (s) { size = s; borderPath = null; seed(); },
        onTheme: function (p) { palette = p; },
        onIntensity: function (v) { intensity = v; },
        onFocus: function () { gust = Math.min(1, gust + 0.35); },
        onBlur: function () { caret.on = false; },
        onCaret: function (x, y) { caret.on = true; caret.x = x; caret.y = y; },
        onInput: function (len, delta) {
          var now = performance.now();
          gust = Math.min(1, gust + 0.18);
          if (caret.on && typeof delta === "number" && delta > 0 && now - lastCaretAt > 140) {
            lastCaretAt = now;
            if (caretLeaves.length >= 14) caretLeaves.shift();
            caretLeaves.push({
              x: caret.x + (rnd() - 0.5) * 12,
              y: caret.y - 16 - rnd() * 6,
              vx: 14 + rnd() * 18,
              vy: 12 + rnd() * 10,
              rot: (rnd() - 0.5) * 1.2,
              spin: (rnd() - 0.5) * 2.4,
              len: 10 + rnd() * 5,
              life: 0,
              max: 1.15 + rnd() * 0.5
            });
          }
        },
        onSubmit: function () {
          gust = 1;
          for (var i = 0; i < stalks.length; i++) stalks[i].bendVel += 2.4;
          for (var k = 0; k < 12; k++) {
            spawnLeaf(size.ox + 20 + rnd() * Math.max(40, size.cardW - 60), size.baseY - 10 - rnd() * 56, true);
          }
        },
        onHover: function (x, y) {
          if (hover) hoverVel = hoverVel * 0.4 + (x - lastHoverX) * 50 * 0.6;
          lastHoverX = x;
          hover = { x: x, y: y };
        },
        onLeave: function () { hover = null; hoverVel = 0; },

        tick: function (dt, time) {
          if (!size.cardW) return;
          ensureBorder();
          var baseVis = palette.alpha * (0.72 + 0.28 * intensity);
          if (dt > 0) {
            gust = Math.max(0, gust - dt * 1.1);
            hoverVel *= Math.pow(0.08, dt);
          }

          // 清翠竹韵呼吸外框
          g.save();
          g.strokeStyle = "rgba(" + palette.border + "," + ((0.30 + 0.12 * Math.sin(time * 0.9) + 0.22 * gust) * baseVis).toFixed(3) + ")";
          g.lineWidth = 1.6;
          g.stroke(borderPath);
          g.restore();

          for (var i = 0; i < stalks.length; i++) drawStalk(stalks[i], dt, time, baseVis);

          var targetCount = Math.max(10, Math.round(18 * (0.5 + 0.5 * intensity)));
          if (dt > 0 && leaves.length < targetCount && rnd() < dt * 1.6) spawnLeaf();

          for (var li = leaves.length - 1; li >= 0; li--) {
            var lf = leaves[li];
            if (dt > 0) {
              lf.life += dt;
              if (lf.life >= lf.max) { leaves.splice(li, 1); continue; }
              if (!lf.rested) {
                lf.x += (lf.vx + Math.sin(time * lf.sway + lf.ph) * 18 + gust * 62) * dt;
                lf.y += lf.vy * dt;
                lf.rot += lf.spin * dt;
                var xLocal = lf.x - size.ox;
                if (xLocal > 14 && xLocal < size.cardW - 14) {
                  var groundY = size.baseY + cornerDrop(xLocal, size.cardW) - 1.2;
                  if (lf.y >= groundY && lf.y <= groundY + 12 && gust < 0.45) {
                    lf.y = groundY;
                    lf.rested = true;
                    lf.rot = (rnd() - 0.5) * 0.4;
                  }
                }
              } else if (gust > 0.5 || (hover && Math.abs(hover.x - lf.x) < 34 && Math.abs(hover.y - lf.y) < 24)) {
                lf.rested = false;
                lf.vx = 36 + rnd() * 44;
                lf.vy = -(20 + rnd() * 26);
              }
              if (lf.x > size.ox + size.cardW + 28 || lf.y > size.baseY + 46) {
                leaves.splice(li, 1);
                continue;
              }
            }
            var fadeIn = clamp01(lf.life / 0.30);
            var fadeOut = clamp01((lf.max - lf.life) / 0.75);
            var edgeFade = clamp01(Math.min((lf.x - (size.ox - 24)) / 22, (size.ox + size.cardW + 24 - lf.x) / 22));
            var la = (lf.far ? 0.58 : 0.88) * baseVis * fadeIn * fadeOut * edgeFade;
            drawLeafShape(lf.x, lf.y, lf.len, lf.rot, lf.far ? palette.leafFar : palette.leafBright, la);
          }

          for (var ci = caretLeaves.length - 1; ci >= 0; ci--) {
            var cl = caretLeaves[ci];
            if (dt > 0) {
              cl.life += dt;
              if (cl.life >= cl.max) { caretLeaves.splice(ci, 1); continue; }
              cl.x += cl.vx * dt;
              cl.y += cl.vy * dt;
              cl.rot += cl.spin * dt;
            }
            drawLeafShape(cl.x, cl.y, cl.len, cl.rot, palette.leafBright, (1 - clamp01(cl.life / cl.max)) * 0.52 * baseVis);
          }
        },

        count: function () { return stalks.length + leaves.length + caretLeaves.length; },
        destroy: function () { stalks = []; leaves = []; caretLeaves = []; borderPath = null; }
      };

      seed();
      return inst;
    }
  });
})();

/**
 * 自定义皮肤四 · 桃源落英（强化版）
 *
 * 形态：粉霞呼吸外框 + 左右双枝苍劲盛放桃树（7 朵饱满渐层桃花 + 嫣红花蕾）+ 高对比绯粉桃花瓣纷落堆积顶沿。
 * 交互：指针轻扫顶沿花带掀起漫天飞花；打字光标旁飘落微瓣；回车发送时枝头震颤、春风花雨齐扬。
 */
(function () {
  "use strict";

  var CARD_RADIUS = 26;

  function makeRandom(seed) {
    var s = seed | 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function cornerDrop(xLocal, cardW) {
    var r = CARD_RADIUS;
    if (xLocal < r) {
      var dx = r - xLocal;
      return r - Math.sqrt(Math.max(0, r * r - dx * dx));
    }
    if (xLocal > cardW - r) {
      var dx2 = xLocal - (cardW - r);
      return r - Math.sqrt(Math.max(0, r * r - dx2 * dx2));
    }
    return 0;
  }

  AgpSkins.register({
    id: "peach-blossom",
    name: "桃源落英",
    group: "中式意境",
    hint: "左右双枝桃花盛放 · 绯粉花雨堆积 · 拂袖漫天飞花",
    swatch: "linear-gradient(150deg,#ffd6e2 0%,#eb7299 55%,#c43b68 100%)",

    palettes: {
      light: {
        border: "218,92,132",
        glow: "242,146,176",
        branch: "78,52,48",
        petalLight: "248,158,186",
        petalMid: "234,104,144",
        petalDeep: "204,64,108",
        petalEdge: "178,48,88",
        blossomCenter: "196,52,96",
        stamen: "232,168,36",
        bud: "212,68,112",
        alpha: 0.96
      },
      dark: {
        border: "244,132,172",
        glow: "248,154,188",
        branch: "162,126,120",
        petalLight: "255,212,228",
        petalMid: "248,154,186",
        petalDeep: "232,98,142",
        petalEdge: "255,186,210",
        blossomCenter: "218,74,122",
        stamen: "252,208,92",
        bud: "246,126,166",
        alpha: 0.96
      }
    },

    init: function (api) {
      var g = api.g;
      var size = api.size;
      var palette = api.palette;
      var intensity = api.intensity;

      var rnd = makeRandom(202612154);
      var petals = [];
      var rested = [];
      var caretPetals = [];
      var hover = null;
      var lastHoverX = 0;
      var hoverVel = 0;
      var gust = 0;
      var branchShake = 0;
      var caret = { on: false, x: 0, y: 0 };
      var lastCaretAt = 0;
      var borderPath = null;
      var outerPath = null;
      var borderKey = "";
      var blossomSprite = null;
      var blossomKey = "";

      function ensureBorder() {
        var key = size.ox + ":" + size.baseY + ":" + size.cardW + ":" + size.cardH;
        if (borderPath && borderKey === key) return;
        var p1 = new Path2D();
        var p2 = new Path2D();
        if (typeof p1.roundRect === "function") {
          p1.roundRect(size.ox - 1.5, size.baseY - 1.5, size.cardW + 3, size.cardH + 3, CARD_RADIUS + 1.5);
          p2.roundRect(size.ox - 5, size.baseY - 5, size.cardW + 10, size.cardH + 10, CARD_RADIUS + 5);
        } else {
          p1.rect(size.ox - 1.5, size.baseY - 1.5, size.cardW + 3, size.cardH + 3);
          p2.rect(size.ox - 5, size.baseY - 5, size.cardW + 10, size.cardH + 10);
        }
        borderPath = p1;
        outerPath = p2;
        borderKey = key;
      }

      function spawnPetal(p, initial, burst) {
        var span = Math.max(40, size.cardW + 28);
        var depth = rnd() < 0.30 ? 0 : (rnd() < 0.68 ? 1 : 2);
        p.depth = depth;
        p.x = burst ? (size.ox + 16 + rnd() * Math.max(40, size.cardW - 32)) : (size.ox - 10 + rnd() * span);
        p.y = initial ? (4 + rnd() * Math.max(18, size.baseY - 8)) : (burst ? (size.baseY - 4 - rnd() * 34) : (-10 - rnd() * 36));
        p.vx = burst ? (34 + rnd() * 72) : (8 + rnd() * 14);
        p.vy = burst ? (-(22 + rnd() * 42)) : ((depth === 0 ? 15 : depth === 1 ? 20 : 25) + rnd() * 8);
        p.r = depth === 0 ? (3.8 + rnd() * 1.4) : depth === 1 ? (5.0 + rnd() * 1.7) : (6.2 + rnd() * 1.9);
        p.rot = rnd() * Math.PI * 2;
        p.spin = (rnd() - 0.5) * 2.4;
        p.flip = rnd() * Math.PI * 2;
        p.flipSpd = 1.8 + rnd() * 2.4;
        p.sway = 1.0 + rnd() * 1.1;
        p.ph = rnd() * Math.PI * 2;
        p.tone = rnd();
        p.a = (depth === 0 ? 0.58 : depth === 1 ? 0.80 : 0.94);
        p.burst = !!burst;
        return p;
      }

      function seed() {
        petals = [];
        rested = [];
        caretPetals = [];
        for (var i = 0; i < 38; i++) petals.push(spawnPetal({}, true, false));
        var count = Math.min(30, Math.max(14, Math.round(size.cardW / 24)));
        for (var k = 0; k < count; k++) {
          var xl = 18 + ((size.cardW - 36) / Math.max(1, count - 1)) * k + (rnd() - 0.5) * 16;
          xl = Math.max(16, Math.min(size.cardW - 16, xl));
          rested.push({
            x: size.ox + xl,
            y: size.baseY + cornerDrop(xl, size.cardW) - 0.8 - rnd() * 3.0,
            r: 4.5 + rnd() * 2.2,
            rot: (rnd() - 0.5) * 1.2,
            tone: rnd(),
            a: 0.82 + rnd() * 0.16,
            age: rnd() * 4,
            maxAge: 16 + rnd() * 10
          });
        }
      }

      function drawPetal(x, y, r, rot, flipScale, tone, alpha) {
        if (alpha <= 0.01) return;
        var col = tone < 0.35 ? palette.petalLight : (tone < 0.78 ? palette.petalMid : palette.petalDeep);
        g.save();
        g.translate(x, y);
        g.rotate(rot);
        g.scale(1, Math.max(0.32, Math.abs(flipScale)));
        g.fillStyle = "rgba(" + col + "," + clamp01(alpha).toFixed(3) + ")";
        g.strokeStyle = "rgba(" + palette.petalEdge + "," + clamp01(alpha * 0.42).toFixed(3) + ")";
        g.lineWidth = 0.65;
        g.beginPath();
        g.moveTo(0, r * 0.88);
        g.bezierCurveTo(-r * 0.98, r * 0.38, -r * 0.92, -r * 0.78, -r * 0.18, -r * 0.94);
        g.quadraticCurveTo(0, -r * 0.62, r * 0.18, -r * 0.94);
        g.bezierCurveTo(r * 0.92, -r * 0.78, r * 0.98, r * 0.38, 0, r * 0.88);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }

      /** 2x HiDPI 离屏盛放桃花 Sprite（7 朵桃花每帧仅 7 次 drawImage，省去 35 次贝塞尔+描边） */
      function ensureBlossomSprite() {
        var key = palette.petalLight + "|" + palette.petalMid + "|" + palette.blossomCenter + "|" + palette.stamen;
        if (blossomSprite && blossomKey === key) return blossomSprite;
        var sz = 64;
        var c = document.createElement("canvas");
        c.width = sz;
        c.height = sz;
        var bg = c.getContext("2d");
        if (!bg) return null;
        var half = sz * 0.5;
        var rad = 20;
        bg.translate(half, half);
        for (var i = 0; i < 5; i++) {
          bg.save();
          bg.rotate((i * Math.PI * 2) / 5);
          bg.translate(0, -rad * 0.62);
          var col = i % 2 === 0 ? palette.petalLight : palette.petalMid;
          var r = rad * 0.56;
          bg.fillStyle = "rgba(" + col + ",1)";
          bg.strokeStyle = "rgba(" + palette.petalEdge + ",0.42)";
          bg.lineWidth = 1.1;
          bg.beginPath();
          bg.moveTo(0, r * 0.88);
          bg.bezierCurveTo(-r * 0.98, r * 0.38, -r * 0.92, -r * 0.78, -r * 0.18, -r * 0.94);
          bg.quadraticCurveTo(0, -r * 0.62, r * 0.18, -r * 0.94);
          bg.bezierCurveTo(r * 0.92, -r * 0.78, r * 0.98, r * 0.38, 0, r * 0.88);
          bg.closePath();
          bg.fill();
          bg.stroke();
          bg.restore();
        }
        bg.fillStyle = "rgba(" + palette.blossomCenter + ",0.85)";
        bg.beginPath(); bg.arc(0, 0, rad * 0.30, 0, Math.PI * 2); bg.fill();
        bg.fillStyle = "rgba(" + palette.stamen + ",1)";
        for (var s = 0; s < 5; s++) {
          var sa = (s * Math.PI * 2) / 5 + 0.3;
          bg.beginPath(); bg.arc(Math.cos(sa) * rad * 0.28, Math.sin(sa) * rad * 0.28, rad * 0.12, 0, Math.PI * 2); bg.fill();
        }
        blossomSprite = c;
        blossomKey = key;
        return blossomSprite;
      }

      function drawBlossom(x, y, rad, rot, alpha) {
        var sp = ensureBlossomSprite();
        if (!sp) return;
        var drawSize = rad * 3.2;
        g.save();
        g.translate(x, y);
        g.rotate(rot);
        g.globalAlpha = clamp01(alpha);
        g.drawImage(sp, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
        g.restore();
      }

      /** 左右双枝盛放桃树 */
      function drawBranches(time, baseVis) {
        var sway = Math.sin(time * 0.95) * 4.0 + Math.sin(time * 13) * branchShake * 4.8 + gust * 10;

        g.save();
        g.lineCap = "round";
        // ---- 左主枝 ----
        var lx0 = size.ox - 12;
        var ly0 = size.baseY - 88;
        var lx1 = size.ox + 58 + sway * 0.45;
        var ly1 = size.baseY - 64 + sway * 0.22;
        var lx2 = size.ox + 148 + sway;
        var ly2 = size.baseY - 40 + sway * 0.36;

        var lg = g.createLinearGradient(lx0, ly0, lx2, ly2);
        lg.addColorStop(0, "rgba(" + palette.branch + ",0)");
        lg.addColorStop(0.18, "rgba(" + palette.branch + "," + (0.86 * baseVis).toFixed(3) + ")");
        lg.addColorStop(1, "rgba(" + palette.branch + "," + (0.58 * baseVis).toFixed(3) + ")");
        g.strokeStyle = lg;
        g.lineWidth = 3.4;
        g.beginPath();
        g.moveTo(lx0, ly0);
        g.quadraticCurveTo(lx1, ly1, lx2, ly2);
        g.stroke();

        // 左枝上下两个分叉嫩枝
        var bx = size.ox + 54 + sway * 0.48;
        var by = size.baseY - 62 + sway * 0.22;
        g.lineWidth = 1.9;
        g.beginPath();
        g.moveTo(bx, by);
        g.quadraticCurveTo(bx + 22, by - 18, bx + 48 + sway * 0.4, by - 24);
        g.moveTo(bx + 30, by + 10);
        g.quadraticCurveTo(bx + 42, by + 26, bx + 64 + sway * 0.5, by + 32);
        g.stroke();

        drawBlossom(size.ox + 34 + sway * 0.28, size.baseY - 70 + sway * 0.14, 11.2, 0.2, 0.94 * baseVis);
        drawBlossom(size.ox + 82 + sway * 0.62, size.baseY - 56 + sway * 0.25, 9.6, 1.0, 0.92 * baseVis);
        drawBlossom(bx + 40 + sway * 0.36, by - 21, 8.2, -0.4, 0.90 * baseVis);
        drawBlossom(size.ox + 124 + sway * 0.85, size.baseY - 45 + sway * 0.32, 7.6, 0.7, 0.88 * baseVis);
        drawBlossom(bx + 56 + sway * 0.46, by + 28, 7.2, 1.5, 0.86 * baseVis);

        g.fillStyle = "rgba(" + palette.bud + "," + (0.90 * baseVis).toFixed(3) + ")";
        g.beginPath();
        g.ellipse(lx2 + 2, ly2, 4.2, 2.6, 0.28, 0, Math.PI * 2);
        g.fill();

        // ---- 右侧斜逸小桃枝（平衡构图） ----
        if (size.cardW >= 260) {
          var rx0 = size.ox + size.cardW + 10;
          var ry0 = size.baseY - 72;
          var rx1 = size.ox + size.cardW - 36 + sway * 0.4;
          var ry1 = size.baseY - 56 + sway * 0.18;
          var rx2 = size.ox + size.cardW - 92 + sway * 0.75;
          var ry2 = size.baseY - 42 + sway * 0.26;
          var rg = g.createLinearGradient(rx0, ry0, rx2, ry2);
          rg.addColorStop(0, "rgba(" + palette.branch + ",0)");
          rg.addColorStop(0.24, "rgba(" + palette.branch + "," + (0.78 * baseVis).toFixed(3) + ")");
          rg.addColorStop(1, "rgba(" + palette.branch + "," + (0.50 * baseVis).toFixed(3) + ")");
          g.strokeStyle = rg;
          g.lineWidth = 2.5;
          g.beginPath();
          g.moveTo(rx0, ry0);
          g.quadraticCurveTo(rx1, ry1, rx2, ry2);
          g.stroke();

          drawBlossom(size.ox + size.cardW - 34 + sway * 0.35, size.baseY - 58 + sway * 0.16, 9.2, -0.3, 0.90 * baseVis);
          drawBlossom(size.ox + size.cardW - 72 + sway * 0.62, size.baseY - 47 + sway * 0.22, 7.6, 0.9, 0.88 * baseVis);
          g.fillStyle = "rgba(" + palette.bud + "," + (0.88 * baseVis).toFixed(3) + ")";
          g.beginPath();
          g.ellipse(rx2 - 2, ry2, 3.6, 2.2, -0.3, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }

      var inst = {
        resize: function (s) { size = s; borderPath = null; outerPath = null; seed(); },
        onTheme: function (p) { palette = p; blossomSprite = null; blossomKey = ""; },
        onIntensity: function (v) { intensity = v; },
        onFocus: function () { branchShake = Math.min(1, branchShake + 0.45); },
        onBlur: function () { caret.on = false; },
        onCaret: function (x, y) { caret.on = true; caret.x = x; caret.y = y; },
        onInput: function (len, delta) {
          var now = performance.now();
          if (caret.on && typeof delta === "number" && delta > 0 && now - lastCaretAt > 110) {
            lastCaretAt = now;
            if (caretPetals.length >= 16) caretPetals.shift();
            caretPetals.push({
              x: caret.x + (rnd() - 0.5) * 12,
              y: caret.y - 16 - rnd() * 6,
              vx: (rnd() - 0.3) * 20,
              vy: 14 + rnd() * 12,
              r: 3.4 + rnd() * 1.4,
              rot: rnd() * 6.28,
              spin: (rnd() - 0.5) * 2.8,
              tone: rnd(),
              life: 0,
              max: 1.1 + rnd() * 0.5
            });
          }
        },
        onSubmit: function () {
          gust = 1;
          branchShake = 1;
          for (var i = 0; i < rested.length; i++) {
            var rp = rested[i];
            if (petals.length < 64) {
              petals.push({
                depth: 2, x: rp.x, y: rp.y,
                vx: 44 + rnd() * 76, vy: -(28 + rnd() * 44),
                r: rp.r, rot: rp.rot, spin: (rnd() - 0.5) * 6,
                flip: rnd() * 6.28, flipSpd: 3.8 + rnd() * 2,
                sway: 1.3, ph: rnd() * 6.28, tone: rp.tone, a: rp.a, burst: true
              });
            }
          }
          rested = [];
          for (var k = 0; k < 14; k++) {
            if (petals.length < 72) petals.push(spawnPetal({}, false, true));
          }
        },
        onHover: function (x, y) {
          if (hover) hoverVel = hoverVel * 0.45 + (x - lastHoverX) * 55 * 0.55;
          lastHoverX = x;
          hover = { x: x, y: y };
        },
        onLeave: function () { hover = null; hoverVel = 0; },

        tick: function (dt, time) {
          if (!size.cardW) return;
          ensureBorder();
          var baseVis = palette.alpha * (0.72 + 0.28 * intensity);
          if (dt > 0) {
            gust = Math.max(0, gust - dt * 1.1);
            branchShake = Math.max(0, branchShake - dt * 1.7);
            hoverVel *= Math.pow(0.08, dt);
          }

          // 柔美桃霞呼吸外框
          var breath = 0.5 + 0.5 * Math.sin(time * 0.9);
          g.save();
          g.strokeStyle = "rgba(" + palette.glow + "," + ((0.18 + 0.12 * breath + 0.22 * gust) * baseVis).toFixed(3) + ")";
          g.lineWidth = 5.0;
          g.stroke(outerPath);
          g.strokeStyle = "rgba(" + palette.border + "," + ((0.38 + 0.14 * breath + 0.22 * gust) * baseVis).toFixed(3) + ")";
          g.lineWidth = 1.6;
          g.stroke(borderPath);
          g.restore();

          drawBranches(time, baseVis);

          // 顶沿停歇花带
          for (var ri = rested.length - 1; ri >= 0; ri--) {
            var rp = rested[ri];
            if (dt > 0) {
              rp.age += dt;
              if (rp.age >= rp.maxAge) { rested.splice(ri, 1); continue; }
              if (hover && Math.abs(hover.x - rp.x) < 34 && Math.abs(hover.y - rp.y) < 26) {
                var dir = hoverVel >= 0 ? 1 : -1;
                var spd = Math.min(110, 30 + Math.abs(hoverVel) * 0.16);
                if (petals.length < 64) {
                  petals.push({
                    depth: 2, x: rp.x, y: rp.y - 1.5,
                    vx: dir * spd + (rnd() - 0.5) * 24, vy: -(20 + rnd() * 32),
                    r: rp.r, rot: rp.rot, spin: dir * (3.0 + rnd() * 4.0),
                    flip: rnd() * 6.28, flipSpd: 3.4, sway: 1.2, ph: rnd() * 6.28,
                    tone: rp.tone, a: rp.a, burst: true
                  });
                }
                rested.splice(ri, 1);
                continue;
              }
            }
            var rFade = clamp01((rp.maxAge - rp.age) / 2.0);
            drawPetal(rp.x, rp.y, rp.r, rp.rot, 0.62, rp.tone, rp.a * baseVis * rFade);
          }

          // 空中三层景深绯粉花瓣
          var activeCount = Math.max(20, Math.round(38 * (0.5 + 0.5 * intensity)));
          var maxRested = Math.min(32, Math.max(14, Math.round(size.cardW / 22)));
          for (var pi = petals.length - 1; pi >= 0; pi--) {
            var pt = petals[pi];
            if (!pt.burst && pi >= activeCount) continue;
            if (dt > 0) {
              if (pt.burst) {
                pt.vy += 46 * dt;
                pt.vx *= Math.pow(0.45, dt);
              }
              pt.x += (pt.vx + Math.sin(time * pt.sway + pt.ph) * (12 + pt.depth * 3.5) + gust * 68) * dt;
              pt.y += pt.vy * dt * (0.75 + 0.4 * intensity);
              pt.rot += pt.spin * dt;
              pt.flip += pt.flipSpd * dt;

              var xl = pt.x - size.ox;
              if (!pt.burst && xl > 16 && xl < size.cardW - 16 && gust < 0.3) {
                var groundY = size.baseY + cornerDrop(xl, size.cardW) - 1.0;
                if (pt.y >= groundY && pt.y <= groundY + 9) {
                  if (rested.length < maxRested && rnd() < 0.65) {
                    rested.push({
                      x: pt.x, y: groundY - rnd() * 2.8, r: pt.r,
                      rot: (rnd() - 0.5) * 1.2, tone: pt.tone, a: Math.max(0.78, pt.a),
                      age: 0, maxAge: 14 + rnd() * 10
                    });
                  }
                  spawnPetal(pt, false, false);
                  continue;
                }
              }

              if (pt.y > size.baseY + 58 || pt.x < size.ox - 28 || pt.x > size.ox + size.cardW + 28) {
                if (pt.burst) { petals.splice(pi, 1); continue; }
                spawnPetal(pt, false, false);
                continue;
              }
            }
            var topFade = clamp01(pt.y / 18);
            var sideFade = clamp01(Math.min((pt.x - (size.ox - 24)) / 18, (size.ox + size.cardW + 24 - pt.x) / 18));
            var lowFade = pt.y > size.baseY + 5 ? clamp01(1 - (pt.y - size.baseY - 5) / 26) : 1;
            var pa = pt.a * baseVis * topFade * sideFade * lowFade;
            drawPetal(pt.x, pt.y, pt.r, pt.rot, Math.cos(pt.flip), pt.tone, pa);
          }

          for (var ci = caretPetals.length - 1; ci >= 0; ci--) {
            var cp = caretPetals[ci];
            if (dt > 0) {
              cp.life += dt;
              if (cp.life >= cp.max) { caretPetals.splice(ci, 1); continue; }
              cp.x += cp.vx * dt;
              cp.y += cp.vy * dt;
              cp.rot += cp.spin * dt;
            }
            drawPetal(cp.x, cp.y, cp.r, cp.rot, 0.82, cp.tone, (1 - clamp01(cp.life / cp.max)) * 0.58 * baseVis);
          }
        },

        count: function () { return petals.length + rested.length + caretPetals.length; },
        destroy: function () { petals = []; rested = []; caretPetals = []; borderPath = null; outerPath = null; blossomSprite = null; }
      };

      seed();
      return inst;
    }
  });
})();

/** 星穹交响 · 五线谱沿输入卡片上沿展开，琴弦与音符只在边缘响应输入。 */
AgpSkins.register({
  id: "star-symphony",
  name: "伽罗·星穹交响",
  group: "西式与科幻",
  hint: "水晶琴弦 · 流金星轨 · 发送时奏响云端乐章",
  swatch: "linear-gradient(135deg,#101f54,#548ef1 46%,#def7ff 68%,#ecb761)",
  palettes: {
    light: { blue: "#2456b3", ice: "#53b5ea", gold: "#b47924", pearl: "#fff4c7" },
    dark:  { blue: "#759afa", ice: "#86e5ff", gold: "#ffcc75", pearl: "#fff5d2" }
  },
  init: function (api) {
    var g = api.g, size = api.size, p = api.palette, intensity = api.intensity;
    var keys = [], cursor = 0.5, hover = null, focus = false, sweep = 1, clock = 0;
    var tau = 2 * Math.PI;

    function star(x, y, r) {
      g.beginPath();
      g.moveTo(x, y - r);
      g.quadraticCurveTo(x + 0.10 * r, y - 0.12 * r, x + 0.76 * r, y);
      g.quadraticCurveTo(x + 0.10 * r, y + 0.12 * r, x, y + r);
      g.quadraticCurveTo(x - 0.10 * r, y + 0.12 * r, x - 0.76 * r, y);
      g.quadraticCurveTo(x - 0.10 * r, y - 0.12 * r, x, y - r);
      g.fill();
    }

    function note(x, y, scale) {
      g.save();
      g.translate(x, y);
      g.scale(scale, scale);
      g.beginPath();
      g.ellipse(-2.6, 0, 3.7, 2.35, -0.47, 0, tau);
      g.fill();
      g.beginPath();
      g.moveTo(0, 0); g.lineTo(0, -13);
      g.bezierCurveTo(0, -10, 7, -10, 4, -5);
      g.lineWidth = 1.35;
      g.stroke();
      g.restore();
    }

    return {
      resize: function (s) { size = s; },
      onTheme: function (palette) { p = palette; },
      onIntensity: function (v) { intensity = v; },
      onFocus: function () { focus = true; },
      onBlur: function () { focus = false; },
      onCaret: function (x) { cursor = Math.max(0.04, Math.min(0.96, (x - size.ox) / size.cardW)); },
      onHover: function (x) { hover = x - size.ox; },
      onLeave: function () { hover = null; },
      onInput: function (len, delta) {
        if (delta <= 0 || (keys.length && keys[keys.length - 1].age < 0.095)) return;
        keys.push({ u: cursor, age: 0, pitch: len % 5 });
        window.dispatchEvent(new CustomEvent("agp-symphony-note"));
      },
      onSubmit: function () {
        sweep = 0;
        window.dispatchEvent(new CustomEvent("agp-symphony-chord"));
      },
      tick: function (dt) {
        var w = size.cardW, h = size.cardH;
        if (w < 72 || h < 12) return;
        clock += dt;
        sweep = Math.min(1, sweep + dt / 1.3);
        var power = 0.42 + intensity * 0.48 + (focus ? 0.09 : 0);
        var left = 28, span = w - 56;
        var peak = dt && keys.length ? 1 - keys[keys.length - 1].age : 0;
        var wave = Math.sin(clock * 1.35) * 2 + peak * Math.sin(clock * 18) * 4;
        var shine = dt ? Math.sin(Math.PI * sweep) : 0;
        g.save();
        g.translate(size.ox, size.oy);
        var trim = g.createLinearGradient(0, 0, w, 0);
        trim.addColorStop(0, p.gold); trim.addColorStop(0.16, p.ice);
        trim.addColorStop(0.38, p.blue); trim.addColorStop(0.54, p.gold);
        trim.addColorStop(0.74, p.ice); trim.addColorStop(1, p.blue);
        g.strokeStyle = trim;
        g.globalAlpha = power * 0.76;
        g.lineWidth = 1.45;
        g.beginPath(); g.roundRect(-1, -1, w + 2, h + 2, 26); g.stroke();
        g.globalAlpha = power * 0.37;
        g.lineWidth = 0.8;
        g.beginPath(); g.roundRect(-4, -4, w + 8, h + 8, 29); g.stroke();

        // 音符和谱线共用一条起伏曲线，避免打字时遮挡正文。
        function staff(u) {
          return -10 + Math.sin(u * tau + clock * 0.53) * 3.8 + Math.sin(u * Math.PI) * wave;
        }
        for (var line = -2; line <= 2; line++) {
          g.strokeStyle = line === 0 ? p.gold : trim;
          g.globalAlpha = power * (line === 0 ? 0.85 : 0.52);
          g.lineWidth = line === 0 ? 1.12 : 0.76;
          g.beginPath();
          for (var j = 0; j <= 48; j++) {
            var u = j / 48;
            var yy = staff(u) + line * 2.6 * Math.sin(u * Math.PI);
            g.lineTo(left + span * u, yy);
          }
          g.stroke();
        }
        var n = Math.max(2, Math.min(8, Math.floor(span / 96)));
        for (var i = 0; i < n; i++) {
          var t = (i + 0.45 + 0.09 * Math.sin(clock + i)) / n;
          g.globalAlpha = power * (0.79 + 0.2 * Math.sin(clock * 1.6 + i));
          g.fillStyle = g.strokeStyle = i % 2 ? p.gold : p.blue;
          note(left + span * t, staff(t) + (i % 3 - 1) * 2, 0.72 + 0.16 * (i % 3));
        }

        // 左端星仪与右端切面蓝晶。
        for (var side = 0; side < 2; side++) {
          g.save();
          g.translate(side ? w - 21 : 21, -6);
          g.globalAlpha = power;
          g.strokeStyle = p.gold;
          g.lineWidth = 1;
          g.beginPath(); g.arc(0, 0, 10, 0, tau); g.stroke();
          g.beginPath(); g.ellipse(0, 0, 17, 5, (side ? 1 : -1) * 0.47 + 0.12 * Math.sin(clock), 0, tau); g.stroke();
          g.fillStyle = p.blue;
          g.beginPath(); g.moveTo(0, -14); g.lineTo(6, 0); g.lineTo(0, 14); g.lineTo(-6, 0); g.closePath(); g.fill(); g.stroke();
          g.fillStyle = p.ice;
          g.beginPath(); g.moveTo(0, -12); g.lineTo(5, 0); g.lineTo(0, 10); g.fill();
          g.fillStyle = p.pearl;
          star(0, 0, 5 + 2 * Math.sin(clock * 1.8 + side));
          g.restore();
        }
        g.fillStyle = p.gold;
        g.globalAlpha = power;
        star(w / 2, h + 2, 6);
        star(w / 2 - 13, h + 2, 2.6); star(w / 2 + 13, h + 2, 2.6);
        if (hover !== null) star(Math.max(24, Math.min(w - 24, hover)), -2, 6);
        for (var k = keys.length - 1; k >= 0; k--) {
          var key = keys[k];
          key.age += dt;
          if (!dt || key.age >= 1) { keys.splice(k, 1); continue; }
          g.globalAlpha = (1 - key.age) * power;
          g.fillStyle = g.strokeStyle = key.pitch % 2 ? p.gold : p.blue;
          note(left + span * key.u + 12 * key.age, staff(key.u) - (22 + key.pitch * 4) * key.age, 0.92);
        }
        if (shine > 0.001) {
          g.shadowBlur = 9;
          g.shadowColor = p.ice;
          for (var a = 0; a < 7; a++) {
            var step = sweep * 1.34 - a * 0.055;
            if (step < 0 || step > 1) continue;
            g.globalAlpha = shine * power * (1 - a * 0.10);
            g.fillStyle = g.strokeStyle = a % 2 ? p.gold : p.ice;
            var sx = left + span * step;
            if (a === 0) star(sx, staff(step), 15);
            else note(sx, staff(step) - 4 * (a % 3), 1.15);
            star(w - sx, h + 2, 6 - a * 0.6);
          }
        }
        g.restore();
      },
      count: function () { return keys.length; },
      destroy: function () { keys.length = 0; }
    };
  }
});
