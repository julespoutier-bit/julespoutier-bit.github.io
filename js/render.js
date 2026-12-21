/* =========================================================
   Jules Poutier — Portfolio CGI
   Renders pages marked with <body data-render="..."> from data/site.json,
   then hands off to window.initSite() (js/main.js) once the DOM is ready.
   ========================================================= */

function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function rotateAttr(project) {
  return project.heroRotate ? ` data-rotate="${project.heroRotate}"` : '';
}

/* Shown as the video's own poster frame until it has one of its own — unlike
   a CSS background, this paints reliably on mobile browsers while the video
   is still loading. A small inline gradient, no extra request. */
const MEDIA_POSTER = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23ececec'/%3E%3Cstop offset='45%25' stop-color='%23e2e2e2'/%3E%3Cstop offset='70%25' stop-color='%23e8e8e8'/%3E%3Cstop offset='100%25' stop-color='%23ececec'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='400' height='300' fill='url(%23g)'/%3E%3C/svg%3E";

function posterCardHtml(project) {
  const media = project.hero
    ? `<video class="poster-card__video" muted loop playsinline preload="metadata" poster="${escapeHtml(project.poster) || MEDIA_POSTER}"${rotateAttr(project)}><source src="${escapeHtml(project.hero)}" type="video/mp4"></video>`
    : '';
  const caption = project.title ? `<p class="poster-card__caption">${escapeHtml(project.title)}</p>` : '';
  return `<a class="poster-card" href="project.html?slug=${encodeURIComponent(project.slug)}">
    <div class="poster-card__media">${media}</div>
    ${caption}
  </a>`;
}

function workCardHtml(project, { showDate = false, hoverPlay = false } = {}) {
  const media = project.hero
    ? `<video class="work-card__video" muted loop playsinline preload="metadata" poster="${escapeHtml(project.poster) || MEDIA_POSTER}"${rotateAttr(project)}><source src="${escapeHtml(project.hero)}" type="video/mp4"></video>`
    : '';
  const dateSpan = showDate && project.year ? `<span class="work-card__date">${escapeHtml(project.year)}</span>` : '';
  const cls = hoverPlay ? 'work-card work-card--hover-play' : 'work-card';
  return `<a class="${cls}" href="project.html?slug=${encodeURIComponent(project.slug)}">
    <div class="work-card__media">${media}</div>
    <p class="work-card__caption">${escapeHtml(project.title)}${dateSpan}</p>
  </a>`;
}

function breakdownCardHtml(item) {
  const media = item.video
    ? `<video class="work-card__video" muted loop playsinline preload="metadata" poster="${escapeHtml(item.poster) || MEDIA_POSTER}"><source src="${escapeHtml(item.video)}" type="video/mp4"></video>`
    : '';
  return `<a class="work-card work-card--hover-play" href="#" data-lightbox-video>
    <div class="work-card__media">${media}</div>
    <p class="work-card__caption">${escapeHtml(item.title)}</p>
  </a>`;
}

function breakdownCategoryHtml(category) {
  return `<section class="section--tight">
    <span class="grid-section-label">${escapeHtml(category.label)}</span>
    <div class="work-grid">${category.items.map(breakdownCardHtml).join('')}</div>
  </section>`;
}

const DATA_VERSION = ((document.currentScript && document.currentScript.src) || '').match(/[?&]v=([\w.-]+)/)?.[1] || '';

/* Expose a video's own shape (after rotation) as --native-ratio on its box,
   so phones can show every pixel instead of a full-screen crop. */
function setNativeRatio(box, video, rotate) {
  const apply = () => {
    if (!video.videoWidth || !video.videoHeight) return;
    const r = (rotate || 0) % 180 ? video.videoHeight / video.videoWidth : video.videoWidth / video.videoHeight;
    box.style.setProperty('--native-ratio', r.toFixed(4));
  };
  if (video.readyState >= 1) apply();
  else video.addEventListener('loadedmetadata', apply, { once: true });
}

const RATIO_CSS = { '1:1': '1 / 1', '4:3': '4 / 3', '3:4': '3 / 4', '16:9': '16 / 9', '9:16': '9 / 16' };

function mediaItemHtml(item) {
  const html = mediaTileHtml(item);
  if (!item || !item.caption) return html;
  return `<figure class="project-block__cell">${html}<figcaption class="project-block__cell-caption">${escapeHtml(item.caption)}</figcaption></figure>`;
}

