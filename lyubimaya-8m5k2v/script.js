(() => {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const config = window.CARD_CONFIG || {};

  // ---------- 1. Заполнение контента из config.js ----------
  function applyConfig() {
    const recipientNameEl = document.getElementById("recipient-name");
    const wishesTitleEl = document.getElementById("wishes-title");
    const wishesBodyEl = document.getElementById("wishes-body");
    const wishesSignatureEl = document.getElementById("wishes-signature");

    if (recipientNameEl && config.recipientName) {
      recipientNameEl.textContent = config.recipientName;
      document.title = `С Новым годом, ${config.recipientName}!`;
    }

    if (wishesTitleEl) {
      wishesTitleEl.textContent = config.wishesTitle || "";
    }

    if (wishesBodyEl) {
      wishesBodyEl.innerHTML = "";
      const stanzas = Array.isArray(config.wishesParagraphs)
        ? config.wishesParagraphs
        : (typeof config.wishesText === "string" ? config.wishesText.split(/\r?\n{2,}/) : []);

      stanzas
        .map((stanza) => String(stanza).trim())
        .filter(Boolean)
        .forEach((stanzaText) => {
          const p = document.createElement("p");
          p.className = "wishes-stanza";
          const lines = stanzaText
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);

          lines.forEach((lineText) => {
            const span = document.createElement("span");
            span.className = "wishes-line";
            span.textContent = lineText;
            p.appendChild(span);
          });

          wishesBodyEl.appendChild(p);
        });
    }

    if (wishesSignatureEl) {
      wishesSignatureEl.textContent = config.signature || "";
    }

    const santaImgEl = document.getElementById("santa-img");
    if (santaImgEl && config.santaImage) {
      santaImgEl.src = config.santaImage;
    }
  }

  // ---------- 2. Интерактивная стопка фото-карточек ----------
  function initPhotoStack() {
    const stackEl = document.getElementById("photo-stack");
    const hintEl = document.getElementById("photo-stack-hint");
    if (!stackEl) return;

    const rawPhotos = Array.isArray(config.photos) && config.photos.length > 0
      ? config.photos
      : (config.photo ? [{ src: config.photo, alt: config.photoAlt || "Наше фото", caption: "" }] : []);

    const photos = rawPhotos.filter((item) => item && item.src);
    if (photos.length === 0) {
      stackEl.closest(".photo-section")?.setAttribute("hidden", "");
      return;
    }

    stackEl.innerHTML = "";
    const cards = photos.map((item, idx) => {
      const figure = document.createElement("figure");
      figure.className = "photo-card";
      figure.dataset.index = String(idx);

      const inner = document.createElement("div");
      inner.className = "photo-card-inner";

      const img = document.createElement("img");
      img.className = "photo-card-img";
      img.src = item.src;
      img.alt = item.alt || `Фото ${idx + 1}`;
      img.decoding = "async";
      inner.appendChild(img);

      if (item.caption) {
        const caption = document.createElement("figcaption");
        caption.className = "photo-card-caption";
        caption.textContent = item.caption;
        inner.appendChild(caption);
      }

      figure.appendChild(inner);
      stackEl.appendChild(figure);
      return figure;
    });

    const total = cards.length;
    let activeIndex = 0;
    let isAnimating = false;

    function updatePositions() {
      for (let i = 0; i < total; i++) {
        const offset = (i - activeIndex + total) % total;
        const card = cards[i];
        card.classList.remove("is-leaving");
        if (offset <= 2) {
          card.dataset.pos = String(offset);
          card.setAttribute("aria-hidden", offset === 0 ? "false" : "true");
        } else {
          card.dataset.pos = "hidden";
          card.setAttribute("aria-hidden", "true");
        }
      }

      if (hintEl) {
        if (total > 1) {
          hintEl.textContent = `${activeIndex + 1} / ${total} · Нажмите на фото`;
        } else {
          hintEl.textContent = "";
        }
      }
    }

    function nextPhoto() {
      if (total <= 1 || isAnimating) return;
      isAnimating = true;

      const currentCard = cards[activeIndex];
      currentCard.classList.add("is-leaving");

      const delay = prefersReducedMotion ? 160 : 340;
      window.setTimeout(() => {
        activeIndex = (activeIndex + 1) % total;
        updatePositions();
        isAnimating = false;
      }, delay);
    }

    if (total === 1) {
      stackEl.classList.add("is-single");
      stackEl.removeAttribute("tabindex");
    } else {
      let touchStartX = null;
      let touchStartY = null;
      let swipeHandled = false;

      stackEl.addEventListener("pointerdown", (e) => {
        touchStartX = e.clientX;
        touchStartY = e.clientY;
        swipeHandled = false;
      });

      stackEl.addEventListener("pointerup", (e) => {
        if (touchStartX === null || touchStartY === null) return;
        const dx = e.clientX - touchStartX;
        const dy = e.clientY - touchStartY;
        touchStartX = null;
        touchStartY = null;

        if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
          swipeHandled = true;
          nextPhoto();
        }
      });

      stackEl.addEventListener("pointercancel", () => {
        touchStartX = null;
        touchStartY = null;
      });

      stackEl.addEventListener("click", () => {
        if (swipeHandled) {
          swipeHandled = false;
          return;
        }
        nextPhoto();
      });

      stackEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          nextPhoto();
        }
      });
    }

    updatePositions();
  }

  // ---------- 3. Небо: звёзды, падающий снег и розово-золотые искры ----------
  const skyCanvas = document.getElementById("sky-canvas");
  const skyCtx = skyCanvas.getContext("2d");
  let skyW = 0;
  let skyH = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let stars = [];
  let snowflakes = [];
  const sparks = [];

  function initSkyParticles() {
    const area = skyW * skyH;
    const starCount = Math.min(95, Math.max(40, Math.round(area / 6800)));
    const snowCount = prefersReducedMotion
      ? 24
      : Math.min(90, Math.max(38, Math.round(area / 7600)));

    stars = Array.from({ length: starCount }, () => ({
      x: Math.random() * skyW,
      y: Math.random() * skyH * 0.85,
      r: 0.7 + Math.random() * 1.7,
      baseAlpha: 0.25 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      speed: 0.7 + Math.random() * 1.8,
      warm: Math.random() < 0.45
    }));

    snowflakes = Array.from({ length: snowCount }, () => {
      const layer = Math.random();
      return {
        x: Math.random() * skyW,
        y: Math.random() * skyH,
        r: 0.9 + layer * 2.8,
        vy: prefersReducedMotion ? 0.12 + layer * 0.2 : 0.38 + layer * 1.15,
        vx: -0.25 + Math.random() * 0.5,
        alpha: 0.25 + layer * 0.58,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.008 + Math.random() * 0.015,
        swayAmp: 0.2 + layer * 0.55
      };
    });
  }

  function resizeSky() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    skyW = window.innerWidth;
    skyH = window.innerHeight;
    skyCanvas.width = Math.round(skyW * dpr);
    skyCanvas.height = Math.round(skyH * dpr);
    skyCanvas.style.width = `${skyW}px`;
    skyCanvas.style.height = `${skyH}px`;
    skyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    initSkyParticles();
  }

  function spawnSparkBurst(originX, originY) {
    const count = prefersReducedMotion ? 26 : 82;
    const palette = ["#fff2ee", "#f7d0d6", "#f3c4a8", "#e695a6", "#ffffff"];

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.28;
      const speed = 1.8 + Math.random() * 6.4;
      sparks.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.1,
        r: 1.5 + Math.random() * 3.1,
        alpha: 1,
        decay: 0.011 + Math.random() * 0.014,
        gravity: 0.075,
        color: palette[Math.floor(Math.random() * palette.length)]
      });
    }
  }

  function drawSky(timeSec) {
    skyCtx.clearRect(0, 0, skyW, skyH);

    // Мерцающие звёзды
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const twinkle = prefersReducedMotion
        ? 1
        : 0.55 + 0.45 * Math.sin(timeSec * s.speed + s.phase);
      skyCtx.globalAlpha = s.baseAlpha * twinkle;
      skyCtx.fillStyle = s.warm ? "#f8d3d8" : "#eef4ff";
      skyCtx.beginPath();
      skyCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      skyCtx.fill();
    }

    // Падающий снег
    skyCtx.fillStyle = "#fff8f6";
    for (let i = 0; i < snowflakes.length; i++) {
      const f = snowflakes[i];
      f.swayPhase += f.swaySpeed;
      f.y += f.vy;
      f.x += f.vx + Math.sin(f.swayPhase) * f.swayAmp;

      if (f.y - f.r > skyH) {
        f.y = -f.r - 4;
        f.x = Math.random() * skyW;
      }
      if (f.x < -12) f.x = skyW + 12;
      if (f.x > skyW + 12) f.x = -12;

      skyCtx.globalAlpha = f.alpha;
      skyCtx.beginPath();
      skyCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      skyCtx.fill();
    }

    // Вспышка искр розового золота при открытии банта
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vy += sp.gravity;
      sp.vx *= 0.985;
      sp.alpha -= sp.decay;

      if (sp.alpha <= 0) {
        sparks.splice(i, 1);
        continue;
      }

      skyCtx.globalAlpha = Math.max(0, sp.alpha);
      skyCtx.fillStyle = sp.color;
      skyCtx.beginPath();
      skyCtx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      skyCtx.fill();
    }

    skyCtx.globalAlpha = 1;
  }

  // ---------- 4. Шлейф искр розового золота за санями Деда Мороза ----------
  const santaStage = document.querySelector(".santa-stage");
  const santaFlyer = document.getElementById("santa-flyer");
  const trailCanvas = document.getElementById("santa-trail-canvas");
  const trailCtx = trailCanvas.getContext("2d");
  let trailW = 0;
  let trailH = 0;
  let trailActive = false;
  const trailParticles = [];
  const trailPalette = ["#fff1ec", "#f5c2c7", "#f3d1b0"];

  function resizeTrail() {
    if (!santaStage || !trailCanvas) return;
    const rect = santaStage.getBoundingClientRect();
    trailW = rect.width;
    trailH = rect.height;
    trailCanvas.width = Math.max(1, Math.round(trailW * dpr));
    trailCanvas.height = Math.max(1, Math.round(trailH * dpr));
    trailCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function updateSantaTrail() {
    if (!trailActive || !trailW || !trailH) return;

    trailCtx.clearRect(0, 0, trailW, trailH);

    const stageRect = santaStage.getBoundingClientRect();
    const flyerRect = santaFlyer.getBoundingClientRect();

    const emitX = flyerRect.left - stageRect.left + flyerRect.width * 0.14;
    const emitY = flyerRect.top - stageRect.top + flyerRect.height * 0.68;

    if (emitX > -20 && emitX < trailW + 20 && !prefersReducedMotion) {
      for (let i = 0; i < 3; i++) {
        trailParticles.push({
          x: emitX + (Math.random() - 0.5) * 14,
          y: emitY + (Math.random() - 0.5) * 20,
          vx: -0.45 - Math.random() * 1.15,
          vy: (Math.random() - 0.45) * 0.6,
          r: 1.1 + Math.random() * 2.4,
          alpha: 0.9,
          decay: 0.012 + Math.random() * 0.016,
          star: Math.random() < 0.3,
          color: trailPalette[Math.floor(Math.random() * trailPalette.length)]
        });
      }
    }

    for (let i = trailParticles.length - 1; i >= 0; i--) {
      const p = trailParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= p.decay;

      if (p.alpha <= 0) {
        trailParticles.splice(i, 1);
        continue;
      }

      trailCtx.globalAlpha = Math.max(0, p.alpha);
      trailCtx.fillStyle = p.color;

      if (p.star) {
        const s = p.r * 1.6;
        trailCtx.beginPath();
        trailCtx.moveTo(p.x, p.y - s);
        trailCtx.lineTo(p.x + s * 0.35, p.y - s * 0.35);
        trailCtx.lineTo(p.x + s, p.y);
        trailCtx.lineTo(p.x + s * 0.35, p.y + s * 0.35);
        trailCtx.lineTo(p.x, p.y + s);
        trailCtx.lineTo(p.x - s * 0.35, p.y + s * 0.35);
        trailCtx.lineTo(p.x - s, p.y);
        trailCtx.lineTo(p.x - s * 0.35, p.y - s * 0.35);
        trailCtx.closePath();
        trailCtx.fill();
      } else {
        trailCtx.beginPath();
        trailCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        trailCtx.fill();
      }
    }

    trailCtx.globalAlpha = 1;
  }

  // ---------- 5. Главный цикл анимации ----------
  function animate(now) {
    const timeSec = now * 0.001;
    drawSky(timeSec);
    updateSantaTrail();
    requestAnimationFrame(animate);
  }

  // ---------- 6. Переход с Экрана 1 на Экран 2 по нажатию на бант ----------
  const coverScreen = document.getElementById("cover-screen");
  const cardScreen = document.getElementById("card-screen");
  const bowZone = document.getElementById("bow-zone");
  const openBowBtn = document.getElementById("open-bow-btn");
  let opened = false;

  function openCard() {
    if (opened) return;
    opened = true;

    const bowRect = openBowBtn.getBoundingClientRect();
    spawnSparkBurst(
      bowRect.left + bowRect.width / 2,
      bowRect.top + bowRect.height * 0.44
    );

    if (bowZone) bowZone.classList.add("is-triggered");
    openBowBtn.classList.add("is-triggered");
    coverScreen.classList.add("is-opening");

    window.setTimeout(() => {
      coverScreen.classList.add("is-hidden");
      coverScreen.setAttribute("aria-hidden", "true");

      cardScreen.classList.add("is-visible");
      cardScreen.setAttribute("aria-hidden", "false");
      window.scrollTo({ top: 0, behavior: "auto" });

      resizeTrail();
      trailActive = true;

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          cardScreen.classList.add("is-active");
        });
      });
    }, 520);
  }

  // ---------- Инициализация ----------
  applyConfig();
  initPhotoStack();
  resizeSky();
  openBowBtn.addEventListener("click", openCard);

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resizeSky();
      if (trailActive) resizeTrail();
    }, 120);
  });

  requestAnimationFrame(animate);
})();
