/* KASRA — shared behaviour: loader, nav, reveals, parallax, cart, pages */
(function () {
  'use strict';

  var P = window.KASRA_PRODUCTS || [];
  var KEY = 'kasra_cart_v1';
  var SHIP_FREE = 2500;
  var SHIP_COST = 60;

  /* ---------------- helpers ---------------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function money(n) { return n.toLocaleString('en-US') + ' EGP'; }
  function byId(id) { for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return null; }

  /* ---------------- cart state ---------------- */
  function readCart() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(raw) ? raw.filter(function (l) { return byId(l.id); }) : [];
    } catch (e) { return []; }
  }
  function writeCart(lines) {
    try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch (e) {}
    renderBag();
    document.dispatchEvent(new CustomEvent('kasra:cart'));
  }
  function cartCount() { return readCart().reduce(function (n, l) { return n + l.qty; }, 0); }
  function cartTotal() {
    return readCart().reduce(function (n, l) {
      var p = byId(l.id); return n + (p ? p.price * l.qty : 0);
    }, 0);
  }
  function addLine(id, size, qty) {
    var p = byId(id); if (!p) return;
    size = size || p.sizes[0]; qty = qty || 1;
    var lines = readCart();
    var hit = null;
    lines.forEach(function (l) { if (l.id === id && l.size === size) hit = l; });
    if (hit) hit.qty = Math.min(hit.qty + qty, 9);
    else lines.push({ id: id, size: size, qty: qty });
    writeCart(lines);
  }
  function setQty(id, size, qty) {
    var lines = readCart().map(function (l) {
      if (l.id === id && l.size === size) l.qty = Math.max(1, Math.min(qty, 9));
      return l;
    });
    writeCart(lines);
  }
  function removeLine(id, size) {
    writeCart(readCart().filter(function (l) { return !(l.id === id && l.size === size); }));
  }

  /* ---------------- toast ---------------- */
  var toastEl = $('#toast'), toastT;
  function toast(html) {
    if (!toastEl) return;
    toastEl.innerHTML = html;
    toastEl.classList.add('is-on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('is-on'); }, 2600);
  }

  /* ---------------- bag drawer ---------------- */
  var drawer = $('#drawer'), overlay = $('#overlay');
  function openDrawer() {
    if (!drawer) return;
    renderBag();
    drawer.classList.add('is-open');
    if (overlay) overlay.classList.add('is-open');
    document.documentElement.style.overflow = 'hidden';
  }
  function closeDrawer() {
    if (!drawer) return;
    drawer.classList.remove('is-open');
    if (overlay) overlay.classList.remove('is-open');
    document.documentElement.style.overflow = '';
  }
  function renderBag() {
    var count = cartCount();
    var badge = $('#bag-count');
    if (badge) {
      if (badge.textContent !== String(count)) {
        badge.classList.remove('bump');
        void badge.offsetWidth;
        badge.classList.add('bump');
      }
      badge.textContent = count;
    }
    var dc = $('#drawer-count'); if (dc) dc.textContent = count;
    var body = $('#drawer-body'), foot = $('#drawer-foot');
    if (!body || !foot) return;
    var lines = readCart();
    if (!lines.length) {
      body.innerHTML = '<div class="cart-empty"><p class="label">YOUR BAG IS EMPTY</p>' +
        '<p style="color:#BDB6AC;font-size:14px;max-width:28ch">Drop 01 is live. Six pieces, runs of 120.</p>' +
        '<a class="btn" href="' + (window.KASRA_ROOT || '') + 'index.html#collection" data-cart-close>SHOP THE DROP</a></div>';
      foot.innerHTML = '';
      return;
    }
    var total = cartTotal();
    var html = lines.map(function (l) {
      var p = byId(l.id);
      return '<div class="cart-line">' +
        '<img src="' + p.img + '.webp" alt="' + p.name + '" width="64" height="80">' +
        '<div><div class="cart-line-name">' + p.name + '</div>' +
        '<div class="cart-line-meta">' + p.color.toUpperCase() + ' / ' + l.size + '</div>' +
        '<div class="qty" data-id="' + l.id + '" data-size="' + l.size + '">' +
        '<button data-dec aria-label="Decrease quantity">−</button><span>' + l.qty + '</span>' +
        '<button data-inc aria-label="Increase quantity">+</button></div></div>' +
        '<div><div class="cart-line-price">' + money(p.price * l.qty) + '</div>' +
        '<button class="cart-remove" data-rm>REMOVE</button></div></div>';
    }).join('');
    body.innerHTML = html;

    var left = Math.max(0, SHIP_FREE - total);
    var pct = Math.min(100, Math.round(total / SHIP_FREE * 100));
    foot.innerHTML =
      '<div class="sum-row"><span>SUBTOTAL</span><span>' + money(total) + '</span></div>' +
      '<div class="sum-row"><span>' + (left > 0 ? 'FREE SHIPPING IN ' + money(left) : 'SHIPPING') + '</span><span>' + (left > 0 ? '' : 'FREE') + '</span></div>' +
      '<div style="height:2px;background:rgba(239,232,222,.12);margin:4px 0 10px"><div style="height:100%;width:' + pct + '%;background:var(--ember);transition:width .4s"></div></div>' +
      '<a class="btn btn-solid btn-block" href="checkout.html">CHECKOUT →</a>' +
      '<span class="label" style="text-align:center">CASH ON DELIVERY / 2–4 DAYS ACROSS EGYPT</span>';

    $$('.qty', body).forEach(function (q) {
      q.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        var id = q.getAttribute('data-id'), size = q.getAttribute('data-size');
        var line = readCart().filter(function (l) { return l.id === id && l.size === size; })[0];
        if (!line) return;
        if (b.hasAttribute('data-inc')) setQty(id, size, line.qty + 1);
        else if (line.qty <= 1) removeLine(id, size);
        else setQty(id, size, line.qty - 1);
      });
    });
    $$('[data-rm]', body).forEach(function (b) {
      b.addEventListener('click', function () {
        var line = b.closest('.cart-line');
        var q = $('.qty', line);
        removeLine(q.getAttribute('data-id'), q.getAttribute('data-size'));
      });
    });
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-cart-open]')) { e.preventDefault(); openDrawer(); }
    if (e.target.closest('[data-cart-close]')) { closeDrawer(); }
    var add = e.target.closest('[data-add]');
    if (add) {
      e.preventDefault();
      var id = add.getAttribute('data-add');
      var size = add.getAttribute('data-size') || null;
      addLine(id, size, 1);
      var p = byId(id);
      toast('<b>+</b> ' + p.name + ' ADDED' + (size ? ' / ' + size : ''));
    }
  });
  if (overlay) overlay.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeDrawer(); closeMenu(); } });

  /* ---------------- menu ---------------- */
  var menu = $('#menu');
  function openMenu() { if (menu) { menu.classList.add('is-open'); document.documentElement.style.overflow = 'hidden'; } }
  function closeMenu() { if (menu) { menu.classList.remove('is-open'); document.documentElement.style.overflow = ''; } }
  var mo = $('#menu-open'); if (mo) mo.addEventListener('click', openMenu);
  var mc = $('#menu-close'); if (mc) mc.addEventListener('click', closeMenu);
  if (menu) $$('a', menu).forEach(function (a) { a.addEventListener('click', closeMenu); });

  /* ---------------- nav + progress ---------------- */
  var nav = $('#nav'), progress = $('#progress'), lastY = 0;
  function onScrollNav() {
    var y = window.scrollY || window.pageYOffset;
    if (nav) {
      nav.classList.toggle('is-solid', y > 40);
      if (y > 240 && y > lastY + 6) nav.classList.add('is-hidden');
      else if (y < lastY - 6 || y < 240) nav.classList.remove('is-hidden');
    }
    if (progress) {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = (h > 0 ? (y / h) * 100 : 0) + '%';
    }
    lastY = y;
  }

  /* ---------------- reveal ---------------- */
  function splitWords(el) {
    var words = el.textContent.trim().split(/\s+/);
    el.textContent = '';
    words.forEach(function (w, i) {
      var s = document.createElement('span');
      s.className = 'w';
      s.style.setProperty('--i', i);
      s.textContent = w;
      el.appendChild(s);
      el.appendChild(document.createTextNode(' '));
    });
  }
  function initReveal() {
    $$('[data-words]').forEach(splitWords);
    var targets = $$('[data-reveal],[data-words]');
    if (!('IntersectionObserver' in window)) { targets.forEach(function (t) { t.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    targets.forEach(function (t) { io.observe(t); });
  }

  /* ---------------- parallax ---------------- */
  function initParallax() {
    var els = $$('[data-parallax]');
    if (!els.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var ticking = false;
    function frame() {
      var vh = window.innerHeight;
      els.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        var speed = parseFloat(el.getAttribute('data-parallax')) || 0.1;
        var mid = r.top + r.height / 2 - vh / 2;
        var img = el.querySelector('img');
        if (img) img.style.setProperty('--py', (-mid * speed).toFixed(1) + 'px');
      });
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(frame); }
    }, { passive: true });
    window.addEventListener('resize', frame);
    frame();
  }

  /* ---------------- product grid ---------------- */
  function cardHTML(p) {
    var soldOut = p.sizes.every(function (s) { return !p.stock[s]; });
    return '<article class="card" data-reveal>' +
      '<a class="card-media" href="product.html?id=' + p.id + '" aria-label="' + p.name + '">' +
      '<img src="' + p.img + '.webp" alt="' + p.name + ' — ' + p.color + '" width="900" height="1125" loading="lazy" data-img>' +
      '<span class="card-badge">' + p.badge + '</span>' +
      (soldOut ? '<span class="card-sold">SOLD OUT</span>' : '<button class="add-mini" data-add="' + p.id + '" aria-label="Add ' + p.name + ' to bag">+</button>') +
      '</a>' +
      '<div class="card-meta"><span class="card-name">' + p.name + '</span><span class="card-price">' + money(p.price) + '</span></div>' +
      '</article>';
  }
  function renderGrid(sel, list) {
    var el = $(sel); if (!el) return;
    el.innerHTML = list.map(cardHTML).join('');
    $$('img[data-img]', el).forEach(function (img) {
      if (img.complete) img.classList.add('loaded');
      else img.addEventListener('load', function () { img.classList.add('loaded'); });
    });
    initReveal();
  }

  /* ---------------- lookbook strip ---------------- */
  function initStrip() {
    var strip = $('#strip'); if (!strip) return;
    var bar = $('#strip-bar'), count = $('#strip-count');
    function upd() {
      var max = strip.scrollWidth - strip.clientWidth;
      var pct = max > 0 ? strip.scrollLeft / max : 0;
      if (bar) bar.style.width = (20 + pct * 80) + '%';
      if (bar) bar.style.transform = 'translateX(' + (pct * 0) + '%)';
      if (count) {
        var items = $$('.strip-item', strip);
        var idx = 1;
        for (var i = 0; i < items.length; i++) {
          if (items[i].offsetLeft - strip.scrollLeft <= strip.clientWidth * 0.5) idx = i + 1;
        }
        count.textContent = ('0' + idx).slice(-2) + ' / 0' + items.length;
      }
    }
    strip.addEventListener('scroll', upd, { passive: true });
    var down = false, startX = 0, startL = 0, moved = false;
    strip.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') return;
      down = true; moved = false; startX = e.clientX; startL = strip.scrollLeft;
      strip.classList.add('dragging');
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 4) moved = true;
      strip.scrollLeft = startL - dx;
    });
    window.addEventListener('pointerup', function () {
      if (!down) return;
      down = false; strip.classList.remove('dragging');
      if (moved) strip.dataset.dragged = '1';
    });
    strip.addEventListener('click', function (e) { if (strip.dataset.dragged) { e.preventDefault(); strip.dataset.dragged = ''; } }, true);
    upd();
  }

  /* ---------------- newsletter ---------------- */
  function initNewsletter() {
    var f = $('#nl-form'); if (!f) return;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('input', f);
      var v = (input.value || '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v)) { toast('ENTER A VALID EMAIL'); input.focus(); return; }
      f.reset();
      toast('<b>✓</b> YOU ARE ON THE DROP 02 LIST');
    });
  }

  /* ---------------- product page ---------------- */
  function initProductPage() {
    var root = $('#pdp'); if (!root) return;
    var id = new URLSearchParams(location.search).get('id') || P[0].id;
    var p = byId(id) || P[0];
    document.title = p.name + ' — KASRA';
    var desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', p.short);

    var shots = [p.img, 'assets/img/kasra-fabric', 'assets/img/kasra-editorial-1'];
    $('#pdp-crumbs').innerHTML = '<a href="index.html">HOME</a><span>/</span><a href="index.html#collection">DROP 01</a><span>/</span><span style="color:var(--bone)">' + p.name + '</span>';
    $('#gallery-main').innerHTML = '<img src="' + shots[0] + '.webp" alt="' + p.name + ' — ' + p.color + '" width="1122" height="1402" id="g-main">';
    $('#gallery-thumbs').innerHTML = shots.map(function (s, i) {
      return '<button class="' + (i === 0 ? 'on' : '') + '" data-shot="' + s + '" aria-label="View image ' + (i + 1) + '"><img src="' + s + '.webp" alt=""></button>';
    }).join('');
    $$('#gallery-thumbs button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#gallery-thumbs button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        var img = $('#g-main');
        img.style.opacity = '0';
        setTimeout(function () { img.src = b.getAttribute('data-shot') + '.webp'; img.style.opacity = '1'; }, 140);
      });
    });

    $('#pdp-badge').textContent = p.badge + ' — ' + p.color.toUpperCase();
    $('#pdp-name').textContent = p.name;
    $('#pdp-price').textContent = money(p.price);
    $('#pdp-short').textContent = p.short;
    $('#pdp-fabric').textContent = p.fabric;
    $('#pdp-fit').textContent = p.fit;
    $('#pdp-care').textContent = p.care;

    var chosen = null;
    var sizeWrap = $('#pdp-sizes');
    sizeWrap.innerHTML = p.sizes.map(function (s) {
      var st = p.stock[s] || 0;
      return '<button class="size" data-size="' + s + '"' + (st ? '' : ' disabled') + '>' + s + '</button>';
    }).join('');
    $$('.size', sizeWrap).forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.size', sizeWrap).forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        chosen = b.getAttribute('data-size');
        var st = p.stock[chosen] || 0;
        $('#stock-note').textContent = st <= 3 ? 'ONLY ' + st + ' LEFT IN ' + chosen : 'IN STOCK — SHIPS IN 24H';
        $('#add-btn').removeAttribute('disabled');
      });
    });
    if (p.sizes.length === 1) {
      $$('.size', sizeWrap)[0].click();
    } else {
      $('#stock-note').textContent = 'SELECT A SIZE';
    }

    $('#add-btn').addEventListener('click', function () {
      if (!chosen) { $('#stock-note').textContent = 'PICK A SIZE FIRST'; return; }
      addLine(p.id, chosen, 1);
      toast('<b>+</b> ' + p.name + ' / ' + chosen + ' ADDED TO BAG');
      openDrawer();
    });

    var others = P.filter(function (x) { return x.id !== p.id; }).slice(0, 3);
    renderGrid('#related', others);
  }

  /* ---------------- checkout page ---------------- */
  function initCheckout() {
    var root = $('#checkout'); if (!root) return;
    var form = $('#co-form'), summary = $('#co-summary'), done = $('#co-done');
    function renderSummary() {
      var lines = readCart();
      if (!lines.length) {
        summary.innerHTML = '<div class="cart-empty"><p class="label">YOUR BAG IS EMPTY</p><p style="color:#BDB6AC;font-size:14px;max-width:26ch">Add a piece from Drop 01 to check out.</p><a class="btn" href="index.html#collection">BACK TO THE DROP</a></div>';
        if (form) form.style.display = 'none';
        return;
      }
      if (form) form.style.display = '';
      var sub = cartTotal();
      var ship = sub >= SHIP_FREE ? 0 : SHIP_COST;
      var total = sub + ship;
      summary.innerHTML = lines.map(function (l) {
        var p = byId(l.id);
        return '<div class="sum-item"><img src="' + p.img + '.webp" alt="' + p.name + '" width="52" height="65">' +
          '<div><h3>' + p.name + '</h3><p>' + p.color.toUpperCase() + ' / ' + l.size + ' / QTY ' + l.qty + '</p>' +
          '<div class="qty" data-id="' + l.id + '" data-size="' + l.size + '" style="margin-top:8px"><button data-dec>−</button><span>' + l.qty + '</span><button data-inc>+</button></div></div>' +
          '<span class="p">' + money(p.price * l.qty) + '</span></div>';
      }).join('') +
        '<div class="sum-totals">' +
        '<div class="sum-row"><span>SUBTOTAL</span><span>' + money(sub) + '</span></div>' +
        '<div class="sum-row"><span>SHIPPING</span><span>' + (ship ? money(ship) : 'FREE') + '</span></div>' +
        '<div class="sum-row total"><span>TOTAL</span><span>' + money(total) + '</span></div>' +
        '</div>' +
        '<div class="trust"><p><b>✓</b> CASH ON DELIVERY</p><p><b>✓</b> 2–4 DAYS ACROSS EGYPT</p><p><b>✓</b> 14-DAY EXCHANGE ON SIZING</p></div>';
      $('#co-total').textContent = money(total);
      $$('.qty', summary).forEach(function (q) {
        q.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) return;
          var id = q.getAttribute('data-id'), size = q.getAttribute('data-size');
          var line = readCart().filter(function (l) { return l.id === id && l.size === size; })[0];
          if (!line) return;
          if (b.hasAttribute('data-inc')) setQty(id, size, line.qty + 1);
          else if (line.qty <= 1) removeLine(id, size);
          else setQty(id, size, line.qty - 1);
          renderSummary();
        });
      });
    }
    renderSummary();
    document.addEventListener('kasra:cart', renderSummary);

    $$('.pay-opt').forEach(function (opt) {
      opt.addEventListener('click', function () {
        $$('.pay-opt').forEach(function (o) { o.classList.remove('on'); });
        opt.classList.add('on');
        var r = $('input', opt); if (r) r.checked = true;
      });
    });

    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      var required = $$('[required]', form);
      var bad = null;
      required.forEach(function (f) {
        if (!f.value.trim()) { bad = bad || f; f.closest('.field').style.borderColor = 'var(--ember)'; }
        else f.closest('.field').style.borderColor = '';
      });
      if (bad) { bad.focus(); toast('FILL THE HIGHLIGHTED FIELDS'); return; }
      var phone = $('#f-phone');
      if (phone && phone.value.replace(/\D/g, '').length < 10) { phone.focus(); toast('CHECK THE PHONE NUMBER'); return; }
      var lines = readCart();
      var sub = cartTotal();
      var total = sub + (sub >= SHIP_FREE ? 0 : SHIP_COST);
      var num = 'KS-' + String(Date.now()).slice(-6);
      var name = $('#f-name').value.trim();
      var addr = $('#f-address').value.trim();
      var city = $('#f-city').value;
      if (done) {
        done.innerHTML = '<div class="done">' +
          '<div class="done-num">ORDER ' + num + '</div>' +
          '<h1>ORDER<br>CONFIRMED.</h1>' +
          '<p>Thanks ' + name.split(' ')[0] + '. We will call you on ' + $('#f-phone').value.trim() + ' to confirm delivery before dispatch.</p>' +
          '<div class="done-detail">' +
          lines.map(function (l) { var p = byId(l.id); return '<div class="sum-row" style="padding:5px 0"><span>' + p.name + ' / ' + l.size + ' × ' + l.qty + '</span><span>' + money(p.price * l.qty) + '</span></div>'; }).join('') +
          '<div class="sum-row total" style="margin-top:8px"><span>TOTAL — CASH ON DELIVERY</span><span>' + money(total) + '</span></div>' +
          '<div class="sum-row" style="padding-top:10px"><span>SHIP TO</span><span style="text-align:right;max-width:60%">' + addr + ', ' + city + '</span></div>' +
          '</div>' +
          '<div style="margin-top:26px"><a class="btn" href="index.html#collection">BACK TO THE DROP</a></div>' +
          '</div>';
        document.querySelector('#co-form').style.display = 'none';
        document.querySelector('#co-summary').style.display = 'none';
        document.querySelector('.co-head').style.display = 'none';
        writeCart([]);
        window.scrollTo(0, 0);
      }
    });
  }

  /* ---------------- loader ---------------- */
  function initLoader() {
    var loader = $('#loader');
    document.body.classList.add('is-loaded');
    if (!loader) return;
    var count = $('#loader-count'), bar = $('#loader-bar');
    var start = performance.now(), dur = 1050;
    function tick(t) {
      var k = Math.min(1, (t - start) / dur);
      var v = Math.round(k * 100);
      if (count) count.textContent = (v < 10 ? '0' : '') + v;
      if (bar) bar.style.width = (k * 100) + '%';
      if (k < 1) requestAnimationFrame(tick);
      else setTimeout(function () {
        loader.classList.add('is-done');
        setTimeout(function () { loader.style.display = 'none'; }, 1100);
        var c = $('#hero-canvas'); if (c) c.classList.add('ready');
      }, 180);
    }
    requestAnimationFrame(tick);
  }

  /* ---------------- boot ---------------- */
  function boot() {
    initLoader();
    renderBag();
    renderGrid('#grid', P);
    initReveal();
    initParallax();
    initStrip();
    initNewsletter();
    initProductPage();
    initCheckout();
    onScrollNav();
    window.addEventListener('scroll', onScrollNav, { passive: true });
    window.addEventListener('resize', onScrollNav);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