function mediaTileHtml(item) {
  if (!item || !item.src) return '<div class="project-block__media-item"></div>';
  // A "big" item spans the grid instead of sizing to its own ratio — skip the inline ratio.
  // Any "W:H" ratio works (e.g. "1600:1131"); the named ones are just shortcuts.
  const ratioCss = RATIO_CSS[item.ratio] || (/^\d+:\d+$/.test(item.ratio || '') ? item.ratio.replace(':', ' / ') : '');
  const style = !item.big && ratioCss ? ` style="aspect-ratio:${ratioCss}"` : '';
  const bigAttr = (item.big ? ' data-big="1"' : '') + (item.ratio ? ` data-ratio="${escapeHtml(item.ratio)}"` : '');
  if (item.type === 'image') {
    return `<div class="project-block__media-item"${style}${bigAttr}><img src="${escapeHtml(item.src)}" alt=""></div>`;
  }
  return `<div class="project-block__media-item"${style}${bigAttr} data-lightbox-video><video muted loop playsinline preload="metadata" poster="${MEDIA_POSTER}"><source src="${escapeHtml(item.src)}" type="video/mp4"></video></div>`;
}

function mediaColHtml(count, items, columns, show) {
  items = items || [];
  // Titles under the videos of a group: all or none. A lone title is dropped.
  if (items.some((i) => i && i.caption) && !items.slice(0, count).every((i) => i && i.caption)) {
    items = items.map((i) => (i && i.caption ? { ...i, caption: undefined } : i));
  }
  if (count === 1) return `<div class="project-block__media">${mediaItemHtml(items[0])}</div>`;
  const hasBig = items.some((i) => i && i.big);
  // show: only the first N items are visible until "Show all" is pressed.
  const limit = show && show < count ? show : 0;
  const cells = Array.from({ length: count }, (_, i) => {
    const html = mediaItemHtml(items[i]);
    return limit && i >= limit ? html.replace(/^<(div|figure) class="(project-block__media-item|project-block__cell)"/, '<$1 class="$2" data-extra') : html;
  }).join('');
  const bigAttr = hasBig ? ' data-big-layout="1"' : '';
  const columnsAttr = columns ? ` data-columns="${columns}" style="--cols:${columns}"` : '';
  const more = limit ? `<button class="project-block__more" type="button">Show all ${count}</button>` : '';
  return `<div class="project-block__media"><div class="project-block__media-grid" data-count="${count}"${bigAttr}${columnsAttr}>${cells}</div>${more}</div>`;
}

/* Blocks compose their text as "Title\n\nBody" (see combineText at build time);
   render the title as a heading and the rest as a normal paragraph. */
function textBodyHtml(text) {
  text = text || '';
  const sep = text.indexOf('\n\n');
  if (sep === -1) return `<p>${escapeHtml(text)}</p>`;
  const title = text.slice(0, sep);
  const body = text.slice(sep + 2);
  const titleHtml = title ? `<p class="project-block__title">${escapeHtml(title)}</p>` : '';
  return `${titleHtml}${body ? `<p>${escapeHtml(body)}</p>` : ''}`;
}

function blockHtml(block) {
  const mediaCount = block.mediaCount || 0;

  // Two independent media columns, side by side, no text.
  if (block.textPosition === 'split') {
    const inner = mediaColHtml(mediaCount, block.media) + mediaColHtml(block.mediaCount2 || 0, block.media2);
    return `<div class="project-block reveal" data-media-count="${mediaCount}" data-text="split">${inner}</div>`;
  }

  const textPosition = mediaCount > 0 ? (block.textPosition || 'left') : null;
  const textWidthAttr = block.textWidth === 'narrow' ? ' data-text-width="narrow"' : '';

  const textHtml = (mediaCount === 0 || textPosition !== 'none')
    ? `<div class="project-block__text"${textWidthAttr}>${textBodyHtml(block.text)}</div>`
    : '';

  const mediaHtml = mediaCount > 0 ? mediaColHtml(mediaCount, block.media, block.mediaColumns, block.mediaShow) : '';

  const inner = mediaCount === 0
    ? textHtml
    : textPosition === 'right' ? mediaHtml + textHtml
    : textPosition === 'none' ? mediaHtml
    : textHtml + mediaHtml;

  const dataText = mediaCount === 0 ? '' : ` data-text="${textPosition}"`;
  const dataFrame = block.frame ? ` data-frame="${escapeHtml(block.frame)}"` : '';
  // A caption that is only a title (no body text) — shown small and centred.
  const raw = (block.text || '').trim();
  const sepAt = (block.text || '').indexOf('\n\n');
  const hasBody = sepAt === -1 ? false : !!block.text.slice(sepAt + 2).trim();
  const titleOnly = mediaCount > 0 && raw && !hasBody;
  const dataCaption = titleOnly ? ' data-caption="title"' : (mediaCount > 0 && raw ? ' data-caption="text"' : '');
  return `<div class="project-block reveal" data-media-count="${mediaCount}"${dataText}${dataFrame}${dataCaption}>${inner}</div>`;
}

