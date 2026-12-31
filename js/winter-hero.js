// Snow stays in the viewport; the light layer scrolls with the homepage artwork.
(() => {
  const header = document.querySelector('#page-header');
  const photo = header?.querySelector('.hero-picture img');
  const home = header?.classList.contains('full_page');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.id = 'site-snow';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9';
  const lightLayer = home && photo ? document.createElement('canvas') : null;
  const light = lightLayer?.getContext('2d');
  if (light) {
    lightLayer.setAttribute('aria-hidden', 'true');
    lightLayer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1';
  }

  // Cache soft edges; no per-frame blur or DOM mutation.
  function glow(color, falloff) {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 128;
    const brush = sprite.getContext('2d');
    const fill = brush.createRadialGradient(64, 64, 0, 64, 64, 64);
    fill.addColorStop(0, color);
    fill.addColorStop(falloff, color + '73');
    fill.addColorStop(1, color + '00');
    brush.fillStyle = fill;
    brush.fillRect(0, 0, 128, 128);
    return sprite;
  }
  const amber = glow('#ffac54', .31);
  const rose = glow('#ff8899', .28);
  const snow = glow('#fffafa', .74);
  const halo = glow('#fff1cf', .15);

  // Positions on the 960 × 540 reference, including the ribbon and hair ornament.
  const bulbs = [
    [59, 47], [155, 75], [213, 17], [83, 191], [184, 175],
    [250, 235], [72, 330], [168, 445], [319, 393], [372, 24],
    [588, 101], [674, 91], [714, 166], [803, 75], [933, 83],
    [864, 235], [727, 353], [713, 453], [917, 401], [575, 329]
  ];
  const flakes = [];
  let width, height, lights, headerHeight, headerBottom, readingWidth;
  function resizeLights() {
    const width = header.clientWidth, height = header.clientHeight;
    const ratio = Math.min(1, 1600 / width);
    lightLayer.width = Math.round(width * ratio);
    lightLayer.height = Math.round(height * ratio);
    light.setTransform(ratio, 0, 0, ratio, 0, 0);
    // The portrait asset is the middle 360 columns of the reference.
    const portrait = photo.naturalWidth < photo.naturalHeight;
    const scale = Math.max(width / (portrait ? 360 : 960), height / 540);
    lights = bulbs.map(([x, y], i) => ({
      x: width / 2 + (x - 480) * scale,
      y: (height - 540 * scale) * .3 + y * scale,
      size: Math.min(scale, 2.4) * (48 + i % 4 * 19),
      phase: i * 2.4
    })).filter(p => p.x > -p.size && p.x < width + p.size && p.y > -p.size && p.y < height * .91);
  }

  function scroll() {
    headerBottom = headerHeight - window.scrollY;
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    headerHeight = header?.clientHeight || 0;
    readingWidth = document.querySelector('main.layout')?.clientWidth || Math.min(width, 1200);
    scroll();
    const pixelRatio = Math.min(devicePixelRatio, 2, Math.sqrt(2500000 / (width * height)));
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    if (light) resizeLights();

    const count = Math.min(300, Math.round(40 + width * height / 6850));
    while (flakes.length < count) {
      const depth = Math.random();
      flakes.push({
        x: Math.random(), y: Math.random(), phase: Math.random() * Math.PI * 2,
        speed: 16 + depth * 44, radius: 1.6 + depth ** 2 * 3.8,
        crystal: flakes.length % 11 === 0
      });
    }
    flakes.length = count;
  }

  function spot(ctx, sprite, x, y, radius, alpha) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
  }

  function crystal(x, y, angle, radius) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(radius, radius);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 1);
      ctx.moveTo(-.23, .8);
      ctx.lineTo(0, .57);
      ctx.lineTo(.23, .8);
      ctx.rotate(Math.PI / 3);
    }
    ctx.lineWidth = .14;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#fffafa';
    ctx.stroke();
    ctx.restore();
  }

  function paintLights(t, fade) {
    const height = headerHeight;
    light.clearRect(0, 0, width, height);
    light.globalCompositeOperation = 'lighter';
    // Reflected light still reaches the edges when the phone crop hides the tree.
    const sway = Math.sin(t * .72);
    const radius = Math.min(width * .55, height * .45, 420);
    spot(light, rose, 0, height * (.54 + .09 * sway), radius, fade * (.19 + .09 * sway));
    spot(light, amber, width, height * (.27 - .08 * sway), radius, fade * (.22 - .11 * sway));
    for (const { x, y, size, phase } of lights) {
      const pulse = .5 + .5 * Math.sin(t * (1.1 + phase % .85) + phase);
      const glint = pulse ** 6 * fade;
      spot(light, phase % 5 < 1 ? rose : amber, x, y, size, (.055 + .25 * pulse) * fade);
      spot(light, halo, x, y, size * .36, .75 * glint);
      if (glint > .04) {
        light.globalAlpha = glint * .92;
        light.save();
        light.translate(x, y);
        light.rotate(.18);
        const span = 8 + 16 * glint;
        light.drawImage(halo, -span, -1.7, 2 * span, 3.4);
        light.drawImage(halo, -1.7, -span, 3.4, 2 * span);
        light.restore();
      }
    }
    light.globalCompositeOperation = 'source-over';
  }

  function paint(t) {
    const fade = Math.min(1, t / .85);
    if (light && headerBottom > 0 && photo.naturalWidth) paintLights(t, fade);
    ctx.clearRect(0, 0, width, height);
    const wind = Math.sin(t * .42) * 19;
    for (const f of flakes) {
      const y = (f.y + t * f.speed / (height + 30)) % 1 * (height + 30) - 15;
      const x = (f.x * (width + 80) + wind + t * 6 + 14 * Math.sin(t * .85 + f.phase) + 80) % (width + 80) - 40;
      const edge = Math.max(0, Math.min(1, y / 70, (height - y) / (height * .23)));
      const center = Math.abs(x / width - .5);
      // Crossfade from the banner to quieter snow over the reading area.
      const title = Math.max(center * 2.8, Math.abs((y - headerBottom) / (headerHeight || 1) + .3) * 10);
      const banner = home ? Math.min(1, .25 + title * title) : .62;
      const margin = Math.max(0, Math.min(1, (Math.abs(x - width / 2) - readingWidth / 2 + 65) / 85));
      const content = .28 + .47 * margin;
      const mix = Math.max(0, Math.min(1, (headerBottom - y + 60) / 120));
      const dim = content + (banner - content) * mix;
      const opacity = edge * fade * dim * (.8 + .19 * Math.sin(t * 1.4 + f.phase));
      if (f.crystal) {
        ctx.globalAlpha = opacity * .9;
        crystal(x, y, f.phase + t * .46, 6 + f.radius);
      } else {
        spot(ctx, snow, x, y, f.radius, opacity);
      }
    }
  }

  let frame = 0, last = 0, seconds = 0;
  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (now - last < 32) return;
    seconds += Math.min(.08, (now - last) / 1000);
    last = now;
    paint(seconds);
  }
  function sync() {
    if (reduced.matches || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      canvas.remove();
      lightLayer?.remove();
    } else if (!frame) {
      document.body.append(canvas);
      if (light) header.append(lightLayer);
      resize();
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  const update = () => { if (frame) resize(); };
  window.addEventListener('resize', update);
  window.addEventListener('scroll', scroll, { passive: true });
  photo?.addEventListener('load', update);
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  sync();
})();
