/**
 * ACAMAD — GSAP View-Switching & Tank Interactions
 *
 * Architecture:
 *   Two full-screen views stacked on top of each other (position: fixed).
 *   - view-hero: visible by default
 *   - view-tank: hidden behind
 *
 * UX Flow:
 *   1. "SEE WHAT WE'RE BUILDING" click →
 *      hero elements fade out & scale down, then tank fades in
 *   2. Tank shows two layers CENTERED on screen
 *   3. Click a layer →
 *      layers smoothly separate, container glides left,
 *      sublayers expand, preview slides in from right
 *   4. Click sublayer → crossfade preview image
 *   5. "BACK" or logo click → reverse, return to hero
 */

// -------------------------------------------------------
// Helpers
// -------------------------------------------------------
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

// -------------------------------------------------------
// -------------------------------------------------------
// DOM
// -------------------------------------------------------
const viewHero        = $('#view-hero');
const viewAbout       = $('#view-about');
const viewJourney     = $('#view-journey');
const viewMovement    = $('#view-movement');
const viewTank        = $('#view-tank');
const sharedSculpture = $('#shared-sculpture');
const btnCTA          = $('#btn-see-building');
const btnBack         = $('#btn-back');
const logoLink        = $('#logo-link');
const tankCenter      = $('#tank-center');
const previewPanel    = $('#preview-panel');
const previewLabel    = $('#preview-label');
const previewImg      = $('#preview-img');
const getTankLayer    = (name) => $('#layer-' + name);
const tankTitle       = $('#tank-title');
const tankStage       = $('#tank-stage');
const bgParallax      = $('#bg-parallax');
const meshLeft        = $('#mesh-left');
const meshRight       = $('#mesh-right');
const bgPortalGlow    = $('#bg-portal-glow');

// -------------------------------------------------------
// State
// -------------------------------------------------------
let currentView = 'hero';   // 'hero' | 'about' | 'journey' | 'movement' | 'tank'
let activeLayer = null;     // 'risse' | 'digital' | 'client' | null
let isAnimating = false;

// Logo video only plays while it's visible (paused in the tank and behind the inquiry form)
// Keep in sync with the phone media query in styles.css
const phoneQuery = window.matchMedia('(max-width: 600px), (max-height: 500px) and (max-width: 1000px)');
const isPhone = () => phoneQuery.matches;
let phoneHeroVisible = true;

function playVideo(vid) {
    vid.muted = true;
    const p = vid.play();
    if (p !== undefined) p.catch(() => {});
}

function syncLogoVideo() {
    const logo = $('#hero-logo-video');
    const phoneVid = $('#ph-hero-video');
    const phone = isPhone();
    if (logo) {
        if (phone || currentView === 'tank' || window.isConsultationOpen) logo.pause();
        else playVideo(logo);
    }
    if (phoneVid) {
        if (phone && phoneHeroVisible && !window.isConsultationOpen) playVideo(phoneVid);
        else phoneVid.pause();
    }
}

// Sculpture anatomical highlight box controller
function updateSculptureHighlight(viewName) {
    const boxHead = $('#box-head');
    const boxBody = $('#box-body');
    const boxTail = $('#box-tail');

    if (boxHead) boxHead.classList.toggle('active', viewName === 'about');
    if (boxBody) boxBody.classList.toggle('active', viewName === 'journey');
    if (boxTail) boxTail.classList.toggle('active', viewName === 'movement');
}

// Dynamic SVG Connector Lines for About Us (anchors traced from the Figma design)
function updateAboutConnectorLines() {
    const svg = $('#about-lines-svg');
    const card = $('#about-card-dual');
    const paneDark = card ? card.querySelector('.card-pane-dark') : null;
    const badgeLimitless = $('#badge-limitless');
    const badgeGrowth = $('#badge-growth');
    const badgeZeal = $('#badge-zeal');
    const frameBottom = $('#about-frame-bottom');
    const boxHead = $('#box-head');

    if (!svg || !card || !paneDark || !badgeLimitless || !badgeGrowth || !badgeZeal || !frameBottom || !boxHead) return;

    const svgRect = svg.getBoundingClientRect();
    if (svgRect.width === 0 || svgRect.height === 0) return;

    const c = card.getBoundingClientRect();
    const pd = paneDark.getBoundingClientRect();
    const L = badgeLimitless.getBoundingClientRect();
    const G = badgeGrowth.getBoundingClientRect();
    const Z = badgeZeal.getBoundingClientRect();
    const F = frameBottom.getBoundingClientRect();
    const H = boxHead.getBoundingClientRect();

    const setLine = (id, x1, y1, x2, y2) => {
        const el = $(id);
        if (!el) return;
        el.setAttribute('x1', Math.round(x1 - svgRect.left));
        el.setAttribute('y1', Math.round(y1 - svgRect.top));
        el.setAttribute('x2', Math.round(x2 - svgRect.left));
        el.setAttribute('y2', Math.round(y2 - svgRect.top));
    };

    // Card right edge where the two panes meet -> left side of the ABOUT US head box
    setLine('#about-line-card-head', c.right, pd.bottom, H.left, H.top + H.height * 0.237);
    // Card bottom-right corner -> Limitless top-left
    setLine('#about-line-card-limitless', c.right, c.bottom, L.left, L.top);
    // Limitless right edge -> Growth top edge
    setLine('#about-line-limitless-growth', L.right, L.top + L.height * 0.35, G.left + G.width * 0.59, G.top);
    // Growth top edge -> runner frame top-left corner
    setLine('#about-line-growth-runner', G.left + G.width * 0.92, G.top, F.left, F.top);
    // Zeal right edge -> runner frame bottom-right corner
    setLine('#about-line-zeal-runner', Z.right, Z.top + Z.height * 0.35, F.right, F.bottom);
    // Growth bottom-left -> Zeal bottom-left
    setLine('#about-line-growth-zeal', G.left, G.bottom, Z.left, Z.bottom);
}

// Dynamic SVG Connector Lines for Our Journey
function updateJourneyConnectorLines() {
    const svg = $('#journey-lines-svg');
    const card = $('#card-story');
    const carousel = $('#journey-carousel-viewport');
    const boxBody = $('#box-body');

    if (!svg || !card || !boxBody) return;

    const svgRect = svg.getBoundingClientRect();
    if (svgRect.width === 0 || svgRect.height === 0) return;

    const cardRect = card.getBoundingClientRect();
    const bodyRect = boxBody.getBoundingClientRect();

    // Figma "Vector 1": from the story card's top edge (59.8% across) to the OUR JOURNEY box's left side (19.4% down).
    // On portrait tablets the card sits above the box, so start from its bottom edge instead.
    const lineStoryToBody = $('#line-story-to-body');
    if (lineStoryToBody) {
        const cardAboveBox = cardRect.bottom < bodyRect.top;
        lineStoryToBody.setAttribute('x1', Math.round(cardRect.left + cardRect.width * 0.598 - svgRect.left));
        lineStoryToBody.setAttribute('y1', Math.round((cardAboveBox ? cardRect.bottom : cardRect.top) - svgRect.top));
        lineStoryToBody.setAttribute('x2', Math.round(bodyRect.left - svgRect.left));
        lineStoryToBody.setAttribute('y2', Math.round((bodyRect.top + bodyRect.height * 0.194) - svgRect.top));
    }
}

// Dynamic SVG Connector Lines for Our Movement
function updateMovementConnectorLines() {
    const svg = $('#movement-lines-svg');
    const bar = $('#dropdown-trigger');
    const boxTail = $('#box-tail');

    if (!svg || !bar || !boxTail) return;

    const svgRect = svg.getBoundingClientRect();
    if (svgRect.width === 0 || svgRect.height === 0) return;

    const barRect = bar.getBoundingClientRect();
    const tailRect = boxTail.getBoundingClientRect();

    // Figma "Vector 1": dropdown bar right edge (45% down) -> OUR MOVEMENT box left side (72.6% down)
    const lineServ = $('#line-services-to-tail');
    if (lineServ) {
        lineServ.setAttribute('x1', Math.round(barRect.right + 3 - svgRect.left));
        lineServ.setAttribute('y1', Math.round((barRect.top + barRect.height * 0.45) - svgRect.top));
        lineServ.setAttribute('x2', Math.round(tailRect.left - svgRect.left));
        lineServ.setAttribute('y2', Math.round((tailRect.top + tailRect.height * 0.726) - svgRect.top));
    }
}

// Master helper to update active view connector lines
function updateAllConnectorLines() {
    if (currentView === 'about' || $('#view-about')?.classList.contains('active')) {
        updateAboutConnectorLines();
    }
    if (currentView === 'journey' || $('#view-journey')?.classList.contains('active')) {
        updateJourneyConnectorLines();
    }
    if (currentView === 'movement' || $('#view-movement')?.classList.contains('active')) {
        updateMovementConnectorLines();
    }
}

// -------------------------------------------------------
// -------------------------------------------------------
// Ambient Cyber Hacker Backstage Typewriter & Pushing Loop
// -------------------------------------------------------
let backstageTypewriterTimers = [];
let backstageLoopTimer = null;

function stopBackstageLoop() {
    backstageTypewriterTimers.forEach(t => clearInterval(t));
    backstageTypewriterTimers = [];
    if (backstageLoopTimer) {
        clearTimeout(backstageLoopTimer);
        backstageLoopTimer = null;
    }
}

function isAboutViewActive() {
    const aboutEl = $('#view-about');
    return currentView === 'about' || (aboutEl && aboutEl.classList.contains('active'));
}

function runBackstageLoop() {
    stopBackstageLoop();

    const container = $('#founder-backstage-log');
    const line1 = $('#hacker-line-1');
    const line2 = $('#hacker-line-2');
    const titleEl = $('#hacker-log-title');
    const msgEl = $('#hacker-log-msg');
    const cursor1 = $('#hacker-cursor-1');
    const cursor2 = $('#hacker-cursor-2');

    if (!container || !line1 || !line2 || !titleEl || !msgEl) return;

    const fullTitle = "[?] Presence of a backstage guy detected";
    const fullMsg = "Where legacy starts with vision";
    const scrambleChars = '!<>-_\\/[]{}—=+*^?#01';

    // Step 1: Initial state — only line 1 is visible at baseline, line 2 is hidden & collapsed
    gsap.killTweensOf([container, line1, line2]);
    gsap.set(container, { opacity: 1 });
    gsap.set(line1, { opacity: 1, y: 0 });
    gsap.set(line2, { opacity: 0, height: 0, overflow: 'hidden', y: 8, marginTop: 0 });
    if (cursor1) cursor1.style.display = 'inline-block';
    if (cursor2) cursor2.style.display = 'none';

    titleEl.textContent = '';
    msgEl.textContent = '';

    // Type out Line 1
    let tIndex = 0;
    const tTimer = setInterval(() => {
        if (!isAboutViewActive()) {
            clearInterval(tTimer);
            return;
        }

        if (tIndex <= fullTitle.length) {
            const confirmed = fullTitle.substring(0, tIndex);
            const glitch = (tIndex < fullTitle.length) ? scrambleChars[Math.floor(Math.random() * scrambleChars.length)] : '';
            titleEl.textContent = confirmed + glitch;
            tIndex++;
        } else {
            clearInterval(tTimer);
            titleEl.textContent = fullTitle;
            if (cursor1) cursor1.style.display = 'none';

            // Hold Line 1 alone for 1.8 seconds
            backstageLoopTimer = setTimeout(() => {
                if (!isAboutViewActive()) return;

                // Step 2: Line 2 appears underneath, pushing Line 1 UPWARDS!
                if (cursor2) cursor2.style.display = 'inline-block';
                
                gsap.to(line2, {
                    height: 'auto',
                    marginTop: 6,
                    opacity: 1,
                    y: 0,
                    duration: 0.45,
                    ease: 'power2.out',
                    onComplete: () => {
                        // Type out Line 2 with scramble decoding
                        let mIndex = 0;
                        const mTimer = setInterval(() => {
                            if (!isAboutViewActive()) {
                                clearInterval(mTimer);
                                return;
                            }

                            if (mIndex <= fullMsg.length) {
                                const confirmed = fullMsg.substring(0, mIndex);
                                const glitch = (mIndex < fullMsg.length) ? scrambleChars[Math.floor(Math.random() * scrambleChars.length)] : '';
                                msgEl.textContent = confirmed + glitch;
                                mIndex++;
                            } else {
                                clearInterval(mTimer);
                                msgEl.textContent = fullMsg;

                                // Step 3: Hold both lines for 2.8 seconds
                                backstageLoopTimer = setTimeout(() => {
                                    if (!isAboutViewActive()) return;

                                    // Step 4: Both lines fade out smoothly
                                    gsap.to(container, {
                                        opacity: 0,
                                        duration: 0.65,
                                        ease: 'power2.in',
                                        onComplete: () => {
                                            // Step 5: Brief pause, then first line shows again creating the loop!
                                            backstageLoopTimer = setTimeout(() => {
                                                if (isAboutViewActive()) {
                                                    runBackstageLoop();
                                                }
                                            }, 700);
                                        }
                                    });
                                }, 2800);
                            }
                        }, 22);
                        backstageTypewriterTimers.push(mTimer);
                    }
                });
            }, 1800);
        }
    }, 20);
    backstageTypewriterTimers.push(tTimer);
}

