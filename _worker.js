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

// ── CheckOnKin pieces for The Export ─────────────────────────────────────────
// Every article in /pages/blog/<slug>/ gets one short caregiving piece above
// its footer: a useful mini-article about checking on someone who lives alone,
// then a clearly labelled line about CheckOnKin. There are thirteen pieces. Each article
// draws from a pool that suits its tag, and the slug picks the piece, so an
// article always shows the same one while the site as a whole cycles all ten.
// Claims about CheckOnKin must stay true to the app: automatic daily check-ins,
// "I'm OK", one-slide SOS, call requests, daily summary emails, check-in
// deadline alerts. No location, no camera, no fall detection.
// Remove this block and the two calls to addCheckOnKinCard() in fetch() to
// take the pieces off the site.

const CHECKONKIN_LINKS = {
  site: 'https://checkonkin.com/?utm_source=notavello&utm_medium=the-export&utm_campaign=checkonkin-piece',
  appStore: 'https://apps.apple.com/app/id6839417655',
  googlePlay: 'https://play.google.com/store/apps/details?id=com.phonewatch&referrer=utm_source%3Dnotavello%26utm_medium%3Dthe-export%26utm_campaign%3Dcheckonkin-piece',
};

const CHECKONKIN_PIECES = {
  heartbeat: {
    title: 'Your servers have a heartbeat check. Does your mom?',
    body: [
      'In operations, silence is a signal. A job that stops reporting gets flagged before anyone notices the missing data. Families looking after an elderly parent who lives alone usually do the opposite: they rely on “call me if you need anything,” which only works when the person who needs help is able to call.',
      'A missed check-in alert turns that around. If the expected “I’m fine” doesn’t arrive, someone asks a question early, while it’s still a question and not an emergency.',
    ],
    pitch: 'CheckOnKin puts that heartbeat on your parent’s phone. It checks in on its own each day, and you can set a time for an “I’m OK” so the family is emailed and texted if it doesn’t come.',
  },
  plan: {
    title: '“Call me if you need anything” is not a safety plan',
    body: [
      'Falls, sudden illness and confusion are exactly the moments when an older person can’t pick up the phone. A real plan answers three questions: who checks in, how often, and what happens when there’s no answer.',
      'Write it down. Give a nearby neighbor or friend a key. Post the important numbers by the phone. And agree on how long silence is allowed to last before someone goes round.',
    ],
    pitch: 'CheckOnKin covers the “how often” part: a quiet daily check-in from your parent’s phone, a one-slide SOS that texts the family, and an alert if an expected check-in is missed.',
  },
  privacy: {
    title: 'Checking on Mom without watching her',
    body: [
      'Most elderly monitoring means cameras, GPS tracking or a pendant, and many older parents say no, with good reason. Being watched in your own home doesn’t feel like help.',
      'Start by asking your parent what they’re comfortable with, then collect the least information that answers the real question: are they up and about today? Monitoring someone agrees to beats monitoring they quietly switch off.',
    ],
    pitch: 'CheckOnKin was built that way. It shares whether your parent’s phone has checked in, with no location, no camera, and never what they did or which apps they used.',
  },
  weather: {
    title: 'When the weather turns, check on the people who live alone',
    body: [
      'Heat waves and cold snaps are hardest on older adults, and some common medications make it harder for the body to handle heat. People living alone are the most likely to go unnoticed.',
      'During extreme weather, check in more often than usual: by phone, through a neighbor, or in person. Make sure the heating or cooling actually works, and agree on a backup place to go if it fails.',
    ],
    pitch: 'With CheckOnKin, your parent can tap “I’m OK” once and the whole family knows, or slide once for SOS if they need help.',
  },
  outage: {
    title: 'A power-cut plan for a parent who lives alone',
    body: [
      'Long outages are more than an inconvenience for an older person on their own. Keep a charged battery pack and a flashlight within reach, and keep a list of important numbers on paper, not just in the phone.',
      'If your parent relies on powered medical equipment, ask their utility about a medical priority or medical baseline program. Many utilities keep a list of customers to contact first.',
    ],
    pitch: 'After the storm, one tap on “I’m OK” in CheckOnKin tells the whole family at once, without five separate phone calls.',
  },
  pendant: {
    title: 'Check-in app or medical alert pendant?',
    body: [
      'A medical alert pendant is the right tool for falls. Many detect them automatically and connect to a call center. But they usually carry a monthly fee, and they only help if your parent is wearing one.',
      'A daily check-in app uses the phone your parent already carries, and it notices the quiet days, when nothing dramatic happened but something still isn’t right. Plenty of families use both.',
    ],
    pitch: 'CheckOnKin is the check-in half. It doesn’t detect falls, but it confirms each day that your parent’s phone has checked in and gives them a one-slide SOS.',
  },
  distance: {
    title: 'Caring for a parent from far away',
    body: [
      'Long-distance caregiving works best with people on the ground: a neighbor, a friend, someone from their faith community. Agree on who they call first if something seems off.',
      'Many areas also run free telephone reassurance programs that call older adults each day. Your local Area Agency on Aging can point you to one: search the <a href="https://eldercare.acl.gov" rel="noopener">Eldercare Locator</a> or call 1-800-677-1116.',
    ],
    pitch: 'CheckOnKin adds a daily signal you can see from anywhere, on a simple family dashboard in any web browser.',
  },
  calls: {
    title: 'Stop making the daily “just checking” call',
    body: [
      'A daily call to confirm a parent is alive quietly turns into roll call. They feel monitored, you feel anxious when they don’t pick up, and the actual conversation gets squeezed out.',
      'Let something else answer “are you OK?” so your calls can go back to being about grandchildren, gardens and gossip.',
    ],
    pitch: 'CheckOnKin answers that question in the background: your parent’s phone checks in on its own, and they can tap “I’m OK” or ask for a call whenever they like.',
  },
  trend: {
    title: 'What the “Are You Dead?” app got right',
    body: [
      'Early in 2026 a Chinese app called “Are You Dead?” went viral and climbed the charts in the US and Australia. Its idea was simple: check in every couple of days, and an emergency contact is alerted if you don’t.',
      'The name put plenty of people off, but the demand was real. More people than ever live alone, and their families want a light, reliable safety net, not round-the-clock surveillance.',
    ],
    pitch: 'CheckOnKin is that safety net, made for families: a quiet daily check-in, an “I’m OK” button, and a one-slide SOS.',
  },
  signs: {
    title: 'Signs a parent living alone needs more support',
    body: [
      'Watch for small changes: piles of unopened mail, spoiled food in the fridge, missed medication, new scrapes on the car, weight loss, or bills going unpaid. One alone means little. A pattern is worth a gentle conversation.',
      'Have that conversation early, while your parent can shape the plan. Tools help, but they don’t replace visits.',
    ],
    pitch: 'CheckOnKin can be part of that plan. A daily summary email shows how your parent’s phone has been checking in, so changes in routine are easier to notice.',
  },
  // Beyond aging parents: people who choose to share with their family.
  // Aimed at teens and adults who install it themselves, never young children.
  pregnancy: {
    kicker: 'Family, briefly',
    title: 'The last weeks of pregnancy, without the flood of “any news?” texts',
    body: [
      'In the last weeks of pregnancy, every quiet hour can set off a round of “Are you OK? Anything happening?” messages from parents, in-laws and friends. It comes from love, but it adds up, especially when a partner is at work or travelling.',
      'Agree on a plan before the due date: who hears first when labor starts, who can come round at short notice, and how she can tell everyone she’s fine without answering ten messages. For anything medical, her midwife, doctor or 911 always comes first.',
    ],
    pitch: 'CheckOnKin lets her tap “I’m OK” once so the whole family knows, ask someone to call when it suits her, or slide once for an SOS that texts the family at the same time. She installs it and chooses who sees it.',
  },
  teen: {
    kicker: 'Family, briefly',
    title: 'Home alone after school, without tracking their location',
    body: [
      'The first year a teenager comes home to an empty house, most parents want one thing at around four o’clock: to know they made it. Location-sharing apps answer that, but many teens resent being followed all day, and the arguments can cost more trust than they buy.',
      'Agree on something lighter together: a time they’ll let you know they’re home, who they call if something goes wrong, and what happens if you don’t hear from them. Teens tend to keep rules they helped write.',
    ],
    pitch: 'With CheckOnKin, your teen taps “I’m OK” when they get in, and you can set a time so you’re emailed and texted if it doesn’t come. No location tracking, and they install it and agree to it on their own phone.',
  },
  movedout: {
    kicker: 'Family, briefly',
    title: 'When they move out: staying close without hovering',
    body: [
      'Whether it’s a first apartment or a college dorm, the first months away are when parents worry most and grown children most want to prove they’re fine. Daily calls feel like checking up. Silence feels worse.',
      'Agree on a light rhythm that respects their independence: a quick sign of life most days, a real conversation once a week, and a clear way to raise the alarm if something goes wrong. The same idea works for anyone who lives alone, at any age.',
    ],
    pitch: 'CheckOnKin gives them a one-tap “I’m OK”, a one-slide SOS that texts the family, and a way to ask you to call when it suits them. They install it and choose what to share.',
  },
};

