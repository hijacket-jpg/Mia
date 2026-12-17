/* =========================================================
   LÓGICA INTERACTIVA — PÁGINA DEDICATORIA HARAJUKU
   Vanilla JS sin dependencias externas
   ========================================================= */
(() => {
  'use strict';

  /* ---------------------------------------------------------
     1. REFERENCIAS DOM Y CONFIGURACIÓN
     --------------------------------------------------------- */
  const audio = document.getElementById('musica');
  const btnAlo = document.getElementById('btn-alo');
  const btnMusica = document.getElementById('btn-musica');
  const introScreen = document.getElementById('intro-screen');
  const telon = document.getElementById('telon');
  const telonIzq = telon ? telon.querySelector('.telon-panel--izq') : null;
  const escenaPrincipal = document.getElementById('escena-principal');
  const tituloPrincipal = document.getElementById('titulo-principal');
  const rainBackContainer = document.getElementById('lluvia-geranios');
  const rainFrontContainer = document.getElementById('lluvia-geranios-frente');
  const cardFlippers = Array.from(document.querySelectorAll('.tarjeta-flipper'));

  const pergamino = document.getElementById('pergamino');
  const pergaminoPapel = document.getElementById('pergamino-contenido');
  const pergaminoScrollArea = document.getElementById('pergamino-scroll-area');
  const pergaminoHint = document.getElementById('pergamino-hint');
  const pergaminoTriggers = Array.from(
    document.querySelectorAll('.pergamino-rodillo, #pergamino-sello')
  );

  // Capa de fondo/media: umbelas completas, floretes sueltos, pétalos y hojas
  const BACK_SYMBOLS = [
    { id: 'geranio-rojo', viewBox: '0 0 120 120', weight: 15, kind: 'umbela' },
    { id: 'geranio-rosa', viewBox: '0 0 120 120', weight: 16, kind: 'umbela' },
    { id: 'geranio-fucsia-coral', viewBox: '0 0 120 120', weight: 14, kind: 'umbela' },
    { id: 'geranio-blanco', viewBox: '0 0 120 120', weight: 10, kind: 'umbela' },
    { id: 'flor-geranio-rosa', viewBox: '0 0 60 60', weight: 12, kind: 'flor' },
    { id: 'flor-geranio-roja', viewBox: '0 0 60 60', weight: 10, kind: 'flor' },
    { id: 'petalo-geranio-rosa', viewBox: '0 0 40 40', weight: 8, kind: 'petalo' },
    { id: 'petalo-geranio-rojo', viewBox: '0 0 40 40', weight: 5, kind: 'petalo' },
    { id: 'hoja-geranio', viewBox: '0 0 100 100', weight: 10, kind: 'hoja' }
  ];

  // Capa frontal: pétalos ligeros y floretes que cruzan por delante (profundidad)
  const FRONT_SYMBOLS = [
    { id: 'petalo-geranio-rosa', viewBox: '0 0 40 40', weight: 28, kind: 'petalo' },
    { id: 'petalo-geranio-rojo', viewBox: '0 0 40 40', weight: 22, kind: 'petalo' },
    { id: 'petalo-geranio-coral', viewBox: '0 0 40 40', weight: 20, kind: 'petalo' },
    { id: 'flor-geranio-rosa', viewBox: '0 0 60 60', weight: 16, kind: 'flor' },
    { id: 'flor-geranio-roja', viewBox: '0 0 60 60', weight: 14, kind: 'flor' }
  ];

  const CARD_COLORS = ['#ff2e93', '#b86bff', '#24e5ff', '#f5b800'];
  const BURST_GLYPHS = ['✦', '♡', '★', '✿', '✧', '♥'];

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const XLINK_NS = 'http://www.w3.org/1999/xlink';

  let resizeTimer = null;

  /* ---------------------------------------------------------
     2. CONTROL DE AUDIO (políticas de autoplay móvil)
     --------------------------------------------------------- */
  function syncMusicButton() {
    if (!btnMusica || !audio) return;
    const isPaused = audio.paused;
    btnMusica.classList.toggle('is-paused', isPaused);
    btnMusica.setAttribute('aria-pressed', String(isPaused));
    btnMusica.setAttribute('aria-label', isPaused ? 'Reproducir música' : 'Pausar música');
  }

  function tryPlayMusic() {
    if (!audio) return;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(syncMusicButton)
        .catch(() => {
          syncMusicButton();
        });
    }
  }

  function initAudio() {
    if (!audio || !btnMusica) return;

    audio.addEventListener('play', syncMusicButton);
    audio.addEventListener('pause', syncMusicButton);
    audio.addEventListener('error', syncMusicButton);

    btnMusica.addEventListener('click', () => {
      if (audio.paused) {
        tryPlayMusic();
      } else {
        audio.pause();
      }
    });

    syncMusicButton();
  }

  /* ---------------------------------------------------------
     3. ESCENA 1 → APERTURA DEL TELÓN → ESCENA 2
     --------------------------------------------------------- */
  function initIntroAndCurtain() {
    if (!btnAlo || !introScreen || !telon) return;

    let started = false;
    let curtainCleaned = false;

    function cleanupCurtain() {
      if (curtainCleaned) return;
      curtainCleaned = true;
      introScreen.remove();
      telon.remove();
      fitAllCardTexts();
      if (tituloPrincipal) {
        tituloPrincipal.setAttribute('tabindex', '-1');
        tituloPrincipal.focus({ preventScroll: true });
      }
    }

    btnAlo.addEventListener('click', () => {
      if (started) return;
      started = true;

      tryPlayMusic();

      if (escenaPrincipal) {
        escenaPrincipal.removeAttribute('aria-hidden');
      }

      introScreen.classList.add('is-leaving');
      requestAnimationFrame(() => {
        telon.classList.add('is-open');
      });

      if (telonIzq) {
        telonIzq.addEventListener('transitionend', (event) => {
          if (event.target === telonIzq && event.propertyName === 'transform') {
            cleanupCurtain();
          }
        });
      }

      // Asegura que la lluvia de geranios esté activa al abrir el telón
      startRain();

      const fallbackDelay = 2900;
      window.setTimeout(cleanupCurtain, fallbackDelay);
    });
  }

  /* ---------------------------------------------------------
     4. LLUVIA REAL DE GERANIOS (2 capas + viento diagonal + 3D)
     --------------------------------------------------------- */
  const rainState = {
    backParticles: [],
    frontParticles: [],
    rafId: null,
    lastTimestamp: 0,
    width: window.innerWidth,
    height: window.innerHeight,
    running: false
  };

  function pickWeighted(list) {
    const total = list.reduce((sum, item) => sum + item.weight, 0);
    let r = Math.random() * total;
    for (const item of list) {
      r -= item.weight;
      if (r <= 0) return item;
    }
    return list[0];
  }

  function getLayerCounts() {
    const w = window.innerWidth;
    if (w < 480) return { back: 28, front: 9 };    // celular pequeño
    if (w < 768) return { back: 36, front: 11 };   // celular grande
    if (w < 1200) return { back: 46, front: 15 };  // tablet
    return { back: 58, front: 18 };                // escritorio
  }

  function computeParticleSize(kind, depth, isFront, isMobile) {
    if (kind === 'petalo') {
      return isFront
        ? (isMobile ? 16 + depth * 12 : 20 + depth * 14)
        : (isMobile ? 14 + depth * 10 : 16 + depth * 12);
    }
    if (kind === 'flor') {
      return isFront
        ? (isMobile ? 22 + depth * 14 : 26 + depth * 18)
        : (isMobile ? 20 + depth * 16 : 24 + depth * 18);
    }
    // umbela o hoja
    return isMobile ? 28 + depth * 28 : 36 + depth * 36;
  }

  function resetParticle(p, scatterVertically) {
    const isFront = p.layer === 'front';
    const isMobile = rainState.width < 600;
    const depth = isFront
      ? 0.65 + Math.random() * 0.35
      : 0.25 + Math.random() * 0.75;

    const size = computeParticleSize(p.kind, depth, isFront, isMobile);

    p.depth = depth;
    p.size = size;
    p.xBase = Math.random() * (rainState.width + 80) - 40;
    p.y = scatterVertically
      ? Math.random() * (rainState.height + size * 2) - size
      : -size - Math.random() * (rainState.height * 0.38);

    // Velocidad de lluvia real (las más cercanas y frontales caen más rápido)
    const rainBase = isFront ? 125 : 68;
    const rainSpread = isFront ? 90 : 108;
    p.speedY = rainBase + depth * rainSpread + Math.random() * 24;

    // Brisa diagonal suave constante + vaivén sinusoidal orgánico
    p.windX = 14 + depth * 22 + Math.random() * 14;
    p.swayAmp = (p.kind === 'petalo' ? 18 : 12) + depth * 20;
    p.swayFreq = (p.kind === 'petalo' ? 1.8 : 0.9) + Math.random() * 1.1;
    p.phase = Math.random() * Math.PI * 2;

    // Rotación 3D fluida (los pétalos revolotean más rápido)
    const spinBoost = p.kind === 'petalo' ? 1.9 : 1.0;
    p.rotZ = Math.random() * 360;
    p.rotZSpeed = (Math.random() < 0.5 ? -1 : 1) * (24 + Math.random() * 44) * spinBoost;
    p.rotX = Math.random() * 80 - 40;
    p.rotXSpeed = (Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 34) * spinBoost;
    p.rotY = Math.random() * 80 - 40;
    p.rotYSpeed = (Math.random() < 0.5 ? -1 : 1) * (22 + Math.random() * 38) * spinBoost;

    // Opacidad nítida para que el color resalte en pantalla
    p.opacity = isFront
      ? Number((0.68 + depth * 0.24).toFixed(2))
      : Number((0.55 + depth * 0.43).toFixed(2));

    p.el.style.width = `${p.size.toFixed(1)}px`;
    p.el.style.height = `${p.size.toFixed(1)}px`;
    p.el.style.opacity = String(p.opacity);
  }

  function createParticleElement(symbol) {
    const wrapper = document.createElement('div');
    wrapper.className = 'geranio-particula';

    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', symbol.viewBox);
    svg.setAttribute('aria-hidden', 'true');

    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', `#${symbol.id}`);
    use.setAttributeNS(XLINK_NS, 'xlink:href', `#${symbol.id}`);

    svg.appendChild(use);
    wrapper.appendChild(svg);
    return wrapper;
  }

  function applyParticleTransform(p, elapsedSec) {
    const swayX = Math.sin(elapsedSec * p.swayFreq + p.phase) * p.swayAmp;
    const x = p.xBase + swayX;
    p.el.style.transform =
      `translate3d(${x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) ` +
      `rotateX(${p.rotX.toFixed(1)}deg) ` +
      `rotateY(${p.rotY.toFixed(1)}deg) ` +
      `rotateZ(${p.rotZ.toFixed(1)}deg)`;
  }

  function syncLayerPool(pool, container, symbolList, target, layerName, scatterVertically) {
    if (!container) return;

    while (pool.length < target) {
      const symbol = pickWeighted(symbolList);
      const el = createParticleElement(symbol);
      container.appendChild(el);

      const particle = {
        el,
        layer: layerName,
        kind: symbol.kind,
        depth: 1,
        size: 36,
        xBase: 0,
        y: 0,
        speedY: 100,
        windX: 20,
        swayAmp: 18,
        swayFreq: 1.1,
        phase: 0,
        rotZ: 0,
        rotZSpeed: 30,
        rotX: 0,
        rotXSpeed: 20,
        rotY: 0,
        rotYSpeed: 24,
        opacity: 0.85
      };

      resetParticle(particle, scatterVertically);
      pool.push(particle);
    }

    while (pool.length > target) {
      const removed = pool.pop();
      if (removed && removed.el) removed.el.remove();
    }
  }

  function syncAllRainPools(scatterVertically) {
    const counts = getLayerCounts();
    const backTarget = counts.back;
    const frontTarget = counts.front;

    syncLayerPool(rainState.backParticles, rainBackContainer, BACK_SYMBOLS, backTarget, 'back', scatterVertically);
    syncLayerPool(rainState.frontParticles, rainFrontContainer, FRONT_SYMBOLS, frontTarget, 'front', scatterVertically);
  }

  function stepParticles(pool, dt, elapsedSec) {
    const rightBound = rainState.width + 64;
    for (let i = 0; i < pool.length; i += 1) {
      const p = pool[i];
      p.y += p.speedY * dt;
      p.xBase += p.windX * dt;
      p.rotZ += p.rotZSpeed * dt;
      p.rotX += p.rotXSpeed * dt;
      p.rotY += p.rotYSpeed * dt;

      // Envolver horizontalmente por la brisa diagonal
      if (p.xBase > rightBound) {
        p.xBase -= rainState.width + 128;
      }

      // Reciclar arriba al salir por abajo
      if (p.y > rainState.height + p.size + 40) {
        resetParticle(p, false);
      }

      applyParticleTransform(p, elapsedSec);
    }
  }

  function rainLoop(timestamp) {
    if (!rainState.running) return;

    if (!rainState.lastTimestamp) {
      rainState.lastTimestamp = timestamp;
    }

    const dt = Math.min((timestamp - rainState.lastTimestamp) / 1000, 0.05);
    rainState.lastTimestamp = timestamp;
    const elapsedSec = timestamp / 1000;

    stepParticles(rainState.backParticles, dt, elapsedSec);
    stepParticles(rainState.frontParticles, dt, elapsedSec);

    rainState.rafId = window.requestAnimationFrame(rainLoop);
  }

  function startRain() {
    if (document.hidden || rainState.running) return;
    rainState.running = true;
    rainState.lastTimestamp = 0;
    rainState.rafId = window.requestAnimationFrame(rainLoop);
  }

  function stopRain() {
    rainState.running = false;
    if (rainState.rafId !== null) {
      window.cancelAnimationFrame(rainState.rafId);
      rainState.rafId = null;
    }
  }

  function initGeraniumRain() {
    if (!rainBackContainer) return;

    rainState.width = window.innerWidth || document.documentElement.clientWidth || 360;
    rainState.height = window.innerHeight || document.documentElement.clientHeight || 640;
    syncAllRainPools(true);

    for (const p of rainState.backParticles) applyParticleTransform(p, 0);
    for (const p of rainState.frontParticles) applyParticleTransform(p, 0);

    startRain();

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopRain();
      } else {
        startRain();
      }
    });
  }

  /* ---------------------------------------------------------
     5. CUATRO TARJETAS: VOLTEO 3D + CHISPAS + FIT-TEXT BINARIO
     --------------------------------------------------------- */
  function spawnCardBurst(slot, colorHex) {
    if (!slot) return;

    const burst = document.createElement('div');
    burst.className = 'tarjeta-burst';
    burst.setAttribute('aria-hidden', 'true');

    const ring = document.createElement('span');
    ring.className = 'burst-ring';
    ring.style.setProperty('--burst-color', colorHex);
    burst.appendChild(ring);

    const sparkCount = 6;
    const distance = Math.max(46, slot.clientWidth * 0.62);

    for (let i = 0; i < sparkCount; i += 1) {
      const angle = ((Math.PI * 2) / sparkCount) * i + (Math.random() * 0.45 - 0.22);
      const radius = distance + Math.random() * 20;
      const bx = Math.cos(angle) * radius;
      const by = Math.sin(angle) * radius;

      const spark = document.createElement('span');
      spark.className = 'burst-spark';
      spark.textContent = BURST_GLYPHS[i % BURST_GLYPHS.length];
      spark.style.setProperty('--bx', `${bx.toFixed(1)}px`);
      spark.style.setProperty('--by', `${by.toFixed(1)}px`);
      spark.style.setProperty('--rot', `${(Math.random() * 140 - 70).toFixed(0)}deg`);
      spark.style.setProperty('--spark-color', i % 2 === 0 ? colorHex : '#ff2e93');
      burst.appendChild(spark);
    }

    slot.appendChild(burst);
    window.setTimeout(() => burst.remove(), 750);
  }

  function fitCardText(flipper) {
    const wrap = flipper.querySelector('.tarjeta-texto-wrap');
    const textEl = flipper.querySelector('.tarjeta-texto');
    if (!wrap || !textEl) return;

    const wrapStyle = window.getComputedStyle(wrap);
    const padX = parseFloat(wrapStyle.paddingLeft) + parseFloat(wrapStyle.paddingRight);
    const padY = parseFloat(wrapStyle.paddingTop) + parseFloat(wrapStyle.paddingBottom);
    const maxW = wrap.clientWidth - padX;
    const maxH = wrap.clientHeight - padY;

    if (maxW <= 0 || maxH <= 0) return;

    let low = 7.5;
    let high = Math.min(28, Math.max(14, maxW * 0.24));
    let best = low;

    for (let i = 0; i < 14; i += 1) {
      const mid = (low + high) / 2;
      textEl.style.fontSize = `${mid.toFixed(2)}px`;

      const fits = textEl.scrollHeight <= maxH && textEl.scrollWidth <= maxW;
      if (fits) {
        best = mid;
        low = mid;
      } else {
        high = mid;
      }
    }

    textEl.style.fontSize = `${Math.floor(best * 10) / 10}px`;
  }

  function fitAllCardTexts() {
    for (const flipper of cardFlippers) {
      fitCardText(flipper);
    }
  }

  function initFlipCards() {
    cardFlippers.forEach((flipper, index) => {
      const num = index + 1;
      const slot = flipper.closest('.tarjeta-slot');
      const burstColor = CARD_COLORS[index % CARD_COLORS.length];

      function toggleCard() {
        const isFlipped = flipper.classList.toggle('is-flipped');
        flipper.setAttribute('aria-pressed', String(isFlipped));
        flipper.setAttribute(
          'aria-label',
          isFlipped
            ? `Tarjeta ${num}: toca para ver la foto`
            : `Tarjeta ${num}: toca para voltear y leer el mensaje`
        );
        fitCardText(flipper);
        spawnCardBurst(slot, burstColor);
      }

      flipper.addEventListener('click', toggleCard);

      flipper.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          toggleCard();
        }
      });

      const img = flipper.querySelector('.tarjeta-img');
      if (img) {
        const markMissing = () => img.classList.add('is-missing');
        img.addEventListener('error', markMissing);
        if (img.complete && img.naturalWidth === 0) {
          markMissing();
        }
      }
    });

    fitAllCardTexts();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(fitAllCardTexts);
    }
  }

  /* ---------------------------------------------------------
     6. PERGAMINO CENTRAL: ABRIR / CERRAR SIN ROMPER EL SCROLL
     --------------------------------------------------------- */
  function setScrollOpen(open) {
    if (!pergamino || !pergaminoPapel) return;
    pergamino.classList.toggle('is-open', open);
    pergaminoPapel.setAttribute('aria-hidden', String(!open));

    pergaminoTriggers.forEach((trigger) => {
      trigger.setAttribute('aria-expanded', String(open));
    });

    if (pergaminoHint) {
      pergaminoHint.textContent = open ? 'toca para cerrar' : 'toca para abrir';
    }

    if (!open && pergaminoScrollArea) {
      window.setTimeout(() => {
        pergaminoScrollArea.scrollTop = 0;
      }, 400);
    }
  }

  function initScroll() {
    if (!pergamino || !pergaminoPapel) return;

    function toggleScroll() {
      setScrollOpen(!pergamino.classList.contains('is-open'));
    }

    pergaminoTriggers.forEach((trigger) => {
      trigger.addEventListener('click', (event) => {
        event.stopPropagation();
        toggleScroll();
      });
    });

    let pointerStartX = 0;
    let pointerStartY = 0;

    pergaminoPapel.addEventListener('pointerdown', (event) => {
      pointerStartX = event.clientX;
      pointerStartY = event.clientY;
    });

    pergaminoPapel.addEventListener('click', (event) => {
      if (!pergamino.classList.contains('is-open')) return;
      const movedX = Math.abs(event.clientX - pointerStartX);
      const movedY = Math.abs(event.clientY - pointerStartY);
      const selection = window.getSelection();
      if (movedX > 8 || movedY > 8 || (selection && selection.toString().length > 0)) {
        return;
      }
      setScrollOpen(false);
    });
  }

  /* ---------------------------------------------------------
     7. RESIZE / ORIENTATIONCHANGE
     --------------------------------------------------------- */
  function handleViewportChange() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const oldW = rainState.width || 1;
      rainState.width = window.innerWidth || document.documentElement.clientWidth || 360;
      rainState.height = window.innerHeight || document.documentElement.clientHeight || 640;

      for (const p of rainState.backParticles) {
        p.xBase = (p.xBase / oldW) * rainState.width;
      }
      for (const p of rainState.frontParticles) {
        p.xBase = (p.xBase / oldW) * rainState.width;
      }

      syncAllRainPools(false);
      fitAllCardTexts();
    }, 120);
  }

  window.addEventListener('resize', handleViewportChange, { passive: true });
  window.addEventListener('orientationchange', handleViewportChange, { passive: true });

  /* ---------------------------------------------------------
     8. INICIALIZACIÓN
     --------------------------------------------------------- */
  initAudio();
  initIntroAndCurtain();
  initGeraniumRain();
  initFlipCards();
  initScroll();
})();