// Alias for view transitions
const runHackerTypewriter = runBackstageLoop;

// -------------------------------------------------------
// -------------------------------------------------------
// Home Page Scroll Parallax & Inertial Momentum Glide
// -------------------------------------------------------
function initHomeScrollParallax() {
    const viewHero        = $('#view-hero');
    const problemSec      = $('#home-problem-section');
    const problemContent  = $('#problem-center-content');
    const alliancesBand   = $('#problem-alliances-band');
    const heroText        = $('#hero-text');
    const btnProblemConsultation = $('#btn-problem-consultation');
    const meshPatterns    = $$('.mesh-pattern');
    const bgDeepBase      = $('.bg-deep-base');
    const bgDynamicCanvas = $('#bg-dynamic-canvas');

    if (!viewHero) return;

    // quickSetter skips GSAP's per-call overhead; this runs every frame
    const setter = (targets, prop, unit) => (targets && (!Array.isArray(targets) || targets.length))
        ? gsap.quickSetter(targets, prop, unit) : () => {};
    const setHeroTextY   = setter(heroText, 'y', 'px');
    const setSculptureY  = setter(sharedSculpture, 'y', 'px');
    const setBackdropY   = setter([...meshPatterns, bgDeepBase, bgDynamicCanvas].filter(Boolean), 'y', 'px');
    const setGlowY       = setter(bgPortalGlow, 'y', 'px');
    const setGlowOpacity = setter(bgPortalGlow, 'opacity');
    const setProblemY    = setter(problemContent, 'y', 'px');

    // Synchronous Parallax Frame Renderer (updates text, logo, and background in sync)
    function renderParallax(scrollY) {
        const maxScroll = viewHero.scrollHeight - viewHero.clientHeight;
        const progress = maxScroll > 0 ? scrollY / maxScroll : 0;

        // 1. Hero Text moves noticeably FASTER (1.30x effective speed) to emphasize foreground parallax
        setHeroTextY(-scrollY * 0.30);

        // 2. 3D Logo stays STUCK to Section 1, moving in sync with the hero.
        // Position only: opacity/scale belong to the view transitions (forcing opacity here
        // made the sculpture reappear when momentum scroll kept running into the Innovation Tank).
        setSculptureY(-scrollY * 1.15);

        // 3. Dark pattern, deep base and ambient canvas move MUCH SLOWER (0.12x speed)
        setBackdropY(-scrollY * 0.12);

        // 4. Subtle ambient glow depth layer
        setGlowY(-scrollY * 0.08);
        setGlowOpacity(0.25 + progress * 0.22);

        // 5. Section 2 (Problem) text floats into view with enhanced foreground speed
        setProblemY((1 - progress) * 60);
    }

    // Smooth wheel scrolling
    let currentScroll = 0;
    let targetScroll = 0;
    let isLerping = false;
    let rafId = null;
    const lerpDamping = 0.18;      // share of the remaining distance covered each frame
    const speedScale  = 1;

    function updateLerp() {
        if (currentView !== 'hero') {
            isLerping = false;
            return;
        }

        const diff = targetScroll - currentScroll;
        if (Math.abs(diff) > 0.5) {
            currentScroll += diff * lerpDamping;
            viewHero.scrollTop = currentScroll;
            renderParallax(currentScroll);
            rafId = requestAnimationFrame(updateLerp);
        } else {
            currentScroll = targetScroll;
            viewHero.scrollTop = currentScroll;
            renderParallax(currentScroll);
            isLerping = false;
        }
    }

    function triggerLerp() {
        if (!isLerping) {
            isLerping = true;
            rafId = requestAnimationFrame(updateLerp);
        }
    }

    // Intercept mouse wheel on hero view to replace harsh notched jumps with silky momentum glide
    window.addEventListener('wheel', (e) => {
        if (currentView !== 'hero' || isPhone()) return;   // phones scroll the document natively
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return;
        if (e.target?.closest('.consultation-fullpage')) return;

        e.preventDefault();

        const maxScroll = viewHero.scrollHeight - viewHero.clientHeight;
        if (maxScroll <= 0) return;

        // Controlled, slightly slower input accumulation
        const delta = e.deltaY * speedScale;
        targetScroll = Math.max(0, Math.min(maxScroll, targetScroll + delta));

        triggerLerp();
    }, { passive: false });

    // Fallback sync for native drag, scrollbar or touch interactions
    viewHero.addEventListener('scroll', () => {
        if (currentView !== 'hero') return;
        if (!isLerping) {
            currentScroll = viewHero.scrollTop;
            targetScroll = viewHero.scrollTop;
            renderParallax(currentScroll);
        }
    }, { passive: true });

    // Smooth keyboard scrolling (Arrow keys, PageUp/Down, Space)
    window.addEventListener('keydown', (e) => {
        if (currentView !== 'hero' || isPhone()) return;
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

        const maxScroll = viewHero.scrollHeight - viewHero.clientHeight;
        if (maxScroll <= 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            targetScroll = Math.min(maxScroll, targetScroll + 75);
            triggerLerp();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            targetScroll = Math.max(0, targetScroll - 75);
            triggerLerp();
        } else if (e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) {
            e.preventDefault();
            targetScroll = Math.min(maxScroll, targetScroll + window.innerHeight * 0.75);
            triggerLerp();
        } else if (e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) {
            e.preventDefault();
            targetScroll = Math.max(0, targetScroll - window.innerHeight * 0.75);
            triggerLerp();
        }
    });



    // 4. Connect consultation button in Problem section to the modal
    if (btnProblemConsultation) {
        btnProblemConsultation.addEventListener('click', () => {
            if (window.openConsultationModal) {
                window.openConsultationModal('Custom Digital Solutions');
            }
        });
    }

    // 5. Connect footer Gmail button (mobile fallback to mailto:)
    const gmailFooterBtn = $('#footer-gmail-btn');
    if (gmailFooterBtn) {
        gmailFooterBtn.addEventListener('click', (e) => {
            if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
                e.preventDefault();
                window.location.href = 'mailto:acamad.technologies@gmail.com';
            }
        });
    }

    // Glide the hero back to the top (clicking the logo / current nav link while already on the hero)
    window.heroGlideToTop = () => {
        currentScroll = viewHero.scrollTop;
        targetScroll = 0;
        triggerLerp();
    };

    // Expose reset / jump helper for view transitions
    window.resetHeroSmoothScroll = () => {
        targetScroll = 0;
        currentScroll = 0;
        if (rafId) cancelAnimationFrame(rafId);
        isLerping = false;
        viewHero.scrollTop = 0;
        gsap.set(['#view-hero', '#hero-text', '.title-line', '.hero-description', '.btn-cta'], {
            filter: 'none',
            clearProps: 'filter',
        });
        if (alliancesBand) gsap.set(alliancesBand, { x: 0, y: 0 });
        renderParallax(0);
    };
}

// -------------------------------------------------------
// Our Journey photo carousel: continuous CSS drift through photos 1-10 (see .journey-carousel-track).
// Clone the first 3 photos onto the end so the loop wraps without a visible jump.
// -------------------------------------------------------
function initJourneyCarousel() {
    const track = $('#journey-carousel-track');
    if (!track) return;
    Array.from(track.children).slice(0, 3).forEach(card => {
        const clone = card.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        clone.querySelectorAll('img').forEach(img => { img.alt = ''; });
        track.appendChild(clone);
    });
}

// -------------------------------------------------------
// Init
// -------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    animateHeroEntrance();
    initNavigation();
    initMobileNav();
    initTankParticles();
    initMovementDropdown();
    initConsultationModal();
    initHomeScrollParallax();
    initBackgroundDynamic();
    initJourneyCarousel();
    initPhonePage();
    syncLogoVideo();
    updateSculptureHighlight(currentView);
    document.addEventListener('click', syncLogoVideo, { once: true });
    window.addEventListener('resize', updateAllConnectorLines);
    // Sculpture resizes (CSS transition) when entering Hero/About; redraw lines once it settles
    $('#hero-emblem-wrapper')?.addEventListener('transitionend', (e) => {
        if (e.propertyName === 'width') updateAllConnectorLines();
    });
    setTimeout(updateAllConnectorLines, 100);
    if (currentView === 'about' || $('#view-about')?.classList.contains('active')) {
        runBackstageLoop();
    }

    btnCTA.addEventListener('click', () => navigateToView('tank'));
    btnBack.addEventListener('click', () => navigateToView('hero'));
    logoLink.addEventListener('click', (e) => {
        e.preventDefault();
        navigateToView('hero');
    });

    // Layer toggles
    $$('.layer-toggle').forEach(el => {
        el.addEventListener('click', (e) => {
            e.stopPropagation();
            if (isAnimating) return;
            const layer = el.closest('.tank-layer');
            const target = layer.dataset.layer;
            if (activeLayer === target) {
                collapseLayer();
            } else if (activeLayer) {
                swapLayer(target);
            } else {
                expandLayer(target);
            }
        });
    });

    // Sublayer clicks
    $$('.sublayer-item').forEach(item => {
        item.addEventListener('click', e => {
            e.preventDefault();
            switchPreview(item);
        });
    });

    // Clickable sculpture anatomical parts (Head -> About Us, Body -> Our Journey, Tail -> Our Movement)
    $$('.sculpture-box').forEach(box => {
        const handleActivate = () => {
            const targetView = box.dataset.view;
            if (targetView && typeof navigateToView === 'function') {
                navigateToView(targetView);
            }
        };

        box.addEventListener('click', (e) => {
            e.stopPropagation();
            handleActivate();
        });

        box.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleActivate();
            }
        });
    });
});

// -------------------------------------------------------
// -------------------------------------------------------
// Navigation Controller
// -------------------------------------------------------
function initNavigation() {
    $$('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetView = link.dataset.view;
            if (targetView) {
                navigateToView(targetView);
            }
        });
    });

    window.addEventListener('hashchange', () => {
        const hash = window.location.hash.replace('#', '').toLowerCase();
        if (!hash || hash === 'hero' || hash === 'home') {
            navigateToView('hero');
        } else if (['about', 'journey', 'movement', 'tank'].includes(hash)) {
            navigateToView(hash);
        }
    });

    // Check initial hash on load
    const initialHash = window.location.hash.replace('#', '').toLowerCase();
    if (initialHash && ['about', 'journey', 'movement', 'tank'].includes(initialHash)) {
        setTimeout(() => navigateToView(initialHash, true), 80);
    } else {
        if (window.location.hash) {
            try {
                history.replaceState(null, '', window.location.pathname + window.location.search);
            } catch (e) {}
        }
    }
}

