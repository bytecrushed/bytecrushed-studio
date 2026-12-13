export function renderSectionHtml(type, layout, sectionData, ctx, moduleId = type) {
  const esc = ctx.escapeHtml;
  const resolveHref = (href) => (typeof ctx.resolveModuleHref === 'function' ? ctx.resolveModuleHref(href) : href);
  const canLink = (href) => (typeof ctx.isHrefAvailable === 'function' ? ctx.isHrefAvailable(href) : Boolean(href));
  const d = sectionData || {};
  const slots = ctx.getModule(moduleId)?.manifest?.imageSlots || {};
  const biz = typeof ctx.getBusinessDetails === 'function' ? ctx.getBusinessDetails() : null;
  const brandLogo = biz?.brandLogo || {};
  const logoHtml = brandLogo.url
    ? `<img src="${esc(brandLogo.url)}" alt="${esc(brandLogo.alt || biz?.businessName || 'Brand')}" style="display:block; max-height:42px; max-width:170px; width:auto; object-fit:contain; margin:0 0 1rem;" />`
    : '';

  const proseOf = (text) =>
    String(text || '')
      .split(/\n+/)
      .filter(Boolean)
      .map((p) => `<p>${esc(p)}</p>`)
      .join('');

  const bgImage = (value, def = {}, className = 'bc-bg-image') =>
    ctx.renderImageSlot(value, { ...def, aspectRatio: 'auto' }, className);

  const bgLayer = (value, def) => `${bgImage(value, def)}<div class="bc-bg-overlay"></div>`;

  const heroEyebrow = (value) =>
    value ? `<span class="bc-eyebrow">${esc(value)}</span>` : '';
  const eyebrow = () => '';

  if (type === 'hero') {
    const slotDef = slots.heroImage || { aspectRatio: '16 / 10', label: 'Hero Image' };
    const headingText = esc(d.heading || '');
    const subheadingText = String(d.subheading || '').trim();
    const eyebrowText = String(d.eyebrow || '').trim();
    const eyebrowHtml = heroEyebrow(eyebrowText);
    const leadHtml = subheadingText ? `<p class="bc-lead">${esc(subheadingText)}</p>` : '';
    const ctaLabel = String(d.primaryCtaLabel || '').trim();
    const ctaHref = String(d.primaryCtaHref || '').trim();
    const ctas = ctaLabel
      ? `<div class="bc-hero-actions">
          ${
            ctaHref && canLink(ctaHref)
              ? `<a href="${esc(resolveHref(ctaHref))}" class="bc-btn bc-btn-primary">${esc(ctaLabel)}</a>`
              : `<button type="button" class="bc-btn bc-btn-primary">${esc(ctaLabel)}</button>`
          }
        </div>`
      : '';
    const hasMetaFooter = Boolean(subheadingText || ctas);

    if (layout === 'poster-grid') {
      return `<section class="bc-hero bc-hero-poster">
        ${bgImage(d.heroImage, { ...slotDef, aspectRatio: 'auto' }, 'bc-hero-poster-media')}
        <div class="bc-container bc-hero-poster-shell">
          ${eyebrowHtml ? `<div class="bc-hero-poster-rail">${eyebrowHtml}</div>` : '<div class="bc-hero-poster-rail bc-hero-poster-rail-empty" aria-hidden="true"></div>'}
          <div class="bc-hero-poster-grid">
            <div class="bc-hero-poster-title">
              <h1 class="bc-display">${headingText}</h1>
            </div>
            ${hasMetaFooter ? `<div class="bc-hero-poster-side">${leadHtml}${ctas}</div>` : ''}
          </div>
        </div>
      </section>`;
    }

    if (layout === 'monolith-split') {
      return `<section class="bc-hero bc-hero-monolith">
        <div class="bc-hero-monolith-grid">
          <div class="bc-hero-monolith-copy">
            ${eyebrowHtml ? `<div class="bc-hero-monolith-rail">${eyebrowHtml}</div>` : ''}
            <div class="bc-hero-monolith-head">
              <h1 class="bc-display">${headingText}</h1>
            </div>
            ${hasMetaFooter ? `<div class="bc-hero-monolith-footer">${leadHtml}${ctas}</div>` : ''}
          </div>
          <div class="bc-hero-monolith-media">
            ${ctx.renderImageSlot(d.heroImage, { ...slotDef, aspectRatio: 'auto' }, 'bc-hero-monolith-img')}
          </div>
        </div>
      </section>`;
    }

    if (layout === 'magazine-masthead') {
      return `<section class="bc-hero bc-hero-masthead">
        <div class="bc-container">
          ${eyebrowHtml ? `<div class="bc-hero-masthead-rail">${eyebrowHtml}</div>` : ''}
          <div class="bc-hero-masthead-head">
            <h1 class="bc-display">${headingText}</h1>
          </div>
          ${
            hasMetaFooter
              ? `<div class="bc-hero-masthead-strip">
                  <div class="bc-hero-masthead-lead">${leadHtml}</div>
                  ${ctas ? `<div class="bc-hero-masthead-cta">${ctas}</div>` : ''}
                </div>`
              : ''
          }
          <div class="bc-hero-masthead-media">
            ${ctx.renderImageSlot(d.heroImage, { ...slotDef, aspectRatio: '21 / 9' }, 'bc-hero-masthead-img')}
          </div>
        </div>
      </section>`;
    }

    if (layout === 'floating-dossier') {
      return `<section class="bc-hero bc-bg-section bc-hero-dossier-section">
        ${bgLayer(d.heroImage, slotDef)}
        <div class="bc-container bc-hero-dossier-grid">
          <div class="bc-hero-dossier">
            ${eyebrowHtml ? `<div class="bc-hero-dossier-top">${eyebrowHtml}</div>` : ''}
            <div class="bc-hero-dossier-body">
              <h1 class="bc-display">${headingText}</h1>
            </div>
            ${hasMetaFooter ? `<div class="bc-hero-dossier-footer">${leadHtml}${ctas}</div>` : ''}
          </div>
        </div>
      </section>`;
    }

    if (layout === 'centered-stage') {
      return `<section class="bc-hero bc-bg-section bc-hero-stage">
        ${bgLayer(d.heroImage, slotDef)}
        <div class="bc-container bc-bg-content bc-hero-stage-wrap">
          <div class="bc-hero-stage-frame">
            <div class="bc-hero-stage-main">
              ${eyebrowHtml ? `<div class="bc-hero-stage-tag">${eyebrowHtml}</div>` : ''}
              <h1 class="bc-display">${headingText}</h1>
            </div>
            ${hasMetaFooter ? `<div class="bc-hero-stage-bar">${leadHtml}${ctas}</div>` : ''}
          </div>
        </div>
      </section>`;
    }

    if (layout === 'type-manifesto') {
      return `<section class="bc-hero bc-hero-manifesto">
        <div class="bc-container">
          ${eyebrowHtml ? `<div class="bc-hero-manifesto-rail">${eyebrowHtml}</div>` : ''}
          <div class="bc-hero-manifesto-head">
            <h1 class="bc-display">${headingText}</h1>
          </div>
          ${
            hasMetaFooter
              ? `<div class="bc-hero-manifesto-grid">
                  <div class="bc-hero-manifesto-spacer" aria-hidden="true"></div>
                  <div class="bc-hero-manifesto-detail">${leadHtml}${ctas}</div>
                </div>`
              : ''
          }
        </div>
      </section>`;
    }

    // Default: editorial-frame
    return `<section class="bc-hero bc-hero-frame">
      <div class="bc-container">
        <div class="bc-hero-frame-shell">
          ${eyebrowHtml ? `<div class="bc-hero-frame-rail">${eyebrowHtml}</div>` : ''}
          <div class="bc-hero-frame-grid">
            <div class="bc-hero-frame-copy">
              <div class="bc-hero-frame-head">
                <h1 class="bc-display">${headingText}</h1>
              </div>
              ${hasMetaFooter ? `<div class="bc-hero-frame-footer">${leadHtml}${ctas}</div>` : ''}
            </div>
            <div class="bc-hero-frame-media-col">
              ${ctx.renderImageSlot(d.heroImage, { ...slotDef, aspectRatio: 'auto' }, 'bc-hero-frame-media')}
            </div>
          </div>
        </div>
      </div>
    </section>`;
  }

  if (type === 'features') {
    const items = d.items || [];
    const slotDef = slots.featuresShowcaseImage || { aspectRatio: '4 / 3', label: 'Showcase Image' };
    const card = (it, i) => `
      <div class="bc-card bc-card-interactive" data-bc-no-edit="1">
        <span style="display:block; font-family:var(--font-mono); font-size:0.72rem; color:hsl(var(--muted-foreground)); margin-bottom:0.35rem;">${String(i + 1).padStart(2, '0')}</span>
        <h3 style="margin:0 0 0.45rem; font-size:1.15rem;">${esc(it.title)}</h3>
        <p class="bc-muted" style="margin:0; font-size:0.95rem;">${esc(it.description)}</p>
      </div>`;
    const cardsHtml = items.map(card).join('');
    const head = `
      ${eyebrow(d.eyebrow)}
      <h2 class="bc-h1">${esc(d.heading || '')}</h2>
      ${d.description ? `<p class="bc-lead">${esc(d.description)}</p>` : ''}
    `;

    if (layout === 'feature-list') {
      return `<section class="bc-section"><div class="bc-container">
        <div class="bc-section-intro">${head}</div>
        <div class="bc-feature-list" data-bc-no-edit="1">${items
          .map(
            (it, i) => `<div class="bc-feature-list-row">
              <span style="display:block; font-family:var(--font-mono); font-size:0.72rem; color:hsl(var(--muted-foreground)); margin-bottom:0.35rem;">${String(i + 1).padStart(2, '0')}</span>
              <div><h3>${esc(it.title)}</h3><p class="bc-muted">${esc(it.description)}</p></div>
            </div>`
          )
          .join('')}</div>
      </div></section>`;
    }

    if (layout === 'feature-editorial') {
      return `<section class="bc-section"><div class="bc-container">
        <div class="bc-section-intro">${head}</div>
        <div class="bc-feature-editorial" data-bc-no-edit="1">${items
          .map(
            (it, i) => `<div class="bc-feature-editorial-row">
              <span>${String(i + 1).padStart(2, '0')}</span>
              <h3>${esc(it.title)}</h3>
              <p class="bc-muted">${esc(it.description)}</p>
            </div>`
          )
          .join('')}</div>
      </div></section>`;
    }

    if (layout === 'feature-bento') {
      return `<section class="bc-section"><div class="bc-container bc-feature-bento">
        <div class="bc-feature-bento-intro">${head}</div>
        <div class="bc-feature-bento-image">${ctx.renderImageSlot(d.showcaseImage, slotDef)}</div>
        <div class="bc-feature-bento-cards" data-bc-no-edit="1">${cardsHtml}</div>
      </div></section>`;
    }

    if (layout === 'feature-icons') {
      return `<section class="bc-section"><div class="bc-container">
        <div class="bc-section-intro">${head}</div>
        <div class="bc-feature-icons" data-bc-no-edit="1">${items
          .map(
            (it, i) => `<div class="bc-feature-icon-card">
              <span class="bc-feature-icon">${String(i + 1).padStart(2, '0')}</span>
              <h3>${esc(it.title)}</h3>
              <p class="bc-muted">${esc(it.description)}</p>
            </div>`
          )
          .join('')}</div>
      </div></section>`;
    }

    if (layout === 'feature-background') {
      return `<section class="bc-section bc-bg-section bc-feature-background">
        ${bgLayer(d.showcaseImage, slotDef)}
        <div class="bc-container bc-bg-content">
          <div class="bc-feature-background-head">${head}</div>
          <div class="bc-feature-background-list" data-bc-no-edit="1">${items
            .map(
              (it, i) => `<div><span>${String(i + 1).padStart(2, '0')}</span><strong>${esc(it.title)}</strong><p>${esc(it.description)}</p></div>`
            )
            .join('')}</div>
        </div>
      </section>`;
    }

    return `<section class="bc-section"><div class="bc-container">
      <div class="bc-section-intro">${head}</div>
      <div class="bc-grid">${cardsHtml}</div>
    </div></section>`;
  }

  if (type === 'about') {
    const feat = ctx.renderImageSlot(d.featureImage, slots.aboutFeatureImage || { aspectRatio: '16 / 10', label: 'Feature Image' });
    const sec = ctx.renderImageSlot(d.secondaryImage, slots.aboutSecondaryImage || { aspectRatio: '4 / 3', label: 'Secondary Image' });
    const prose = proseOf(d.body);
    const head = `
      ${logoHtml}
      ${eyebrow(d.eyebrow)}
      <h2 class="bc-h1">${esc(d.heading || '')}</h2>
      ${d.lead ? `<p class="bc-lead">${esc(d.lead)}</p>` : ''}
    `;

    if (layout === 'image-left') {
      return `<section class="bc-section"><div class="bc-container bc-split">
        <div>${feat}</div>
        <div>${head}<div class="bc-prose">${prose}</div></div>
      </div></section>`;
    }

    if (layout === 'story-centered') {
      return `<section class="bc-section"><div class="bc-container bc-about-centered">
        <div class="bc-about-centered-head">${head}</div>
        <div class="bc-about-centered-image">${feat}</div>
        <div class="bc-prose bc-about-centered-prose">${prose}</div>
      </div></section>`;
    }

    if (layout === 'story-editorial') {
      return `<section class="bc-section"><div class="bc-container bc-about-editorial">
        <div class="bc-about-editorial-head">${head}</div>
        <div class="bc-about-editorial-grid">
          <div class="bc-prose">${prose}</div>
          <div class="bc-about-editorial-images">${feat}${sec}</div>
        </div>
      </div></section>`;
    }

    if (layout === 'story-background') {
      return `<section class="bc-section bc-bg-section bc-about-background">
        ${bgLayer(d.featureImage, slots.aboutFeatureImage || {})}
        <div class="bc-container bc-bg-content">
          <div class="bc-about-background-panel">
            ${head}
            <div class="bc-prose">${prose}</div>
          </div>
        </div>
      </section>`;
    }

    if (layout === 'story-text') {
      return `<section class="bc-section"><div class="bc-container bc-about-text">
        ${head}
        <div class="bc-prose">${prose}</div>
      </div></section>`;
    }

    if (layout === 'story-duo') {
      return `<section class="bc-section"><div class="bc-container bc-split">
        <div>${head}<div class="bc-prose">${prose}</div></div>
        <div class="bc-about-duo">${feat}${sec}</div>
      </div></section>`;
    }

    return `<section class="bc-section"><div class="bc-container bc-split">
      <div>${head}<div class="bc-prose">${prose}</div></div>
      <div>${feat}</div>
    </div></section>`;
  }

  if (type === 'images') {
    const items = Array.isArray(d.items) && d.items.length > 0 ? d.items : [{}, {}, {}, {}, {}, {}];
    const slotDef = slots.homeImage || { aspectRatio: '4 / 3', label: 'Showcase Image' };

    const partitionRows = (list) => {
      const rows = [];
      let i = 0;
      const n = list.length;
      while (i < n) {
        const remaining = n - i;
        if (remaining === 1) {
          rows.push(list.slice(i, i + 1));
          i += 1;
        } else if (remaining === 2 || remaining === 4) {
          rows.push(list.slice(i, i + 2));
          i += 2;
        } else {
          rows.push(list.slice(i, i + 3));
          i += 3;
        }
      }
      return rows;
    };

    const renderBalancedRows = (list, itemClass = 'bc-image-grid-item') => {
      const rows = partitionRows(list);
      const hasThreeColRow = rows.some((row) => row.length === 3);
      return rows
        .map((row) => {
          const ratio =
            row.length === 1
              ? '16 / 9'
              : row.length === 2
                ? hasThreeColRow
                  ? '16 / 9'
                  : '4 / 3'
                : '4 / 3';
          return `<div class="bc-image-grid-row" data-cols="${row.length}" style="--bc-cols:${row.length};">${row
            .map((item) => ctx.renderImageSlot(item?.image, { ...slotDef, aspectRatio: ratio }, itemClass))
            .join('')}</div>`;
        })
        .join('');
    };

    if (layout === 'image-strip') {
      const ratio = items.length === 1 ? '16 / 9' : '4 / 3';
      return `<section class="bc-section"><div class="bc-container">
        <div class="bc-image-strip" data-count="${items.length}">${items
          .map((item) => ctx.renderImageSlot(item?.image, { ...slotDef, aspectRatio: ratio }, 'bc-image-strip-item'))
          .join('')}</div>
      </div></section>`;
    }

    if (layout === 'image-collage') {
      if (items.length === 1) {
        return `<section class="bc-section"><div class="bc-container">
          <div class="bc-image-collage">
            ${ctx.renderImageSlot(items[0]?.image, { ...slotDef, aspectRatio: '16 / 9' }, 'bc-image-collage-lead')}
          </div>
        </div></section>`;
      }
      if (items.length === 2) {
        return `<section class="bc-section"><div class="bc-container">
          <div class="bc-image-collage bc-image-collage-pair">
            ${ctx.renderImageSlot(items[0]?.image, { ...slotDef, aspectRatio: '3 / 2' }, 'bc-image-collage-lead')}
            ${ctx.renderImageSlot(items[1]?.image, { ...slotDef, aspectRatio: '4 / 3' }, 'bc-image-collage-fill')}
          </div>
        </div></section>`;
      }
      return `<section class="bc-section"><div class="bc-container">
        <div class="bc-image-collage">
          ${ctx.renderImageSlot(items[0]?.image, { ...slotDef, aspectRatio: '16 / 9' }, 'bc-image-collage-lead')}
          ${renderBalancedRows(items.slice(1), 'bc-image-collage-item')}
        </div>
      </div></section>`;
    }

    return `<section class="bc-section"><div class="bc-container">
      <div class="bc-image-grid">${renderBalancedRows(items, 'bc-image-grid-item')}</div>
    </div></section>`;
  }

  if (type === 'text') {
    const prose = proseOf(d.body);
    const head = `
      ${eyebrow(d.eyebrow)}
      <h2 class="bc-h1">${esc(d.heading || '')}</h2>
      ${d.lead ? `<p class="bc-lead">${esc(d.lead)}</p>` : ''}
    `;

    if (layout === 'text-split') {
      return `<section class="bc-section"><div class="bc-container bc-text-split">
        <div>${head}</div>
        <div class="bc-prose">${prose}</div>
      </div></section>`;
    }

    if (layout === 'text-statement') {
      return `<section class="bc-section"><div class="bc-container bc-text-statement">
        ${eyebrow(d.eyebrow)}
        <h2 class="bc-display">${esc(d.heading || '')}</h2>
        ${d.lead ? `<p class="bc-lead">${esc(d.lead)}</p>` : ''}
        <div class="bc-prose">${prose}</div>
      </div></section>`;
    }

    if (layout === 'text-columns') {
      return `<section class="bc-section"><div class="bc-container bc-text-columns">
        <div class="bc-text-columns-head">${head}</div>
        <div class="bc-prose bc-text-columns-body">${prose}</div>
      </div></section>`;
    }

    if (layout === 'text-narrow') {
      return `<section class="bc-section"><div class="bc-container bc-text-narrow">
        ${head}
        <div class="bc-prose">${prose}</div>
      </div></section>`;
    }

    return `<section class="bc-section"><div class="bc-container bc-text-centered">
      ${head}
      <div class="bc-prose">${prose}</div>
    </div></section>`;
  }

  if (type === 'stats') {
    const metrics = d.metrics || [];
    const metricCard = (m) => `<div class="bc-card" data-bc-no-edit="1"><div style="font-size:2.25rem; font-weight:700; color:hsl(var(--primary));">${esc(m.value)}</div><div class="bc-muted" style="margin-top:0.25rem; font-weight:500;">${esc(m.label)}</div></div>`;
    const metricPlain = (m) => `<div data-bc-no-edit="1"><div style="font-size:clamp(1.85rem, 3vw, 2.5rem); font-weight:700; letter-spacing:-0.02em;">${esc(m.value)}</div><div class="bc-muted" style="font-size:0.9rem; margin-top:0.25rem;">${esc(m.label)}</div></div>`;

    if (layout === 'stat-cards') {
      return `<section class="bc-section"><div class="bc-container">
        ${d.heading ? `<div class="bc-section-intro">${eyebrow(d.eyebrow)}<h2 class="bc-h1">${esc(d.heading)}</h2></div>` : ''}
        <div class="bc-grid" style="grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));">${metrics.map(metricCard).join('')}</div>
      </div></section>`;
    }

    if (layout === 'stat-editorial') {
      return `<section class="bc-section"><div class="bc-container bc-stat-editorial">
        <div>${eyebrow(d.eyebrow)}<h2 class="bc-h1">${esc(d.heading || 'Key Metrics')}</h2></div>
        <div class="bc-stat-editorial-list" data-bc-no-edit="1">${metrics
          .map((m) => `<div><span>${esc(m.value)}</span><p class="bc-muted">${esc(m.label)}</p></div>`)
          .join('')}</div>
      </div></section>`;
    }

    if (layout === 'stat-inline') {
      return `<section class="bc-section"><div class="bc-container bc-stat-inline" data-bc-no-edit="1">
        ${metrics.map((m) => `<div><strong>${esc(m.value)}</strong><span class="bc-muted">${esc(m.label)}</span></div>`).join('')}
      </div></section>`;
    }

    if (layout === 'stat-background') {
      return `<section class="bc-section bc-bg-section bc-stat-background">
        ${bgLayer(d.backgroundImage, slots.statsBackgroundImage || {})}
        <div class="bc-container bc-bg-content">
          ${d.heading ? `<div class="bc-stat-background-head">${eyebrow(d.eyebrow)}<h2 class="bc-h1">${esc(d.heading)}</h2></div>` : ''}
          <div class="bc-stat-background-grid" data-bc-no-edit="1">${metrics
            .map((m) => `<div><strong>${esc(m.value)}</strong><span>${esc(m.label)}</span></div>`)
            .join('')}</div>
        </div>
      </section>`;
    }

    return `<section class="bc-section bc-stat-bar">${metrics.map(metricPlain).join('')}</section>`;
  }

  if (type === 'testimonials') {
    const quotes = d.quotes || [];
    const card = (q) => `
      <blockquote class="bc-card" data-bc-no-edit="1" style="margin:0; display:flex; flex-direction:column; justify-content:space-between; gap:1.25rem;">
        <p style="margin:0; font-size:1.025rem; line-height:1.65;">“${esc(q.quote)}”</p>
        <footer><strong style="display:block; font-size:0.95rem;">${esc(q.author)}</strong><span class="bc-muted" style="font-size:0.825rem;">${esc(q.role || '')}</span></footer>
      </blockquote>`;
    let body = '';

    if (layout === 'quote-feature' && quotes.length > 0) {
      const [lead, ...rest] = quotes;
      body = `<blockquote class="bc-card bc-quote-feature" data-bc-no-edit="1">
        <p>“${esc(lead.quote)}”</p>
        <footer><strong>${esc(lead.author)}</strong> <span class="bc-muted">• ${esc(lead.role || '')}</span></footer>
      </blockquote>${rest.length ? `<div class="bc-grid">${rest.map(card).join('')}</div>` : ''}`;
    } else if (layout === 'quote-list') {
      body = `<div class="bc-quote-list" data-bc-no-edit="1">${quotes
        .map((q) => `<div><p>“${esc(q.quote)}”</p><div><strong>${esc(q.author)}</strong><span class="bc-muted">${esc(q.role || '')}</span></div></div>`)
        .join('')}</div>`;
    } else if (layout === 'quote-rail') {
      body = `<div class="bc-quote-rail" data-bc-no-edit="1">${quotes.map(card).join('')}</div>`;
    } else if (layout === 'quote-background') {
      const lead = quotes[0] || {};
      return `<section class="bc-section bc-bg-section bc-quote-background">
        ${bgLayer(d.backgroundImage, slots.testimonialsBackgroundImage || {})}
        <div class="bc-container bc-bg-content bc-quote-background-inner">
          ${eyebrow(d.eyebrow)}<h2 class="bc-h1">${esc(d.heading || '')}</h2>
          ${lead.quote ? `<blockquote data-bc-no-edit="1"><p>“${esc(lead.quote)}”</p><footer><strong>${esc(lead.author)}</strong> <span>${esc(lead.role || '')}</span></footer></blockquote>` : ''}
        </div>
      </section>`;
    } else {
      body = `<div class="bc-grid">${quotes.map(card).join('')}</div>`;
    }

    return `<section class="bc-section bc-section-muted"><div class="bc-container">
      <div class="bc-section-intro">${eyebrow(d.eyebrow)}<h2 class="bc-h1">${esc(d.heading || '')}</h2></div>
      ${body}
    </div></section>`;
  }

  if (type === 'team') {
    const members = d.members || [];
    const pDef = slots.memberPortrait || { aspectRatio: '4 / 5', objectPosition: 'top', label: 'Portrait' };
    const card = (m) => `
      <article class="bc-card" data-bc-no-edit="1" style="padding:0; overflow:hidden;">
        ${ctx.renderImageSlot(m.portrait, pDef)}
        <div style="padding:1.25rem;">
          <h3 style="margin:0 0 0.2rem; font-size:1.15rem;">${esc(m.name)}</h3>
          <div class="bc-muted" style="font-size:0.8rem; margin-bottom:0.5rem;">${esc(m.role)}</div>
          <p class="bc-muted" style="margin:0; font-size:0.9rem;">${esc(m.bio || '')}</p>
        </div>
      </article>`;
    const head = `<div class="bc-section-intro">${eyebrow(d.eyebrow)}<h2 class="bc-h1">${esc(d.heading || '')}</h2></div>`;
    let body = '';

    if (layout === 'team-list') {
      body = `<div class="bc-team-list" data-bc-no-edit="1">${members
        .map((m) => `<div class="bc-card bc-team-list-row">
          ${ctx.renderImageSlot(m.portrait, { ...pDef, aspectRatio: '1 / 1' })}
          <div><strong>${esc(m.name)}</strong><span class="bc-muted">${esc(m.role)}</span></div>
        </div>`)
        .join('')}</div>`;
    } else if (layout === 'team-editorial') {
      body = `<div class="bc-team-editorial" data-bc-no-edit="1">${members
        .map((m) => `<div class="bc-team-editorial-row">
          ${ctx.renderImageSlot(m.portrait, { ...pDef, aspectRatio: '1 / 1' })}
          <div><h3>${esc(m.name)}</h3><span class="bc-muted" style="font-size:0.8rem;">${esc(m.role)}</span><p class="bc-muted">${esc(m.bio || '')}</p></div>
        </div>`)
        .join('')}</div>`;
    } else if (layout === 'team-spotlight' && members.length > 0) {
      const [lead, ...rest] = members;
      body = `<div class="bc-card bc-split bc-team-spotlight" data-bc-no-edit="1">
        ${ctx.renderImageSlot(lead.portrait, pDef)}
        <div><span class="bc-muted" style="font-size:0.8rem;">${esc(lead.role)}</span><h3 class="bc-h2">${esc(lead.name)}</h3><p class="bc-lead">${esc(lead.bio || '')}</p></div>
      </div>${rest.length ? `<div class="bc-grid">${rest.map(card).join('')}</div>` : ''}`;
    } else if (layout === 'team-minimal') {
      body = `<div class="bc-team-minimal" data-bc-no-edit="1">${members
        .map((m) => `<div><strong>${esc(m.name)}</strong><span class="bc-muted">${esc(m.role)}</span><p class="bc-muted">${esc(m.bio || '')}</p></div>`)
        .join('')}</div>`;
    } else if (layout === 'team-background') {
      return `<section class="bc-section bc-team-background">
        <div class="bc-bg-section bc-team-background-head">
          ${bgLayer(d.backgroundImage, slots.teamBackgroundImage || {})}
          <div class="bc-container bc-bg-content">${eyebrow(d.eyebrow)}<h2 class="bc-h1">${esc(d.heading || '')}</h2></div>
        </div>
        <div class="bc-container bc-team-background-grid"><div class="bc-grid">${members.map(card).join('')}</div></div>
      </section>`;
    } else {
      body = `<div class="bc-grid">${members.map(card).join('')}</div>`;
    }

    return `<section class="bc-section"><div class="bc-container">${head}${body}</div></section>`;
  }

  if (type === 'pricing') {
    const tiers = d.tiers || [];
    const card = (t) => `
      <div class="bc-card bc-pricing-card ${t.featured ? 'bc-pricing-featured' : ''}" data-bc-no-edit="1">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong style="font-size:1.15rem;">${esc(t.name)}</strong>
          ${t.featured ? '<span class="bc-badge">Recommended</span>' : ''}
        </div>
        <div style="margin:1rem 0 0.35rem; font-size:2.25rem; font-weight:700;">${esc(t.price)}${t.period ? ` <span class="bc-muted" style="font-size:0.85rem; font-weight:400;">/ ${esc(t.period)}</span>` : ''}</div>
        <p class="bc-muted" style="margin:0 0 1.25rem; font-size:0.9rem;">${esc(t.description || '')}</p>
        <ul style="list-style:none; padding:0; margin:0 0 1.5rem; display:grid; gap:0.5rem; flex:1; font-size:0.9rem;">${(t.features || []).map((f) => `<li>✓ ${esc(f)}</li>`).join('')}</ul>
        ${t.ctaLabel ? `<a href="${esc(t.ctaHref || '/contact')}" class="bc-btn ${t.featured ? 'bc-btn-primary' : 'bc-btn-outline'}" style="width:100%; justify-content:center;">${esc(t.ctaLabel)}</a>` : ''}
      </div>`;
    const head = `<div class="bc-section-intro bc-section-intro-center">${eyebrow(d.eyebrow)}<h2 class="bc-h1">${esc(d.heading || '')}</h2>${d.description ? `<p class="bc-lead">${esc(d.description)}</p>` : ''}</div>`;
    let body = '';

    if (layout === 'pricing-list') {
      body = `<div class="bc-pricing-list" data-bc-no-edit="1">${tiers
        .map((t) => `<div class="bc-card bc-pricing-list-row"><div><strong>${esc(t.name)}</strong><p class="bc-muted">${esc(t.description || '')}</p></div><div><strong>${esc(t.price)}</strong><span class="bc-muted">/ ${esc(t.period || '')}</span></div></div>`)
        .join('')}</div>`;
    } else if (layout === 'pricing-compare') {
      body = `<div class="bc-pricing-compare" data-bc-no-edit="1">${tiers
        .map((t) => `<div class="bc-card"><div><strong>${esc(t.name)}</strong><div class="bc-pricing-compare-price">${esc(t.price)} <span class="bc-muted">/ ${esc(t.period || '')}</span></div></div><div class="bc-muted">${(t.features || []).map(esc).join(' • ')}</div></div>`)
        .join('')}</div>`;
    } else if (layout === 'pricing-minimal') {
      body = `<div class="bc-pricing-minimal" data-bc-no-edit="1">${tiers
        .map((t) => `<div><strong>${esc(t.name)}</strong><span>${esc(t.price)}</span><p class="bc-muted">${esc(t.description || '')}</p></div>`)
        .join('')}</div>`;
    } else if (layout === 'pricing-background') {
      return `<section class="bc-section bc-pricing-background">
        <div class="bc-bg-section bc-pricing-background-head">
          ${bgLayer(d.backgroundImage, slots.pricingBackgroundImage || {})}
          <div class="bc-container bc-bg-content">${eyebrow(d.eyebrow)}<h2 class="bc-h1">${esc(d.heading || '')}</h2>${d.description ? `<p class="bc-lead">${esc(d.description)}</p>` : ''}</div>
        </div>
        <div class="bc-container bc-pricing-background-grid"><div class="bc-grid">${tiers.map(card).join('')}</div></div>
      </section>`;
    } else {
      body = `<div class="bc-grid">${tiers.map(card).join('')}</div>`;
    }

    return `<section class="bc-section"><div class="bc-container">${head}${body}</div></section>`;
  }

  if (type === 'faq') {
    const items = d.items || [];
    const accordionHtml = items
      .map((it) => `<details class="bc-card bc-faq-item" data-bc-no-edit="1"><summary><span>${esc(it.question)}</span><span class="bc-muted">+</span></summary><p class="bc-muted">${esc(it.answer)}</p></details>`)
      .join('');
    const head = `<div class="bc-section-intro">${eyebrow(d.eyebrow)}<h2 class="bc-h1">${esc(d.heading || '')}</h2></div>`;

    if (layout === 'faq-two-column') {
      return `<section class="bc-section"><div class="bc-container">${head}<div class="bc-grid" data-bc-no-edit="1">${items
        .map((it) => `<div class="bc-card"><h3>${esc(it.question)}</h3><p class="bc-muted">${esc(it.answer)}</p></div>`)
        .join('')}</div></div></section>`;
    }

    if (layout === 'faq-editorial') {
      return `<section class="bc-section"><div class="bc-container bc-faq-editorial">${head}<div data-bc-no-edit="1">${items
        .map((it) => `<div class="bc-faq-editorial-row"><h3>${esc(it.question)}</h3><p class="bc-muted">${esc(it.answer)}</p></div>`)
        .join('')}</div></div></section>`;
    }

    if (layout === 'faq-split') {
      return `<section class="bc-section"><div class="bc-container bc-split bc-faq-split"><div>${eyebrow(d.eyebrow)}<h2 class="bc-h1">${esc(d.heading || '')}</h2></div><div>${accordionHtml}</div></div></section>`;
    }

    if (layout === 'faq-background') {
      return `<section class="bc-section bc-faq-background">
        <div class="bc-bg-section bc-faq-background-head">
          ${bgLayer(d.backgroundImage, slots.faqBackgroundImage || {})}
          <div class="bc-container bc-bg-content">${eyebrow(d.eyebrow)}<h2 class="bc-h1">${esc(d.heading || '')}</h2></div>
        </div>
        <div class="bc-container bc-faq-background-list">${accordionHtml}</div>
      </section>`;
    }

    return `<section class="bc-section"><div class="bc-container bc-faq-list">${head}${accordionHtml}</div></section>`;
  }

  if (type === 'cta-banner') {
    const slotDef = slots.ctaBannerImage || { aspectRatio: '16 / 9', label: 'Banner Image' };
    const copy = `
      ${eyebrow(d.eyebrow)}
      <h2 class="bc-h1">${esc(d.heading || '')}</h2>
      ${d.description ? `<p class="bc-lead">${esc(d.description)}</p>` : ''}
    `;

    if (layout === 'cta-split') {
      return `<section class="bc-section bc-section-muted"><div class="bc-container bc-split"><div>${copy}</div><div>${ctx.renderImageSlot(d.bannerImage, slotDef)}</div></div></section>`;
    }

    if (layout === 'cta-full') {
      return `<section class="bc-section bc-cta-full"><div class="bc-container"><div class="bc-cta-full-inner">${copy}</div></div></section>`;
    }

    if (layout === 'cta-background') {
      return `<section class="bc-section bc-bg-section bc-cta-background">
        ${bgLayer(d.bannerImage, slotDef)}
        <div class="bc-container bc-bg-content bc-cta-background-inner">${copy}</div>
      </section>`;
    }

    if (layout === 'cta-minimal') {
      return `<section class="bc-section"><div class="bc-container bc-cta-minimal">${copy}</div></section>`;
    }

    return `<section class="bc-section bc-section-muted"><div class="bc-container bc-cta-band">${copy}</div></section>`;
  }

  return '';
}
