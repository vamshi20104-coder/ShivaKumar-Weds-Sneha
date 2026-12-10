/* =========================================================
   ALWAYS START INVITATION FROM HERO AFTER REFRESH
   Prevent the browser from restoring the previous scroll
   position (e.g. Countdown / Venue / Gallery) on reload.
   ========================================================= */
if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

window.scrollTo(0, 0);

window.addEventListener("pageshow", () => {
  window.scrollTo(0, 0);
});


/* =========================================================
   WEDDING MUSIC
   Playback starts from the invitation's intro click so that
   browser autoplay restrictions are handled reliably.
   Music is silent during the intro and fades in as Hero starts.
   ========================================================= */
const weddingMusic = document.getElementById("weddingMusic");
const musicToggle = document.getElementById("musicToggle");
const musicIcon = musicToggle ? musicToggle.querySelector(".music-icon") : null;

let musicEnabled = true;
let musicStarted = false;

function updateMusicButton() {
  if (!musicToggle) return;

  musicToggle.classList.toggle("is-off", !musicEnabled);
  musicToggle.setAttribute("aria-pressed", String(musicEnabled));
  const musicActionLabel = musicEnabled
    ? "Turn wedding music off"
    : "Turn wedding music on";

  musicToggle.setAttribute("aria-label", musicActionLabel);
  musicToggle.setAttribute("title", musicActionLabel);

}

function showMusicButton() {
  if (musicToggle) musicToggle.classList.add("visible");
}

function startWeddingMusic() {
  if (!weddingMusic || !musicEnabled) return;

  // This call happens directly from the user's intro click.
  weddingMusic.volume = 0;

  const playPromise = weddingMusic.play();

  if (playPromise && typeof playPromise.then === "function") {
    playPromise.then(() => {
      musicStarted = true;
    }).catch(() => {
      musicStarted = false;
    });
  } else {
    musicStarted = true;
  }
}

function fadeMusicIn(duration = 1200, targetVolume = 0.65) {
  if (!weddingMusic || !musicEnabled || !musicStarted) return;

  const startVolume = weddingMusic.volume;
  const startTime = performance.now();

  function step(now) {
    if (!weddingMusic || !musicEnabled) return;

    const progress = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);

    weddingMusic.volume =
      startVolume + (targetVolume - startVolume) * eased;

    if (progress < 1) requestAnimationFrame(step);
  }

  requestAnimationFrame(step);
}

function turnMusicOff() {
  musicEnabled = false;

  if (weddingMusic) {
    weddingMusic.pause();
    weddingMusic.volume = 0;
  }

  updateMusicButton();
}

function turnMusicOn() {
  musicEnabled = true;

  if (!weddingMusic) {
    updateMusicButton();
    return;
  }

  weddingMusic.volume = 0;

  const playPromise = weddingMusic.play();

  if (playPromise && typeof playPromise.then === "function") {
    playPromise.then(() => {
      musicStarted = true;
      fadeMusicIn(700, 0.65);
    }).catch(() => {
      musicStarted = false;
    });
  } else {
    musicStarted = true;
    fadeMusicIn(700, 0.65);
  }

  updateMusicButton();
}

updateMusicButton();

if (musicToggle) {
  musicToggle.addEventListener("click", (event) => {
    // Prevent the button from triggering the intro click handler.
    event.stopPropagation();

    if (musicEnabled) {
      turnMusicOff();
    } else {
      turnMusicOn();
    }
  });
}

// START EVERYTHING ONLY AFTER INTRO
const intro = document.getElementById("intro");
let introStarted = false;

if (intro) {
  intro.addEventListener("click", () => {
    if (introStarted) return;
    introStarted = true;

    // Start music from the same user gesture that opens the invitation.
    // Volume stays at zero until the Hero section appears.
    startWeddingMusic();

    // Step 1: hands move
    intro.classList.add("active");

    // Step 2: after hands meet
    setTimeout(() => {
      intro.classList.add("hide");

      // Music control appears with the Hero.
      showMusicButton();

      // Fade the music in smoothly as the Hero begins.
      fadeMusicIn(1200, 0.65);

      // START HERO ANIMATION HERE ONLY
      const heroEl = document.querySelector(".hero");
      if (heroEl) heroEl.classList.add("loaded");

      // Initial reveal and parallax update
      if (typeof revealOnScroll === "function") revealOnScroll();
      if (typeof requestParallaxUpdate === "function") requestParallaxUpdate();

      // Start the continuous, gentle auto-scroll from the Hero.
      if (typeof smoothAutoScroll !== "undefined" && smoothAutoScroll.start) {
        smoothAutoScroll.start(1000);
      }
    }, 1400);
  });
}