function navigateToView(targetView, isImmediate = false) {
    // Update active nav-link highlighting immediately
    $$('.nav-link').forEach(link => {
        if (link.dataset.view === targetView) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });

    // Synchronize browser URL hash cleanly so address bar is never stuck on #tank
    if (targetView === 'hero') {
        if (window.location.hash) {
            try {
                history.replaceState(null, '', window.location.pathname + window.location.search);
            } catch (e) {
                window.location.hash = '';
            }
        }
    } else {
        if (window.location.hash !== '#' + targetView) {
            try {
                history.replaceState(null, '', '#' + targetView);
            } catch (e) {
                window.location.hash = targetView;
            }
        }
    }

    // Toggle BOOK A CONSULTATION green fill on inner pages
    const btnConsultation = $('#btn-consultation');
    if (btnConsultation) {
        const innerPages = ['about', 'journey', 'movement', 'tank'];
        if (innerPages.includes(targetView)) {
            btnConsultation.classList.add('btn-consultation--active');
        } else {
            btnConsultation.classList.remove('btn-consultation--active');
        }
    }

    if (window.isConsultationOpen && window.closeConsultationModal) {
        window.closeConsultationModal(() => {
            navigateToView(targetView, isImmediate);
        }, targetView);
        return;
    }
    // Phones: one scrolling page, so "going to a view" means scrolling to its section
    if (isPhone()) {
        phoneScrollTo(targetView, isImmediate);
        return;
    }
    if (isAnimating && !isImmediate) {
        if (currentView === 'tank' && targetView !== 'tank') {
            gsap.killTweensOf(['.tank-title', '.tank-layer', '.tank-roof-frame', '#tank-focal-pattern', viewTank, bgParallax, bgPortalGlow, meshLeft, meshRight, sharedSculpture, btnBack]);
            isAnimating = false;
        } else {
            return;
        }
    }
    if (currentView === targetView && !isImmediate) {
        if (targetView === 'hero' && window.heroGlideToTop) {
            window.heroGlideToTop();
        }
        return;
    }

    if (targetView === 'hero') {
        gsap.set(['#home-problem-section', '#problem-center-content'], {
            opacity: 1,
            scale: 1,
            clearProps: 'opacity,scale'
        });
    }

    if (isImmediate) {
        // Immediate switch without transition delays
        $$('.view').forEach(v => {
            v.classList.remove('active');
            gsap.set(v, { visibility: 'hidden', opacity: 0 });
        });
        const toEl = $(`#view-${targetView}`);
        if (toEl) {
            toEl.classList.add('active');
            gsap.set(toEl, { visibility: 'visible', opacity: 1, y: 0, filter: 'none', clearProps: 'filter' });
        }
        document.body.classList.toggle('tank-open', targetView === 'tank');
        if (targetView === 'tank') {
            gsap.set(meshLeft, { xPercent: -105 });
            gsap.set(meshRight, { xPercent: 105 });
            gsap.set(sharedSculpture, { opacity: 0 });
            gsap.set(bgParallax, { scale: 1.38 });
            gsap.set('#tank-focal-pattern', { opacity: 1 });
            gsap.set('.tank-title, .tank-layer, .tank-roof-frame', { opacity: 1, y: 0, scale: 1 });
            gsap.set(btnBack, { visibility: 'visible', opacity: 1 });
        } else {
            gsap.set(meshLeft, { xPercent: 0 });
            gsap.set(meshRight, { xPercent: 0 });
            gsap.set(sharedSculpture, { opacity: 1, scale: 1, filter: 'none', clearProps: 'filter' });
            gsap.set(bgParallax, { scale: 1 });
            if (targetView === 'about') {
                runHackerTypewriter();
            }
        }
        updateSculptureHighlight(targetView);
        if (targetView === 'about') setTimeout(updateAboutConnectorLines, 50);
        if (targetView === 'journey') setTimeout(updateJourneyConnectorLines, 50);
        if (targetView === 'movement') setTimeout(updateMovementConnectorLines, 50);
        currentView = targetView;
        syncLogoVideo();
        return;
    }

    // Switching to Innovation Tank
    if (targetView === 'tank') {
        transitionToTank();
        return;
    }

    // Leaving Innovation Tank
    if (currentView === 'tank') {
        leaveTankTo(targetView);
        return;
    }

    // Direct transition between non-tank views (hero, about, journey, movement)
    switchBetweenStandardViews(currentView, targetView);
}

// -------------------------------------------------------
// Hero entrance animation
// -------------------------------------------------------
function animateHeroEntrance() {
    const video = $('#hero-logo-video');
    if (video) video.play().catch(() => {});

    gsap.set(['.title-line', '.hero-description', '.btn-cta'], { opacity: 0, y: 30 });
    gsap.set(sharedSculpture, { opacity: 0, scale: 0.92, x: 20 });
    gsap.set(bgParallax, { scale: 1 });

    const tl = gsap.timeline({ delay: 0.08, defaults: { ease: 'power3.out' } });

    tl.to('.title-line', {
        opacity: 1, y: 0, duration: 0.6,
        stagger: 0.1,
    })
    .to('.hero-description', { opacity: 1, y: 0, duration: 0.5 }, '-=0.3')
    .to('.btn-cta', { opacity: 1, y: 0, duration: 0.5 }, '-=0.3')
    .to(sharedSculpture, {
        opacity: 1, scale: 1, x: 0, duration: 0.9,
        ease: 'power3.out',
    }, 0.15);
}

// -------------------------------------------------------
// Mobile nav
// -------------------------------------------------------
function initMobileNav() {
    const toggle = $('#mobile-menu-toggle');
    const links  = $('#nav-links');
    if (toggle) {
        toggle.addEventListener('click', () => links.classList.toggle('open'));
    }
    $$('.nav-link').forEach(l =>
        l.addEventListener('click', () => links.classList.remove('open'))
    );
}

// -------------------------------------------------------
// SWITCH BETWEEN STANDARD VIEWS (Hero, About, Journey, Movement)
// -------------------------------------------------------
function switchBetweenStandardViews(fromView, toView) {
    isAnimating = true;
    currentView = toView;
    const fromEl = $(`#view-${fromView}`);
    const toEl   = $(`#view-${toView}`);

    updateSculptureHighlight(toView);

    const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        onComplete: () => {
            if (fromEl) {
                fromEl.classList.remove('active');
                gsap.set(fromEl, { visibility: 'hidden', opacity: 0 });
            }
            if (toEl) {
                toEl.classList.add('active');
            }
            $$('.view').forEach(v => {
                if (v.id !== `view-${toView}`) {
                    v.classList.remove('active');
                    gsap.set(v, { visibility: 'hidden', opacity: 0 });
                }
            });
            syncLogoVideo();
            currentView = toView;
            if (toView === 'about') updateAboutConnectorLines();
            if (toView === 'journey') updateJourneyConnectorLines();
            if (toView === 'movement') updateMovementConnectorLines();
            isAnimating = false;
        }
    });

    // Ensure shared sculpture stays fully crisp and visible at resting position
    tl.to(sharedSculpture, {
        opacity: 1,
        y: 0,
        filter: 'none',
        duration: 0.4,
        ease: 'power2.out',
    }, 0.1);

    if (fromView === 'about') {
        stopBackstageLoop();
    }

    if (fromView === 'hero') {
        const heroText = $('#hero-text');
        if (heroText) {
            tl.to(heroText, { y: 0, duration: 0.4, ease: 'power2.out' }, 0);
        }
        const problemContent = $('#problem-center-content');
        if (problemContent) {
            tl.to(problemContent, { y: 0, duration: 0.4, ease: 'power2.out' }, 0);
        }
        const meshPatterns = $$('.mesh-pattern');
        if (meshPatterns.length) {
            tl.to(meshPatterns, { y: 0, duration: 0.4, ease: 'power2.out' }, 0);
        }
        const bgDeepBase = $('.bg-deep-base');
        if (bgDeepBase) {
            tl.to(bgDeepBase, { y: 0, duration: 0.4, ease: 'power2.out' }, 0);
        }
    }

    // 1. Fade out current view elements
    if (fromEl) {
        tl.to(fromEl, {
            opacity: 0,
            y: -15,
            duration: 0.32,
            ease: 'power2.in',
            clearProps: 'filter',
        }, 0);
    }

    // 2. Fade in target view container
    if (toEl) {
        tl.set(toEl, { visibility: 'visible', opacity: 0, y: 15, zIndex: 10, filter: 'none', clearProps: 'filter' }, 0.22)
          .to(toEl, {
              opacity: 1,
              y: 0,
              filter: 'none',
              clearProps: 'filter',
              duration: 0.45,
              ease: 'power2.out',
          }, 0.24);

        // Targeted entrance animations
        if (toView === 'about') {
            tl.call(updateAboutConnectorLines, null, 0.24)
              .call(runHackerTypewriter, null, 0.3)
              .fromTo('#view-about .card-dual', 
                { opacity: 0, x: -35 }, 
                { opacity: 1, x: 0, duration: 0.55, ease: 'power3.out' }, 0.28)
              .fromTo('#view-about .about-lines-svg', 
                { opacity: 0 }, 
                { opacity: 1, duration: 0.6, ease: 'power2.out' }, 0.32)
              .fromTo('#view-about .about-frame-bottom', 
                { opacity: 0, scale: 0.95 }, 
                { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.2)' }, 0.36)
              .fromTo('#view-about .step-badge', 
                { opacity: 0, y: 15 }, 
                { opacity: 1, y: 0, duration: 0.4, stagger: 0.08, ease: 'power2.out', onComplete: updateAboutConnectorLines }, 0.4);
        } else if (toView === 'journey') {
            tl.call(updateJourneyConnectorLines, null, 0.24)
              .fromTo('#view-journey .journey-lines-svg', 
                { opacity: 0 }, 
                { opacity: 1, duration: 0.6, ease: 'power2.out' }, 0.32)
              .fromTo('#view-journey .gallery-photo-card', 
                { opacity: 0, y: -20, scale: 0.95 }, 
                { opacity: 1, y: 0, scale: 1, duration: 0.5, stagger: 0.04, ease: 'power3.out' }, 0.28)
              .fromTo('#view-journey .card-seamless-story', 
                { opacity: 0, x: -35 }, 
                { opacity: 1, x: 0, duration: 0.55, ease: 'power3.out', onComplete: updateJourneyConnectorLines }, 0.35);
        } else if (toView === 'movement') {
            tl.call(updateMovementConnectorLines, null, 0.24)
              .fromTo('#view-movement .movement-lines-svg', 
                { opacity: 0 }, 
                { opacity: 1, duration: 0.6, ease: 'power2.out' }, 0.32)
              .fromTo('#view-movement .card-seamless-services', 
                { opacity: 0, x: -35 }, 
                { opacity: 1, x: 0, duration: 0.55, ease: 'power3.out', onComplete: updateMovementConnectorLines }, 0.28);
        } else if (toView === 'hero') {
            gsap.set(['#home-problem-section', '#problem-center-content'], {
                opacity: 1,
                scale: 1,
                clearProps: 'opacity,scale'
            });
            gsap.set(['#view-hero', '#hero-text', '.title-line', '.hero-description', '.btn-cta'], {
                filter: 'none',
                clearProps: 'filter'
            });
            if (window.resetHeroSmoothScroll) {
                window.resetHeroSmoothScroll();
            } else {
                const heroScrollEl = $('#view-hero');
                if (heroScrollEl) {
                    heroScrollEl.scrollTo({ top: 0, behavior: 'instant' });
                }
            }
            if (sharedSculpture) {
                gsap.set(sharedSculpture, { y: 0, opacity: 1, scale: 1, filter: 'none', clearProps: 'filter' });
            }
            if (bgParallax) {
                gsap.set(bgParallax, { y: 0, scale: 1 });
            }
            if (bgPortalGlow) {
                gsap.set(bgPortalGlow, { y: 0, opacity: 0.25 });
            }
            const meshPatterns = $$('.mesh-pattern');
            if (meshPatterns.length) {
                gsap.set(meshPatterns, { y: 0 });
            }
            const bgDeepBase = $('.bg-deep-base');
            if (bgDeepBase) {
                gsap.set(bgDeepBase, { y: 0 });
            }
            const bgDynamicCanvas = $('#bg-dynamic-canvas');
            if (bgDynamicCanvas) {
                gsap.set(bgDynamicCanvas, { y: 0, opacity: 1 });
            }
            const heroText = $('#hero-text');
            if (heroText) {
                gsap.set(heroText, { y: 0, filter: 'none', clearProps: 'filter' });
            }
            const problemContent = $('#problem-center-content');
            if (problemContent) {
                gsap.set(problemContent, { y: 0, filter: 'none', clearProps: 'filter' });
            }
            tl.fromTo('#view-hero .title-line', 
                { opacity: 0, y: 30, filter: 'none', clearProps: 'filter' }, 
                { opacity: 1, y: 0, filter: 'none', clearProps: 'filter', duration: 0.55, stagger: 0.08, ease: 'power3.out' }, 0.28)
              .fromTo('#view-hero .hero-description', 
                { opacity: 0, y: 20, filter: 'none', clearProps: 'filter' }, 
                { opacity: 1, y: 0, filter: 'none', clearProps: 'filter', duration: 0.45, ease: 'power3.out' }, 0.38)
              .fromTo('#view-hero .btn-cta', 
                { opacity: 0, y: 20, filter: 'none', clearProps: 'filter' }, 
                { opacity: 1, y: 0, filter: 'none', clearProps: 'filter', duration: 0.45, ease: 'power3.out' }, 0.42);
        }
    }
}

