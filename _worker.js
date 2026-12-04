// Notavello Pages Worker
// Injects _header.html and _footer.html into every HTML page request.
// Uses env.ASSETS to read static files — never fetch() the live domain.

const BLOG_GENERATOR_RATE_LIMIT = new Map();

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function safeEqual(a, b) {
  const left = String(a || '');
  const right = String(b || '');
  const max = Math.max(left.length, right.length);
  let diff = left.length ^ right.length;

  for (let i = 0; i < max; i += 1) {
    diff |= (left.charCodeAt(i) || 0) ^ (right.charCodeAt(i) || 0);
  }

  return diff === 0;
}

function getClientKey(request) {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for') ||
    'unknown'
  ).split(',')[0].trim();
}

function checkRateLimit(request) {
  const key = getClientKey(request);
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxAttempts = 5;
  const bucket = BLOG_GENERATOR_RATE_LIMIT.get(key) || { count: 0, resetAt: now + windowMs };

  if (bucket.resetAt <= now) {
    bucket.count = 0;
    bucket.resetAt = now + windowMs;
  }

  bucket.count += 1;
  BLOG_GENERATOR_RATE_LIMIT.set(key, bucket);

  // Opportunistic cleanup. Worker memory is best-effort, but this prevents
  // unbounded growth within a warm isolate.
  if (BLOG_GENERATOR_RATE_LIMIT.size > 500) {
    for (const [bucketKey, value] of BLOG_GENERATOR_RATE_LIMIT.entries()) {
      if (value.resetAt <= now) BLOG_GENERATOR_RATE_LIMIT.delete(bucketKey);
    }
  }

  return bucket.count <= maxAttempts;
}

async function parseJsonBody(request) {
  try {
    return await request.json();
  } catch (_) {
    return null;
  }
}

function getProvidedAdminSecret(request, body) {
  const auth = request.headers.get('authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }

  return (
    request.headers.get('x-notavello-admin-token') ||
    request.headers.get('x-admin-token') ||
    (body && (body.admin_token || body.password)) ||
    ''
  );
}

function normalizeBlogGeneratorPayload(body) {
  const topic = String((body && body.topic) || '').trim();
  const sourceContext = String((body && body.source_context) || '').trim();
  const dryRunValue = body ? body.dry_run : undefined;
  const dryRun = dryRunValue === undefined ? true : !(dryRunValue === false || dryRunValue === 'false');

  if (topic.length > 200) {
    return { error: 'Topic must be 200 characters or fewer.' };
  }

  if (sourceContext.length > 12000) {
    return { error: 'Source/context must be 12,000 characters or fewer.' };
  }

  return { topic, sourceContext, dryRun };
}

async function handleGenerateBlog(request, env) {
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Use POST.' }, 405);
  }

  if (!checkRateLimit(request)) {
    return jsonResponse({ ok: false, error: 'Too many requests. Try again shortly.' }, 429);
  }

  const body = await parseJsonBody(request);
  if (!body) {
    return jsonResponse({ ok: false, error: 'Request body must be valid JSON.' }, 400);
  }

  const expectedAdminSecret =
    env.BLOG_GENERATOR_ADMIN_TOKEN ||
    env.BLOG_GENERATOR_PASSWORD ||
    env.ADMIN_TOKEN ||
    env.ADMIN_PASSWORD ||
    '';

  if (!expectedAdminSecret) {
    return jsonResponse({ ok: false, error: 'Blog generator admin secret is not configured.' }, 500);
  }

  const providedAdminSecret = getProvidedAdminSecret(request, body);
  if (!safeEqual(providedAdminSecret, expectedAdminSecret)) {
    return jsonResponse({ ok: false, error: 'Unauthorized.' }, 401);
  }

  const payload = normalizeBlogGeneratorPayload(body);
  if (payload.error) {
    return jsonResponse({ ok: false, error: payload.error }, 400);
  }

  const githubToken =
    env.GITHUB_WORKFLOW_TOKEN ||
    env.GITHUB_ACTIONS_TOKEN ||
    env.GITHUB_TOKEN ||
    '';

  if (!githubToken) {
    return jsonResponse({ ok: false, error: 'GitHub workflow token is not configured.' }, 500);
  }

  const owner = env.GITHUB_REPO_OWNER || env.REPO_OWNER || 'skychael';
  const repo = env.GITHUB_REPO_NAME || env.REPO_NAME || 'notavello';
  const workflow = env.GITHUB_WORKFLOW_ID || env.GITHUB_WORKFLOW_FILE || 'generate-daily-post.yml';
  const ref = env.GITHUB_REF || env.GITHUB_BRANCH || 'main';

  const githubResponse = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/workflows/${encodeURIComponent(workflow)}/dispatches`,
    {
      method: 'POST',
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${githubToken}`,
        'content-type': 'application/json',
        'user-agent': 'notavello-blog-generator-worker',
        'x-github-api-version': '2022-11-28',
      },
      body: JSON.stringify({
        ref,
        inputs: {
          topic: payload.topic,
          source_context: payload.sourceContext,
          dry_run: payload.dryRun ? 'true' : 'false',
        },
      }),
    }
  );

  if (!githubResponse.ok) {
    const text = await githubResponse.text();
    return jsonResponse({
      ok: false,
      error: `GitHub workflow dispatch failed with HTTP ${githubResponse.status}.`,
      details: text.slice(0, 1000),
    }, 502);
  }

  return jsonResponse({
    ok: true,
    message: payload.dryRun
      ? 'Dry run started in GitHub Actions.'
      : 'Blog generation started in GitHub Actions.',
    dry_run: payload.dryRun,
  }, 202);
}