/* Quiet layout: texts stay hidden until "> more" (top-left of their visual) is
   clicked. A text block with no visual of its own joins the next visual
   (or the previous one when it is last). Title-only captions stay visible. */
function foldTextsBehindMore(slot) {
  const blocks = [...slot.querySelectorAll(':scope > .project-block')];
  // A host must have a visual and no title-only caption (that one stays visible).
  const canHost = (b) => b.dataset.mediaCount !== '0' && b.dataset.caption !== 'title' && b.querySelector(':scope > .project-block__media');
  blocks.forEach((b, i) => {
    if (b.dataset.mediaCount !== '0') return;
    const text = b.querySelector('.project-block__text');
    const host = blocks.slice(i + 1).find(canHost) || blocks.slice(0, i).reverse().find(canHost);
    if (!text || !text.textContent.trim() || !host) return;
    // Joining a visual that already has a text: this one reads first.
    const own = host.querySelector(':scope > .project-block__text');
    if (own && own.textContent.trim()) own[blocks.indexOf(host) > i ? 'before' : 'after'](text);
    else { own?.remove(); host.appendChild(text); }
    host.dataset.caption = 'text';
    b.remove();
  });
  slot.querySelectorAll(':scope > .project-block[data-caption="text"]').forEach((b) => {
    // On the first visual itself, so it always sits on the picture.
    const item = b.querySelector(':scope > .project-block__media .project-block__media-item');
    if (!item) return;
    b.dataset.caption = 'folded';
    item.insertAdjacentHTML('afterbegin', '<button class="project-block__reveal" type="button" aria-expanded="false">&gt; more</button>');
    toneRevealFor(item);
  });
  // Capture phase: handled before the visual's own click (fullscreen player).
  slot.addEventListener('click', (e) => {
    const btn = e.target.closest('.project-block__reveal');
    if (!btn) return;
    e.stopPropagation();
    e.preventDefault();
    const block = btn.closest('.project-block');
    const open = block.dataset.caption !== 'text';
    block.dataset.caption = open ? 'text' : 'folded';
    btn.setAttribute('aria-expanded', String(open));
    btn.innerHTML = open ? '&lt; less' : '&gt; more';
  }, true);
}

/* "> more" is white; on a light visual (measured under the button) it turns black. */
function toneRevealFor(item) {
  const media = item.querySelector('video, img');
  const btn = item.querySelector('.project-block__reveal');
  if (!media || !btn) return;
  const measure = () => {
    const w = media.videoWidth || media.naturalWidth;
    const h = media.videoHeight || media.naturalHeight;
    if (!w || !h) return;
    try {
      const c = document.createElement('canvas');
      c.width = 32; c.height = 16;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      // Top-left area where the button sits (~a fifth of the width, a tenth of the height).
      ctx.drawImage(media, 0, 0, w * 0.2, h * 0.1, 0, 0, 32, 16);
      const px = ctx.getImageData(0, 0, 32, 16).data;
      let sum = 0;
      for (let i = 0; i < px.length; i += 4) sum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
      btn.classList.toggle('is-on-light', sum / (px.length / 4) > 170);
    } catch (e) { /* unreadable frame: keep white */ }
  };
  if (media.tagName === 'IMG') {
    if (media.complete) measure(); else media.addEventListener('load', measure, { once: true });
  } else {
    media.preload = 'auto';
    if (media.readyState >= 2) measure(); else media.addEventListener('loadeddata', measure, { once: true });
  }
}

/* A hero video filmed/rendered sideways: rotate it in place, measuring the
   hero box itself so the rotated video still covers it exactly (full-bleed
   or ratio-boxed alike), and keep it covered across resizes. */
function applyHeroRotation(section, video, deg) {
  if (!deg) {
    video.classList.remove('is-rotated');
    video.style.width = '';
    video.style.height = '';
    video.style.transform = '';
    return;
  }
  video.classList.add('is-rotated');
  const sync = () => {
    const r = section.getBoundingClientRect();
    video.style.width = `${r.height}px`;
    video.style.height = `${r.width}px`;
    video.style.transform = `translate(-50%, -50%) rotate(${deg}deg)`;
  };
  sync();
  if (!section._heroRotationObserver) {
    section._heroRotationObserver = new ResizeObserver(sync);
    section._heroRotationObserver.observe(section);
  }
}