/* =========================================================
   PREMIUM CONTINUOUS AUTO-SCROLL
   ========================================================= */
/* =========================================================
   PREMIUM CONTINUOUS AUTO-SCROLL
   Smooth startup + smooth continuous movement
   Manual scrolling remains smooth
   ========================================================= */

const smoothAutoScroll = (() => {

  let running = false;
  let rafId = null;
  let lastTime = 0;
  let position = 0;
  let startTimer = null;
  let resumeTimer = null;

  /* Auto-scroll speed */
  const SPEED = 40;

  const root = document.documentElement;

  function maxScroll() {
    return Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight
    );
  }

  /* -----------------------------------------
     Restore normal manual smooth scrolling
     ----------------------------------------- */
  function restoreSmoothScroll() {
    root.style.scrollBehavior = "smooth";
  }

  /* -----------------------------------------
     Disable CSS smooth behavior while the
     RAF auto-scroll is running.
     This prevents the two systems fighting.
     ----------------------------------------- */
  function prepareAutoScroll() {
    root.style.scrollBehavior = "auto";
  }

  /* -----------------------------------------
     STOP
     ----------------------------------------- */
  function stop() {

    running = false;
    lastTime = 0;

    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    if (startTimer !== null) {
      clearTimeout(startTimer);
      startTimer = null;
    }

    if (resumeTimer !== null) {
      clearTimeout(resumeTimer);
      resumeTimer = null;
    }

    restoreSmoothScroll();
  }

  /* -----------------------------------------
     AUTO-SCROLL FRAME
     ----------------------------------------- */
  function frame(now) {

    if (!running) return;

    if (!lastTime) {
      lastTime = now;
    }

    /*
      Prevent a large jump if the browser
      temporarily pauses the animation.
    */
    const elapsed = Math.min(32, now - lastTime);
    lastTime = now;

    const bottom = maxScroll();

    if (bottom <= 0) {
      rafId = requestAnimationFrame(frame);
      return;
    }

    /*
      If user manually moved the page,
      immediately synchronize our position.
    */
    if (Math.abs(window.scrollY - position) > 3) {
      position = window.scrollY;
    }

    /*
      Smooth constant movement.
    */
    position += SPEED * elapsed / 1000;

    if (position >= bottom) {
      window.scrollTo({
        top: bottom,
        left: 0,
        behavior: "auto"
      });

      stop();
      return;
    }

    /*
      IMPORTANT:
      behavior:auto + temporary CSS scrollBehavior:auto
      prevents CSS smooth scrolling from fighting
      against the requestAnimationFrame movement.
    */
    window.scrollTo({
      top: position,
      left: 0,
      behavior: "auto"
    });

    rafId = requestAnimationFrame(frame);
  }

  /* -----------------------------------------
     START
     ----------------------------------------- */
  function start(delay = 900) {

    if (startTimer !== null) {
      clearTimeout(startTimer);
    }

    if (resumeTimer !== null) {
      clearTimeout(resumeTimer);
      resumeTimer = null;
    }

    startTimer = setTimeout(() => {

      startTimer = null;

      /*
        Make absolutely sure we start from the
        current Hero position.
      */
      prepareAutoScroll();

      position = window.scrollY;
      lastTime = 0;

      /*
        Wait for one browser paint so the Hero,
        intro fade and layout are fully settled.
      */
      requestAnimationFrame(() => {

        requestAnimationFrame(() => {

          if (maxScroll() <= 0) {
            /*
              Page is still calculating its height.
              Try once again shortly instead of
              recursively fighting the page.
            */
            startTimer = setTimeout(() => {
              start(0);
            }, 300);

            return;
          }

          position = window.scrollY;
          lastTime = performance.now();
          running = true;

          if (rafId !== null) {
            cancelAnimationFrame(rafId);
          }

          rafId = requestAnimationFrame(frame);

        });

      });

    }, delay);
  }

  /* -----------------------------------------
     MANUAL SCROLL PAUSE
     ----------------------------------------- */
  function pauseForManualScroll() {

    if (!running) return;

    running = false;
    lastTime = 0;

    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    /*
      Immediately restore normal smooth scrolling
      for the user's manual movement.
    */
    restoreSmoothScroll();

    if (resumeTimer !== null) {
      clearTimeout(resumeTimer);
    }

    /*
      Resume after the user stops manually scrolling.
    */
    resumeTimer = setTimeout(() => {

      if (window.scrollY < maxScroll() - 2) {

        prepareAutoScroll();

        position = window.scrollY;
        lastTime = performance.now();
        running = true;

        rafId = requestAnimationFrame(frame);
      }

    }, 3000);
  }

  /* -----------------------------------------
     USER INPUT
     ----------------------------------------- */

  window.addEventListener(
    "wheel",
    pauseForManualScroll,
    { passive: true }
  );

  window.addEventListener(
    "touchstart",
    pauseForManualScroll,
    { passive: true }
  );

  window.addEventListener(
    "keydown",
    event => {

      if (
        [
          "ArrowDown",
          "ArrowUp",
          "PageDown",
          "PageUp",
          "Home",
          "End",
          " "
        ].includes(event.key)
      ) {
        pauseForManualScroll();
      }

    }
  );

  return {
    start,
    stop
  };

})();