// Pools by article tag. Anything not listed draws from every piece.
// The three newer audiences (pregnancy, teen, movedout) appear in about a
// fifth of articles; aging parents stay the main message.
const CHECKONKIN_TAG_POOL = {
  'automation': ['heartbeat', 'plan', 'calls', 'signs', 'movedout'],
  'developer tools': ['heartbeat', 'plan', 'calls', 'signs', 'movedout'],
  'apis': ['heartbeat', 'plan', 'calls', 'signs', 'movedout'],
  'cloud basics': ['heartbeat', 'plan', 'calls', 'signs', 'movedout'],
  'git and github': ['heartbeat', 'plan', 'calls', 'signs', 'movedout'],
  'software troubleshooting': ['heartbeat', 'plan', 'calls', 'signs', 'movedout'],
  'linux': ['heartbeat', 'plan', 'calls', 'signs', 'movedout'],
  'operating systems': ['heartbeat', 'plan', 'calls', 'signs', 'movedout'],
  'privacy': ['privacy', 'pendant', 'calls', 'teen'],
  'privacy basics': ['privacy', 'pendant', 'calls', 'teen'],
  'safe cybersecurity': ['privacy', 'pendant', 'plan', 'teen'],
  'browsers': ['privacy', 'pendant', 'calls', 'teen'],
  'energy': ['weather', 'outage', 'distance', 'plan', 'pregnancy'],
  'consumer prices': ['pendant', 'weather', 'outage', 'pregnancy'],
  'insurance': ['pendant', 'plan', 'signs', 'pregnancy'],
  'insurance work': ['pendant', 'plan', 'signs', 'pregnancy'],
  'everyday ai': ['privacy', 'calls', 'distance', 'teen', 'movedout'],
};