// Speed multiplier for the tank enter/leave timelines
const TANK_TRANSITION_SPEED = 1.5;

// -------------------------------------------------------
// VIEW TRANSITION: Current View → Tank (4-Step Parting Mesh Portal)
// -------------------------------------------------------
function transitionToTank() {
    if (isAnimating || currentView === 'tank') return;
    isAnimating = true;
    updateSculptureHighlight('tank');

    const activeViewEl = $(`#view-${currentView}`);

    const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        onComplete: () => {
            isAnimating = false;
            if (activeViewEl) {
                activeViewEl.classList.remove('active');
                gsap.set(activeViewEl, { visibility: 'hidden' });
            }
            viewTank.classList.add('active');
            document.body.classList.add('tank-open');   // CSS hard-hides the sculpture while in the tank
            currentView = 'tank';
            syncLogoVideo();   // sculpture is hidden in the tank
        },
    });

    // ===================================================
    // STEP 1: Element fade with slow zoom in (0.0s – 0.9s)
    // ===================================================
    if (activeViewEl) {
        tl.to(activeViewEl, {
            opacity: 0,
            y: -25,
            scale: 1.04,
            duration: 0.7,
            ease: 'power2.inOut',
            clearProps: 'filter',
        }, 0);
    }

    tl.to(sharedSculpture, {
        opacity: 0,
        scale: 1.12,
        x: 40,
        duration: 0.75,
        ease: 'power2.inOut',
        clearProps: 'filter',
    }, 0.05)
    .to(bgParallax, {
        scale: 1.1,
        duration: 0.9,
        ease: 'sine.inOut',
    }, 0)

    // ===================================================
    // STEP 2: Mesh Part (0.9s – 2.0s)
    // ===================================================
    .to('.mesh-edge', {
        opacity: 1,
        duration: 0.3,
    }, 0.85)
    .to(meshLeft, {
        xPercent: -105,
        rotationY: -10,
        duration: 1.25,
        ease: 'power3.inOut',
    }, 0.95)
    .to(meshRight, {
        xPercent: 105,
        rotationY: 10,
        duration: 1.25,
        ease: 'power3.inOut',
    }, 0.95)
    .to('#bg-dynamic-canvas', {
        opacity: 0,
        duration: 0.8,
    }, 0.85)
    .to('.mesh-edge', {
        opacity: 0.2,
        duration: 0.6,
    }, 1.45)

    // ===================================================
    // STEP 3: Enter the Innovation Part (1.2s – 2.3s)
    // ===================================================
    .to(bgParallax, {
        scale: 1.38,
        duration: 1.15,
        ease: 'power2.inOut',
    }, 1.15)
    .to(bgPortalGlow, {
        scale: 1.4,
        opacity: 0.45,
        duration: 1.15,
        ease: 'power2.inOut',
    }, 1.15)

    // ===================================================
    // STEP 4: Elements fade in (2.0s – 2.9s)
    // ===================================================
    .set(viewTank, { visibility: 'visible', opacity: 1, zIndex: 15 }, 1.8)
    .set(['.tank-title', '.tank-layer', '.tank-roof-frame'], { opacity: 0, y: 35, scale: 0.92, filter: 'blur(5px)' }, 1.8)
    // No blur on the full-screen pattern, too expensive to animate
    .set('#tank-focal-pattern', { opacity: 0, y: 35, scale: 0.92 }, 1.8)
    .set(btnBack, { visibility: 'visible', opacity: 0, y: 20 }, 1.8)

    // Focal pattern emerges behind the tank, guiding focus to center
    .to('#tank-focal-pattern', {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.9,
        ease: 'power3.out',
    }, 1.95)

    // Title glides forward from depth into focus
    .to('.tank-title', {
        opacity: 1,
        y: 0,
        scale: 1,
        filter: 'blur(0px)',
        duration: 0.8,
        ease: 'power3.out',
    }, 2.0)

    // Innovation roof and layers glide forward into crisp focus (zoom-in portal entrance)
    .to('.tank-roof-frame, .tank-layer', {
        opacity: 1,
        y: 0,
        scale: 1,
        filter: 'blur(0px)',
        duration: 0.8,
        stagger: 0.12,
        ease: 'power3.out',
    }, 2.1)

    // Back button settles in
    .to(btnBack, {
        opacity: 1,
        y: 0,
        duration: 0.55,
    }, 2.45);

    tl.timeScale(TANK_TRANSITION_SPEED);
}

// -------------------------------------------------------
// VIEW TRANSITION: Tank → Target View (Reverse: Reseal Mesh)
// -------------------------------------------------------
function leaveTankTo(targetView = 'hero') {
    if (isAnimating) {
        gsap.killTweensOf(['.tank-title', '.tank-layer', '.tank-roof-frame', '#tank-focal-pattern', viewTank, bgParallax, bgPortalGlow, meshLeft, meshRight, sharedSculpture, btnBack]);
        isAnimating = false;
    }
    isAnimating = true;
    document.body.classList.remove('tank-open');   // let the sculpture fade back in
    $('#hero-logo-video')?.play().catch(() => {});   // resume before it fades in, not after

    // If a layer is open, collapse first, then transition
    if (activeLayer) {
        collapseLayer(() => doLeaveTankTo(targetView));
    } else {
        doLeaveTankTo(targetView);
    }
}

function doLeaveTankTo(targetView) {
    const toEl = $(`#view-${targetView}`);

    const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        onComplete: () => {
            viewTank.classList.remove('active');
            gsap.set(viewTank, { visibility: 'hidden', zIndex: 5 });
            gsap.set(btnBack, { visibility: 'hidden', opacity: 0 });
            gsap.set('.mesh-edge', { opacity: 0 });
            if (toEl) {
                toEl.classList.add('active');
            }
            updateSculptureHighlight(targetView);
            if (targetView === 'hero') {
                gsap.set(['#home-problem-section', '#problem-center-content'], {
                    opacity: 1,
                    scale: 1,
                    clearProps: 'opacity,scale'
                });
                const heroScrollEl = $('#view-hero');
                if (heroScrollEl) {
                    heroScrollEl.scrollTo({ top: 0, behavior: 'instant' });
                }
            }
            if (targetView === 'about') setTimeout(updateAboutConnectorLines, 50);
            isAnimating = false;
            currentView = targetView;
            syncLogoVideo();
        },
    });

    // 1. Innovation Tank elements pull back into depth
    tl.to(btnBack, {
        opacity: 0, y: 15, duration: 0.25,
    }, 0)
    .to(['.tank-title', '.tank-layer', '.tank-roof-frame'], {
        opacity: 0,
        y: 25,
        scale: 0.92,
        filter: 'blur(4px)',
        duration: 0.45,
        stagger: 0.04,
    }, 0)
    .to('#tank-focal-pattern', {
        opacity: 0,
        y: 25,
        scale: 0.92,
        duration: 0.45,
    }, 0.12)
    .to(viewTank, {
        opacity: 0,
        duration: 0.35,
    }, 0.3)

    // 2. Camera pulls back out
    .to(bgParallax, {
        scale: 1,
        duration: 1.15,
        ease: 'power2.inOut',
    }, 0.3)
    .to(bgPortalGlow, {
        scale: 1,
        opacity: 0.25,
        duration: 1.15,
        ease: 'power2.inOut',
    }, 0.3)

    // 3. Mesh panels glide back and seal in the center
    .to('.mesh-edge', {
        opacity: 0.8,
        duration: 0.3,
    }, 0.4)
    .to([meshLeft, meshRight], {
        xPercent: 0,
        rotationY: 0,
        duration: 1.1,
        ease: 'power3.inOut',
    }, 0.35)
    .to('.mesh-edge', {
        opacity: 0,
        duration: 0.4,
    }, 1.25)
    .to('#bg-dynamic-canvas', {
        opacity: 1,
        duration: 0.8,
    }, 0.8)

    // 4. Shared logo video sculpture returns
    tl.to(sharedSculpture, {
        opacity: 1,
        scale: 1,
        x: 0,
        filter: 'none',
        duration: 0.8,
        ease: 'power3.out',
    }, 0.8);

    // 5. Target view emerges
    if (toEl) {
        tl.set(toEl, { visibility: 'visible', opacity: 0, y: 20, zIndex: 10, filter: 'none', clearProps: 'filter' }, 0.85)
          .to(toEl, {
              opacity: 1,
              y: 0,
              filter: 'none',
              clearProps: 'filter',
              duration: 0.7,
              ease: 'power3.out',
          }, 0.9);
        if (targetView === 'about') {
            tl.call(runBackstageLoop, null, 0.9);
        }
    }

    tl.timeScale(TANK_TRANSITION_SPEED);
}

// -------------------------------------------------------
// OUR MOVEMENT: Services Interactive Dropdown (Informational)
// -------------------------------------------------------
function initMovementDropdown() {
    const trigger = $('#dropdown-trigger');
    const menu    = $('#dropdown-menu-list');
    if (!trigger || !menu) return;

    trigger.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const isOpen = menu.classList.toggle('open');
        trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        menu.style.display = isOpen ? 'flex' : 'none';
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('#services-dropdown')) {
            menu.classList.remove('open');
            menu.style.display = 'none';
            trigger.setAttribute('aria-expanded', 'false');
        }
    });
}

// -------------------------------------------------------
// CONSULTATION MODAL CONTROLLER (Full-Page Inquiry Form)
// -------------------------------------------------------
// Google Apps Script web-app URL that appends each inquiry to the "Inquiries" Google Sheet.
// Paste the URL you get when deploying google-apps-script/inquiries.gs (see google-apps-script/README.md).
const INQUIRY_ENDPOINT = 'https://script.google.com/macros/s/AKfycbxbs2r5LUvbvTiapliO8udk3yNJxKJWXZckmLZ6dh5nssxiAHckIjhBFjp06cUhnwNKgA/exec';

