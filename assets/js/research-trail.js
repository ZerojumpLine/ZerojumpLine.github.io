// One 1536 × 1024 map, one flight. The coordinates below are landmarks on
// brain-island.webp. A single playhead drives the camera, the lens under the
// balloon and everything the lens shows. `views` holds the MRI (a WMH case from
// arXiv:2612.30321) and the EM section (arXiv:2612.10489, Fig. 4).
function createFlight(image, makeCanvas, views = {}) {
  const tau = Math.PI * 2;
  const { sin, cos } = Math;
  // The page uses upright Petrona. Request its variable italic face before
  // the first canvas caption, which would otherwise trigger the download.
  const captionFace = 'italic 600 21px "Petrona"';
  let usePetrona;
  document.fonts?.load(captionFace, "Estimated").catch(() => { usePetrona = false; });

  const clamp = x => Math.max(0, Math.min(1, x));
  const mix = (a, b, u) => a + (b - a) * u;
  function ease(p, a, b) {
    const t = clamp((p - a) / (b - a));
    return t * t * (3 - 2 * t);
  }

  // Blend the paper grain into the page. Cache the ink as an alpha texture
  // so the same relief can be lit on either light or dark paper.
  const relief = makeCanvas(1536, 1024);
  const pen = relief.getContext("2d");
  pen.drawImage(image, 0, 0, 1536, 1024);
  const layer = pen.getImageData(0, 0, 1536, 1024);
  const pixels = layer.data;
  for (let y = 0, i = 0; y < 1024; y++) {
    for (let x = 0; x < 1536; x++, i += 4) {
      const margin = Math.min(x, 1535 - x, y, 1023 - y);
      const ink = clamp((231 - pixels[i + 1]) / 181);
      pixels[i + 3] = 245 * ink * ease(margin, 0, 28);
    }
  }
  pen.putImageData(layer, 0, 0);
  function tint(color) {
    const c = makeCanvas(1536, 1024);
    const g = c.getContext("2d");
    g.drawImage(relief, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, 1536, 1024);
    return c;
  }
  const day = tint("#272628");
  let night;

  // Start offshore, then follow the river and the fibre. The last leg
  // brings the balloon back to the same patch of water on replay.
  const legs = [
    [[189,882], [337,906], [452,764], [560,640]],
    [[560,640], [628,562], [682,495], [757,486]],
    [[757,486], [790,482], [830,474], [865,470]],
    [[865,470], [980,440], [1120,470], [1210,500]],
    [[1210,500], [1340,866], [569,1020], [189,882]]
  ];
  function lensAt(p) {
    if (p < 1) return cubic(legs[0], ease(p, 0, 0.42));
    if (p < 2) return cubic(legs[1], ease(p, 1, 1.32));
    if (p < 2.75) return cubic(legs[2], ease(p, 2, 2.13));
    if (p < 3) return cubic(legs[3], ease(p, 2.75, 3));
    return cubic(legs[4], ease(p, 3, 4));
  }
  function cubic([a,b,c,d], f) {
    const v = 1 - f;
    return a.map((x, i) => v*v*v*x + 3*v*v*f*b[i] + 3*v*f*f*c[i] + f*f*f*d[i]);
  }
  function interpolate(stops, t) {
    for (let i = 1; i < stops.length; i++) {
      const a = stops[i-1], b = stops[i];
      if (t <= b[0]) return a.slice(1).map((x, j) => mix(x, b[j+1], ease(t, a[0], b[0])));
    }
    return stops[stops.length-1].slice(1);
  }
  // x, y, zoom. The camera settles with the lens, so each result is read at rest.
  const camera = [
    [0, 768, 515, 1], [0.42, 560, 622, 2.42], [1, 560, 622, 2.5],
    [1.32, 757, 462, 2.8], [2, 757, 462, 2.86], [2.13, 865, 446, 3],
    [2.75, 865, 446, 3.04], [3, 768, 515, 1], [4, 768, 515, 1]
  ];

  // The microscopy panel (EM-Agent, Fig. 4) in its own pixels, 467 × 470.
  // One segmented object, drawn as the two cells it really contains; `seam`
  // is the membrane between them. The lens looks at (240, 232).
  const seam = [[209,227],[225,231],[245,235],[275,238],[305,253],[335,267],[372,277]];
  const cells = [
    [[214,8],[175,47],[150,66],[123,90],[113,100],[108,128],[102,150],[98,178],[120,179],[133,202],[145,215],[167,223],[180,217],[200,218],
      ...seam, [372,253],[388,247],[410,241],[433,225],[460,218],[460,60],[452,40],[446,8]],
    [[120,461],[125,455],[135,420],[128,380],[118,360],[113,345],[112,320],[96,297],[120,268],[145,253],[165,246],[185,243],[205,236],
      ...seam, [390,284],[420,293],[447,309],[460,310],[460,461]]
  ];

  // The network that grows from the corrected fibre at the end.
  const trunk = [[757,486],[820,500],[890,420],[970,433]];
  const fibres = [
    [2.78, 2.85, [[970,433],[1108,458],[1120,322],[1230,403]]],
    [2.78, 2.86, [[970,433],[1032,382],[955,299],[1084,242]]],
    [2.85, 2.92, [[1084,242],[1148,224],[1175,280],[1284,303]]],
    [2.85, 2.93, [[1084,242],[1001,245],[927,131],[849,149]]],
    [2.84, 2.93, [[1230,403],[1325,442],[1261,538],[1383,548]]],
    [2.78, 2.87, [[970,433],[1080,486],[942,561],[1139,640]]],
    [2.86, 2.95, [[1139,640],[1209,689],[1274,577],[1308,665]]],
    [2.86, 2.95, [[1139,640],[1065,626],[1017,690],[1063,784]]],
    [2.78, 2.87, [[757,486],[723,379],[520,490],[476,383]]],
    [2.86, 2.95, [[476,383],[441,300],[530,237],[643,227]]],
    [2.86, 2.97, [[476,383],[333,377],[390,475],[184,467]]],
    [2.87, 2.97, [[476,383],[341,336],[390,205],[281,260]]]
  ];

  // A smooth confidence field over the hills that the lens crosses first.
  const field = { x: 180, y: 300, w: 740, h: 650 };
  function confidence(x, y) {
    const dip = (a, b, r) => Math.exp(-((x-a)**2 + (y-b)**2) / (r*r));
    return clamp(0.8 + 0.1*sin(x*0.021 + 1.7*sin(y*0.013)) + 0.08*cos(y*0.027 - x*0.009)
      - 0.62*dip(622,592,62) - 0.5*dip(478,700,46) - 0.55*dip(300,430,70) - 0.4*dip(420,560,48));
  }
  function confidenceMap() {
    const c = makeCanvas(field.w, field.h), g = c.getContext("2d");
    const map = g.createImageData(field.w, field.h);
    const stops = [[0.2,[186,95,53]], [0.5,[224,165,117]], [0.68,[238,222,188]], [0.84,[140,184,171]], [1,[57,128,123]]];
    for (let y = 0, i = 0; y < field.h; y++) for (let x = 0; x < field.w; x++, i += 4) {
      const v = confidence(x + field.x, y + field.y);
      let k = 1;
      while (k < 4 && v > stops[k][0]) k++;
      const f = clamp((v - stops[k-1][0]) / (stops[k][0] - stops[k-1][0]));
      const contour = 1 - 0.21*ease(Math.abs((v*10) % 1 - 0.5), 0.45, 0.5);
      for (let j = 0; j < 3; j++) map.data[i+j] = mix(stops[k-1][1][j], stops[k][1][j], f) * contour;
      map.data[i+3] = 255;
    }
    g.putImageData(map, 0, 0);
    return c;
  }
  const heat = confidenceMap();

  // An illustrative sample. Make the estimate from the field before
  // adding the expert labels, with disagreements in the uncertain areas.
  const labels = Array.from({length: 10}, (_, i) => {
    const r = 88 * Math.sqrt((i + 0.6) / 10), a = i * 2.39996;
    return { x: 560 + r*cos(a), y: 640 + r*sin(a), order: (i * 7) % 10 };
  });
  const estimated = labels.reduce((sum,d) => sum + confidence(d.x,d.y), 0) / labels.length;
  [...labels].sort((a,b) => confidence(a.x,a.y) - confidence(b.x,b.y))
    .forEach((d, i) => { d.right = i >= 3; });
  const measured = labels.filter(d => d.right).length / labels.length;

  function draw(ctx, w, h, p, seconds, dark, stacked) {
    p = Math.max(0, Math.min(4, p));
    const paper = dark ? "#141414" : "#ede8de";
    const ink = dark ? "#f4e8d2" : "#332f2b";
    const copper = dark ? "#ff9b60" : "#b44418";
    const teal = dark ? "#91d7cf" : "#116765";
    const [cx, cy, zoom] = interpolate(camera, p);
    // On shallow stages, reserve room above the lens for the balloon
    // and below it for two lines of type. Keep the wide island view intact.
    const closeup = ease(zoom, 1, 2.35);
    const compact = 1 - ease(h, 175, 300);
    const mapHeight = h * mix(0.94, 0.72 - compact*0.12, closeup);
    const scale = Math.min(w * (stacked ? 0.96 : 0.558) / 1536, mapHeight / 1024);
    const z = scale * zoom;
    // Match the wider copy column on landscape phones.
    const inset = stacked ? 0 : Math.max(w <= 920 ? 0.04 : 0, 0.10*(1-ease(h,255,365)));
    const px = w * (stacked ? 0.5 : 0.72 + inset/2);
    const py = h*0.505 - 9*compact*closeup;
    const radius = 57 / Math.pow(zoom, 0.79);
    const phase = seconds*tau/24;
    const vanish = 1 - ease(p, 3.1, 3.6);
    // The opening is just the ink landscape. The lens unfolds as the
    // balloon reaches land, then dissolves into the network on the way out.
    const offshore = 1 - ease(p, 0, 0.28) + ease(p, 3.65, 4);
    const [lx, ly] = lensAt(p);
    const open = ease(p, 0.16, 0.39) * (1 - ease(p, 3.1, 3.8));
    const lens = (stacked ? 188 : 172) / Math.pow(zoom, 0.44);
    const widen = ease(p, 2.75, 2.97);
    const showing = open * (1 - ease(p, 2.76, 2.91));
    const bx = lx + offshore*14*sin(phase*2);
    const lift = mix(radius*3.96, lens*1.17 + radius*2.26, open);
    const by = ly - lift - offshore*7*sin(phase*4);
    const lineWidth = Math.max(1.1, 1.25 / z);
    const smallType = stacked || h < 320;
    const captionY = ly + lens + (smallType ? 19 : 28)/z;
    function line(path, color, width, opacity = 1, dash = []) {
      ctx.save();
      ctx.globalAlpha *= opacity;
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.setLineDash(dash);
      ctx.stroke(path);
      ctx.restore();
    }
    function oval(x,y,rx,ry,fill,opacity=1) {
      ctx.save();
      ctx.globalAlpha *= opacity;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(x,y,rx,ry,0,0,tau);
      ctx.fill();
      ctx.restore();
    }
    function haze(x,y,rx,ry,fill,amount) {
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(rx,ry);
      const g = ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,fill);
      g.addColorStop(1,fill + "00");
      oval(0,0,1,1,g,amount);
      ctx.restore();
    }
    function curve(points, amount = 1) {
      const path = new Path2D();
      path.moveTo(...points[0]);
      for (let i = 1; i <= 60; i++) path.lineTo(...cubic(points, amount * i / 60));
      return path;
    }
    function node(x,y,r,color) {
      oval(x,y,r+lineWidth,r+lineWidth,paper);
      oval(x,y,r,r,color);
    }

    ctx.save();
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    function enterMap() {
      ctx.save();
      ctx.translate(px,py);
      ctx.scale(z,z);
      ctx.translate(-cx,-cy);
    }
    enterMap();
    if (dark && !night) night = tint("#b5b7bd");
    ctx.globalAlpha = 1 - 0.23*closeup;
    ctx.drawImage(dark ? night : day, 0, 0);
    ctx.globalAlpha = 1;

    // Drifting mist and thin glints on the water give the survey a sense of scale.
    for (const [x,y,rx,ry] of [[328,437,380,90],[887,320,460,95],[1111,571,360,77],[610,705,300,46],[338,760,300,48]]) {
      const wind = 41 * sin(phase + y);
      haze(x+wind,y,rx,ry,paper,0.51);
      haze(x+wind*1.6+100,y-24,rx*0.61,ry*0.64,paper,0.41);
    }
    for (let i=0; i<52; i++) {
      const x = 64 + ((i*109) % 732), y = 810 + (i*43) % 155;
      const l = 4 + 10*(1 + cos(i + phase*7));
      oval(x,y,l,0.7,ink,0.11);
    }

    if (offshore) {
      haze(bx, ly, radius*1.28, radius*0.37, ink, offshore*0.29);
      for (let i = 0; i < 3; i++) {
        const r = (phase*0.75/Math.PI + i/3) % 1;
        const ripple = new Path2D();
        ripple.ellipse(bx, ly, radius*(0.66 + r*1.8), radius*(0.1 + r*0.25), 0, 0, tau);
        line(ripple, ink, 0.75/z, offshore*0.29*sin(r*Math.PI));
      }
    }
    // The course flown so far.
    ctx.save();
    ctx.globalAlpha = vanish * (1 - ease(p, 2.75, 2.95));
    for (const [k, start, end] of [[0,0,0.42],[1,1,1.32],[2,2,2.13]]) {
      if (p <= start) continue;
      const course = curve(legs[k], ease(p, start, end));
      line(course, paper, lineWidth*2, 0.7);
      line(course, copper, lineWidth*0.88, 0.8, [lineWidth*2, lineWidth*3.5]);
    }
    ctx.restore();
    ctx.restore();
    // Mist belongs to the landscape. Leave the annotations in clear air.
    const edge = 0.06 + 0.11*closeup;
    mist(ctx.createLinearGradient(0,0,0,h),[[0,"ff"],[edge,"00"],[1-edge,"00"],[1,"ff"]]);
    enterMap();
    if (showing > 0) drawLens();
    if (p > 2.75 && vanish > 0) drawNetwork();

    // Keep captions at reading size as the map zooms underneath them.
    function write(text, x, y, color, align = "center", size = smallType ? 15 : 18, weight = 500) {
      // Stick with one face if the visitor scrolls faster than the font loads.
      usePetrona ??= document.fonts?.check(captionFace, "Estimated") ?? false;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1/z, 1/z);
      ctx.font = usePetrona
        ? `italic ${weight} ${size}px "Petrona", Georgia, serif`
        : `italic ${size}px Georgia, serif`;
      ctx.textAlign = align;
      ctx.textBaseline = "middle";
      ctx.fillStyle = color;
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }
    function caption(text, color) {
      haze(lx, captionY, 148/z, 34/z, paper, 0.97);
      write(text, lx, captionY, color);
    }
    function faded(alpha, paintIt) {
      if (alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha *= alpha;
      paintIt();
      ctx.restore();
    }
    function drawLens() {
      // While the glass opens it stays centred on the corrected site, and the
      // section fades before its edges could show.
      const R = lens*mix(0.12, 1, open) + widen*1150;
      const [gx, gy] = widen ? legs[2][3] : [lx, ly];
      const rim = new Path2D();
      rim.arc(gx, gy, R, 0, tau);
      const view = new Path2D();
      view.arc(gx, gy, Math.min(R, 118), 0, tau);
      const mri = views.mri && views.mri.naturalWidth ? views.mri : null;
      const em = views.em && views.em.naturalWidth ? views.em : null;
      const scan = ease(p, 1.12, 1.34);
      const micro = ease(p, 2.02, 2.14);

      ctx.save();
      ctx.globalAlpha *= showing;
      // A little light between basket and glass, with a fine brass rim.
      const still = 1 - ease(p, 2.73, 2.79);
      faded(still, () => {
        haze(lx, ly, R*2.1, R*2.1, paper, 0.58);
        const beam = new Path2D();
        beam.moveTo(lx, by + radius*2.2);
        beam.lineTo(lx - R*0.46, ly - R*0.88);
        beam.lineTo(lx + R*0.46, ly - R*0.88);
        beam.closePath();
        ctx.fillStyle = dark ? "#ffbc7a29" : "#db98642b";
        ctx.fill(beam);
        haze(lx, ly + R*0.12, R*1.16, R*1.14, "#231e1b", 0.28);
      });
      ctx.save();
      ctx.globalAlpha *= 1 - ease(p, 2.75, 2.81);
      ctx.clip(widen ? view : rim);
      ctx.fillStyle = paper;
      ctx.fillRect(gx-R, gy-R, R*2, R*2);
      if (scan < 1) {
        ctx.drawImage(heat, field.x, field.y);
        if (dark) { ctx.fillStyle = "#14141445"; ctx.fillRect(field.x, field.y, field.w, field.h); }
        ctx.save();
        ctx.globalAlpha *= 0.69;
        ctx.drawImage(day, 0, 0);
        ctx.restore();
      }
      faded(1 - ease(p, 1, 1.12), drawLabels);
      if (micro < 1) faded(scan, () => drawScan(mri));
      faded(micro, () => drawCells(em, gx, gy));
      faded(still, () => {
        const glass = ctx.createRadialGradient(lx, ly, R*0.8, lx, ly, R);
        glass.addColorStop(0, paper + "00");
        glass.addColorStop(0.72, paper + "12");
        glass.addColorStop(1, paper + "9e");
        ctx.fillStyle = glass;
        ctx.fillRect(lx-R, ly-R, R*2, R*2);
      });
      ctx.restore();
      const rimInk = dark ? "#f0bb88" : "#99562f";
      line(rim, paper, 3.4/z, 0.83);
      line(rim, rimInk, 1.1/z, 0.92);
      if (p < 1.12) faded(1 - ease(p, 1, 1.12), drawComparison);
      if (p > 1.3 && p < 2.1) drawScanNote();
      if (p > 2.13 && p < 2.85) drawCellNote();
      ctx.restore();
    }

    // 1. The estimate precedes the labels. Compare both marks on one scale.
    function drawLabels() {
      for (const d of labels) {
        const a = ease(p, 0.60 + d.order*0.016, 0.66 + d.order*0.016);
        if (!a) continue;
        const r = (stacked ? 2.75 : 3.6) / z;
        const y = d.y - (1-a)*8;
        faded(a, () => {
          if (d.right) {
            oval(d.x, y, r+1/z, r+1/z, "#fff7e9");
            oval(d.x, y, r, r, "#195c58");
          } else {
            const cross = new Path2D();
            cross.moveTo(d.x-r, y-r); cross.lineTo(d.x+r, y+r);
            cross.moveTo(d.x+r, y-r); cross.lineTo(d.x-r, y+r);
            line(cross, "#fff7e9", 3.8/z);
            line(cross, "#9d401a", 1.8/z);
          }
        });
      }
    }
    function drawComparison() {
      const size = smallType ? 17 : 21;
      const row = (smallType ? 22 : 28)/z;
      const width = Math.max(98/z, Math.min(lens*1.34, 184/z));
      const x = lx + (size*2.55/z - width/2);
      const r = (smallType ? 4.2 : 5)/z;
      const estimate = ease(p, 0.42, 0.56), measure = ease(p, 0.80, 0.94);
      haze(lx, captionY+row/2, width + 100/z, row*2.8, paper, estimate);
      function mark(text, baseline, value, color, amount, hollow) {
        faded(amount, () => {
          write(text, x - 14/z, baseline, ink, "right", size, 600);
          const rule = new Path2D();
          rule.moveTo(x, baseline);
          rule.lineTo(x+width, baseline);
          line(rule, ink, 1.4/z, 0.33);
          const end = x + width*value*amount;
          const bar = new Path2D();
          bar.moveTo(x, baseline);
          bar.lineTo(end, baseline);
          line(bar, color, 2.4/z);
          oval(end, baseline, r, r, color);
          if (hollow) oval(end, baseline, r*0.55, r*0.55, paper);
        });
      }
      mark("Estimated", captionY, estimated, copper, estimate, true);
      mark("Measured", captionY+row, measured, teal, measure, false);
    }

    // 2. Mark a suspicious area and inspect it again at higher magnification.
    function drawScan(mri) {
      ctx.fillStyle = "#070707";
      ctx.fillRect(lx-lens, ly-lens, lens*2, lens*2);
      if (!mri) return;
      const near = ease(p, 1.5, 1.64) * (1 - ease(p, 1.84, 1.95));
      const s = lens*2.22 * mix(1, 1.8, near);
      const [u, v] = [-0.133*s, -0.064*s];      // the area, from the image centre
      const [ox, oy] = [lx - u*near, ly - v*near];
      ctx.drawImage(mri, ox - s/2, oy - s/2, s, s);
      const [ax, ay] = [ox + u, oy + v];
      const first = ease(p, 1.38, 1.49), second = ease(p, 1.66, 1.82);
      const fit = (1 + 0.4*(1-first)) * mix(1, 0.9, second);
      const [bw, bh] = [s*0.045*fit, s*0.098*fit];
      // Leave the tissue visible between the corners. Close the frame as
      // the second pass finishes, without implying a confirmed diagnosis.
      faded(first, () => {
        const frame = new Path2D();
        const reach = mix(0.57, 1, second);
        for (const i of [-1,1]) for (const j of [-1,1]) {
          const x = ax + i*bw, y = ay + j*bh;
          frame.moveTo(x-i*bw*reach, y);
          frame.lineTo(x, y);
          frame.lineTo(x, y-j*bh*reach);
        }
        line(frame, "#171818", 3.6/z, 0.72);
        line(frame, "#ffbc82", 1.8/z);
        line(frame, "#9de6d7", 1.8/z, second);
      });
      if (second > 0 && second < 1) {
        const y = ay - bh + bh*2*second;
        const beam = new Path2D();
        beam.moveTo(ax-bw, y);
        beam.lineTo(ax+bw, y);
        line(beam, "#ffe9c6", 1.5/z, sin(second*Math.PI));
      }
    }
    function drawScanNote() {
      faded(ease(p,1.38,1.46) * (1-ease(p,1.5,1.56)), () => caption("Suspicious area", copper));
      faded(ease(p,1.56,1.64) * (1-ease(p,1.8,1.85)), () => caption("Second look", copper));
      faded(ease(p,1.85,1.92) * (1-ease(p,2,2.05)), () => caption("Region rechecked", teal));
    }

    // 3. One traced object, a membrane inside it, and so two cells.
    function drawCells(em, gx, gy) {
      const spread = ease(p, 2.12, 2.22), found = ease(p, 2.31, 2.41);
      const parted = ease(p, 2.43, 2.54);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.scale(0.705, 0.705);
      ctx.translate(-240, -232);
      if (em) ctx.drawImage(em, 0, 0, 467, 470);
      const unit = 1 / (z*0.705);
      const trace = (points, closed) => {
        const path = new Path2D();
        points.forEach((q, i) => i ? path.lineTo(...q) : path.moveTo(...q));
        if (closed) path.closePath();
        return path;
      };
      const opacity = ctx.globalAlpha;
      const [upper, lower] = cells.map(c => trace(c, true));
      ctx.save();
      ctx.beginPath();
      ctx.arc(240, 150, 340*spread, 0, tau);
      ctx.clip();
      for (const [shape, color, amount] of [[upper,"#278e82",0.32 + 0.12*parted], [lower,"#278e82",0.32*(1-parted)], [lower,"#c6622a",0.5*parted]]) {
        if (!amount) continue;
        ctx.globalAlpha = opacity * amount;
        ctx.fillStyle = color;
        ctx.fill(shape);
      }
      ctx.restore();
      // The outline of the object as it was segmented, open at the seam.
      const rim = [cells[0].slice(0,15), cells[0].slice(20), cells[1].slice(0,14), cells[1].slice(19)];
      rim.forEach((part, i) => {
        const edge = trace(part);
        line(edge, "#12645e", unit*1.55, spread);
        if (i > 1) line(edge, "#aa5427", unit*1.55, parted);
      });
      if (found) {
        const n = seam.length - 1, reach = found*n, k = Math.min(n-1, Math.floor(reach));
        const tip = seam[k].map((v, j) => mix(v, seam[k+1][j], reach-k));
        const path = trace([...seam.slice(0, k+1), tip]);
        line(path, "#36241c", unit*4.8, 0.78);
        line(path, "#ffedc4", unit*2.4);
        // A single point leads the eye along the membrane.
        const light = sin(found*Math.PI);
        haze(...tip, unit*14, unit*14, "#ffba77", light*0.7);
        oval(...tip, unit*3.2, unit*3.2, "#fff3d9", light);
      }
      ctx.restore();
      // Label each region in place, keeping the membrane visible between them.
      faded(ease(p, 2.48, 2.55) * (1-ease(p, 2.73, 2.77)), () => {
        const size = Math.max(14, Math.min(22, lens*z*0.22));
        const offset = lens*0.47;
        haze(gx, gy-offset, size*3/z, size*1.55/z, "#beebe0", 0.88);
        haze(gx, gy+offset, size*3/z, size*1.55/z, "#59250f", 0.85);
        write("Cell A", gx, gy-offset, "#103c37", "center", size, 600);
        write("Cell B", gx, gy+offset, "#fff2d9", "center", size, 600);
      });
    }
    function drawCellNote() {
      faded(ease(p,2.16,2.21) * (1-ease(p,2.29,2.33)), () => caption("One cell?", teal));
      faded(ease(p,2.33,2.38) * (1-ease(p,2.46,2.51)), () => caption("A dividing membrane", copper));
    }

    // 4. The glass opens over the whole island and the network lights up.
    function drawNetwork() {
      ctx.save();
      ctx.globalAlpha *= vanish * ease(p, 2.78, 2.84);
      const all = [[2.76,2.82,trunk], ...fibres].filter(([a]) => p > a);
      for (const [a, b, points] of all) {
        const path = curve(points, ease(p,a,b));
        line(path, paper, lineWidth*2.9, 0.8);
        line(path, teal, lineWidth*1.2, 0.94);
      }
      for (const [a, b, points] of all) node(...cubic(points, ease(p,a,b)), lineWidth*2.4, teal);
      node(757, 486, lineWidth*3.2, teal);
      const lit = ease(p, 2.95, 3);
      all.forEach(([,,points], i) => {
        const t = (seconds*0.09 + i*0.37) % 1;
        if (t >= 0.32 || !lit) return;
        const f = t/0.32, a = lit * sin(f*Math.PI);
        const [x, y] = cubic(points, f);
        haze(x, y, lineWidth*11, lineWidth*11, "#ed9a58", a*0.65);
        oval(x, y, lineWidth*2, lineWidth*2, copper, a);
      });
      ctx.restore();
    }
    // The hanging basket follows the envelope with a small delayed swing.
    ctx.save();
    ctx.translate(bx,by);
    ctx.scale(radius/100,radius/100);
    ctx.rotate(0.038*sin(phase*6) + 0.034*cos(p*tau));
    haze(0,5,173,195,paper,0.76);
    ctx.save();
    ctx.translate(0,116);
    ctx.rotate(-0.058*sin(phase*6 - 0.55));
    for (const side of [-1,1]) {
      const rig = new Path2D();
      rig.moveTo(side*58,-10);
      rig.lineTo(side*17,86);
      rig.lineTo(side*26,26);
      line(rig,"#4a3023",3.3);
    }
    ctx.fillStyle = "#39251b";
    ctx.fillRect(-21,78,42,32);
    ctx.fillStyle = "#995933";
    ctx.fillRect(-20,79,24,29);
    ctx.fillStyle = "#efb27d";
    ctx.fillRect(-19,80,5,26);
    ctx.fillRect(-21,89,42,3);
    ctx.fillStyle = "#432821";
    ctx.fillRect(-24,74,48,7);
    ctx.restore();

    const balloon = new Path2D("M0 -109 C-68 -109 -105 -63 -99 0 C-96 65 -50 100 -25 147 L25 147 C50 100 96 65 99 0 C105 -63 68 -109 0 -109 Z");
    ctx.fillStyle = "#ad3a14";
    ctx.fill(balloon);
    ctx.save();
    ctx.clip(balloon);
    // Project the silk gores down the curved envelope, shading each panel.
    for (let k = -5; k<5; k++) {
      const a = sin(k * Math.PI/10), b = sin((k+1) * Math.PI/10);
      const panel = new Path2D();
      panel.moveTo(0,-109);
      panel.bezierCurveTo(129*a,-109,121*a,36,25*a,147);
      panel.lineTo(25*b,147);
      panel.bezierCurveTo(121*b,36,129*b,-109,0,-109);
      ctx.fillStyle = k%2 ? "#c3471b" : "#ed732d";
      ctx.fill(panel);
      line(panel,"#672710",1.6,0.78);
    }
    const shade = ctx.createRadialGradient(-52,-59,3,-48,-54,176);
    shade.addColorStop(0,"#ffdaa1ad");
    shade.addColorStop(0.47,"#ffc77700");
    shade.addColorStop(0.87,"#43170378");
    shade.addColorStop(1,"#2c1008ad");
    ctx.fillStyle = shade;
    ctx.fillRect(-102,-111,204,265);
    line(new Path2D("M-92 55 Q0 114 92 55"),"#ffe7aa",7,0.95);
    line(new Path2D("M-92 68 Q0 126 92 68"),"#ffdc99",2.5,0.85);
    ctx.restore();
    line(balloon,"#592412",2.8);
    oval(0,-107,14,3,"#733620");
    oval(0,146,26,5,"#592717");
    ctx.restore();
    ctx.restore();

    // Birds and low banks of fog drift at a different depth from the relief.
    const unit = scale*1536;
    for (let i = 0; i < 5; i++) {
      const t = phase;
      const x = px + unit * (-0.318 + 0.084*sin(t+0.3) + [0.03,0.11,0,0.065,0.145][i]);
      const y = py + unit * (-0.223 + 0.032*cos(t+0.3*i) + [0.031,-0.02,0,-0.06,0.02][i]);
      const span = unit * (0.009 + 0.003 * (i%3));
      const flap = sin(13*t+i*1.6);
      const bird = new Path2D();
      bird.moveTo(x-span,y+span*flap*0.6);
      bird.quadraticCurveTo(x-span*0.4,y-span*0.35,x,y+span*0.16);
      bird.quadraticCurveTo(x+span*0.3,y-span*0.39,x+span,y+span*flap*0.48);
      line(bird,ink,Math.max(1,span*0.17),0.77);
    }
    const low = py + unit*0.29, fog = 1 - 0.85*ease(zoom, 1, 1.9);
    haze(px-unit*(0.31+0.08*sin(phase)),low,unit*0.43,unit*0.10,paper,0.64*fog);
    haze(px+unit*0.42,low+unit*0.012,unit*0.51,unit*0.14,paper,0.85*fog);

    // Keep type on clear paper at every zoom. On phones the text sits below.
    function mist(gradient, stops) {
      for (const [pos,alpha] of stops) gradient.addColorStop(pos,paper+alpha);
      ctx.fillStyle=gradient;
      ctx.fillRect(0,0,w,h);
    }
    if (!stacked) {
      mist(ctx.createLinearGradient(inset*w,0,(1+inset)*w,0),[[0,"ff"],[0.35,"ff"],[0.407,"ec"],[0.459,"7d"],[0.526,"00"]]);
    }
    ctx.restore();
  }
  return draw;
}