// ── CheckOnKin card for The Export ───────────────────────────────────────────
// Every article in /pages/blog/<slug>/ gets one card above its footer. The
// angle follows the article's tag, so a cron article hears about heartbeat
// checks and a privacy article hears about monitoring without surveillance.
// Remove this block and the one call in fetch() to take the card off the site.

const CHECKONKIN_LINKS = {
  site: 'https://checkonkin.com/?utm_source=notavello&utm_medium=the-export&utm_campaign=checkonkin-card',
  appStore: 'https://apps.apple.com/app/id6839417655',
  googlePlay: 'https://play.google.com/store/apps/details?id=com.phonewatch&referrer=utm_source%3Dnotavello%26utm_medium%3Dthe-export%26utm_campaign%3Dcheckonkin-card',
};

const CHECKONKIN_ANGLES = {
  ops: {
    title: 'A heartbeat check, for people',
    body: 'You would never run a scheduled job without an alert for missed runs. CheckOnKin does the same for a parent who lives alone: their phone checks in quietly each day, and the family hears about it if a check-in doesn’t arrive. No location tracking, no camera, nothing to wear.',
  },
  privacy: {
    title: 'Checking on Mom without watching her',
    body: 'Most elderly monitoring means cameras, GPS or a pendant. CheckOnKin shares one thing: whether your parent’s phone has checked in. No location, no camera, and never what they did or which apps they used. They also get an “I’m OK” button and a one-slide SOS.',
  },
  energy: {
    title: 'When the weather turns, check on the people who live alone',
    body: 'Energy prices make the headlines, but for an older parent living alone, a cold snap, a heat wave or a power cut is the real worry. CheckOnKin gives families a quiet daily check-in from a parent’s phone, an “I’m OK” button and a one-slide SOS, so you know they’re fine without calling every morning.',
  },
  general: {
    title: 'Not everything needs AI. Some things need a daily “I’m OK.”',
    body: 'We built CheckOnKin for families with a parent who lives alone. Their phone checks in on its own each day, they can tap “I’m OK” or slide for SOS, and you see it all on a simple family dashboard. No location tracking, no camera, no wearable.',
  },
};

const CHECKONKIN_TAG_ANGLE = {
  'automation': 'ops',
  'developer tools': 'ops',
  'apis': 'ops',
  'cloud basics': 'ops',
  'git and github': 'ops',
  'software troubleshooting': 'ops',
  'linux': 'ops',
  'operating systems': 'ops',
  'privacy': 'privacy',
  'privacy basics': 'privacy',
  'safe cybersecurity': 'privacy',
  'browsers': 'privacy',
  'energy': 'energy',
  'consumer prices': 'energy',
  'insurance': 'energy',
  'insurance work': 'energy',
};