function initConsultationModal() {
    const modal         = $('#consultation-modal');
    const openBtn       = $('#btn-consultation');
    const closeBtn      = $('#modal-close');
    const backdrop      = $('#modal-backdrop');
    const form          = $('#consultation-form');
    const status        = $('#form-status');

    if (!modal) return;

    // Custom Dropdowns matching website dark olive theme
    const customSelects = modal.querySelectorAll('.custom-select');
    customSelects.forEach(dropdown => {
        const trigger = dropdown.querySelector('.custom-select-trigger');
        const valueDisplay = dropdown.querySelector('.custom-select-value');
        const hiddenInput = dropdown.querySelector('input[type="hidden"]');
        const optionItems = dropdown.querySelectorAll('.custom-select-option');
        const parentRow = dropdown.closest('.inquiry-row');

        if (!trigger) return;

        trigger.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();

            const isOpen = dropdown.classList.contains('open');
            // Close all other dropdowns
            customSelects.forEach(d => {
                if (d !== dropdown) {
                    d.classList.remove('open');
                    d.querySelector('.custom-select-trigger')?.setAttribute('aria-expanded', 'false');
                    d.closest('.inquiry-row')?.classList.remove('has-open-select');
                }
            });

            if (isOpen) {
                dropdown.classList.remove('open');
                trigger.setAttribute('aria-expanded', 'false');
                if (parentRow) parentRow.classList.remove('has-open-select');
            } else {
                dropdown.classList.add('open');
                trigger.setAttribute('aria-expanded', 'true');
                if (parentRow) parentRow.classList.add('has-open-select');
            }
        });

        optionItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const val = item.getAttribute('data-value');
                if (valueDisplay) valueDisplay.textContent = val;
                if (hiddenInput) hiddenInput.value = val;
                dropdown.classList.remove('is-placeholder');
                parentRow?.classList.remove('is-invalid');

                optionItems.forEach(opt => opt.classList.remove('selected'));
                item.classList.add('selected');

                dropdown.classList.remove('open');
                trigger.setAttribute('aria-expanded', 'false');
                if (parentRow) parentRow.classList.remove('has-open-select');
            });
        });
    });

    // Close any open custom dropdown when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.custom-select')) {
            customSelects.forEach(d => {
                d.classList.remove('open');
                d.querySelector('.custom-select-trigger')?.setAttribute('aria-expanded', 'false');
                d.closest('.inquiry-row')?.classList.remove('has-open-select');
            });
        }
    });

    const closeAllDropdowns = () => {
        customSelects.forEach(d => {
            d.classList.remove('open');
            d.querySelector('.custom-select-trigger')?.setAttribute('aria-expanded', 'false');
            d.closest('.inquiry-row')?.classList.remove('has-open-select');
        });
    };

    window.openConsultationModal = (service) => {
        if (window.isConsultationOpen) {
            window.closeConsultationModal();
            return;
        }
        window.isConsultationOpen = true;
        $('#inquiry-bg-video')?.play().catch(() => {});

        // Elements on screen to fade out so ONLY the ambient background is visible
        const pageElements = [
            '#view-hero', '#view-about', '#view-journey', '#view-movement', '#view-tank',
            '#shared-sculpture', '#phone-page'
        ];

        // Ensure child elements inside hero remain fully opaque
        gsap.set(['#home-problem-section', '#problem-center-content'], {
            opacity: 1,
            scale: 1,
            clearProps: 'opacity,scale'
        });

        // Phase 1: Fade out page contents
        gsap.to(pageElements, {
            opacity: 0,
            scale: 0.98,
            duration: 0.32,
            ease: 'power2.inOut',
            onComplete: () => {
                // Phase 2: Fade to white / negative TV wash & show inquiry form
                modal.classList.add('open');
                modal.setAttribute('aria-hidden', 'false');
                document.body.style.overflow = 'hidden';
                document.body.classList.add('inquiry-form-active');
                syncLogoVideo();   // page is covered: pause the sculpture

                // Animate backdrop white wash
                gsap.fromTo(backdrop, 
                    { opacity: 0 }, 
                    { opacity: 1, duration: 0.45, ease: 'power2.out' }
                );

                // Phase 3: Animate form container smoothly in
                gsap.fromTo('.consultation-fullpage-inner',
                    { opacity: 0, y: 24 },
                    { opacity: 1, y: 0, duration: 0.45, delay: 0.12, ease: 'power2.out' }
                );
            }
        });

        // If a specific service was passed, select it in Operations To Improve
        if (service) {
            const opsSelect = $('#custom-select-topic');
            if (opsSelect) {
                const targetOpt = Array.from(opsSelect.querySelectorAll('.custom-select-option'))
                    .find(opt => opt.getAttribute('data-value').toLowerCase().includes(service.toLowerCase()));
                if (targetOpt) {
                    targetOpt.click();
                }
            }
        }
    };

    window.closeConsultationModal = (callback, targetView) => {
        if (!window.isConsultationOpen) {
            if (typeof callback === 'function') callback();
            return;
        }
        window.isConsultationOpen = false;
        syncLogoVideo();   // resume the sculpture while the page fades back in

        // Phones never switch views, they scroll (see phoneScrollTo)
        const isNavigatingToOtherView = targetView && targetView !== currentView && !isPhone();
        const prevViewEl = $(`#view-${currentView}`);

        // If navigating to a different view, immediately deactivate and hide the previous view to prevent overlap
        if (isNavigatingToOtherView && prevViewEl) {
            prevViewEl.classList.remove('active');
            gsap.killTweensOf(prevViewEl);
            gsap.killTweensOf(prevViewEl.querySelectorAll('*'));
            gsap.set(prevViewEl, { visibility: 'hidden', opacity: 0 });
            if (currentView === 'hero' && typeof window.resetHeroSmoothScroll === 'function') {
                window.resetHeroSmoothScroll();
            }
        }

        // Fade out inquiry form and backdrop
        gsap.to('.consultation-fullpage-inner', {
            opacity: 0,
            y: -16,
            duration: 0.22,
            ease: 'power2.in'
        });

        gsap.to(backdrop, {
            opacity: 0,
            duration: 0.28,
            delay: 0.04,
            ease: 'power2.inOut',
            onComplete: () => {
                gsap.to('#phone-page', { opacity: 1, scale: 1, duration: 0.35, ease: 'power2.out', clearProps: 'opacity,scale,transform' });
                modal.classList.remove('open');
                modal.setAttribute('aria-hidden', 'true');
                $('#inquiry-bg-video')?.pause();
                document.body.classList.remove('inquiry-form-active');
                document.body.style.overflow = '';
                closeAllDropdowns();
                if (status) status.textContent = '';
                isAnimating = false;

                if (isNavigatingToOtherView) {
                    // Moving to a new page: NEVER restore the previous view.
                    // The sculpture comes back for every page except the Innovation Tank, which has none.
                    if (targetView !== 'tank') {
                        gsap.to('#shared-sculpture', {
                            opacity: 1,
                            scale: 1,
                            duration: 0.35,
                            ease: 'power2.out',
                            clearProps: 'filter,opacity,scale'
                        });
                    }

                    if (typeof callback === 'function') callback();
                } else {
                    // Staying on the current view (e.g. clicking Close button, backdrop, Escape, or current nav link)
                    gsap.set(['#home-problem-section', '#problem-center-content'], {
                        opacity: 1,
                        scale: 1,
                        clearProps: 'opacity,scale'
                    });

                    const activeViewId = currentView || 'hero';
                    const activeViewEl = $(`#view-${activeViewId}`);
                    const elementsToRestore = activeViewId === 'tank'
                        ? [activeViewEl]
                        : [activeViewEl, '#shared-sculpture'];

                    gsap.to(elementsToRestore, {
                        opacity: 1,
                        scale: 1,
                        duration: 0.38,
                        ease: 'power2.out',
                        clearProps: 'filter,opacity,scale'
                    });

                    if (typeof callback === 'function') callback();
                }
            }
        });
    };

    const closeModal = () => window.closeConsultationModal();

    if (openBtn) openBtn.addEventListener('click', (e) => {
        e.preventDefault();
        if (window.isConsultationOpen) {
            window.closeConsultationModal();
        } else {
            window.openConsultationModal();
        }
    });
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (backdrop) backdrop.addEventListener('click', closeModal);

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && window.isConsultationOpen) {
            closeModal();
        }
    });

    if (form) {
        // Clear a row's error mark as soon as it is filled in
        form.addEventListener('input', (e) => e.target.closest('.inquiry-row')?.classList.remove('is-invalid'));

        form.addEventListener('submit', (e) => {
            e.preventDefault();

            // Validate required fields (native inputs + the custom "What would you like to discuss?" select)
            const invalid = [...form.querySelectorAll('.inquiry-input[required]')].filter(el => !el.checkValidity());
            const topic = $('#form-topic');
            if (topic && !topic.value) invalid.push(topic);
            form.querySelectorAll('.inquiry-row.is-invalid').forEach(r => r.classList.remove('is-invalid'));
            if (invalid.length) {
                invalid.forEach(el => el.closest('.inquiry-row')?.classList.add('is-invalid'));
                const first = invalid[0].closest('.inquiry-row');
                first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                if (invalid[0].type !== 'hidden') invalid[0].focus({ preventScroll: true });
                status.textContent = 'Please complete the highlighted fields.';
                status.style.color = '#a33a22';
                status.style.fontWeight = '600';
                return;
            }

            // Not connected yet: say so instead of pretending the inquiry was received
            if (!INQUIRY_ENDPOINT) {
                console.warn('Inquiry form: INQUIRY_ENDPOINT is empty in script.js — see google-apps-script/README.md');
                status.textContent = 'Sorry, the inquiry form is not connected yet. Please email us at acamad.technologies@gmail.com.';
                status.style.color = '#a33a22';
                status.style.fontWeight = '600';
                return;
            }

            const submitBtn = $('#btn-submit-consultation');
            const payload = new URLSearchParams(new FormData(form));   // every field's `name` becomes a column
            payload.set('page', location.href);
            submitBtn.disabled = true;
            submitBtn.textContent = 'SENDING…';
            status.textContent = '';

            // Simple (form-encoded) request so the browser needs no CORS preflight; Apps Script's reply is
            // opaque under no-cors, so a resolved fetch counts as delivered and a network error as failed.
            fetch(INQUIRY_ENDPOINT, { method: 'POST', mode: 'no-cors', body: payload })
                .then(onSent)
                .catch(() => {
                    status.textContent = 'Something went wrong sending your inquiry. Please try again, or email us at acamad.technologies@gmail.com.';
                    status.style.color = '#a33a22';
                    status.style.fontWeight = '600';
                })
                .finally(() => {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'SUBMIT INQUIRY';
                });
        });

        function onSent() {
            const name = $('#form-name')?.value || 'Client';
            status.textContent = `Thank you, ${name}. Your inquiry has been received. Our team will contact you shortly.`;
            status.style.color = '#202c13';
            status.style.fontWeight = '600';
            setTimeout(() => {
                closeModal();
                form.reset();
                // Custom selects are not native: restore their default (selected) option or placeholder
                customSelects.forEach(d => {
                    const hidden = d.querySelector('input[type="hidden"]');
                    const def = d.querySelector('.custom-select-option[data-default]');
                    d.querySelectorAll('.custom-select-option').forEach(o => o.classList.toggle('selected', o === def));
                    if (hidden) hidden.value = def ? def.dataset.value : '';
                    d.querySelector('.custom-select-value').textContent = def ? def.dataset.value : (d.dataset.placeholder || '');
                    d.classList.toggle('is-placeholder', !def);
                });
                status.textContent = '';
            }, 2500);
        }
    }
}