const CHECKONKIN_STYLE = `<style>
.ck-card{margin:56px 0 0;padding:28px 30px;border:1px solid var(--border,#E2E8F0);border-radius:var(--radius-sm,12px);background:#FFF9F7}
.ck-kicker{font-size:.65rem;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#C2410C;margin:0 0 8px}
.ck-title{font-family:'Lora',serif;font-size:1.25rem;font-weight:600;color:var(--ink,#0F172A);line-height:1.3;margin:0 0 12px}
.ck-body p{font-size:.93rem;line-height:1.75;color:var(--ink-muted,#475569);margin:0 0 12px}
.ck-body a{color:#C2410C}
.ck-pitch{display:flex;gap:16px;align-items:flex-start;margin-top:18px;padding-top:18px;border-top:1px solid #F3D9D2}
.ck-icon{flex:0 0 44px;height:44px;border-radius:12px;background:linear-gradient(135deg,#FF6B5B,#E8483A);display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(232,72,58,.3)}
.ck-pitch-text{font-size:.9rem;line-height:1.65;color:var(--ink,#0F172A);margin:0 0 12px}
.ck-pitch-text strong{color:#C2410C}
.ck-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.ck-btn{display:inline-flex;align-items:center;padding:9px 16px;border-radius:10px;background:#1F2937;color:#fff;font-size:.8rem;font-weight:600;text-decoration:none}
.ck-btn:hover{opacity:.88}
.ck-site{font-size:.8rem;font-weight:600;color:#C2410C;text-decoration:none;margin-left:4px}
.ck-site:hover{text-decoration:underline}
@media (max-width:560px){.ck-card{padding:22px}.ck-pitch{flex-direction:column}}
</style>`;

function checkOnKinPick(tag, slug) {
  const pool = CHECKONKIN_TAG_POOL[String(tag || '').trim().toLowerCase()] || Object.keys(CHECKONKIN_PIECES);
  let hash = 0;
  for (const ch of String(slug || '')) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[hash % pool.length];
}

function checkOnKinCard(tag, slug) {
  const key = checkOnKinPick(tag, slug);
  const piece = CHECKONKIN_PIECES[key];
  return `${CHECKONKIN_STYLE}
<aside class="ck-card" aria-label="${piece.kicker || 'Caregiving, briefly'}: a note from the makers of CheckOnKin" data-ck-piece="${key}">
  <p class="ck-kicker">${piece.kicker || 'Caregiving, briefly'}</p>
  <p class="ck-title">${piece.title}</p>
  <div class="ck-body">${piece.body.map((p) => `<p>${p}</p>`).join('')}</div>
  <div class="ck-pitch">
    <div class="ck-icon" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="#fff"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.4.7-1.2 2.2-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/><path d="M8.2 12.1l2.6 2.6 5-5.2" stroke="#E8483A" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <div>
      <p class="ck-pitch-text"><strong>Our app:</strong> ${piece.pitch}</p>
      <div class="ck-actions">
        <a class="ck-btn" href="${CHECKONKIN_LINKS.appStore}" rel="noopener">Download on the App Store</a>
        <a class="ck-btn" href="${CHECKONKIN_LINKS.googlePlay}" rel="noopener">Get it on Google Play</a>
        <a class="ck-site" href="${CHECKONKIN_LINKS.site}">checkonkin.com &rarr;</a>
      </div>
    </div>
  </div>
</aside>
`;
}

function addCheckOnKinCard(html, path) {
  const match = path.match(/^\/pages\/blog\/([^/]+)\/(index\.html)?$/);
  if (!match || match[1] === 'all-posts') return html;
  if (html.includes('class="ck-card"')) return html;
  const anchor = '<div class="post-footer">';
  const at = html.indexOf(anchor);
  if (at === -1) return html;
  const tagMatch = html.match(/<span class="post-tag">([^<]*)<\/span>/);
  return html.slice(0, at) + checkOnKinCard(tagMatch ? tagMatch[1] : '', match[1]) + '\n  ' + html.slice(at);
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
