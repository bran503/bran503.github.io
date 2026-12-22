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

  function showError(msg) {
    $("#hero-name").innerHTML = `Ups<span class="cursor">_</span>`;
    $("#hero-bio").innerHTML = `<span class="error">${esc(msg)}</span>`;
  }

  // ---------- Init ----------
  async function init() {
    if (!USER || USER === "TU_USUARIO_GITHUB") {
      showError('Configura tu usuario de GitHub en config.js (githubUser) o añade ?user=tu_usuario a la URL.');
      return;
    }
    try {
      const [user, repos] = await Promise.all([cachedFetch(`${API}/users/${USER}`), loadRepos()]);
      renderProfile(user, repos);
    } catch (err) {
      showError(err.message);
    }
  }

  init();
})();