// -------------------------------------------------------
// TANK LAYOUT: horizontal shift so tank + preview sit centered side by side (sizes measured from CSS)
// -------------------------------------------------------
// Portrait tablets stack the preview under the layers (styles.css sets .tank-stage to a column)
function isTankStacked() {
    return getComputedStyle(tankStage).flexDirection === 'column';
}

function getTankLayout() {
    if (isTankStacked()) {
        previewPanel.style.width = '';   // CSS width
        return { shiftX: 0, right: 'auto' };
    }
    const stageW   = tankStage.offsetWidth;
    const tankW    = tankCenter.offsetWidth;
    const gap      = Math.round(Math.min(56, Math.max(32, stageW * 0.04)));
    // Preview takes its CSS width, but never more than the room beside the tank (no overlap)
    previewPanel.style.width = '';
    const previewW = Math.max(240, Math.min(previewPanel.offsetWidth, stageW - tankW - gap));
    previewPanel.style.width = previewW + 'px';
    const totalW   = tankW + gap + previewW;
    const leftEdge = Math.max(0, (stageW - totalW) / 2);
    const currentLeft = (stageW - tankW) / 2;
    return { shiftX: leftEdge - currentLeft, right: leftEdge };
}

// -------------------------------------------------------
// PREVIEW PANEL: label + an overlapping collage of the item's images (data-imgs="a|b|c").
// Each card keeps its image's own aspect ratio (no letterboxing); hovering a card brings it to the front.
// -------------------------------------------------------
// Card slots per image count: left / top as fractions of the stack width, width as a fraction of it.
const PREVIEW_STACK_LAYOUTS = {
    1: [{ l: 0,    t: 0,    w: 1 }],
    2: [{ l: 0,    t: 0,    w: 0.72 }, { l: 0.28, t: 0.36, w: 0.72 }],
    3: [{ l: 0.30, t: 0,    w: 0.70 }, { l: 0,    t: 0.26, w: 0.58 }, { l: 0.34, t: 0.52, w: 0.66 }],
    4: [{ l: 0.25, t: 0,    w: 0.73 }, { l: 0,    t: 0.25, w: 0.51 }, { l: 0.48, t: 0.61, w: 0.52 }, { l: 0.11, t: 0.97, w: 0.71 }],
};
const PREVIEW_BOTTOM_MARGIN = 48;   // keep the collage this far above the screen bottom

function getItemImages(item) {
    return (item.dataset.imgs || item.dataset.img || '').split('|').map(s => s.trim()).filter(Boolean);
}

function layoutPreviewStack() {
    const stack = previewImg;
    const cards = Array.from(stack.querySelectorAll('.preview-card'));
    if (!cards.length) return;
    const slots = PREVIEW_STACK_LAYOUTS[Math.min(cards.length, 4)];
    const aspect = (card) => {
        const img = card.querySelector('img');
        return (img.naturalWidth && img.naturalHeight) ? img.naturalWidth / img.naturalHeight : 16 / 10;
    };
    const fullW = stack.parentElement.clientWidth;
    const heightFor = (W) => Math.max(...cards.map((c, i) => {
        const sl = slots[Math.min(i, slots.length - 1)];
        return sl.t * W + (sl.w * W) / aspect(c);
    }));

    // Room for the preview between its top and the bottom of the screen
    const stacked = isTankStacked();
    const tankH = tankTargetH || tankCenter.offsetHeight;
    const stageTop = tankStage.getBoundingClientRect().top;
    const previewTop = Math.max(0, stageTop) + (stacked ? tankH + 28 : 0);
    const areaH = window.innerHeight - previewTop - (stacked ? 90 : PREVIEW_BOTTOM_MARGIN);   // 90: clear the BACK button
    const labelH = stack.offsetTop;   // label block above the collage
    const avail = areaH - labelH;

    // Shrink the whole collage if it would run past the bottom margin of the screen
    let W = fullW;
    const h = heightFor(W);
    if (avail > 120 && h > avail) W = Math.max(fullW * (stacked ? 0.5 : 0.6), W * (avail / h));

    const stackH = Math.round(heightFor(W));
    stack.style.width = W + 'px';
    stack.style.height = stackH + 'px';
    cards.forEach((card, i) => {
        const sl = slots[Math.min(i, slots.length - 1)];
        card.style.left = Math.round(sl.l * W) + 'px';
        card.style.top = Math.round(sl.t * W) + 'px';
        card.style.width = Math.round(sl.w * W) + 'px';
        card.style.zIndex = String(i + 1);
    });

    // Side by side: centre the panel on the tank's final height. Stacked: it just follows the tank.
    previewPanel.style.top = stacked ? '' : Math.max(0, Math.round((tankH - labelH - stackH) / 2)) + 'px';
}

// Height the tank will have once only `openSubs` is expanded to `naturalH` (measured before animating)
let tankTargetH = 0;
function setTankTargetHeight(naturalH) {
    const openNow = $$('.layer-sublayers').reduce((sum, s) => sum + s.offsetHeight, 0);
    tankTargetH = tankCenter.offsetHeight - openNow + naturalH;
}

// Build the collage for an item (caller handles any fade)
function setPreviewContent(item) {
    const label = item.dataset.label || '';
    const srcs = getItemImages(item).slice(0, 4);
    previewLabel.textContent = label;

    const stack = previewImg;
    stack.replaceChildren();
    stack.classList.toggle('is-single', srcs.length < 2);
    srcs.forEach((src, i) => {
        const card = document.createElement('figure');
        card.className = 'preview-card';
        card.innerHTML = '<span class="corner corner-tl"></span><span class="corner corner-tr"></span>' +
                         '<span class="corner corner-bl"></span><span class="corner corner-br"></span>';
        const img = document.createElement('img');
        img.src = src;
        img.alt = label + (srcs.length > 1 ? ' (image ' + (i + 1) + ' of ' + srcs.length + ')' : '');
        img.addEventListener('load', layoutPreviewStack);
        card.appendChild(img);
        // Bring a card to the front on hover; restore stacking order on leave
        card.addEventListener('mouseenter', () => { card.style.zIndex = '20'; });
        card.addEventListener('mouseleave', () => { card.style.zIndex = String(i + 1); });
        stack.appendChild(card);
    });
    layoutPreviewStack();
}

// -------------------------------------------------------
// EXPAND LAYER (center → left, reveal sublayers + preview)
// -------------------------------------------------------
function expandLayer(layerName) {
    isAnimating = true;
    activeLayer = layerName;

    const openLayer     = getTankLayer(layerName);
    const sublayers     = openLayer.querySelector('.layer-sublayers');
    const arrow         = openLayer.querySelector('.toggle-arrow');
    const sublayerItems = sublayers.querySelectorAll('.sublayer-item');
    const firstItem     = sublayers.querySelector('.sublayer-item');

    // Add zoom class to the active layer only
    $$('.tank-layer').forEach(l => l.classList.toggle('layer-zoomed', l === openLayer));
    openLayer.querySelector('.layer-toggle')?.setAttribute('aria-expanded', 'true');

    // Measure natural height of sublayers
    gsap.set(sublayers, { height: 'auto', opacity: 1 });
    const naturalH = sublayers.offsetHeight;
    gsap.set(sublayers, { height: 0, opacity: 0 });
    setTankTargetHeight(naturalH);

    // Calculate layout shift so tank + preview are symmetrically placed
    const { shiftX, right: leftEdge } = getTankLayout();

    // Prepare preview data before reveal so there is zero flicker
    $$('.sublayer-item').forEach(s => s.classList.remove('active'));
    if (firstItem) {
        firstItem.classList.add('active');
        setPreviewContent(firstItem);
    }
    gsap.set(previewImg, { opacity: 1, scale: 1 });
    gsap.set(previewLabel, { opacity: 1, y: 0 });

    // Position preview panel symmetrically
    gsap.set(previewPanel, {
        right: typeof leftEdge === 'number' ? Math.max(0, leftEdge) : leftEdge,
        x: 60,
        opacity: 0,
        visibility: 'hidden'
    });

    const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        onComplete: () => {
            isAnimating = false;
        },
    });

    tl
        // 0. Slight title lift (transform only, no layout change)
        .to(tankTitle, { y: -15, duration: 0.5 }, 0)

        // 1. Maintain close gap
        .to(tankCenter, { gap: 14, duration: 0.3 }, 0)

        // 2. Slide tank container to the left (no zoom-in scaling)
        .to(tankCenter, { x: shiftX, duration: 0.7 }, 0.05)

        // 3. Rotate arrow open
        .to(arrow, { rotation: 180, duration: 0.4, ease: 'power2.out' }, 0)

        // 4. Expand sublayers container
        .to(sublayers, { height: naturalH, opacity: 1, duration: 0.55 }, 0.2)

        // 5. Stagger each sublayer item in
        .fromTo(sublayerItems,
            { x: -25, opacity: 0 },
            { x: 0, opacity: 1, duration: 0.4, stagger: 0.08, ease: 'power2.out' },
            0.35
        )

        // 6. Slide in preview panel from the right
        .to(previewPanel, {
            visibility: 'visible',
            opacity: 1,
            x: 0,
            duration: 0.65,
            ease: 'power2.out',
        }, 0.35);
}

// -------------------------------------------------------
// COLLAPSE LAYER (back to centered)
// -------------------------------------------------------
function collapseLayer(onComplete) {
    if (!activeLayer) { if (onComplete) onComplete(); return; }
    isAnimating = true;

    const openLayer     = getTankLayer(activeLayer);
    const sublayers     = openLayer.querySelector('.layer-sublayers');
    const arrow         = openLayer.querySelector('.toggle-arrow');
    const sublayerItems = sublayers.querySelectorAll('.sublayer-item');

    openLayer.querySelector('.layer-toggle')?.setAttribute('aria-expanded', 'false');

    // Clear active sublayer highlight
    $$('.sublayer-item').forEach(s => s.classList.remove('active'));

    const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        onComplete: () => {
            activeLayer = null;
            isAnimating = false;
            gsap.set(sublayers, { height: 0, opacity: 0 });
            gsap.set(sublayerItems, { opacity: 1, x: 0 });
            gsap.set(previewPanel, { visibility: 'hidden', opacity: 0 });
            // Remove zoom class from all layers
            openLayer.classList.remove('layer-zoomed');
            if (onComplete) onComplete();
        },
    });

    tl
        // 0. Fade out sublayer items
        .to(sublayerItems, {
            opacity: 0, x: -12, duration: 0.2, stagger: 0.03, ease: 'power2.in',
        }, 0)

        // 1. Fade out preview panel
        .to(previewPanel, {
            opacity: 0, x: 40, duration: 0.35, ease: 'power2.in',
        }, 0)

        // 2. Collapse sublayers height
        .to(sublayers, { height: 0, opacity: 0, duration: 0.38 }, 0.08)

        // 3. Reset arrow
        .to(arrow, { rotation: 0, duration: 0.3 }, 0.05)

        // 4. Glide tank back to center
        .to(tankCenter, { x: 0, duration: 0.55 }, 0.1)

        // 5. Close gap back to default
        .to(tankCenter, { gap: 14, duration: 0.3 }, 0.15)

        // 6. Return title position
        .to(tankTitle, { y: 0, duration: 0.5 }, 0.1);
}