/* TEST ONLY: ?font=helvetica|jost|inter|albert swaps the project-page text face
   so typefaces can be compared. Google-hosted for the test; the chosen face
   will be self-hosted before going live. */
const FONT_TESTS = {
  helvetica: { family: '"Helvetica Neue", Helvetica, Arial, sans-serif' },
  site: { family: "'Site Font', monospace" },  // the site's own face (nav, logo)
  intertight: { family: '"Inter Tight", sans-serif', css: 'Inter+Tight:wght@300;400' },
  hanken: { family: '"Hanken Grotesk", sans-serif', css: 'Hanken+Grotesk:wght@300;400' },
  geist: { family: '"Geist", sans-serif', css: 'Geist:wght@300;400' },
  host: { family: '"Host Grotesk", sans-serif', css: 'Host+Grotesk:wght@300;400' },
  public: { family: '"Public Sans", sans-serif', css: 'Public+Sans:wght@300;400' },
  albert: { family: '"Albert Sans", sans-serif', css: 'Albert+Sans:wght@300;400' },
  vietnam: { family: '"Be Vietnam Pro", sans-serif', css: 'Be+Vietnam+Pro:wght@300;400' },
  mona: { family: '"Mona Sans", sans-serif', css: 'Mona+Sans:wght@300;400' },
  plex: { family: '"IBM Plex Sans", sans-serif', css: 'IBM+Plex+Sans:wght@300;400' },
  archivo: { family: '"Archivo", sans-serif', css: 'Archivo:wght@300;400' },
};
/* Quiet-layout text face: Hanken Grotesk Light/Regular (Google-hosted while testing;
   to be self-hosted before going live). */
function loadQuietFont() {
  if (document.getElementById('quietFont')) return;
  const link = document.createElement('link');
  link.id = 'quietFont';
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@300;400&display=swap';
  document.head.appendChild(link);
}