/* =========================
   WEDDING COUNTDOWN — MUHURTHAM
   ========================= */

/*
  The countdown is tied directly to the Muhurtham shown above:
  05 September 2027 at 10:45 AM IST (India Standard Time).

  Using an ISO timestamp with +05:30 makes the target unambiguous
  even if the invitation is opened on a device in another timezone.
*/

const muhurthamDate = new Date("2026-11-26T09:15:00+05:30").getTime();




const daysEl = document.getElementById("days");
const hoursEl = document.getElementById("hours");
const minutesEl = document.getElementById("minutes");
const secondsEl = document.getElementById("seconds");
const countdownWrapper = document.querySelector(".countdown-wrapper");

let countdownTimer = null;
let countdownFinished = false;

function updateCountdown() {
  const distance = muhurthamDate - Date.now();

  /* Muhurtham time reached */
  if (distance <= 0) {
    daysEl.textContent = "00";
    hoursEl.textContent = "00";
    minutesEl.textContent = "00";
    secondsEl.textContent = "00";

    if (!countdownFinished && countdownWrapper) {
      countdownFinished = true;
      countdownWrapper.innerHTML =
        '<div style="width:100%; font-size:1.5rem; font-weight:700; color:#8B0000;">Muhurtham Has Begun! ❤️</div>';
    }

    if (countdownTimer !== null) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    return;
  }

  const totalSeconds = Math.floor(distance / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  /* Keep every unit synchronized and visually consistent */
  daysEl.textContent = String(days).padStart(2, "0");
  hoursEl.textContent = String(hours).padStart(2, "0");
  minutesEl.textContent = String(minutes).padStart(2, "0");
  secondsEl.textContent = String(seconds).padStart(2, "0");
}

/* Update immediately, then refresh every second */
updateCountdown();

if (!countdownFinished) {
  countdownTimer = setInterval(updateCountdown, 1000);
}


// Cache elements for parallax to avoid layout thrashing
const pLayer1 = document.querySelector(".layer1");
const pLayer2 = document.querySelector(".layer2");
const pLayer3 = document.querySelector(".layer3");
const pHeroText = document.querySelector(".hero-text");

const pMuhurtham = document.querySelector(".muhurtham");
const pMLayer1 = document.querySelector(".m-layer1");
const pMLayer2 = document.querySelector(".m-layer2");
const pMLayer3 = document.querySelector(".m-layer3");
const pMuhurthamContent = document.querySelector(".muhurtham-content");

const pVenue = document.querySelector(".venue-section");
const pBananaImg = document.querySelector(".banana-img");
const pTempleImg = document.querySelector(".temple-img");
const pVenueContent = document.querySelector(".venue-content");

const pEvents = document.querySelector(".events-section");
const pELayer1 = document.querySelector(".e-layer1");
const pELayer2 = document.querySelector(".e-layer2");
const pEventsContent = document.querySelector(".events-content");

const reveals = document.querySelectorAll(".reveal");

function revealOnScroll() {
  const windowHeight = window.innerHeight || 800;

  reveals.forEach(el => {
    const elementTop = el.getBoundingClientRect().top;
    if (elementTop < windowHeight - 100) {
      el.classList.add("active");
    }
  });
}

let parallaxTicking = false;

function updateParallax() {
  const currentScrollY = window.scrollY || window.pageYOffset || 0;
  const winHeight = window.innerHeight || 800;

  // HERO
  if (pLayer1) pLayer1.style.transform = `translateY(${currentScrollY * 0.2}px)`;
  if (pLayer2) pLayer2.style.transform = `translateY(${currentScrollY * 0.4}px)`;
  if (pLayer3) pLayer3.style.transform = `translateY(${currentScrollY * 0.6}px)`;
  if (pHeroText) pHeroText.style.transform = `translateY(${currentScrollY * 0.3}px)`;

  // MUHURTHAM
  if (pMuhurtham) {
    const mTop = pMuhurtham.offsetTop;
    const mDistance = currentScrollY - mTop;

    if (mDistance > -500 && mDistance < winHeight + 500) {
      if (pMLayer1) pMLayer1.style.transform = `translateY(${mDistance * 0.05}px)`;
      if (pMLayer2) pMLayer2.style.transform = `translateY(${mDistance * 0.35}px)`;
      if (pMLayer3) pMLayer3.style.transform = `translateY(${mDistance * 0.3}px)`;
      if (pMuhurthamContent) pMuhurthamContent.style.transform = `translateY(${mDistance * 0.08}px)`;
    }
  }

  // VENUE
  if (pVenue) {
    const venueTop = pVenue.offsetTop;
    const vDistance = currentScrollY - venueTop;

    if (vDistance > -500 && vDistance < winHeight + 500) {
      if (pBananaImg) pBananaImg.style.transform = `translateY(${vDistance * -0.1}px)`;
      if (pTempleImg) pTempleImg.style.transform = `translateY(${vDistance * 0.2}px)`;
      if (pVenueContent) pVenueContent.style.transform = `translateY(${vDistance * 0.12}px)`;
    }
  }

  // EVENTS
  if (pEvents) {
    const eTop = pEvents.offsetTop;
    const eDistance = currentScrollY - eTop;

    if (eDistance > -500 && eDistance < winHeight + 500) {
      if (pELayer1) pELayer1.style.transform = `translateY(${eDistance * 0.05}px)`;
      if (pELayer2) pELayer2.style.transform = `translateY(${eDistance * 0.2}px)`;
      if (pEventsContent) pEventsContent.style.transform = `translateY(${eDistance * 0.1}px)`;
    }
  }

  parallaxTicking = false;
}

function requestParallaxUpdate() {
  if (!parallaxTicking) {
    parallaxTicking = true;
    requestAnimationFrame(updateParallax);
  }
}

window.addEventListener("scroll", () => {
  requestParallaxUpdate();
  revealOnScroll();
}, { passive: true });

// Run initial checks on load
requestParallaxUpdate();
revealOnScroll();

// CAROUSEL


// CAROUSEL

(function () {

    // Select carousel elements
    const track = document.querySelector(".carousel-track");
    const slides = document.querySelectorAll(".carousel-track img");
    const dotsContainer = document.querySelector(".carousel-dots");
    const counter = document.querySelector(".carousel-counter");
    const carousel = document.querySelector(".carousel");

    // Check elements
    if (!track || !slides.length || !dotsContainer || !carousel) {
        console.error("Carousel elements not found!");
        return;
    }

    let index = 0;
    let autoSlide;
    let startX = 0;

    // Create dots
    dotsContainer.innerHTML = "";

    slides.forEach(function (slide, i) {
        const dot = document.createElement("span");

        dot.addEventListener("click", function () {
            index = i;
            updateCarousel();
            startAutoSlide();
        });

        dotsContainer.appendChild(dot);
    });

    const dots = dotsContainer.querySelectorAll("span");

    // Update images and indicators
    function updateCarousel() {

        track.style.transform =
            "translateX(-" + (index * 100) + "%)";

        dots.forEach(function (dot, i) {
            dot.classList.toggle("active", i === index);
        });

        if (counter) {
            counter.textContent =
                (index + 1) + " / " + slides.length + " photos";
        }
    }

    // Next image
    function nextSlide() {
        index = (index + 1) % slides.length;
        updateCarousel();
    }

    // Automatic sliding
    function startAutoSlide() {
        clearInterval(autoSlide);
        autoSlide = setInterval(nextSlide, 3000);
    }

    // Pause on hover
    carousel.addEventListener("mouseenter", function () {
        clearInterval(autoSlide);
    });

    // Resume on hover out
    carousel.addEventListener("mouseleave", function () {
        startAutoSlide();
    });

    // Touch start
    carousel.addEventListener("touchstart", function (e) {
        startX = e.touches[0].clientX;
    }, { passive: true });

    // Touch end
    carousel.addEventListener("touchend", function (e) {

        const endX = e.changedTouches[0].clientX;
        const difference = startX - endX;

        if (difference > 50) {
            nextSlide();
        }

        else if (difference < -50) {
            index = (index - 1 + slides.length) % slides.length;
            updateCarousel();
        }

        if (Math.abs(difference) > 50) {
            startAutoSlide();
        }

        startX = 0;

    }, { passive: true });

    // Initialize
    updateCarousel();
    startAutoSlide();

})();

  
/* =========================================
   WEDDING EVENT SCRATCH CARDS
   One scratch system for all three cards
   ========================================= */

const eventCards = Array.from(
    document.querySelectorAll(".events-grid .event-card")
);

let completedCards = 0;

function dropFlowers(card, amount) {
    const rect = card.getBoundingClientRect();

    for (let i = 0; i < amount; i++) {
        const flower = document.createElement("span");

        flower.className = "flower-petal";
        flower.textContent = ["🌸", "🌼", "🌺", "🌷"][
            Math.floor(Math.random() * 4)
        ];

        // Flowers start above the card and fall across its area.
        const startX = rect.left + Math.random() * rect.width;
        flower.style.left = startX + "px";
        flower.style.top = Math.max(0, rect.top - 30) + "px";

        flower.style.fontSize =
            (14 + Math.random() * 16) + "px";

        flower.style.setProperty(
            "--drift",
            (Math.random() * 180 - 90) + "px"
        );

        flower.style.setProperty(
            "--spin",
            (Math.random() * 720 - 360) + "deg"
        );

        flower.style.animationDuration =
            (2.5 + Math.random() * 3) + "s";

        document.body.appendChild(flower);

        flower.addEventListener("animationend", function () {
            flower.remove();
        });
    }
}

function playCelebrationSound() {
    try {
        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) return;

        const audio = new AudioContextClass();
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();

        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(
            660,
            audio.currentTime
        );
        oscillator.frequency.setValueAtTime(
            880,
            audio.currentTime + 0.12
        );

        gain.gain.setValueAtTime(0.0001, audio.currentTime);
        gain.gain.exponentialRampToValueAtTime(
            0.12,
            audio.currentTime + 0.03
        );
        gain.gain.exponentialRampToValueAtTime(
            0.0001,
            audio.currentTime + 0.5
        );

        oscillator.connect(gain);
        gain.connect(audio.destination);

        oscillator.start();
        oscillator.stop(audio.currentTime + 0.5);

        oscillator.onended = function () {
            audio.close();
        };
    } catch (error) {
        // Celebration sound is optional.
    }
}