// -------------------------------------------------------
// SWAP LAYER (direct switch without returning to center)
// -------------------------------------------------------
function swapLayer(newLayerName) {
    if (isAnimating) return;
    isAnimating = true;

    const oldLayerName = activeLayer;
    const oldLayer     = getTankLayer(oldLayerName);
    const newLayer     = getTankLayer(newLayerName);
    const oldSubs      = oldLayer.querySelector('.layer-sublayers');
    const newSubs      = newLayer.querySelector('.layer-sublayers');
    const oldArrow     = oldLayer.querySelector('.toggle-arrow');
    const newArrow     = newLayer.querySelector('.toggle-arrow');
    const oldItems     = oldSubs.querySelectorAll('.sublayer-item');
    const newItems     = newSubs.querySelectorAll('.sublayer-item');
    const newFirstItem = newSubs.querySelector('.sublayer-item');

    // Pre-measure new sublayers natural height
    gsap.set(newSubs, { height: 'auto', opacity: 1 });
    const naturalH = newSubs.offsetHeight;
    gsap.set(newSubs, { height: 0, opacity: 0 });
    setTankTargetHeight(naturalH);

    activeLayer = newLayerName;

    // Update zoom classes
    newLayer.classList.add('layer-zoomed');
    oldLayer.classList.remove('layer-zoomed');
    oldLayer.querySelector('.layer-toggle')?.setAttribute('aria-expanded', 'false');
    newLayer.querySelector('.layer-toggle')?.setAttribute('aria-expanded', 'true');

    const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        onComplete: () => {
            isAnimating = false;
            gsap.set(oldSubs, { height: 0, opacity: 0 });
            gsap.set(oldItems, { opacity: 1, x: 0 });
        },
    });

    // 1. Fade away old sublayer items & reset old arrow
    tl.to(oldItems, {
        opacity: 0,
        x: -12,
        duration: 0.22,
        stagger: 0.03,
        ease: 'power2.in',
    }, 0)
    .to(oldArrow, {
        rotation: 0,
        duration: 0.28,
        ease: 'power2.inOut',
    }, 0)

    // 2. Crossfade preview panel out smoothly
    .to([previewImg, previewLabel], {
        opacity: 0,
        y: -6,
        duration: 0.2,
        ease: 'power2.in',
    }, 0)

    // 3. Old sublayers collapse height to 0
    // When switching digital -> client, this smoothly animates Client Solution UP
    // When switching client -> digital, this cleanly closes Client Solution sublayers
    .to(oldSubs, {
        height: 0,
        opacity: 0,
        duration: 0.42,
        ease: 'power2.inOut',
    }, 0.18)

    // 4. Update preview data while invisible
    .call(() => {
        $$('.sublayer-item').forEach(s => s.classList.remove('active'));
        if (newFirstItem) {
            newFirstItem.classList.add('active');
            setPreviewContent(newFirstItem);
        }
    }, null, 0.35)

    // 5. Rotate new layer arrow open
    .to(newArrow, {
        rotation: 180,
        duration: 0.35,
        ease: 'power2.out',
    }, 0.48)

    // 6. Expand new sublayers container (giving space for internal layers)
    .to(newSubs, {
        height: naturalH,
        opacity: 1,
        duration: 0.45,
        ease: 'power2.out',
    }, 0.5)

    // 7. Stagger new sublayer items in
    .fromTo(newItems,
        { x: -20, opacity: 0 },
        { x: 0, opacity: 1, duration: 0.35, stagger: 0.07, ease: 'power2.out' },
        0.62
    )

    // 8. Fade in preview panel with new image & label
    .fromTo([previewLabel, previewImg],
        { opacity: 0, y: 8 },
        {
            opacity: 1,
            y: 0,
            duration: 0.38,
            ease: 'power2.out',
        },
        0.64
    );
}

// -------------------------------------------------------
// SWITCH PREVIEW IMAGE (crossfade)
// -------------------------------------------------------
function switchPreview(sublayerEl) {
    if (isAnimating) return;

    // Update active state
    const parent = sublayerEl.closest('.layer-sublayers');
    parent.querySelectorAll('.sublayer-item').forEach(s => s.classList.remove('active'));
    sublayerEl.classList.add('active');

    // Smooth crossfade of image and label together
    gsap.to([previewImg, previewLabel], {
        opacity: 0,
        scale: 0.98,
        duration: 0.2,
        ease: 'power2.in',
        onComplete: () => {
            setPreviewContent(sublayerEl);
            gsap.to(previewImg, { opacity: 1, scale: 1, duration: 0.35, ease: 'power2.out' });
            gsap.to(previewLabel, { opacity: 1, scale: 1, duration: 0.35, ease: 'power2.out' });
        },
    });
}

// -------------------------------------------------------
// Responsive layout adjustment
// -------------------------------------------------------
window.addEventListener('resize', () => {
    if (activeLayer && !isAnimating) {
        const { shiftX, right } = getTankLayout();
        gsap.set(tankCenter, { x: shiftX });
        gsap.set(previewPanel, { right });
        tankTargetH = tankCenter.offsetHeight;
        layoutPreviewStack();
    }
});

// -------------------------------------------------------
// Dynamic Ambient Tech Particles for Innovation Tank
// -------------------------------------------------------
// Ambient canvases redraw at ~30fps instead of every display frame (halves their cost; 60Hz+ adds nothing visible)
const FRAME_MS = 1000 / 30 - 2;

