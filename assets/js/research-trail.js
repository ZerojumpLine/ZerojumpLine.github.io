// One 1536 × 1024 map, one flight. The coordinates below are landmarks on
// brain-island.webp. A single playhead drives the camera, the lens under the
// balloon and everything the lens shows. `views` holds the MRI (a WMH case from
// arXiv:2612.30321) and the EM section (arXiv:2612.10489, Fig. 4).
function createFlight(image, makeCanvas, views = {}) {
  const tau = Math.PI * 2;
  const { sin, cos } = Math;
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

  // The path of the lens: over the western hills, up the river to the survey
  // site, along the fibre, then out to the east. The last leg closes the loop.
  const legs = [
    [[330,520], [400,560], [470,650], [560,640]],
    [[560,640], [610,690], [760,600], [757,486]],
    [[757,486], [790,482], [830,474], [865,470]],
    [[865,470], [980,440], [1120,470], [1210,500]],
    [[1210,500], [1180,900], [500,900], [330,520]]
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
  const field = { x: 60, y: 260, w: 700, h: 600 };
  function confidence(x, y) {
    const dip = (a, b, r) => Math.exp(-((x-a)**2 + (y-b)**2) / (r*r));
    return clamp(0.8 + 0.1*sin(x*0.021 + 1.7*sin(y*0.013)) + 0.08*cos(y*0.027 - x*0.009)
      - 0.62*dip(622,592,62) - 0.5*dip(478,700,46) - 0.55*dip(300,430,70) - 0.4*dip(420,560,48));
  }
  function confidenceMap() {
    const c = makeCanvas(field.w, field.h), g = c.getContext("2d");
    const map = g.createImageData(field.w, field.h);
    const stops = [[0.2,[190,72,28]], [0.5,[233,158,96]], [0.68,[236,220,176]], [0.84,[92,166,158]], [1,[20,104,102]]];
    for (let y = 0, i = 0; y < field.h; y++) for (let x = 0; x < field.w; x++, i += 4) {
      const v = confidence(x + field.x, y + field.y);
      let k = 1;
      while (k < 4 && v > stops[k][0]) k++;
      const f = clamp((v - stops[k-1][0]) / (stops[k][0] - stops[k-1][0]));
      const contour = Math.abs((v*12.5) % 1 - 0.5) > 0.465 ? 0.76 : 1;
      for (let j = 0; j < 3; j++) map.data[i+j] = mix(stops[k-1][1][j], stops[k][1][j], f) * contour;
      map.data[i+3] = 255;
    }
    g.putImageData(map, 0, 0);
    return c;
  }
  const heat = confidenceMap();

  // Expert labels: 12 of these 16 agree with the model, so the measured mark
  // on the dial (12/16) follows from what is shown. Errors sit in doubtful areas.
  const labels = Array.from({length: 16}, (_, i) => {
    const r = 108 * Math.sqrt((i + 0.6) / 16), a = i * 2.39996;
    return { x: 560 + r*cos(a), y: 640 + r*sin(a), order: (i * 7) % 16 };
  });
  [...labels].sort((a,b) => confidence(a.x,a.y) - confidence(b.x,b.y))
    .forEach((d, i) => { d.right = i > 3; });
  const measured = labels.filter(d => d.right).length / labels.length;
  const estimated = measured + 0.03;

  function draw(ctx, w, h, p, seconds, dark, stacked) {
    p = Math.max(0, Math.min(4, p));
    const paper = dark ? "#141414" : "#ede8de";
    const ink = dark ? "#f4e8d2" : "#332f2b";
    const copper = dark ? "#ff9b60" : "#b44418";
    const teal = dark ? "#91d7cf" : "#116765";
    const scale = Math.min(w * (stacked ? 0.96 : 0.558) / 1536, h * 0.94 / 1024);
    const [cx, cy, zoom] = interpolate(camera, p);
    const z = scale * zoom;
    const [px,py] = [w * (stacked ? 0.5 : 0.72), h * 0.505];
    const radius = 57 / Math.pow(zoom, 0.79);
    const phase = seconds*tau/24;
    const vanish = 1 - ease(p, 3.1, 3.6);
    // Before the visitor starts, the lens wanders over the hills.
    const wander = 1 - ease(p, 0, 0.2) + ease(p, 3.8, 4);
    let [lx, ly] = lensAt(p);
    lx += wander * (52*sin(phase*2) + 14*sin(phase*5));
    ly += wander * (-34 + 34*cos(phase*3));
    const lens = 190 / Math.pow(zoom, 0.44);
    const widen = p < 3 ? ease(p, 2.75, 2.97) : 0;
    const showing = p < 3 ? 1 - ease(p, 2.86, 2.97) : ease(p, 3.5, 3.92);
    const [bx, by] = [lx, ly - lens*1.2 - radius*2.26];
    const lineWidth = Math.max(1.1, 1.25 / z);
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
    ctx.save();
    ctx.translate(px,py);
    ctx.scale(z,z);
    ctx.translate(-cx,-cy);
    if (dark && !night) night = tint("#b5b7bd");
    ctx.drawImage(dark ? night : day, 0, 0);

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

    // The course flown so far.
    ctx.save();
    ctx.globalAlpha = vanish * (1 - ease(p, 2.75, 2.95));
    for (const [k, start, end] of [[0,0,0.42],[1,1,1.32],[2,2,2.13]]) {
      if (p <= start) continue;
      const course = curve(legs[k], ease(p, start, end));
      line(course, paper, lineWidth*2, 0.7);
      line(course, copper, lineWidth, 1, [lineWidth*2, lineWidth*3]);
    }
    ctx.restore();
    if (showing > 0) drawLens();
    if (p > 2.75 && vanish > 0) drawNetwork();

    function write(text, x, y, color, align = "center", size = 16) {
      const px = (stacked ? size*0.8 : size) / z;
      ctx.save();
      ctx.font = `600 ${px}px "Red Hat Text", sans-serif`;
      ctx.textAlign = align;
      ctx.textBaseline = "middle";
      ctx.lineWidth = px*0.34;
      ctx.strokeStyle = paper;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      ctx.restore();
    }
    function faded(alpha, paintIt) {
      if (alpha <= 0) return;
      ctx.save();
      ctx.globalAlpha *= alpha;
      paintIt();
      ctx.restore();
    }
    function tick(x, y, s, color, amount = 1) {
      const path = new Path2D();
      path.moveTo(x - s, y);
      path.lineTo(x - s*0.25, y + s*0.7);
      path.lineTo(x + s, y - s*0.75);
      line(path, color, s*0.42, amount);
    }
    function cross(x, y, s, color) {
      const path = new Path2D();
      path.moveTo(x-s, y-s); path.lineTo(x+s, y+s);
      path.moveTo(x+s, y-s); path.lineTo(x-s, y+s);
      line(path, color, s*0.5);
    }

    function drawLens() {
      // While the glass opens it stays centred on the corrected site, and the
      // section fades before its edges could show.
      const R = lens + widen * 1150;
      const [gx, gy] = widen ? legs[2][3] : [lx, ly];
      const rim = new Path2D();
      rim.arc(gx, gy, R, 0, tau);
      const view = new Path2D();
      view.arc(gx, gy, Math.min(R, 118), 0, tau);
      const mri = views.mri && views.mri.naturalWidth ? views.mri : null;
      const em = views.em && views.em.naturalWidth ? views.em : null;
      const scan = ease(p, 1.12, 1.34) * (1 - ease(p, 2.02, 2.14));
      const micro = p < 3 ? ease(p, 2.02, 2.14) : 0;

      ctx.save();
      ctx.globalAlpha *= showing;
      // Two lines of light from the basket to the glass.
      if (!widen) {
        const beam = new Path2D();
        beam.moveTo(lx, by + radius*2.2);
        beam.lineTo(lx - R*0.72, ly - R*0.69);
        beam.lineTo(lx + R*0.72, ly - R*0.69);
        beam.closePath();
        ctx.save();
        ctx.globalAlpha *= 0.34;
        ctx.fillStyle = dark ? "#ffbc7a" : "#f3a765";
        ctx.fill(beam);
        ctx.restore();
        haze(lx + R*0.05, ly + R*0.12, R*1.22, R*1.18, "#191717", dark ? 0.6 : 0.3);
      }
      ctx.save();
      ctx.globalAlpha *= 1 - ease(p, 2.75, 2.81) * (p < 3 ? 1 : 0);
      ctx.clip(widen ? view : rim);
      ctx.fillStyle = paper;
      ctx.fillRect(gx-R, gy-R, R*2, R*2);
      if (scan < 1 && micro < 1) {
        ctx.drawImage(heat, field.x, field.y);
        if (dark) { ctx.fillStyle = "#14141466"; ctx.fillRect(field.x, field.y, field.w, field.h); }
        ctx.save();
        ctx.globalAlpha *= 0.82;
        ctx.drawImage(day, 0, 0);
        ctx.restore();
      }
      faded(p < 1.2 ? 1 - ease(p, 1, 1.12) : 0, drawLabels);
      faded(scan, () => drawScan(mri));
      faded(micro, () => drawCells(em, gx, gy));
      if (!widen) {
        const glass = ctx.createRadialGradient(lx, ly, R*0.8, lx, ly, R);
        glass.addColorStop(0, "#1b120c00");
        glass.addColorStop(1, "#1b120c66");
        ctx.fillStyle = glass;
        ctx.fillRect(lx-R, ly-R, R*2, R*2);
      }
      ctx.restore();
      line(rim, paper, lineWidth*5.5);
      line(rim, copper, lineWidth*2.2);
      if (p < 1.2) faded(1 - ease(p, 1, 1.12), drawDial);
      if (p > 1.3 && p < 2.1) drawScanNote();
      if (p > 2.13 && p < 2.85) drawCellNote();
      ctx.restore();
    }

    // 1. The estimate comes first; labels arrive later and land close to it.
    function drawLabels() {
      for (const d of labels) {
        const a = ease(p, 0.60 + d.order*0.011, 0.66 + d.order*0.011);
        if (!a) continue;
        const y = d.y - (1-a)*16;
        ctx.save();
        ctx.globalAlpha *= a;
        oval(d.x, y, 8.4, 8.4, "#fffaf0");
        if (d.right) tick(d.x, y, 4.2, "#116765");
        else cross(d.x, y, 3.2, "#b44418");
        ctx.restore();
      }
    }
    function drawDial() {
      const from = Math.PI*0.88, sweep = -Math.PI*0.76, r = lens*1.13;
      const arc = (f, r0 = r) => {
        const path = new Path2D();
        path.arc(lx, ly, r0, from, from + sweep*f, true);
        return path;
      };
      const mark = (f, color, text, out) => {
        const a = from + sweep*f, [c, d] = [cos(a), sin(a)];
        const path = new Path2D();
        path.moveTo(lx + c*r*0.965, ly + d*r*0.965);
        path.lineTo(lx + c*r*(1.03+out), ly + d*r*(1.03+out));
        line(path, paper, lineWidth*5);
        line(path, color, lineWidth*2.2);
        write(text, lx + c*r*(1.06+out), ly + d*r*(1.06+out) + 7/z, color, "left");
      };
      faded(ease(p, 0.36, 0.44), () => {
        line(arc(1), paper, lineWidth*8);
        line(arc(1), ink, lineWidth*3, 0.24);
      });
      const e = ease(p, 0.42, 0.56), m = ease(p, 0.80, 0.94);
      if (e) {
        line(arc(estimated*e), copper, lineWidth*3.4);
        mark(estimated*e, copper, "Estimated", 0);
      }
      if (m) {
        line(arc(measured*m, r*1.035), teal, lineWidth*3.4);
        mark(measured*m, teal, "Measured", 0.13);
      }
    }

    // 2. Mark a suspicious area, move in for a second look, then confirm it.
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
      const first = ease(p, 1.38, 1.47), second = ease(p, 1.66, 1.82), sure = ease(p, 1.8, 1.86);
      const fit = (1 + 0.55*(1-first)) * mix(1, 0.9, second);
      const [bw, bh] = [s*0.045*fit, s*0.098*fit];
      if (first) faded(first, () => {
        const frame = new Path2D();
        frame.rect(ax-bw, ay-bh, bw*2, bh*2);
        line(frame, sure > 0.5 ? "#7fe0d2" : "#ff9552", lineWidth*2.2, 1, sure > 0.5 ? [] : [lineWidth*4, lineWidth*3]);
      });
      if (second > 0 && second < 1) {
        const y = ay - bh + bh*2*second;
        ctx.fillStyle = "#ff955240";
        ctx.fillRect(ax-bw, ay-bh, bw*2, bh*2*second);
        const beam = new Path2D();
        beam.moveTo(ax-bw*1.3, y); beam.lineTo(ax+bw*1.3, y);
        line(beam, "#ff9552", lineWidth*2);
      }
      if (sure) {
        const k = Math.max(5, bw*0.3);
        oval(ax+bw, ay-bh, k*1.6*sure, k*1.6*sure, "#116765");
        tick(ax+bw, ay-bh, k*0.8, "#ffffff", sure);
      }
    }
    function drawScanNote() {
      const y = ly + lens*1.17;
      faded(ease(p,1.4,1.46) * (1-ease(p,1.5,1.56)), () => write("Suspicious area", lx, y, copper));
      faded(ease(p,1.6,1.66) * (1-ease(p,1.8,1.83)), () => write("Second look", lx, y, copper));
      faded(ease(p,1.84,1.9) * (1-ease(p,2,2.05)), () => write("Confirmed", lx, y, teal));
    }

    // 3. One traced object, a membrane inside it, and so two cells.
    function drawCells(em, gx, gy) {
      const spread = ease(p, 2.12, 2.24), found = ease(p, 2.36, 2.46);
      const arrows = ease(p, 2.43, 2.48), parted = ease(p, 2.54, 2.63);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.scale(0.705, 0.705);
      ctx.translate(-240, -232);
      if (em) ctx.drawImage(em, 0, 0, 467, 470);
      const unit = lineWidth / 0.705;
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
      for (const [shape, color, amount] of [[upper,"#12a39b",1], [lower,"#12a39b",1-parted], [lower,"#f08a24",parted]]) {
        if (!amount) continue;
        ctx.globalAlpha = opacity * 0.25 * amount;
        ctx.fillStyle = color;
        ctx.fill(shape);
      }
      ctx.restore();
      // The outline of the object as it was segmented, open at the seam.
      const rim = [cells[0].slice(0,15), cells[0].slice(20), cells[1].slice(0,14), cells[1].slice(19)];
      rim.forEach((part, i) => {
        line(trace(part), "#0e8f89", unit*2.2, spread);
        if (i > 1) line(trace(part), "#d8690f", unit*2.2, parted);
      });
      if (found) {
        const n = seam.length - 1, reach = found*n, k = Math.min(n-1, Math.floor(reach));
        const tip = seam[k].map((v, j) => mix(v, seam[k+1][j], reach-k));
        const path = trace([...seam.slice(0, k+1), tip]);
        line(path, "#ffffff", unit*5.4);
        line(path, "#d8480f", unit*2.8);
      }
      if (arrows) for (const [x, from, to] of [[247,166,222], [250,306,250]]) {
        const s = Math.sign(to-from), y = from - s*14*(1-arrows);
        const arrow = trace([[x-3.5,y],[x-3.5,to-s*22],[x-12,to-s*22],[x,to],[x+12,to-s*22],[x+3.5,to-s*22],[x+3.5,y]], true);
        line(arrow, "#ffffff", unit*3.4, arrows);
        ctx.save();
        ctx.globalAlpha *= arrows;
        ctx.fillStyle = "#e07a1c";
        ctx.fill(arrow);
        ctx.restore();
      }
      ctx.restore();
    }
    function drawCellNote() {
      const y = ly + lens*1.17;
      faded(ease(p,2.22,2.27) * (1-ease(p,2.34,2.38)), () => write("One cell?", lx, y, teal));
      faded(ease(p,2.40,2.45) * (1-ease(p,2.54,2.57)), () => write("A membrane inside", lx, y, copper));
      faded(ease(p,2.60,2.64) * (1-ease(p,2.75,2.8)), () => write("Two cells", lx, y, teal));
    }

    // 4. The glass opens over the whole island and the network lights up.
    function drawNetwork() {
      ctx.save();
      ctx.globalAlpha *= vanish * ease(p, 2.78, 2.84);
      const all = [[2.76,2.82,trunk], ...fibres].filter(([a]) => p > a);
      for (const [a, b, points] of all) {
        const path = curve(points, ease(p,a,b));
        line(path, dark ? "#46b8ad" : "#2aa69b", lineWidth*9, 0.17);
        line(path, paper, lineWidth*3.6, 0.88);
        line(path, teal, lineWidth*1.7);
      }
      for (const [a, b, points] of all) node(...cubic(points, ease(p,a,b)), lineWidth*3, teal);
      node(757, 486, lineWidth*4, teal);
      const lit = ease(p, 2.95, 3);
      all.forEach(([,,points], i) => {
        const f = (seconds*0.22 + i*0.37) % 1;
        const [x, y] = cubic(points, f), a = lit * sin(f*Math.PI);
        haze(x, y, lineWidth*17, lineWidth*17, "#ff8a3c", a*0.8);
        oval(x, y, lineWidth*2.8, lineWidth*2.8, copper, a);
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
      mist(ctx.createLinearGradient(0,0,w,0),[[0,"ff"],[0.35,"ff"],[0.407,"ec"],[0.459,"7d"],[0.526,"00"]]);
    }
    const edge = 0.06 + 0.11*ease(zoom,1,2.35);
    mist(ctx.createLinearGradient(0,0,0,h),[[0,"ff"],[edge,"00"],[1-edge,"00"],[1,"ff"]]);
    ctx.restore();
  }
  return draw;
}
