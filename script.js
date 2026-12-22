(() => {
  const cfg = window.PORTFOLIO_CONFIG || {};
  const params = new URLSearchParams(location.search);
  const USER = params.get("user") || cfg.githubUser;
  const API = "https://api.github.com";
  const CACHE_MIN = 30; // minutos de caché para no gastar el límite de la API (60 req/h sin token)

  const LANG_COLORS = {
    JavaScript: "#f1e05a", TypeScript: "#3178c6", Python: "#3572A5", Java: "#b07219",
    HTML: "#e34c26", CSS: "#563d7c", SCSS: "#c6538c", "C#": "#178600", "C++": "#f34b7d",
    C: "#555555", Go: "#00ADD8", Rust: "#dea584", PHP: "#4F5D95", Ruby: "#701516",
    Kotlin: "#A97BFF", Swift: "#F05138", Dart: "#00B4AB", Shell: "#89e051", Vue: "#41b883",
    Svelte: "#ff3e00", Lua: "#000080", "Jupyter Notebook": "#DA5B0B", Dockerfile: "#384d54",
    GDScript: "#355570", Astro: "#ff5a03",
  };
  const langColor = (l) => LANG_COLORS[l] || "#8b98a9";

  const $ = (s) => document.querySelector(s);
  const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const icons = {
    repo: '<svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor"><path d="M2 2.5A2.5 2.5 0 014.5 0h8.75a.75.75 0 01.75.75v12.5a.75.75 0 01-.75.75h-2.5a.75.75 0 010-1.5h1.75v-2h-8a1 1 0 00-.714 1.7.75.75 0 11-1.072 1.05A2.495 2.495 0 012 11.5v-9zm10.5-1h-8a1 1 0 00-1 1v6.708A2.486 2.486 0 014.5 9h8V1.5zM5 12.25v3.25a.25.25 0 00.4.2l1.45-1.087a.25.25 0 01.3 0L8.6 15.7a.25.25 0 00.4-.2v-3.25a.25.25 0 00-.25-.25h-3.5a.25.25 0 00-.25.25z"/></svg>',
    star: '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><path d="M8 .25a.75.75 0 01.673.418l1.882 3.815 4.21.612a.75.75 0 01.416 1.279l-3.046 2.97.719 4.192a.75.75 0 01-1.088.791L8 12.347l-3.766 1.98a.75.75 0 01-1.088-.79l.72-4.194L.818 6.374a.75.75 0 01.416-1.28l4.21-.611L7.327.668A.75.75 0 018 .25z"/></svg>',
    fork: '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><path d="M5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm0 2.122a2.25 2.25 0 10-1.5 0v.878A2.25 2.25 0 005.75 8.5h1.5v2.128a2.251 2.251 0 101.5 0V8.5h1.5a2.25 2.25 0 002.25-2.25v-.878a2.25 2.25 0 10-1.5 0v.878a.75.75 0 01-.75.75h-4.5A.75.75 0 015 6.25v-.878zm3.75 7.378a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm3-8.75a.75.75 0 100-1.5.75.75 0 000 1.5z"/></svg>',
  };

  // ---------- Datos ----------
  async function cachedFetch(url) {
    const key = "gh:" + url;
    try {
      const hit = JSON.parse(localStorage.getItem(key) || "null");
      if (hit && Date.now() - hit.t < CACHE_MIN * 60e3) return hit.d;
    } catch {}
    const res = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
    if (!res.ok) {
      // Si falla (p.ej. límite de la API), usa la caché vieja si existe
      const stale = JSON.parse(localStorage.getItem(key) || "null");
      if (stale) return stale.d;
      throw new Error(res.status === 404 ? "Usuario no encontrado" : res.status === 403 ? "Límite de la API de GitHub alcanzado, intenta más tarde" : "Error " + res.status);
    }
    const d = await res.json();
    try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), d })); } catch {}
    return d;
  }

  async function loadRepos() {
    let all = [], page = 1;
    while (page <= 5) {
      const batch = await cachedFetch(`${API}/users/${USER}/repos?per_page=100&page=${page}&sort=updated`);
      all = all.concat(batch);
      if (batch.length < 100) break;
      page++;
    }
    const hidden = new Set((cfg.hidden || []).map((n) => n.toLowerCase()));
    return all.filter((r) => (cfg.showForks || !r.fork) && !r.archived && !hidden.has(r.name.toLowerCase()) && r.name.toLowerCase() !== USER.toLowerCase());
  }

  // ---------- Render ----------
  function timeAgo(date) {
    const s = (Date.now() - new Date(date)) / 1000;
    const units = [["año", 31536000], ["mes", 2592000], ["día", 86400], ["hora", 3600], ["minuto", 60]];
    for (const [u, sec] of units) {
      const n = Math.floor(s / sec);
      if (n >= 1) return `hace ${n} ${u}${n > 1 ? (u === "mes" ? "es" : "s") : ""}`;
    }
    return "justo ahora";
  }

  function card(r, featured = false, i = 0) {
    const topics = (r.topics || []).slice(0, featured ? 6 : 4).map((t) => `<span class="tag">${esc(t)}</span>`).join("");
    return `
      <article class="card ${featured ? "featured" : ""}" style="animation-delay:${Math.min(i, 12) * 40}ms">
        <div class="card-head">${icons.repo}<h3><a href="${r.html_url}" target="_blank" rel="noopener">${esc(r.name)}</a></h3></div>
        <p class="desc">${esc(r.description || "Sin descripción.")}</p>
        ${topics ? `<div class="topics">${topics}</div>` : ""}
        <div class="meta">
          ${r.language ? `<span><i class="dot" style="background:${langColor(r.language)}"></i>${esc(r.language)}</span>` : ""}
          <span>${icons.star}${r.stargazers_count}</span>
          <span>${icons.fork}${r.forks_count}</span>
          <span>${timeAgo(r.pushed_at)}</span>
        </div>
        <div class="card-links">
          <a href="${r.html_url}" target="_blank" rel="noopener">código →</a>
          ${r.homepage ? `<a href="${esc(r.homepage)}" target="_blank" rel="noopener">demo ↗</a>` : ""}
        </div>
      </article>`;
  }

  function renderProfile(u, repos) {
    const name = cfg.name || u.name || u.login;
    document.title = `${name} · Portafolio`;
    $("#hero-name").innerHTML = `${esc(name)}<span class="cursor">_</span>`;
    $("#hero-role").textContent = "> " + (cfg.role || "Desarrollador");
    $("#hero-bio").textContent = cfg.bio || u.bio || `Estos son algunos de los proyectos en los que he trabajado. Todos están en GitHub.`;
    $("#nav-user").textContent = u.login;
    $("#avatar").src = u.avatar_url;
    $("#gh-link").href = u.html_url;
    $("#stat-repos").textContent = u.public_repos;
    $("#stat-stars").textContent = repos.reduce((a, r) => a + r.stargazers_count, 0);
    $("#stat-followers").textContent = u.followers;

    const counts = {};
    repos.forEach((r) => r.language && (counts[r.language] = (counts[r.language] || 0) + 1));
    $("#top-langs").innerHTML = Object.entries(counts)
      .sort((a, b) => b[1] - a[1]).slice(0, 6)
      .map(([l]) => `<span class="tag" style="color:${langColor(l)};border-color:${langColor(l)}55;background:${langColor(l)}14">${esc(l)}</span>`)
      .join("");

    renderContact(u);
  }

  function renderContact(u) {
    const c = cfg.contact || {};
    const links = [];
    if (c.email || u.email) links.push(`<a class="btn btn-primary" href="mailto:${esc(c.email || u.email)}">✉ Escríbeme</a>`);
    if (c.emailUni) links.push(`<a class="btn btn-ghost" href="mailto:${esc(c.emailUni)}">✉ Correo UES</a>`);
    links.push(`<a class="btn btn-ghost" href="${u.html_url}" target="_blank" rel="noopener">GitHub</a>`);
    if (c.linkedin) links.push(`<a class="btn btn-ghost" href="${esc(c.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>`);
    if (c.twitter) links.push(`<a class="btn btn-ghost" href="${esc(c.twitter)}" target="_blank" rel="noopener">X / Twitter</a>`);
    const web = c.website || u.blog;
    if (web) links.push(`<a class="btn btn-ghost" href="${esc(web.startsWith("http") ? web : "https://" + web)}" target="_blank" rel="noopener">Web</a>`);
    $("#contact-links").innerHTML = links.join("");
  }

  function renderFeatured(repos) {
    const wanted = (cfg.featured || []).map((n) => n.toLowerCase());
    let list = wanted.length
      ? wanted.map((n) => repos.find((r) => r.name.toLowerCase() === n)).filter(Boolean)
      : [...repos].sort((a, b) => b.stargazers_count - a.stargazers_count || new Date(b.pushed_at) - new Date(a.pushed_at)).slice(0, 3);
    $("#featured").innerHTML = list.map((r, i) => card(r, true, i)).join("") || `<p class="empty">Aún no hay proyectos.</p>`;
  }

  const state = { q: "", lang: "Todos", sort: "updated" };

  function renderFilters(repos) {
    const langs = ["Todos", ...new Set(repos.map((r) => r.language).filter(Boolean))];
    $("#filters").innerHTML = langs.map((l) =>
      `<button class="chip ${l === state.lang ? "active" : ""}" data-lang="${esc(l)}">
        ${l !== "Todos" ? `<i class="dot" style="background:${langColor(l)}"></i>` : ""}${esc(l)}
      </button>`).join("");
  }

  function renderGrid(repos) {
    const q = state.q.toLowerCase();
    let list = repos.filter((r) =>
      (state.lang === "Todos" || r.language === state.lang) &&
      (!q || r.name.toLowerCase().includes(q) || (r.description || "").toLowerCase().includes(q) || (r.topics || []).some((t) => t.includes(q))));
    const sorters = {
      updated: (a, b) => new Date(b.pushed_at) - new Date(a.pushed_at),
      stars: (a, b) => b.stargazers_count - a.stargazers_count,
      name: (a, b) => a.name.localeCompare(b.name),
    };
    list.sort(sorters[state.sort]);
    $("#repos").innerHTML = list.map((r, i) => card(r, false, i)).join("");
    $("#empty").hidden = list.length > 0;
  }

  function showError(msg) {
    $("#hero-name").innerHTML = `Ups<span class="cursor">_</span>`;
    $("#hero-bio").textContent = "";
    const html = `<p class="error">${esc(msg)}</p>`;
    $("#featured").innerHTML = html;
    $("#repos").innerHTML = "";
  }

  // ---------- Init ----------
  async function init() {
    const skel = '<div class="skeleton"></div>'.repeat(3);
    $("#featured").innerHTML = skel;
    $("#repos").innerHTML = skel + skel;

    if (!USER || USER === "TU_USUARIO_GITHUB") {
      showError('Configura tu usuario de GitHub en config.js (githubUser) o añade ?user=tu_usuario a la URL.');
      return;
    }
    try {
      const [user, repos] = await Promise.all([cachedFetch(`${API}/users/${USER}`), loadRepos()]);
      renderProfile(user, repos);
      renderFeatured(repos);
      renderFilters(repos);
      renderGrid(repos);

      $("#search").addEventListener("input", (e) => { state.q = e.target.value; renderGrid(repos); });
      $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; renderGrid(repos); });
      $("#filters").addEventListener("click", (e) => {
        const b = e.target.closest(".chip");
        if (!b) return;
        state.lang = b.dataset.lang;
        renderFilters(repos);
        renderGrid(repos);
      });
    } catch (err) {
      showError(err.message);
    }
  }

  init();
})();