function initTankParticles() {
    const canvas = $('#tank-particles-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let particles = [];
    const count = 45;

    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    for (let i = 0; i < count; i++) {
        particles.push({
            x: Math.random() * (width || 1200),
            y: Math.random() * (height || 800),
            radius: 0.7 + Math.random() * 1.5,
            baseAlpha: 0.12 + Math.random() * 0.28,
            twinkleSpeed: 0.015 + Math.random() * 0.025,
            twinkleOffset: Math.random() * Math.PI * 2,
            vx: (Math.random() - 0.5) * 0.18,
            vy: (Math.random() - 0.5) * 0.14,
        });
    }

    let time = 0;
    let last = 0;
    function animate(now) {
        requestAnimationFrame(animate);
        if (now - last < FRAME_MS) return;   // ~30fps is plenty for slow drifting dots
        last = now;
        if (window.isConsultationOpen) return;
        if (currentView === 'tank') {
            ctx.clearRect(0, 0, width, height);
            time += 0.04;   // x2 per frame: drawn at 30fps

            for (let i = 0; i < count; i++) {
                const p = particles[i];
                p.x += p.vx * 2;
                p.y += p.vy * 2;

                // Wrap around edges
                if (p.x < 0) p.x = width;
                if (p.x > width) p.x = 0;
                if (p.y < 0) p.y = height;
                if (p.y > height) p.y = 0;

                const alpha = p.baseAlpha * (0.65 + 0.35 * Math.sin(time * p.twinkleSpeed * 50 + p.twinkleOffset));

                ctx.beginPath();
                ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(165, 195, 75, ${alpha})`;
                ctx.fill();
            }
        }
    }
    requestAnimationFrame(animate);
}

// -------------------------------------------------------
// Subtle Living Dynamic Atmosphere (Parallax-Locked Canvas)
// -------------------------------------------------------
function initBackgroundDynamic() {
    const canvas = document.getElementById('bg-dynamic-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;

    // The canvas covers 115vh (see .bg-dynamic-canvas). The mesh grid starts 50vh above the screen,
    // so gridOffsetY keeps the pings on its intersections.
    const GRID_SIZE = 48;   // matches the 48px coordinate grid in the CSS mesh background
    let gridOffsetY = 0;
    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = Math.round(canvas.offsetHeight || window.innerHeight * 1.15);
        gridOffsetY = (GRID_SIZE - (window.innerHeight * 0.5) % GRID_SIZE) % GRID_SIZE;
    }
    resize();
    window.addEventListener('resize', resize);

    // 1. Ethereal Ambient Floating Dust Motes (Warm Chartreuse & Phthalo Olive)
    const MOTE_COUNT = 26;
    const motes = [];
    for (let i = 0; i < MOTE_COUNT; i++) {
        motes.push({
            x: Math.random() * (width || 1400),
            y: Math.random() * (height || 1000),
            radius: 0.75 + Math.random() * 1.25,
            baseAlpha: 0.08 + Math.random() * 0.16, // ultra-subtle
            twinkleSpeed: 0.012 + Math.random() * 0.02,
            twinkleOffset: Math.random() * Math.PI * 2,
            driftSpeed: 0.12 + Math.random() * 0.18, // gentle upward drift
            swayOffset: Math.random() * Math.PI * 2,
            swaySpeed: 0.008 + Math.random() * 0.012,
            swayAmp: 0.3 + Math.random() * 0.5,
            hue: Math.random() > 0.4 ? '175, 215, 80' : '150, 190, 70',
        });
    }

    // 2. High-Tech Tactical Grid Coordinate Pips & Radar Pings
    // Aligns exactly with the 48px coordinate grid in the CSS background
    const NODE_COUNT = 8;
    const gridNodes = [];

    function resetGridNode(node) {
        const cols = Math.max(2, Math.floor(width / GRID_SIZE));
        const rows = Math.max(2, Math.floor(height / GRID_SIZE));
        // Pick an exact grid intersection
        node.x = (Math.floor(Math.random() * (cols - 1)) + 1) * GRID_SIZE;
        node.y = (Math.floor(Math.random() * (rows - 1)) + 1) * GRID_SIZE + gridOffsetY;
        node.progress = 0;
        node.duration = 240 + Math.floor(Math.random() * 260); // 4 - 8.5 seconds
        node.peakAlpha = 0.18 + Math.random() * 0.18; // soft tactical ping
        node.maxPingRadius = 7 + Math.random() * 6;
        node.type = Math.random() > 0.4 ? 'crosshair' : 'ping';
    }

    for (let i = 0; i < NODE_COUNT; i++) {
        const node = {};
        resetGridNode(node);
        node.progress = Math.random() * node.duration; // stagger starting points
        gridNodes.push(node);
    }

    // 3. Subtle Drifting Ambient Light Beam / Wave (Gentle, low contrast, completely seamless)
    let scanY = 0;
    const scanSpeed = 0.28; // slow glide

    let time = 0;
    let last = 0;
    function animate(now) {
        requestAnimationFrame(animate);
        if (now - last < FRAME_MS) return;   // ~30fps; motion speeds below are per drawn frame
        last = now;

        // Freeze canvas animations when consultation modal is open
        if (window.isConsultationOpen) return;

        // Pause drawing when user is inside the Innovation Tank (which has its own canvas)
        if (currentView === 'tank') return;

        ctx.clearRect(0, 0, width, height);
        time += 2;   // x2 per frame: drawn at 30fps

        // A. Subtle Telemetry Wave Beam (Faint soft glow, completely blended, no white lines)
        scanY += scanSpeed * 2;
        if (scanY > height + 200) scanY = -200;
        const waveGrad = ctx.createLinearGradient(0, scanY - 120, 0, scanY + 120);
        waveGrad.addColorStop(0, 'rgba(140, 185, 55, 0)');
        waveGrad.addColorStop(0.5, 'rgba(175, 220, 75, 0.022)');
        waveGrad.addColorStop(1, 'rgba(140, 185, 55, 0)');
        ctx.fillStyle = waveGrad;
        ctx.fillRect(0, scanY - 120, width, 240);

        // B. Render Atmospheric Floating Motes
        for (let i = 0; i < MOTE_COUNT; i++) {
            const m = motes[i];
            m.y -= m.driftSpeed * 2;
            m.x += Math.sin(time * m.swaySpeed + m.swayOffset) * m.swayAmp * 2;

            // Seamless boundary wrap around the canvas height
            if (m.y < 0) {
                m.y = height;
                m.x = Math.random() * width;
            }
            if (m.x < 0) m.x = width;
            if (m.x > width) m.x = 0;

            const alpha = m.baseAlpha * (0.7 + 0.3 * Math.sin(time * m.twinkleSpeed + m.twinkleOffset));
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${m.hue}, ${alpha})`;
            ctx.fill();
        }

        // C. Render High-Tech Grid Coordinate Nodes & Crosshairs
        for (let i = 0; i < NODE_COUNT; i++) {
            const n = gridNodes[i];
            n.progress += 2;

            if (n.progress >= n.duration) {
                resetGridNode(n);
                continue;
            }

            // Normalised cycle 0 -> 1 -> 0
            const norm = n.progress / n.duration;
            const cycleAlpha = Math.sin(norm * Math.PI) * n.peakAlpha;

            if (cycleAlpha > 0.01) {
                ctx.save();

                // Center micro dot
                ctx.beginPath();
                ctx.arc(n.x, n.y, 1.2, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(200, 245, 110, ${cycleAlpha})`;
                ctx.fill();

                if (n.type === 'crosshair') {
                    // Tactile micro crosshair ticks (+)
                    ctx.strokeStyle = `rgba(180, 225, 90, ${cycleAlpha * 0.75})`;
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.moveTo(n.x - 4, n.y);
                    ctx.lineTo(n.x + 4, n.y);
                    ctx.moveTo(n.x, n.y - 4);
                    ctx.lineTo(n.x, n.y + 4);
                    ctx.stroke();
                } else {
                    // Expanding subtle radar ping ring
                    const ringRadius = norm * n.maxPingRadius;
                    const ringAlpha = cycleAlpha * (1 - norm);
                    ctx.beginPath();
                    ctx.arc(n.x, n.y, ringRadius, 0, Math.PI * 2);
                    ctx.strokeStyle = `rgba(185, 230, 95, ${ringAlpha * 0.6})`;
                    ctx.lineWidth = 0.85;
                    ctx.stroke();
                }

                ctx.restore();
            }
        }
    }
    requestAnimationFrame(animate);
}


// =======================================================
// Phone page: one scrolling page instead of view switching. navigateToView() scrolls to the section.
// =======================================================
const PHONE_SECTIONS = { hero: '#ph-hero', tank: '#ph-tank', about: '#ph-about', journey: '#ph-journey', movement: '#ph-movement' };

function phoneScrollTo(view, isImmediate = false) {
    const el = $(PHONE_SECTIONS[view] || '#ph-hero');
    if (!el) return;
    const navH = $('#navbar').offsetHeight;
    const top = view === 'hero' ? 0 : el.getBoundingClientRect().top + window.scrollY - navH - 12;
    window.scrollTo({ top: Math.max(0, top), behavior: isImmediate ? 'auto' : 'smooth' });
}

function initPhonePage() {
    if (!$('#phone-page')) return;
    initPhoneTank();
    initPhoneCarousel();

    // Buttons
    $$('[data-ph-goto]').forEach(btn => btn.addEventListener('click', () => navigateToView(btn.dataset.phGoto)));
    $('#ph-btn-consultation')?.addEventListener('click', () => window.openConsultationModal?.('Custom Digital Solutions'));

    // Services dropdown (informational list)
    const trigger = $('#ph-dropdown-trigger');
    const list = $('#ph-dropdown-list');
    trigger?.addEventListener('click', () => {
        const open = list.hidden;
        list.hidden = !open;
        trigger.setAttribute('aria-expanded', String(open));
    });

    // Highlight the nav link of the section in view
    const links = $$('.nav-link');
    const spy = new IntersectionObserver(entries => {
        if (!isPhone()) return;
        entries.forEach(en => {
            if (en.isIntersecting) links.forEach(l => l.classList.toggle('active', l.dataset.view === en.target.dataset.phView));
        });
    }, { rootMargin: '-40% 0px -55% 0px' });
    $$('#phone-page [data-ph-view]').forEach(sec => spy.observe(sec));

    // Hero video plays only while it is on screen
    const heroVid = $('#ph-hero-video');
    if (heroVid) {
        new IntersectionObserver(([en]) => {
            phoneHeroVisible = en.isIntersecting;
            syncLogoVideo();
        }).observe(heroVid);
    }

    // Connector lines follow the layout
    window.addEventListener('resize', updatePhoneLines);
    window.addEventListener('load', updatePhoneLines);
    if (document.fonts) document.fonts.ready.then(updatePhoneLines);
    phoneQuery.addEventListener('change', () => {
        syncLogoVideo();
        updatePhoneLines();
    });
    updatePhoneLines();
}

// Tank accordion, built from the desktop tank markup
const PH_ROOF = '<svg class="ph-roof" viewBox="0 0 520 68" preserveAspectRatio="none" aria-hidden="true"><polygon points="45,3 475,3 518,65 2,65"/></svg>';
const PH_CARET = '<svg width="12" height="8" viewBox="0 0 12 8" fill="currentColor" aria-hidden="true"><polygon points="0,0 12,0 6,8"/></svg>';
const PH_ARROW = '<svg width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M4 9H14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M10 5L14 9L10 13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Each tray overlaps the one before it, so earlier trays get the higher z-index
function phRestack(container, base) {
    [...container.children].forEach((el, i) => { el.style.zIndex = String(base - i); });
}

function initPhoneTank() {
    const stack = $('#ph-tank-stack');
    if (!stack) return;

    $$('#tank-center .tank-layer').forEach(layer => {
        const tray = document.createElement('div');
        tray.className = 'ph-tray ph-layer';
        const subsId = 'ph-sub-' + layer.dataset.layer;
        tray.innerHTML = PH_ROOF +
            `<button type="button" class="ph-bar" aria-expanded="false" aria-controls="${subsId}"><span></span>${PH_CARET}</button>` +
            `<div class="ph-sublayers" id="${subsId}"></div>`;
        tray.querySelector('.ph-bar span').textContent = layer.querySelector('.toggle-label')?.textContent || '';
        const subs = tray.querySelector('.ph-sublayers');

        layer.querySelectorAll('.sublayer-item').forEach(src => {
            const item = document.createElement('div');
            item.className = 'ph-tray ph-item';
            item.dataset.label = src.dataset.label || '';
            item.dataset.imgs = src.dataset.imgs || src.dataset.img || '';
            item.innerHTML = PH_ROOF + `<button type="button" class="ph-bar"><span></span>${PH_ARROW}</button>`;
            item.querySelector('.ph-bar span').textContent = src.querySelector('span')?.textContent || '';
            item.querySelector('.ph-bar').addEventListener('click', () => phActivateItem(item));
            subs.appendChild(item);
        });
        phRestack(subs, 50);

        const bar = tray.querySelector(':scope > .ph-bar');
        bar.style.zIndex = '60';
        bar.addEventListener('click', () => {
            const opening = !tray.classList.contains('is-open');
            $$('#ph-tank-stack .ph-layer.is-open').forEach(t => {
                t.classList.remove('is-open');
                t.querySelector(':scope > .ph-bar').setAttribute('aria-expanded', 'false');
            });
            if (opening) {
                tray.classList.add('is-open');
                bar.setAttribute('aria-expanded', 'true');
                const first = subs.querySelector('.ph-item');
                if (first) phActivateItem(first);
            }
        });
        stack.appendChild(tray);
    });
    phRestack(stack, 100);
}

// Select an item: highlight it and open the preview (label + image collage) right under it
function phActivateItem(item) {
    const subs = item.parentElement;
    subs.querySelectorAll('.ph-item').forEach(i => i.classList.toggle('is-active', i === item));
    let preview = subs.querySelector('.ph-preview');
    if (!preview) {
        preview = document.createElement('div');
        preview.className = 'ph-preview';
        preview.innerHTML = '<p class="ph-preview-label"></p><div class="ph-collage" role="group" aria-label="Preview images"></div>';
    }
    item.after(preview);
    phRestack(subs, 50);

    const label = item.dataset.label;
    const srcs = item.dataset.imgs.split('|').map(s => s.trim()).filter(Boolean).slice(0, 4);
    preview.querySelector('.ph-preview-label').textContent = label;
    const collage = preview.querySelector('.ph-collage');
    collage.replaceChildren();
    srcs.forEach((src, i) => {
        const card = document.createElement('figure');
        card.className = 'preview-card';
        card.innerHTML = '<span class="corner corner-tl"></span><span class="corner corner-tr"></span>' +
                         '<span class="corner corner-bl"></span><span class="corner corner-br"></span>';
        const img = document.createElement('img');
        img.src = src;
        img.alt = label + (srcs.length > 1 ? ' (image ' + (i + 1) + ' of ' + srcs.length + ')' : '');
        img.addEventListener('load', () => phLayoutCollage(collage));
        card.appendChild(img);
        collage.appendChild(card);
    });
    phLayoutCollage(collage);
}

// Same card layout as the desktop preview
function phLayoutCollage(collage) {
    const cards = [...collage.children];
    if (!cards.length) return;
    const slots = PREVIEW_STACK_LAYOUTS[Math.min(cards.length, 4)];
    const W = collage.clientWidth;
    let H = 0;
    cards.forEach((card, i) => {
        const sl = slots[Math.min(i, slots.length - 1)];
        const img = card.querySelector('img');
        const aspect = (img.naturalWidth && img.naturalHeight) ? img.naturalWidth / img.naturalHeight : 16 / 10;
        card.style.left = Math.round(sl.l * W) + 'px';
        card.style.top = Math.round(sl.t * W) + 'px';
        card.style.width = Math.round(sl.w * W) + 'px';
        card.style.zIndex = String(i + 1);
        H = Math.max(H, sl.t * W + (sl.w * W) / aspect);
    });
    collage.style.height = Math.round(H) + 'px';
}

// Journey photos, added twice so the CSS drift loops
function initPhoneCarousel() {
    const track = $('#ph-carousel-track');
    if (!track) return;
    const photos = $$('#journey-carousel-track .gallery-photo-card').filter(c => !c.hasAttribute('aria-hidden'));
    [0, 1].forEach(pass => photos.forEach(photo => {
        const copy = photo.cloneNode(true);
        if (pass) {
            copy.setAttribute('aria-hidden', 'true');
            copy.querySelectorAll('img').forEach(img => { img.alt = ''; });
        }
        track.appendChild(copy);
    }));
}

// Connector lines
function phDrawLines(svgSel, segmentsFor) {
    const svg = $(svgSel);
    if (!svg) return;
    const box = svg.getBoundingClientRect();
    if (!box.width) return;
    const r = sel => $(sel).getBoundingClientRect();
    svg.innerHTML = segmentsFor(r).map(([x1, y1, x2, y2]) =>
        `<line x1="${Math.round(x1 - box.left)}" y1="${Math.round(y1 - box.top)}" x2="${Math.round(x2 - box.left)}" y2="${Math.round(y2 - box.top)}"/>`
    ).join('');
}

function updatePhoneLines() {
    if (!isPhone()) return;
    phDrawLines('#ph-about-lines', r => {
        const H = r('#ph-box-head'), F = r('#ph-runner'), C = r('#ph-about-card');
        const L = r('#ph-badge-limitless'), G = r('#ph-badge-growth'), Z = r('#ph-badge-zeal');
        return [
            [H.left, H.top, L.left, L.top],                                        // ABOUT US box -> Limitless
            [L.right, L.top + L.height * 0.35, G.left + G.width * 0.3, G.top],    // Limitless -> Growth
            [F.left + F.width * 0.7, F.bottom, Z.left + Z.width * 0.1, Z.top],    // runner -> Zeal
            [G.left, G.bottom, Z.left, Z.bottom],                                  // Growth -> Zeal
            [Z.right, Z.bottom, C.left + C.width * 0.62, C.top],                   // Zeal -> WHO WE ARE card
        ];
    });
    phDrawLines('#ph-journey-lines', r => {
        const B = r('#ph-box-body'), S = r('#ph-story-card');
        return [[B.left, B.bottom, S.left, S.top + S.height * 0.24]];              // OUR JOURNEY box -> story card
    });
    phDrawLines('#ph-movement-lines', r => {
        const T = r('#ph-box-tail'), S = r('#ph-services');
        return [[T.left, T.bottom, S.left + S.width * 0.36, S.top]];                // OUR MOVEMENT box -> services
    });
}
