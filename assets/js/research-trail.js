// One 1536 × 1024 map, one flight. The coordinates below are landmarks on
// brain-island.webp. A single playhead drives the camera and every survey mark.
function createFlight(image, makeCanvas) {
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

  // Cubic flight legs, ending at the river mouth, the survey site and the
  // eastern ridge. The fourth leg closes the loop for replay and GIF export.
  const legs = [
    [[189, 882], [320, 906], [435, 828], [593, 776]],
    [[593, 776], [527, 682], [783, 597], [757, 486]],
    [[757, 486], [853, 450], [1114, 553], [1230, 403]],
    [[1230, 403], [1325, 772], [561, 1067], [189, 882]]
  ];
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
  // x, y, zoom. Let the balloon travel across the view before following it.
  const camera = [
    [0, 768, 515, 1], [0.72, 454, 716, 2.38], [1, 496, 695, 2.5],
    [1.85, 736, 457, 2.83], [2, 755, 440, 2.88],
    [2.53, 1008, 413, 2.04], [3, 768, 515, 1], [4, 768, 515, 1]
  ];

  // Branch points agree exactly with the parent curves. Each connection
  // grows from an already surveyed node and remains visible on the final map.
  const fibres = [
    [2.03, 2.28, [[757,486],[813,388],[906,446],[970,433]]],
    [2.22, 2.46, [[970,433],[1108,458],[1120,322],[1230,403]]],
    [2.26, 2.51, [[970,433],[1032,382],[955,299],[1084,242]]],
    [2.47, 2.67, [[1084,242],[1148,224],[1175,280],[1284,303]]],
    [2.49, 2.67, [[1084,242],[1001,245],[927,131],[849,149]]],
    [2.44, 2.69, [[1230,403],[1325,442],[1261,538],[1383,548]]],
    [2.28, 2.52, [[970,433],[1080,486],[942,561],[1139,640]]],
    [2.50, 2.77, [[1139,640],[1209,689],[1274,577],[1308,665]]],
    [2.53, 2.82, [[1139,640],[1065,626],[1017,690],[1063,784]]],
    [2.49, 2.69, [[757,486],[723,379],[520,490],[476,383]]],
    [2.66, 2.83, [[476,383],[441,300],[530,237],[643,227]]],
    [2.66, 2.89, [[476,383],[333,377],[390,475],[184,467]]],
    [2.71, 2.93, [[476,383],[341,336],[390,205],[281,260]]]
  ];

  function draw(ctx, w, h, p, seconds, dark, stacked) {
    const paper = dark ? "#141414" : "#ede8de";
    const ink = dark ? "#f4e8d2" : "#332f2b";
    const copper = dark ? "#ff9b60" : "#b44418";
    const teal = dark ? "#91d7cf" : "#116765";
    const scale = Math.min(w * (stacked ? 0.96 : 0.558) / 1536, h * 0.94 / 1024);
    const [cx, cy, zoom] = interpolate(camera, p);
    const z = scale * zoom;
    const [px,py] = [w * (stacked ? 0.5 : 0.72), h * 0.505];
    const leg = Math.min(3, Math.floor(p));
    const travel = ease(p - leg, 0, leg === 1 ? 0.72 : leg === 2 ? 0.69 : 1);
    const [bx, by] = cubic(legs[leg], travel);
    const radius = 57 / Math.pow(zoom, 0.79);
    const phase = seconds*tau/24;
    const lift = radius * (3.96 + 0.13 * sin(phase * 5) + 0.2 * sin(p * Math.PI));
    const vanish = 1 - ease(p, 3.18, 3.93);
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

    ctx.save();
    ctx.globalAlpha = vanish;
    const route = curve(legs[0], leg === 0 ? travel : 1);
    line(route,paper,lineWidth*2,0.7);
    line(route,copper,lineWidth,1,[lineWidth*2,lineWidth*3]);

    // Three soundings. The uncertainty band narrows towards the river mouth.
    for (let i=0; i<3; i++) {
      const at = [0.26,0.5,0.76][i];
      const amount = ease(p,at-0.12,at+0.05);
      if (!amount) continue;
      const [x,y] = cubic(legs[0],ease(at,0,1));
      const spread = (67-i*17) * (1-0.49*ease(p,at,at+0.27));
      ctx.save();
      ctx.globalAlpha *= amount;
      for (let j=0;j<3;j++) {
        const ring = new Path2D();
        const r = spread * (1+j*0.42) + 2*sin(phase*8+j);
        ring.ellipse(x,y,r,r*0.39,-0.12,0,tau);
        line(ring,teal,lineWidth*0.74,0.72-j*0.19);
      }
      const staff = new Path2D();
      staff.moveTo(x,y);
      staff.lineTo(x,y-30*amount);
      line(staff,ink,lineWidth*1.16);
      node(x,y-30*amount,lineWidth*3.6,teal);
      ctx.restore();
    }

    if (p>1) {
      const river = curve(legs[1], leg === 1 ? travel : 1);
      line(river,paper,lineWidth*2.3,0.85);
      line(river,copper,lineWidth*1.05,1,[lineWidth*2,lineWidth*3]);
    }

    // Two passes over the same patch. The second survey pins the location
    // from which all the fibres subsequently grow.
    if (p>1.25) {
      const mark = ease(p,1.25,1.67);
      const verify = ease(p,1.68,1.96);
      const scan = mark-verify;
      ctx.save();
      ctx.translate(757,486);
      ctx.rotate(-0.23);
      const area = new Path2D();
      area.ellipse(0,0,78,42,0,-Math.PI, tau*mark - Math.PI);
      line(area,paper,lineWidth*3.6);
      line(area,copper,lineWidth*1.6);
      if (p<2.14) {
        ctx.save();
        ctx.globalAlpha *= mark * (1-ease(p,1.92,2.14));
        ctx.beginPath();
        ctx.ellipse(0,0,77,41,0,0,tau);
        ctx.clip();
        const x = mix(-80,80,scan);
        ctx.fillStyle = dark ? "#ffbc7a2a" : "#ffedd881";
        ctx.fillRect(-80,-42,x+80,84);
        for (let i=-8;i<=8;i++) {
          const rule = new Path2D();
          rule.moveTo(i*10,-42);
          rule.lineTo(i*10,42);
          line(rule,ink,0.65,0.44);
        }
        const beam = new Path2D();
        beam.moveTo(x,-42);
        beam.lineTo(x,42);
        line(beam,copper,lineWidth*1.8);
        ctx.restore();
      }
      if (verify) {
        const inner = new Path2D();
        inner.ellipse(0,0,69,36,0,0,tau*verify);
        line(inner,copper,lineWidth*0.85);
        node(0,0,verify*lineWidth*5,copper);
      }
      ctx.restore();
    }
    const nodes = [];
    for (const [a,b,points] of fibres) {
      if (p <= a) continue;
      const f = ease(p,a,b);
      const fibre = curve(points,f);
      line(fibre,paper,lineWidth*3.3,0.88);
      line(fibre,teal,lineWidth*1.4);
      const [x,y] = cubic(points,f);
      nodes.push([x,y,lineWidth*2.9,f===1 ? teal : copper]);
    }
    for (const tip of nodes) node(...tip);
    if (p > 2) node(757,486,lineWidth*4,copper);
    ctx.restore();
    // The hanging basket follows the envelope with a small delayed swing.
    haze(bx+12,by+7,radius*1.26,radius*0.41,"#191717",0.42);
    ctx.save();
    ctx.translate(bx,by-lift);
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
    const low = py + unit*0.29;
    haze(px-unit*(0.31+0.08*sin(phase)),low,unit*0.43,unit*0.10,paper,0.64);
    haze(px+unit*0.42,low+unit*0.012,unit*0.51,unit*0.14,paper,0.85);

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