function celebrateAllCards() {
    eventCards.forEach(function (card) {
        dropFlowers(card, 12);
    });

    if (navigator.vibrate) {
        navigator.vibrate([100, 60, 180, 60, 250]);
    }

    playCelebrationSound();
}

function completeScratch(card, canvas) {
    if (card.dataset.scratchComplete === "true") return;

    card.dataset.scratchComplete = "true";
    completedCards++;

    canvas.style.transition = "opacity 0.6s ease";
    canvas.style.opacity = "0";
    canvas.style.pointerEvents = "none";

    dropFlowers(card, 30);

    setTimeout(function () {
        canvas.style.display = "none";
    }, 650);

    if (completedCards === eventCards.length) {
        celebrateAllCards();
    }
}

function setupScratchCard(card) {
    const canvas = card.querySelector(".scratch-layer");

    if (!canvas) return;

    const context = canvas.getContext("2d");

    let isScratching = false;
    let lastX = 0;
    let lastY = 0;
    let checkCounter = 0;
    let resizeObserver = null;

    function drawCover() {
        if (card.dataset.scratchComplete === "true") return;

        const rect = card.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;

        if (!rect.width || !rect.height) return;

        // CSS dimensions match the event card exactly.
        canvas.style.position = "absolute";
        canvas.style.top = "0";
        canvas.style.left = "0";
        canvas.style.width = "100%";
        canvas.style.height = "100%";
        canvas.style.padding = "0";
        canvas.style.margin = "0";
        canvas.style.border = "0";
        canvas.style.display = "block";
        canvas.style.boxSizing = "border-box";

        // Higher-resolution drawing for sharp text.
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);

        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.globalCompositeOperation = "source-over";

        const gradient = context.createLinearGradient(
            0, 0, rect.width, rect.height
        );

        gradient.addColorStop(0, "#fff8df");
        gradient.addColorStop(0.5, "#dfbd65");
        gradient.addColorStop(1, "#fff0c5");

        context.fillStyle = gradient;
        context.fillRect(0, 0, rect.width, rect.height);

        context.strokeStyle = "rgba(139, 0, 0, 0.4)";
        context.lineWidth = 2;
        context.strokeRect(
            9,
            9,
            Math.max(0, rect.width - 18),
            Math.max(0, rect.height - 18)
        );

        context.fillStyle = "#8b0000";
        context.textAlign = "center";
        context.textBaseline = "middle";

        const fontSize = Math.max(
            12,
            Math.min(19, rect.width * 0.055)
        );

        context.font = `bold ${fontSize}px Georgia`;
        context.fillText(
            "✿ Scratch to Reveal ✿",
            rect.width / 2,
            rect.height / 2 - 10
        );

        context.font = `${Math.max(10, fontSize * 0.75)}px Georgia`;
        context.fillText(
            "A special moment awaits",
            rect.width / 2,
            rect.height / 2 + 14
        );

        // Future strokes erase the gold cover.
        context.globalCompositeOperation = "destination-out";
    }

    function getPoint(event) {
        const rect = canvas.getBoundingClientRect();

        return {
            x: event.clientX - rect.left,
            y: event.clientY - rect.top
        };
    }

    function scratch(event) {
        if (!isScratching) return;
        if (card.dataset.scratchComplete === "true") return;

        const point = getPoint(event);

        context.globalCompositeOperation = "destination-out";
        context.lineWidth = 38;
        context.lineCap = "round";
        context.lineJoin = "round";

        context.beginPath();
        context.moveTo(lastX, lastY);
        context.lineTo(point.x, point.y);
        context.stroke();

        context.beginPath();
        context.arc(point.x, point.y, 19, 0, Math.PI * 2);
        context.fill();

        lastX = point.x;
        lastY = point.y;

        checkCounter++;

        // Let flowers fall as the user scratches.
        if (checkCounter % 10 === 0) {
            dropFlowers(card, 3);
        }

        if (checkCounter % 5 === 0) {
            checkScratchProgress();
        }
    }

    function checkScratchProgress() {
        if (card.dataset.scratchComplete === "true") return;

        const width = canvas.width;
        const height = canvas.height;

        if (!width || !height) return;

        const pixels = context.getImageData(
            0, 0, width, height
        ).data;

        const sampleStep = 32;
        let transparentPixels = 0;
        let sampledPixels = 0;

        for (let i = 3; i < pixels.length; i += 4 * sampleStep) {
            sampledPixels++;

            if (pixels[i] < 80) {
                transparentPixels++;
            }
        }

        const clearedRatio = sampledPixels
            ? transparentPixels / sampledPixels
            : 0;

        if (clearedRatio >= 0.38) {
            completeScratch(card, canvas);
        }
    }

    canvas.addEventListener("pointerdown", function (event) {
        if (card.dataset.scratchComplete === "true") return;

        event.preventDefault();

        isScratching = true;

        if (canvas.setPointerCapture) {
            canvas.setPointerCapture(event.pointerId);
        }

        const point = getPoint(event);
        lastX = point.x;
        lastY = point.y;

        dropFlowers(card, 5);
        scratch(event);
    });

    canvas.addEventListener("pointermove", scratch);

    function stopScratching() {
        if (!isScratching) return;

        isScratching = false;
        checkScratchProgress();
    }

    canvas.addEventListener("pointerup", stopScratching);
    canvas.addEventListener("pointercancel", stopScratching);
    canvas.addEventListener("lostpointercapture", stopScratching);

    drawCover();

    if ("ResizeObserver" in window) {
        resizeObserver = new ResizeObserver(function () {
            if (card.dataset.scratchComplete !== "true") {
                drawCover();
            }
        });

        resizeObserver.observe(card);
    } else {
        window.addEventListener("resize", drawCover);
    }
}

eventCards.forEach(setupScratchCard);