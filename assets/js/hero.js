// The flight can be scrolled in either direction or played at reading speed.
// Only explicit playback or a chapter button moves the page for the visitor.
(function () {
  const story = document.querySelector(".zl-story");
  if (!story) return;

  const stage = story.querySelector(".zl-stage");
  const scenes = Array.from(story.querySelectorAll(".zl-scene"));
  const controls = story.querySelector(".zl-controls");
  const play = controls.querySelector(".zl-play");
  const skip = controls.querySelector(".zl-skip");
  const prev = controls.querySelector(".zl-prev");
  const next = controls.querySelector(".zl-next");
  const landscape = story.querySelector(".zl-landscape");
  const canvas = landscape.querySelector("canvas");
  const island = landscape.querySelector("img");
  const ctx = canvas.getContext("2d", { alpha: false });
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const last = scenes.length - 1;
  const duration = 8100;
  // Start the copy as the lens opens and during the two image crossfades.
  // The last entry closes the progress bar for EM-Agent.
  const cues = [0, 0.16, 1.20, 2.06, last];
  let current = -1;
  let visible = -1;
  let stride = 0;
  let top = 0;
  let width, height, stacked, draw;
  let position = 0;
  let target = 0;
  let playing = false;
  let transition;
  let requested = false;
  let previousTime = 0;
  let painted = 0;
  let elapsed = 0;
  let ownScroll = -1;
  let inView = true;

  function makeCanvas(w,h) {
    const surface = document.createElement("canvas");
    surface.width = w;
    surface.height = h;
    return surface;
  }

  function paint() {
    if (!draw || !width || !height) return;
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    const dark = document.body.classList.contains("quarto-dark");
    draw(ctx, width, height, motion.matches ? current : position, elapsed, dark, stacked);
    canvas.hidden = false;
    island.hidden = true;
  }

  const steps = scenes.map((scene, index) => {
    const step = document.createElement("button");
    step.type = "button";
    step.title = scene.dataset.title;
    step.setAttribute("aria-label", step.title);
    step.addEventListener("click", () => go(index));
    controls.querySelector(".zl-progress").appendChild(step);
    return step;
  });

  function label() {
    story.classList.toggle("is-playing", playing);
    play.querySelector("i").className = playing ? "bi bi-pause" : "bi bi-play";
    play.querySelector("span").textContent = playing ? "Pause" :
      target >= last ? "Replay" : current ? "Continue" : "Play intro";
  }

  function showCopy(index) {
    if (index === visible) return;
    visible = index;
    scenes.forEach((scene, i) => {
      scene.inert = i !== index;
      scene.classList.toggle("is-current", i === index);
    });
    if (transition && transition.focus && transition.to === index) {
      scenes[index].querySelector(".zl-read").focus({ preventScroll: true });
    }
  }

  function select(index) {
    if (index === current) return;
    current = index;
    steps.forEach((step, i) => {
      if (i === index) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
    });
    prev.disabled = !index;
    next.setAttribute("aria-label", index === last ? "Continue to biography" : "Next chapter");
    next.querySelector("i").className = index === last ? "bi bi-arrow-down" : "bi bi-arrow-right";
    skip.querySelector("span").textContent = index === last ? "Biography" : "Skip intro";
    controls.querySelector(".zl-scroll").hidden = index !== 0;
    controls.querySelector(".visually-hidden").textContent = scenes[index].dataset.title;
    label();
  }

  function syncScroll() {
    if (!stride) return;
    const start = story.getBoundingClientRect().top + window.scrollY - top;
    window.scrollTo({top: start + stride * target, behavior: "instant"});
    ownScroll = window.scrollY;
  }

  function request() {
    if (requested) return;
    requested = true;
    requestAnimationFrame(tick);
  }

  function chapterAt(p) {
    if (p >= last) return last;
    return cues.findIndex(t => t > p) - 1;
  }

  function tick(time) {
    requested = false;
    const dt = Math.max(0, Math.min(time - previousTime, 80));
    previousTime = time;
    if (!motion.matches) elapsed += dt / 1000;

    if (transition) {
      // A frame's timestamp can precede the click that started the transition.
      const f = Math.max(0, Math.min(1, (time - transition.start) / transition.ms));
      position = transition.from + (transition.to-transition.from) * f;
      if (f >= 1) position = target;
    } else if (playing) {
      position = target = Math.min(last, position + dt / duration);
      syncScroll();
    } else {
      // Smooth wheel increments without taking control of native scrolling.
      position += (target - position) * (1 - Math.exp(-dt / 104));
      if (Math.abs(position-target) < 0.001) position = target;
    }
    // Follow the drawn frame in both directions. During a button jump the
    // controls select the destination immediately, while the copy travels.
    const replay = transition && transition.to > last;
    const index = replay ? 0 : chapterAt(position);
    showCopy(index);
    if (transition && position === target) transition = null;
    if (!transition) select(index);
    if (playing && !transition) {
      const fraction = (position - cues[index]) / (cues[index+1] - cues[index]);
      steps[index].style.setProperty("--elapsed", fraction * 100 + "%");
      if (position >= last) pause();
    }
    // Drift at rest needs only half the frames; keep full rate for the flight.
    const moving = playing || transition || position !== target;
    if (moving || time - painted > 30) {
      painted = time;
      paint();
    }
    if (playing || transition || position !== target || (inView && !motion.matches)) request();
  }

  function pause() {
    if (!playing) return;
    playing = false;
    if (transition) {
      transition = null;
      position = target;
    }
    label();
  }

  function go(index) {
    if (index > last) return skip.click();
    pause();
    const from = position;
    target = index;
    transition = null;
    select(index);
    label();
    syncScroll();
    if (motion.matches || from === index) {
      position = index;
      showCopy(index);
    } else {
      const distance = Math.abs(index - from);
      transition = {from, to:index, start:performance.now(), ms: 700+distance*1250};
    }
    request();
  }

  function onScroll() {
    if (!stride || window.scrollY === ownScroll) return;
    ownScroll = -1;
    const y = (top - story.getBoundingClientRect().top) / stride;
    const progress = Math.max(0, Math.min(last, y));
    if (progress === target) return;
    pause();
    transition = null;
    target = progress;
    label();
    request();
  }

  function layout() {
    const oldStride = stride;
    const offset = top - story.getBoundingClientRect().top;
    top = document.querySelector("#quarto-header .navbar").offsetHeight;
    document.body.style.setProperty("--top", top + "px");
    const fits = stage.offsetHeight + top <= window.innerHeight + 2;
    stride = fits && !motion.matches ? Math.round(stage.offsetHeight * 0.84) : 0;
    story.style.setProperty("--travel", stride * last + "px");
    story.classList.toggle("is-pinned", stride > 0);
    width = landscape.clientWidth;
    height = landscape.clientHeight;
    stacked = getComputedStyle(landscape).position === "relative";
    const dpr = Math.min(devicePixelRatio, 2, 2400 / width);
    canvas.width = Math.round(width*dpr);
    canvas.height = Math.round(height*dpr);
    // Keep the same view when a rotation makes the sticky region shorter
    // or switches the page to manual controls.
    if (oldStride !== stride && width && offset >= -1 && offset <= oldStride * last + 1) {
      const start = window.scrollY + story.getBoundingClientRect().top - top;
      window.scrollTo({top: start + stride * target, behavior: "instant"});
      ownScroll = window.scrollY;
    } else if (!playing && !transition) onScroll();
    paint();
  }

  play.addEventListener("click", () => {
    if (playing) return pause();
    playing = true;
    transition = null;
    if (target === last) {
      if (!motion.matches && position === last) {
        transition = {from:last, to:last+1, start:performance.now(), ms:2400};
      }
      target = 0;
      if (!transition) position = 0;
      select(0);
      showCopy(0);
      syncScroll();
    }
    label();
    previousTime = performance.now();
    request();
  });

  skip.addEventListener("click", event => {
    pause();
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const about = document.getElementById("about");
    if (!about) return;
    event.preventDefault();
    if (location.hash !== skip.hash) history.pushState(null, "", skip.hash);
    about.scrollIntoView({ behavior: "instant", block: "start" });
    about.focus({ preventScroll: true });
  });
  prev.addEventListener("click", () => go(current - 1));
  next.addEventListener("click", () => go(current + 1));
  controls.querySelector(".zl-scroll").addEventListener("click", () => {
    go(1);
    if (transition) transition.focus = true;
    else scenes[1].querySelector(".zl-read").focus({ preventScroll: true });
  });

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", layout);
  window.addEventListener("wheel", pause, { passive: true });
  window.addEventListener("touchstart", event => {
    if (!play.contains(event.target)) pause();
  }, { passive: true });
  document.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") pause();
  });
  document.addEventListener("visibilitychange", pause);
  motion.addEventListener("change", () => { pause(); go(current); layout(); });
  new MutationObserver(paint).observe(document.body, { attributeFilter: ["class"] });

  controls.hidden = false;
  story.classList.add("is-ready");
  select(0);
  showCopy(0);
  layout();
  new ResizeObserver(layout).observe(stage);
  // The lens drifts and the network pulses only while the hero is on screen.
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) request();
  }).observe(stage);
  new IntersectionObserver(([entry]) => {
    story.classList.toggle("has-controls-in-view", entry.isIntersecting);
  }).observe(controls);

  function initialise() {
    if (!ctx || !island.naturalWidth || typeof createFlight !== "function") return;
    const views = {};
    for (const [name, src] of Object.entries({mri: landscape.dataset.mri, em: landscape.dataset.em})) {
      if (!src) continue;
      views[name] = new Image();
      views[name].addEventListener("load", paint, { once: true });
      views[name].src = src;
    }
    draw = createFlight(island, makeCanvas, views);
    paint();
    request();
  }
  if (island.complete) initialise();
  else island.addEventListener("load", initialise, { once: true });
})();
