/* FrameCrop: a fixed-shape window over an image. Drag (mouse, finger or pen)
   to move the picture, zoom with the slider / wheel / + - keys, arrow keys to
   nudge. Used by the Passport Photo Sheet and ID Card Print tools, where the
   output must have an exact shape (35x45 mm photo, 85.6x54 mm card).

   All positions are kept in the ORIGINAL image's pixels, so the crop is cut
   from the full-resolution picture, not from the small on-screen preview.
   Areas outside the picture (zoomed out) are filled with white.

   var fc = new FrameCrop(hostEl, {aspect: 35/45, guide: 'face', label: '...'});
   fc.setSource(canvasOrImage); fc.setZoom(1.4); fc.rotate();
   fc.crop(413, 531)  -> canvas of exactly 413 x 531 pixels                     */
(function () {
  'use strict';

  function FrameCrop(host, opts) {
    opts = opts || {};
    this.host = host;
    this.aspect = opts.aspect || 1;           // width / height of the window
    this.guide = opts.guide || null;          // 'face' draws a head-position guide
    this.onchange = opts.onchange || null;
    this.src = null;                          // canvas holding the upright image
    this.cx = 0; this.cy = 0;                 // window centre, source pixels
    this.zoom = 1;                            // 1 = picture just covers the window
    var cv = document.createElement('canvas');
    cv.className = 'fc-canvas';
    cv.tabIndex = 0;
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', (opts.label || 'Crop area') +
      ': drag to move the picture, use + and - to zoom, arrow keys to nudge');
    cv.style.cssText = 'display:block;width:100%;touch-action:none;cursor:grab;border-radius:8px;background:#fff;outline-offset:3px';
    host.appendChild(cv);
    this.cv = cv;
    this._bind();
    var self = this;
    this._ro = (window.ResizeObserver) ? new ResizeObserver(function () { self.render(); }) : null;
    if (this._ro) this._ro.observe(host);
    else window.addEventListener('resize', function () { self.render(); });
  }

  /* Width of the window in source pixels at zoom 1: the largest window of the
     right shape that fits inside the picture ("cover"). */
  FrameCrop.prototype.baseWidth = function () {
    if (!this.src) return 1;
    var w = this.src.width, h = this.src.height;
    return (w / h > this.aspect) ? h * this.aspect : w;
  };
  FrameCrop.prototype.view = function () {
    var vw = this.baseWidth() / this.zoom;
    return { x: this.cx - vw / 2, y: this.cy - vw / this.aspect / 2, w: vw, h: vw / this.aspect };
  };

  /* Keep the window's centre on the picture, and when zoomed in (window
     smaller than the picture) keep the whole window on the picture so no
     white edge appears by accident. */
  FrameCrop.prototype.clamp = function () {
    if (!this.src) return;
    var v = this.view(), W = this.src.width, H = this.src.height;
    if (v.w <= W) this.cx = Math.min(Math.max(this.cx, v.w / 2), W - v.w / 2);
    else this.cx = W / 2;
    if (v.h <= H) this.cy = Math.min(Math.max(this.cy, v.h / 2), H - v.h / 2);
    else this.cy = H / 2;
  };

  FrameCrop.prototype.setSource = function (img) {
    var c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    this.src = c;
    this.zoom = 1; this.cx = c.width / 2; this.cy = c.height / 2;
    this.clamp(); this.render(); this._changed();
  };
  FrameCrop.prototype.setAspect = function (a) {
    this.aspect = a; this.clamp(); this.render(); this._changed();
  };
  FrameCrop.prototype.setZoom = function (z) {
    this.zoom = Math.min(8, Math.max(0.3, +z || 1));
    this.clamp(); this.render(); this._changed();
  };
  /* Turn the picture a quarter turn clockwise. */
  FrameCrop.prototype.rotate = function () {
    if (!this.src) return;
    var s = this.src, c = document.createElement('canvas');
    c.width = s.height; c.height = s.width;
    var x = c.getContext('2d');
    x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(s, 0, 0);
    var ncx = s.height - this.cy, ncy = this.cx;
    this.src = c; this.cx = ncx; this.cy = ncy;
    this.clamp(); this.render(); this._changed();
  };
  /* Move by a distance given in on-screen pixels. */
  FrameCrop.prototype.pan = function (dxScreen, dyScreen) {
    if (!this.src) return;
    var r = this.cv.getBoundingClientRect(), v = this.view();
    var k = v.w / Math.max(1, r.width);
    this.cx -= dxScreen * k; this.cy -= dyScreen * k;
    this.clamp(); this.render(); this._changed();
  };

  /* Draw the current window into ctx so that it fills (0,0)-(w,h). */
  FrameCrop.prototype._paint = function (ctx, w, h) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
    if (this.src) {
      var v = this.view(), sx = w / v.w, sy = h / v.h;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.setTransform(sx, 0, 0, sy, -v.x * sx, -v.y * sy);
      ctx.drawImage(this.src, 0, 0);
    }
    ctx.restore();
  };

  FrameCrop.prototype.render = function () {
    var cv = this.cv, wCss = this.host.clientWidth || 300;
    var dpr = window.devicePixelRatio || 1;
    var hCss = wCss / this.aspect;
    cv.style.height = hCss + 'px';
    var W = Math.max(1, Math.round(wCss * dpr)), H = Math.max(1, Math.round(hCss * dpr));
    if (cv.width !== W) cv.width = W;
    if (cv.height !== H) cv.height = H;
    var ctx = cv.getContext('2d');
    this._paint(ctx, W, H);
    if (!this.src) {
      ctx.fillStyle = '#6b7280'; ctx.font = (14 * dpr) + 'px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('No picture yet', W / 2, H / 2);
      return;
    }
    if (this.guide === 'face') {
      /* Guide only (never in the output): an oval where the face should sit,
         with the chin-to-crown height about 75% of the photo. */
      ctx.save();
      ctx.strokeStyle = 'rgba(99,102,241,.9)'; ctx.lineWidth = 2 * dpr; ctx.setLineDash([6 * dpr, 5 * dpr]);
      ctx.beginPath();
      ctx.ellipse(W / 2, H * 0.47, W * 0.30, H * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  };

  /* The crop at an exact pixel size, cut from the full-resolution picture. */
  FrameCrop.prototype.crop = function (outW, outH) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(outW)); c.height = Math.max(1, Math.round(outH));
    this._paint(c.getContext('2d'), c.width, c.height);
    return c;
  };

  FrameCrop.prototype._changed = function () { if (this.onchange) try { this.onchange(this); } catch (e) {} };

  FrameCrop.prototype._bind = function () {
    var self = this, cv = this.cv, pts = {}, last = null, pinch0 = null;
    function count() { return Object.keys(pts).length; }
    function dist() { var k = Object.keys(pts); if (k.length < 2) return 0; var a = pts[k[0]], b = pts[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
    cv.addEventListener('pointerdown', function (e) {
      if (!self.src) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { cv.setPointerCapture(e.pointerId); } catch (er) {}
      cv.style.cursor = 'grabbing';
      last = { x: e.clientX, y: e.clientY };
      if (count() === 2) pinch0 = { d: dist(), z: self.zoom };
      e.preventDefault();
    });
    cv.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (count() >= 2 && pinch0 && pinch0.d > 0) {
        self.setZoom(pinch0.z * dist() / pinch0.d);
      } else if (count() === 1 && last) {
        self.pan(e.clientX - last.x, e.clientY - last.y);
        last = { x: e.clientX, y: e.clientY };
      }
      e.preventDefault();
    });
    function up(e) {
      delete pts[e.pointerId];
      if (count() < 2) pinch0 = null;
      var k = Object.keys(pts);
      last = k.length ? { x: pts[k[0]].x, y: pts[k[0]].y } : null;
      if (!k.length) cv.style.cursor = 'grab';
    }
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', function (e) {
      if (!self.src) return;
      e.preventDefault();
      self.setZoom(self.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08));
    }, { passive: false });
    cv.addEventListener('keydown', function (e) {
      if (!self.src) return;
      var step = e.shiftKey ? 20 : 4, used = true;
      if (e.key === 'ArrowLeft') self.pan(step, 0);
      else if (e.key === 'ArrowRight') self.pan(-step, 0);
      else if (e.key === 'ArrowUp') self.pan(0, step);
      else if (e.key === 'ArrowDown') self.pan(0, -step);
      else if (e.key === '+' || e.key === '=') self.setZoom(self.zoom * 1.08);
      else if (e.key === '-' || e.key === '_') self.setZoom(self.zoom / 1.08);
      else used = false;
      if (used) e.preventDefault();
    });
  };

  /* How many photos of w x h fit on a sheet, in a grid with a margin round the
     edge and a gap between photos (all in the same unit, e.g. mm). */
  FrameCrop.grid = function (sheetW, sheetH, w, h, margin, gap) {
    var cols = Math.floor((sheetW - 2 * margin + gap) / (w + gap));
    var rows = Math.floor((sheetH - 2 * margin + gap) / (h + gap));
    cols = Math.max(0, cols); rows = Math.max(0, rows);
    return { cols: cols, rows: rows, max: cols * rows };
  };

  /* Read an image or the first page of a PDF into an upright canvas.
     PDFs (e.g. e-Aadhaar) are drawn with pdf.js at `dpi`; a password prompt
     appears for protected files. HEIC is not handled here. */
  FrameCrop.load = async function (file, dpi, pageNo) {
    var isPdf = /\.pdf$/i.test(file.name || '') || file.type === 'application/pdf';
    if (isPdf) {
      if (!window.pdfjsLib) throw new Error('The PDF reader did not load. Check your connection and reload the page.');
      var task = pdfjsLib.getDocument({ data: await file.arrayBuffer() });
      task.onPassword = function (update, reason) {
        var wrong = reason === pdfjsLib.PasswordResponses.INCORRECT_PASSWORD;
        var pw = window.prompt(wrong ? 'That password is not right. Try again:' :
          'This PDF is password-protected. Enter its password (for e-Aadhaar: first 4 letters of your name in CAPITALS + birth year, e.g. ASHA1998):');
        if (pw === null) { task.destroy(); return; }
        update(pw);
      };
      var doc = await task.promise;
      try {
        var page = await doc.getPage(Math.min(doc.numPages, Math.max(1, pageNo || 1)));
        var vp = page.getViewport({ scale: (dpi || 300) / 72 });
        var c = document.createElement('canvas');
        c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
        await page.render({ canvasContext: x, viewport: vp }).promise;
        c._pages = doc.numPages;
        return c;
      } finally { try { await doc.destroy(); } catch (e) {} }
    }
    if (!(file.type && file.type.indexOf('image/') === 0) && !/\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name || ''))
      throw new Error('"' + (file.name || 'That file') + '" is not a picture or PDF. Choose a JPG, PNG, WebP or PDF.');
    if (window.createImageBitmap) {
      try {
        var bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
        var c2 = document.createElement('canvas'); c2.width = bmp.width; c2.height = bmp.height;
        c2.getContext('2d').drawImage(bmp, 0, 0); if (bmp.close) bmp.close();
        return c2;
      } catch (e) { /* fall back to <img> */ }
    }
    var img = await loadImage(file);
    var c3 = document.createElement('canvas'); c3.width = img.naturalWidth; c3.height = img.naturalHeight;
    c3.getContext('2d').drawImage(img, 0, 0);
    return c3;
  };

  /* canvas -> JPEG blob, lowering quality until it is under maxBytes (if given). */
  FrameCrop.jpeg = async function (canvas, maxBytes, q) {
    function enc(qq) { return new Promise(function (res) { canvas.toBlob(res, 'image/jpeg', qq); }); }
    q = q || 0.95;
    var b = await enc(q);
    if (!maxBytes) return b;
    while (b.size > maxBytes && q > 0.3) { q = Math.round((q - 0.05) * 100) / 100; b = await enc(q); }
    b._q = q;
    return b;
  };

  window.FrameCrop = FrameCrop;
})();