function applyFontTest() {
  const key = new URLSearchParams(location.search).get('font');
  const font = FONT_TESTS[key];
  if (!font) return;
  if (font.css) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${font.css}&display=swap`;
    document.head.appendChild(link);
  }
  document.body.style.setProperty('--q-font', font.family);
}

function navCollectionFor(data, project) {
  if (project.pinned.selectedProjects) return data.projects.filter((p) => p.pinned.selectedProjects);
  if (project.pinned.archives) return data.projects.filter((p) => p.pinned.archives);
  return null;
}

const RENDERERS = {
  home(data) {
    const heroSource = document.querySelector('.hero-video source');
    if (heroSource && data.homepageHero) heroSource.src = data.homepageHero;
    const heroVideo = document.querySelector('.hero-video__el');
    if (heroVideo) heroVideo.load();

    const track = document.getElementById('selectedProjectsTrack');
    if (track) {
      track.innerHTML = data.projects
        .filter((p) => p.pinned.selectedProjects)
        .map(posterCardHtml)
        .join('');
    }
  },

  projects(data) {
    const grid = document.getElementById('selectedProjectsGrid');
    if (!grid) return;
    grid.innerHTML = data.projects
      .filter((p) => p.pinned.selectedProjects)
      .map((p) => workCardHtml(p))
      .join('');
  },

  breakdown(data) {
    const container = document.getElementById('breakdownCategories');
    if (!container) return;
    container.innerHTML = data.breakdowns.categories.map(breakdownCategoryHtml).join('');
  },

  archive(data) {
    const grid = document.getElementById('archiveGrid');
    if (!grid) return;
    grid.innerHTML = data.projects
      .filter((p) => p.pinned.archives)
      .map((p) => workCardHtml(p, { showDate: true, hoverPlay: true }))
      .join('');
  },

  about(data) {
    const bio = document.querySelector('.about-bio');
    if (bio) bio.textContent = data.about.bio;

    const tbody = document.getElementById('aboutTableBody');
    if (tbody) {
      tbody.innerHTML = data.about.experience
        .map((row) => `<tr><td>${escapeHtml(row.year)}</td><td>${escapeHtml(row.role)}</td><td>${escapeHtml(row.details)}</td></tr>`)
        .join('');
    }
  },

  project(data) {
    const slug = new URLSearchParams(location.search).get('slug');
    const project = data.projects.find((p) => p.slug === slug);

    if (!project) {
      const main = document.querySelector('main');
      if (main) main.innerHTML = '<section class="section"><div class="container"><p class="lede">Project not found.</p></div></section>';
      return;
    }

    document.title = `${project.title} — Jules Poutier`;

    const heroSection = document.getElementById('projectHero');
    if (heroSection) {
      // heroImage: a still main visual on the project page only (cards keep the hero video).
      heroSection.innerHTML = project.heroImage
        ? `<img class="hero-video__el" src="${escapeHtml(project.heroImage)}" alt="">`
        : project.hero
        ? `<video class="hero-video__el" autoplay muted loop playsinline poster="${escapeHtml(project.poster) || MEDIA_POSTER}"><source src="${escapeHtml(project.hero)}" type="video/mp4"></video>`
        : '';
      heroSection.toggleAttribute('data-lightbox-video', !!project.hero && !project.heroImage);
      if (project.heroRotate) heroSection.setAttribute('data-rotate', project.heroRotate);
      else heroSection.removeAttribute('data-rotate');
      heroSection.classList.toggle('has-ratio', !!RATIO_CSS[project.heroRatio]);
      heroSection.style.aspectRatio = RATIO_CSS[project.heroRatio] || '';
      const heroVideoEl = heroSection.querySelector('.hero-video__el');
      if (heroVideoEl) applyHeroRotation(heroSection, heroVideoEl, project.heroRotate);
      if (heroVideoEl && heroVideoEl.tagName === 'VIDEO') setNativeRatio(heroSection, heroVideoEl, project.heroRotate);
    }

    const navSlot = document.getElementById('projectNavSlot');
    if (navSlot) {
      const collection = navCollectionFor(data, project);
      if (collection && collection.length > 1) {
        const idx = collection.indexOf(project);
        const prev = collection[(idx - 1 + collection.length) % collection.length];
        const next = collection[(idx + 1) % collection.length];
        navSlot.innerHTML = `<nav class="project-nav">
          <a class="project-nav__prev" href="project.html?slug=${encodeURIComponent(prev.slug)}">&lt; ${escapeHtml(prev.title)}</a>
          <span class="project-nav__current">${escapeHtml(project.title)}</span>
          <a class="project-nav__next" href="project.html?slug=${encodeURIComponent(next.slug)}">${escapeHtml(next.title)} &gt;</a>
        </nav>`;
      } else {
        navSlot.innerHTML = '';
      }
    }

    const blocksSlot = document.getElementById('projectBlocks');
    if (blocksSlot) {
      blocksSlot.innerHTML = project.blocks.map(blockHtml).join('');
      blocksSlot.addEventListener('click', (e) => {
        const btn = e.target.closest('.project-block__more');
        if (!btn) return;
        btn.closest('.project-block__media').setAttribute('data-expanded', '');
        btn.remove();
      });
    }

    // layout "quiet": full-screen hero with the title laid on it, an optional
    // fact sheet (meta) under it, and prev/next moved to the end.
    if (project.layout === 'quiet') {
      document.body.dataset.layout = 'quiet';
      loadQuietFont();
      if (heroSection) {
        heroSection.insertAdjacentHTML('beforeend',
          `<div class="project-hero__caption">${project.client ? `<span class="project-hero__label">${escapeHtml(project.client)}</span>` : ''}<h1 class="project-hero__title">${escapeHtml(project.title)}</h1></div>`);
        const meta = (project.meta || []).filter((m) => m && m.label && m.value);
        if (meta.length || project.intro) {
          heroSection.insertAdjacentHTML('afterend',
            `<header class="project-intro">${meta.length ? `<p class="project-intro__title">Credits</p><dl class="project-intro__meta">${meta.map((m) => `<div><dt>${escapeHtml(m.label)}</dt><dd>${escapeHtml(String(m.value).split('\n').join(', '))}</dd></div>`).join('')}</dl>` : ''}${project.intro ? `<p class="project-intro__text">${escapeHtml(project.intro)}</p>` : ''}</header>`);
        }
      }
      if (blocksSlot) {
        foldTextsBehindMore(blocksSlot);
        blocksSlot.querySelectorAll('.project-block[data-frame="full"] .project-block__media-item video')
          .forEach((v) => setNativeRatio(v.closest('.project-block__media-item'), v, 0));
      }
      const blocksSection = blocksSlot && blocksSlot.closest('section');
      if (navSlot && blocksSection) blocksSection.after(navSlot);
      applyFontTest();
    }
  },
};

document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.render;
  if (!page) return;

  // Same version tag as the scripts, so phones never keep an old copy of the data.
  fetch(`data/site.json${DATA_VERSION ? `?v=${DATA_VERSION}` : ''}`)
    .then((r) => r.json())
    .then((data) => {
      RENDERERS[page]?.(data);
    })
    .catch((err) => console.error('Failed to load data/site.json', err))
    .finally(() => window.initSite());
});