const CHECKONKIN_STYLE = `<style>
.ck-card{margin:56px 0 0;padding:26px 28px;border:1px solid var(--border,#E2E8F0);border-radius:var(--radius-sm,12px);background:#FFF7F5;display:flex;gap:20px;align-items:flex-start}
.ck-icon{flex:0 0 52px;height:52px;border-radius:14px;background:linear-gradient(135deg,#FF6B5B,#E8483A);display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(232,72,58,.3)}
.ck-kicker{font-size:.65rem;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#C2410C;margin:0 0 6px}
.ck-title{font-family:'Lora',serif;font-size:1.2rem;font-weight:600;color:var(--ink,#0F172A);line-height:1.3;margin:0 0 10px}
.ck-body{font-size:.92rem;line-height:1.7;color:var(--ink-muted,#475569);margin:0 0 16px}
.ck-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.ck-btn{display:inline-flex;align-items:center;padding:9px 16px;border-radius:10px;background:#1F2937;color:#fff;font-size:.8rem;font-weight:600;text-decoration:none}
.ck-btn:hover{opacity:.88}
.ck-site{font-size:.8rem;font-weight:600;color:#C2410C;text-decoration:none;margin-left:4px}
.ck-site:hover{text-decoration:underline}
@media (max-width:560px){.ck-card{flex-direction:column;padding:22px}}
</style>`;

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function checkOnKinCard(tag) {
  const key = CHECKONKIN_TAG_ANGLE[String(tag || '').trim().toLowerCase()] || 'general';
  const angle = CHECKONKIN_ANGLES[key];
  return `${CHECKONKIN_STYLE}
<aside class="ck-card" aria-label="CheckOnKin, an app from Notavello" data-ck-angle="${key}">
  <div class="ck-icon" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 24 24" fill="#fff"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.4.7-1.2 2.2-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/><path d="M8.2 12.1l2.6 2.6 5-5.2" stroke="#E8483A" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
  <div>
    <p class="ck-kicker">From the Notavello workshop</p>
    <p class="ck-title">${escapeHtml(angle.title)}</p>
    <p class="ck-body">${escapeHtml(angle.body)}</p>
    <div class="ck-actions">
      <a class="ck-btn" href="${CHECKONKIN_LINKS.appStore}" rel="noopener">Download on the App Store</a>
      <a class="ck-btn" href="${CHECKONKIN_LINKS.googlePlay}" rel="noopener">Get it on Google Play</a>
      <a class="ck-site" href="${CHECKONKIN_LINKS.site}">checkonkin.com &rarr;</a>
    </div>
  </div>
</aside>
`;
}

function addCheckOnKinCard(html, path) {
  if (!/^\/pages\/blog\/[^/]+\/(index\.html)?$/.test(path)) return html;
  if (path.startsWith('/pages/blog/all-posts/')) return html;
  if (html.includes('class="ck-card"')) return html;
  const anchor = '<div class="post-footer">';
  const at = html.indexOf(anchor);
  if (at === -1) return html;
  const tagMatch = html.match(/<span class="post-tag">([^<]*)<\/span>/);
  return html.slice(0, at) + checkOnKinCard(tagMatch ? tagMatch[1] : '') + '\n  ' + html.slice(at);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/api/generate-blog') {
      return handleGenerateBlog(request, env);
    }

    // Only process GET requests for HTML pages
    if (request.method !== 'GET') {
      return env.ASSETS.fetch(request);
    }

    // Only process paths that look like HTML pages (no file extension or .html)
    const path = url.pathname;
    const isHtmlRequest =
      path.endsWith('/') ||
      path.endsWith('.html') ||
      !path.includes('.');

    if (!isHtmlRequest) {
      return env.ASSETS.fetch(request);
    }

    // Fetch the requested page from assets
    const pageResponse = await env.ASSETS.fetch(request);

    // Only process successful HTML responses
    const contentType = pageResponse.headers.get('content-type') || '';
    if (!pageResponse.ok || !contentType.includes('text/html')) {
      return pageResponse;
    }

    let html = await pageResponse.text();

    // Only bother if the page actually has our placeholders
    if (!html.includes('<!--HEADER-->') && !html.includes('<!--FOOTER-->')) {
      const withCard = addCheckOnKinCard(html, path);
      if (withCard === html) return new Response(html, pageResponse);
      const cardHeaders = new Headers(pageResponse.headers);
      cardHeaders.set('content-type', 'text/html; charset=utf-8');
      cardHeaders.delete('content-length');
      return new Response(withCard, { status: pageResponse.status, headers: cardHeaders });
    }

    // Fetch header and footer from assets (not HTTP — no Error 1000 loop)
    let header = '';
    let footer = '';

    try {
      const headerRes = await env.ASSETS.fetch(new Request(`${url.origin}/_header.html`));
      if (headerRes.ok) header = await headerRes.text();
    } catch (e) {}

    try {
      const footerRes = await env.ASSETS.fetch(new Request(`${url.origin}/_footer.html`));
      if (footerRes.ok) footer = await footerRes.text();
    } catch (e) {}

    // Replace placeholders
    if (header) html = html.replace('<!--HEADER-->', header);
    if (footer) html = html.replace('<!--FOOTER-->', footer);

    html = addCheckOnKinCard(html, path);

    // Return with original headers preserved
    const newHeaders = new Headers(pageResponse.headers);
    newHeaders.set('content-type', 'text/html; charset=utf-8');

    return new Response(html, {
      status: pageResponse.status,
      headers: newHeaders,
    });
  }
};
