(() => {
  "use strict";

  const HOME_DRAFT_KEY = "nv_home_content_draft_v1";
  const NEWS_SEEN_KEY = "nv_news_seen_sig_v1";
  const GH_TOKEN_KEY = "nv_gh_publish_token_v1";
  const OFFICER_AUTH_KEY = "nv_officer_auth_v1";
  const OFFICER_PASS_HASH = "6289b8c396289914bf84803aadc2230d9b54187ad17b582549e94c4d36689dbc";
  const GH_REPO_API = "https://api.github.com/repos/CapoHamilton/Nordensvaktare/contents/home-content.json";

  const DEFAULT_HOME_CONTENT = {
    overline: "HORDE • WOW FOREVER EU • SVENSK GUILD",
    titlePrefix: "Välkommen till",
    titleHighlight: "Nordens Väktare",
    lead: "En svensk Horde-guild på WoW Forever där gemenskap, skratt och laganda går hand i hand med ambitionen att köra allt spelet har att erbjuda — från 5-manna och WoW Forever-dungeons till 10-, 20- och 40-mannaraids.",
    discordUrl: "https://discord.gg/XwDZr3nEG",
    discordBtnLabel: "💬 Gå med i vår Discord",
    aboutTitle: "🔥 Om Nordens Väktare",
    aboutText: "Nordens Väktare samlar svenska spelare på Horde-sidan som vill uppleva hela Classic & WoW Forever tillsammans i en mogen, hjälpsam och inkluderande miljö. Oavsett om du fortfarande levlar mot 60, jagar pre-BiS i dungeons eller är redo att kliva in i raids finns det en plats för dig här.",
    pillars: [
      { title: "⚔️ Mål: Köra allt", text: "ZG, AQ20, MC, BWL, AQ40, Naxx & alla WoW Forever custom dungeons." },
      { title: "🤝 Svensk gemenskap", text: "Hjälpsam guildchatt, guild-crafting och gemensamma dungeon-kvällar." },
      { title: "🎯 Struktur utan drama", text: "Tydlig raid-planering, schysst fördelning och fokus på att ha kul tillsammans." },
    ],
    officersTitle: "👑 Guildledning & Kontakt",
    officersText: "Har du frågor, vill ansöka till guilden eller prata raid-setup? Hugg tag i någon i ledningen in-game eller på Discord!",
    rulesTitle: "📜 Guild- & Raidregler",
    rules: [
      { title: "Respekt & god ton", text: "Vi behandlar varandra (och spelare utanför guilden) med respekt. Inget drama, mobbning eller toxic beteende i guildchatt, raids eller Discord." },
      { title: "Anmälan & punktlighet", text: "Anmäl dig i god tid via Discord inför raids. Får du förhinder — meddela i tid så vi hinner justera uppställningen i Raid Plannern." },
      { title: "Förberedelser inför raid", text: "Kom i tid med reparerad gear, rätt enchants/consumables för din roll och lyssna i Discord under genomgångar och pull." },
      { title: "Rättvis loot & lagets bästa", text: "Loot går till det som stärker raiden och sker utan gnäll. Vi gläds åt varandras uppgraderingar — alla får sin tur." },
      { title: "Hjälp guilden växa", text: "Använd gärna vår Crafting-flik för att anlita guildens egna crafters, hjälp folk med quests/dungeons och bidra till en skön stämning!" },
      { title: "Discord är vår samlingsplats", text: "All raid-info, schema, anmälningar och röstchatt sker på Discord. Se till att gå med på servern så du inte missar något." },
    ],
    discordBannerTitle: "💬 Häng med oss på Discord!",
    discordBannerText: "Raid-anmälningar, röstchatt, dungeon-grupper, crafting-förfrågningar och gött snack dygnet runt.",
    discordBannerBtn: "Öppna Nordens Väktare Discord →",
    news: {
      enabled: true,
      popup: true,
      title: "Välkommen till Nordens Väktares nya sida!",
      body: "Här hittar ni nu hela guildens roster med 3D-kort, Armory & gear, statistik, 'Vem kan crafta?'-sök och vår Raid Planner.\n\nHåll utkik i Discord för kommande raids och dungeon-kvällar!",
      author: "— Ledningen",
    },
  };

  let homeContent = JSON.parse(JSON.stringify(DEFAULT_HOME_CONTENT));
  let homeHasLocalDraft = false;

  const RANK_NAMES = {
    0: "Guild Master",
    1: "Officer",
    2: "Veteran",
    3: "Raider",
    4: "Medlem",
  };

  const CRAFT_PROFS = [
    "Alchemy",
    "Blacksmithing",
    "Enchanting",
    "Engineering",
    "Leatherworking",
    "Tailoring",
    "Cooking",
    "First Aid",
  ];

  const SORT_OPTIONS = [
    { key: "level", label: "Level", defaultDir: "desc" },
    { key: "recent", label: "Senast aktiv", defaultDir: "desc" },
    { key: "name", label: "Namn", defaultDir: "asc" },
    { key: "class", label: "Klass", defaultDir: "asc" },
    { key: "role", label: "Roll", defaultDir: "asc" },
    { key: "rank", label: "Rank", defaultDir: "asc" },
    { key: "signed", label: "Anmälda", defaultDir: "desc" },
    { key: "hk", label: "HKs", defaultDir: "desc" },
    { key: "quests", label: "Quests", defaultDir: "desc" },
    { key: "hp", label: "HP", defaultDir: "desc" },
    { key: "sp", label: "Spell Power", defaultDir: "desc" },
    { key: "ap", label: "Attack Power", defaultDir: "desc" },
    { key: "recipes", label: "Recept", defaultDir: "desc" },
  ];

  const ROLE_SORT_ORDER = { tank: 0, healer: 1, melee: 2, ranged: 3 };

  const gvState = {
    activeTab: "home",
    guildData: null,
    members: [],
    itemIcons: {},
    rosterFilter: {
      search: "",
      only60: false,
      active7d: false,
      rank: "all",
      role: "all",
      sort: "level",
      sortDir: "desc",
      classes: new Set(),
    },
    craftFilter: {
      search: "",
      prof: "all",
    },
    recipeIndex: [], // [{ recipe, prof, makers: [{ name, className, level, skill, max }] }]
    openCharName: null,
  };

  function app() {
    return window.NV_APP;
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function classColor(cls) {
    return (app() && app().CLASS_COLORS[cls]) || "#cbd5e1";
  }

  function formatRelativeTime(iso) {
    if (!iso) return "Okänd";
    const diffMs = Date.now() - new Date(iso).getTime();
    if (Number.isNaN(diffMs) || diffMs < 0) return "Nyligen";
    const hours = Math.floor(diffMs / 3600000);
    if (hours < 2) return "Nyss";
    if (hours < 24) return `${hours}h sedan`;
    const days = Math.floor(hours / 24);
    if (days === 1) return "Igår";
    if (days < 30) return `${days}d sedan`;
    const months = Math.floor(days / 30);
    return `${months} mån sedan`;
  }

  function isActiveWithinDays(iso, days) {
    if (!iso) return false;
    const t = new Date(iso).getTime();
    if (Number.isNaN(t)) return false;
    return (Date.now() - t) <= days * 86400000;
  }

  function specSummary(m) {
    const sp = m.details && m.details.spec;
    if (!sp || !sp.name) return "";
    if (Array.isArray(sp.trees) && sp.trees.length) {
      const pts = sp.trees.map((t) => t.points || 0).join("/");
      return `${sp.name} (${pts})`;
    }
    return sp.name;
  }

  function primaryProfs(m) {
    const profs = (m.details && m.details.professions) || [];
    return profs.filter((p) => p.type === "primary");
  }

  // Beräkna exakt beskärning av Blizzard 1600x1200 main-raw.png med hjälp av render.box
  function buildCropStyle(box, aspect = 1) {
    if (!box || !box.W || !box.H || !box.w || !box.h) {
      return "width:100%;height:100%;object-fit:contain;left:0;top:0;";
    }
    const fill = 0.86;
    const scaleByW = (box.W / box.w) * fill * 100;
    const scaleByH = (box.W / (box.h * aspect)) * fill * 100;
    const widthPct = Math.min(scaleByW, scaleByH);
    const heightPct = widthPct * (box.H / box.W) * aspect;
    const cx = (box.x + box.w / 2) / box.W;
    const cy = (box.y + box.h / 2) / box.H;
    const leftPct = 50 - cx * widthPct;
    const topPct = 52 - cy * heightPct;
    return `width:${widthPct.toFixed(2)}%;height:auto;left:${leftPct.toFixed(2)}%;top:${topPct.toFixed(2)}%;`;
  }

  // === OFFICERS-INLOGGNING ===
  let pendingLoginTab = null;

  function isOfficerLoggedIn() {
    try {
      return localStorage.getItem(OFFICER_AUTH_KEY) === OFFICER_PASS_HASH
        || sessionStorage.getItem(OFFICER_AUTH_KEY) === OFFICER_PASS_HASH;
    } catch (_) {
      return false;
    }
  }

  async function sha256Hex(str) {
    if (window.crypto && window.crypto.subtle) {
      const bytes = new TextEncoder().encode(str);
      const buf = await window.crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    return null;
  }

  function syncOfficerUi() {
    const loggedIn = isOfficerLoggedIn();
    document.body.classList.toggle("is-officer", loggedIn);

    const authBtn = document.getElementById("btnOfficerAuth");
    if (authBtn) {
      authBtn.textContent = loggedIn ? "🔓 Logga ut" : "🔒 Officer";
      authBtn.classList.toggle("logged-in", loggedIn);
    }

    const lockIcon = document.getElementById("plannerLockIcon");
    if (lockIcon) lockIcon.textContent = loggedIn ? "⚔️" : "🔒";
  }

  function openOfficerLogin(afterTab = null) {
    pendingLoginTab = afterTab;
    const inp = document.getElementById("officerPasswordInput");
    const err = document.getElementById("officerLoginError");
    if (inp) inp.value = "";
    if (err) err.classList.add("hidden");
    document.getElementById("officerLoginModal")?.classList.remove("hidden");
    setTimeout(() => inp?.focus(), 40);
  }

  function logoutOfficer() {
    try {
      localStorage.removeItem(OFFICER_AUTH_KEY);
      sessionStorage.removeItem(OFFICER_AUTH_KEY);
    } catch (_) {}
    syncOfficerUi();
    if (gvState.activeTab === "planner") {
      switchTab("home");
    }
    app()?.showToast("Du är nu utloggad som Officer.");
  }

  // === FLIKBYTARE ===
  function switchTab(tabName, updateHash = true) {
    const valid = ["home", "roster", "kills", "crafting", "planner", "stats"];
    const target = valid.includes(tabName) ? tabName : "home";

    if (target === "planner" && !isOfficerLoggedIn()) {
      openOfficerLogin("planner");
      return;
    }

    hideItemTooltip();
    gvState.activeTab = target;

    document.querySelectorAll("#mainTabs .tab-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === target);
    });

    valid.forEach((t) => {
      const el = document.getElementById(`tab-${t}`);
      if (el) el.classList.toggle("hidden", t !== target);
    });

    const plannerTools = document.getElementById("plannerTools");
    if (plannerTools) plannerTools.classList.toggle("hidden", target !== "planner");

    if (updateHash && !location.hash.startsWith("#comp=")) {
      history.replaceState(null, "", `#${target}`);
    }

    if (target === "home") renderHome();
    if (target === "planner") app()?.syncSharedComp?.();
    if (target === "kills") renderKills();
    if (target === "crafting") renderCrafting();
    if (target === "stats") renderStats();
    if (target === "roster") renderRosterGrid();
  }

  // === FLIK 0: HEM / STARTSIDA + REDIGERINGSLÄGE ===
  function mergeHomeContent(raw) {
    if (!raw || typeof raw !== "object") return JSON.parse(JSON.stringify(DEFAULT_HOME_CONTENT));
    return {
      ...DEFAULT_HOME_CONTENT,
      ...raw,
      pillars: Array.isArray(raw.pillars) ? raw.pillars : DEFAULT_HOME_CONTENT.pillars,
      rules: Array.isArray(raw.rules) ? raw.rules : DEFAULT_HOME_CONTENT.rules,
      news: raw.news && typeof raw.news === "object"
        ? { ...DEFAULT_HOME_CONTENT.news, ...raw.news }
        : { ...DEFAULT_HOME_CONTENT.news },
    };
  }

  function newsSignature(n) {
    return `${(n && n.title) || ""}::${(n && n.body) || ""}`.trim();
  }

  function openNewsPopup() {
    const n = homeContent.news || {};
    const titleEl = document.getElementById("npTitle");
    const bodyEl = document.getElementById("npBody");
    const authorEl = document.getElementById("npAuthor");
    if (titleEl) titleEl.textContent = n.title || "Aktuellt i Nordens Väktare";
    if (bodyEl) bodyEl.textContent = n.body || "";
    if (authorEl) {
      authorEl.textContent = n.author || "";
      authorEl.classList.toggle("hidden", !n.author);
    }
    document.getElementById("newsPopupModal")?.classList.remove("hidden");
  }

  function dismissNewsPopup() {
    document.getElementById("newsPopupModal")?.classList.add("hidden");
    const sig = newsSignature(homeContent.news);
    if (sig) {
      try { localStorage.setItem(NEWS_SEEN_KEY, sig); } catch (_) {}
    }
  }

  let newsAutoChecked = false;
  function renderNewsSection() {
    const n = homeContent.news || {};
    const strip = document.getElementById("homeNewsStrip");
    const hasContent = Boolean(n.enabled && ((n.title && n.title.trim()) || (n.body && n.body.trim())));
    if (strip) {
      strip.classList.toggle("hidden", !hasContent);
      if (hasContent) {
        const tEl = document.getElementById("newsStripTitle");
        const pEl = document.getElementById("newsStripPreview");
        if (tEl) tEl.textContent = n.title || "Aktuellt";
        if (pEl) pEl.textContent = (n.body || "").replace(/\s+/g, " ").trim();
      }
    }
    if (!newsAutoChecked && hasContent && n.popup) {
      newsAutoChecked = true;
      const sig = newsSignature(n);
      let seen = "";
      try { seen = localStorage.getItem(NEWS_SEEN_KEY) || ""; } catch (_) {}
      if (seen !== sig) {
        setTimeout(() => openNewsPopup(), 350);
      }
    }
  }

  async function loadHomeContent() {
    // 1. Försök ladda publicerad home-content.json
    if (location.protocol !== "file:") {
      try {
        const res = await fetch(`home-content.json?t=${Date.now()}`, { cache: "no-store" });
        if (res.ok) {
          homeContent = mergeHomeContent(await res.json());
        }
      } catch (_) {}
    }
    // 2. Om lokalt utkast finns i localStorage, använd det för förhandsgranskning
    try {
      const draftRaw = localStorage.getItem(HOME_DRAFT_KEY);
      if (draftRaw) {
        homeContent = mergeHomeContent(JSON.parse(draftRaw));
        homeHasLocalDraft = true;
      }
    } catch (_) {}
    renderHome();
  }

  function renderHome() {
    const c = homeContent;
    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val || ""; };

    setText("homeOverline", c.overline);
    const titleEl = document.getElementById("homeTitle");
    if (titleEl) {
      titleEl.innerHTML = `${esc(c.titlePrefix)} <span>${esc(c.titleHighlight)}</span>`;
    }
    setText("homeLead", c.lead);
    setText("homeAboutTitle", c.aboutTitle);
    setText("homeAboutText", c.aboutText);
    setText("homeOfficersTitle", c.officersTitle);
    setText("homeOfficersText", c.officersText);
    setText("homeRulesTitle", c.rulesTitle);
    setText("homeDiscordBannerTitle", c.discordBannerTitle);
    setText("homeDiscordBannerText", c.discordBannerText);

    const d1 = document.getElementById("homeDiscordLink");
    const d2 = document.getElementById("homeDiscordLink2");
    if (d1) { d1.href = c.discordUrl || "https://discord.gg/XwDZr3nEG"; d1.textContent = c.discordBtnLabel || "💬 Gå med i vår Discord"; }
    if (d2) { d2.href = c.discordUrl || "https://discord.gg/XwDZr3nEG"; d2.textContent = c.discordBannerBtn || "Öppna Nordens Väktare Discord →"; }

    const pillarsEl = document.getElementById("homePillars");
    if (pillarsEl) {
      pillarsEl.innerHTML = (c.pillars || []).map((p) => `
        <div class="pillar-item">
          <strong>${esc(p.title)}</strong>
          <span>${esc(p.text)}</span>
        </div>
      `).join("");
    }

    const rulesEl = document.getElementById("homeRulesGrid");
    if (rulesEl) {
      rulesEl.innerHTML = (c.rules || []).map((r, idx) => `
        <div class="rule-item">
          <span class="rule-num">${String(idx + 1).padStart(2, "0")}</span>
          <div>
            <strong>${esc(r.title)}</strong>
            <p>${esc(r.text)}</p>
          </div>
        </div>
      `).join("");
    }

    document.getElementById("homeDraftBadge")?.classList.toggle("hidden", !homeHasLocalDraft);
    document.getElementById("btnResetHomeDraft")?.classList.toggle("hidden", !homeHasLocalDraft);
    document.getElementById("btnQuickPublish")?.classList.toggle("hidden", !homeHasLocalDraft);
    renderNewsSection();

    const ms = gvState.members;
    const statsEl = document.getElementById("homeHeroStats");
    if (statsEl && ms.length) {
      const total = ms.length;
      const lv60 = ms.filter((m) => (Number(m.level) || 0) >= 60).length;
      const active7d = ms.filter((m) => isActiveWithinDays(m.details && m.details.lastLogin, 7)).length;
      const totalHk = ms.reduce((s, m) => s + Math.max((m.details && m.details.honorableKills) || 0, statVal(m, "Total Honorable Kills")), 0);
      statsEl.innerHTML = `
        <div class="hero-stat-box"><span>Medlemmar</span><strong>${total}</strong><small>Horde • EU</small></div>
        <div class="hero-stat-box"><span>Level 60</span><strong>${lv60}</strong><small>Redo för raids</small></div>
        <div class="hero-stat-box"><span>Aktiva (7d)</span><strong>${active7d}</strong><small>Levande guild</small></div>
        <div class="hero-stat-box"><span>Honorable Kills</span><strong>${totalHk.toLocaleString("sv-SE")}</strong><small>Totalt i guilden</small></div>
      `;
    }

    const offEl = document.getElementById("homeOfficersGrid");
    if (offEl && ms.length) {
      const leaders = ms
        .filter((m) => m.rank === 0 || m.rank === 1)
        .sort((a, b) => (a.rank - b.rank) || ((Number(b.level) || 0) - (Number(a.level) || 0)) || a.name.localeCompare(b.name, "sv"));
      offEl.innerHTML = "";
      for (const m of leaders) {
        const det = m.details || {};
        const color = classColor(m.className);
        const avatar = det.render && det.render.avatar;
        const card = document.createElement("div");
        card.className = "officer-card";
        card.style.setProperty("--cls-color", color);
        card.innerHTML = `
          ${avatar
            ? `<img class="officer-avatar" src="${esc(avatar)}" alt="${esc(m.name)}" loading="lazy" />`
            : `<div class="officer-avatar" style="display:grid;place-items:center;font-weight:800;color:${color}">${esc(m.name.slice(0, 2).toUpperCase())}</div>`}
          <div class="officer-info">
            <div class="officer-name">${esc(m.name)}</div>
            <div class="officer-role">${esc(RANK_NAMES[m.rank] || "Officer")} • Lv ${m.level} ${esc(m.className)}</div>
          </div>
        `;
        card.addEventListener("click", () => openCharModal(m.name));
        offEl.appendChild(card);
      }
    }

    renderHomeHeroes(false);
  }

  // Hjälpfunktioner för "Först till 60" & Hjälte-utmärkelser
  function getDing60List(members) {
    const res = [];
    for (const m of members) {
      if ((Number(m.level) || 0) < 60) continue;
      const list = (m.details && m.details.achievements && m.details.achievements.list) || [];
      const targetName = `Master ${m.className}`;
      const ach = list.find((a) => a.name === targetName) || list.find((a) => a.name === "Level 60");
      if (ach && ach.date) {
        res.push({ member: m, date: ach.date, ts: new Date(ach.date).getTime() });
      }
    }
    res.sort((a, b) => a.ts - b.ts);
    const seenClass = new Set();
    return res.map((entry, idx) => {
      const classFirst = !seenClass.has(entry.member.className);
      seenClass.add(entry.member.className);
      return { ...entry, pos: idx + 1, classFirst };
    });
  }

  function formatShortSvDate(iso) {
    if (!iso) return "";
    return new Date(iso).toLocaleDateString("sv-SE", { day: "numeric", month: "short" });
  }

  function statVal(m, key) {
    const v = m && m.details && m.details.statistics && m.details.statistics.values && m.details.statistics.values[key];
    return typeof v === "number" ? v : (Number(v) || 0);
  }

  function buildHeroAwardsPool(members) {
    const withRender = members.filter((m) => m.details && m.details.render && m.details.render.main);
    if (!withRender.length) return [];

    const awards = [];
    const usedNames = new Set();
    const addAward = (m, title, detail) => {
      if (!m || usedNames.has(m.name)) return;
      if (!(m.details && m.details.render && m.details.render.main)) return;
      usedNames.add(m.name);
      awards.push({ member: m, title, detail });
    };

    const pickTop = (getter, title, fmtDetail, minVal = 1) => {
      const sorted = [...withRender]
        .map((m) => ({ m, val: getter(m) }))
        .filter((x) => x.val >= minVal && !usedNames.has(x.m.name))
        .sort((a, b) => b.val - a.val);
      if (sorted[0]) addAward(sorted[0].m, title, fmtDetail(sorted[0].val, sorted[0].m));
    };

    // 1. Först till 60 — Topp 5
    const ding60 = getDing60List(withRender);
    const medals = ["🥇", "🥈", "🥉", "⚡", "⚡"];
    ding60.slice(0, 5).forEach((e, i) => {
      const label = i === 0 ? `${medals[0]} Först till 60!` : `${medals[i]} #${e.pos} till 60`;
      addAward(e.member, label, `Dingade ${formatShortSvDate(e.date)}`);
    });

    // 2. Bäst gear (flest Epics + Rares)
    const byGear = [...withRender]
      .map((m) => {
        const eq = (m.details && m.details.equipment) || [];
        const epics = eq.filter((x) => x.quality === "EPIC" || x.quality === "LEGENDARY").length;
        const rares = eq.filter((x) => x.quality === "RARE").length;
        return { m, epics, rares, score: epics * 10 + rares };
      })
      .filter((x) => x.score >= 8)
      .sort((a, b) => b.score - a.score);
    byGear.slice(0, 2).forEach((x, idx) => {
      addAward(x.m, idx === 0 ? "💎 Bäst gear" : "💎 Gear-guden", `${x.epics} Epic, ${x.rares} Rare`);
    });

    // 3. PvP-GUD, BG-Kungen & Duellmästaren
    pickTop((m) => Math.max((m.details && m.details.honorableKills) || 0, statVal(m, "Total Honorable Kills")), "⚔️ PvP-GUD", (v) => `${v.toLocaleString("sv-SE")} PvP-kills`, 10);
    pickTop((m) => statVal(m, "Battlegrounds won"), "🚩 BG-Kungen", (v) => `${v} vunna Battlegrounds`, 1);
    pickTop((m) => statVal(m, "Duels won"), "🤺 Duellmästaren", (v) => `${v} vunna dueller`, 1);

    // 4. Särskilda PvE-deaths, Dungeon/Raid-deaths & PvP-deaths (Hall of Shame!)
    const pveDeaths = (m) => Math.max(0, statVal(m, "Total deaths") - statVal(m, "Total deaths from other players"));
    pickTop(pveDeaths, "💀 Gravstenssamlaren", (v) => `${v.toLocaleString("sv-SE")} PvE-deaths`, 5);
    pickTop((m) => statVal(m, "Total raid and dungeon deaths"), "🏰 Wipe-magneten", (v) => `${v} dungeon/raid-deaths`, 5);
    pickTop((m) => statVal(m, "Total deaths from other players"), "🪦 PvP-Martyren", (v) => `${v.toLocaleString("sv-SE")} PvP-deaths`, 5);
    pickTop((m) => statVal(m, "Times camped"), "⛺ Lägerelds-kungen", (v) => `Vilat vid tält ${v} ggr`, 5);
    pickTop((m) => statVal(m, "Deaths from falling"), "🪂 Tyngdlagens Offer", (v) => `${v} fall-dödsfall`, 2);
    pickTop((m) => statVal(m, "Deaths from drowning"), "🫧 Glömde andas", (v) => `${v} drunkningar`, 1);
    pickTop((m) => statVal(m, "Deaths from fire and lava"), "🔥 Står i elden", (v) => `${v} eld/lava-dödsfall`, 2);
    pickTop((m) => statVal(m, "Deaths from fatigue"), "🏊 Simmade till nästa expansion", (v) => `${v} fatigue-deaths`, 1);

    // 5. Mob-slaktaren, Ekorr-dräparen, Mounts & Pets
    pickTop((m) => statVal(m, "Creatures killed"), "👹 Mob-slaktaren", (v) => `${v.toLocaleString("sv-SE")} mobs dödade`, 100);
    pickTop((m) => (m.details && m.details.mounts) || 0, "🐴 Stallmästaren", (v) => `${v} olika mounts`, 1);
    pickTop((m) => (m.details && m.details.pets) || 0, "🐾 Zookötaren", (v) => `${v} olika pets`, 1);
    pickTop((m) => statVal(m, "Critters killed"), "🐿️ Ekorr-dräparen", (v) => `${v.toLocaleString("sv-SE")} critters dödade`, 5);

    // 6. Aktivast senaste 14d, Quests & Crafting
    const cutoff14 = Date.now() - 14 * 86400000;
    pickTop((m) => {
      const list = (m.details && m.details.achievements && m.details.achievements.list) || [];
      return list.filter((a) => a.date && new Date(a.date).getTime() >= cutoff14).length;
    }, "🔥 Aktivast (14d)", (v) => `${v} nya framsteg på 14d`, 3);
    pickTop((m) => (m.details && m.details.questsCompleted) || 0, "📜 Quest-Maskinen", (v) => `${v.toLocaleString("sv-SE")} klara quests`, 20);
    pickTop((m) => recipeCountFor(m), "📖 Mäster-crafter", (v) => `${v} kända recept`, 40);

    // 7. Loot-Goblin, Lila Magneten & Stats-rekord
    pickTop((m) => statVal(m, "Need rolls made on loot"), "🎲 Loot-Goblin", (v) => `${v} Need-rolls`, 10);
    pickTop((m) => statVal(m, "Epic items looted"), "💜 Lila Magneten", (v) => `${v} lootade Epics`, 1);
    pickTop((m) => (m.details && m.details.stats && m.details.stats.health) || 0, "❤️ Tank-kolossen", (v) => `${v.toLocaleString("sv-SE")} HP`, 1000);
    pickTop((m) => (m.details && m.details.stats && m.details.stats.spellPower) || 0, "✨ Trollkarlskungen", (v) => `${v} Spell Power`, 20);
    pickTop((m) => (m.details && m.details.stats && m.details.stats.attackPower) || 0, "💪 Muskelberget", (v) => `${v} Attack Power`, 100);

    // 8. Vardags-guldkorn (Fisk, Mat, Dryck, Kramar, Hearthstone, Potions, Bandage, Quests övergivna)
    pickTop((m) => statVal(m, "Fish caught"), "🎣 Storfiskaren", (v) => `${v.toLocaleString("sv-SE")} fiskar fångade`, 10);
    pickTop((m) => statVal(m, "Beverages consumed"), "🍺 Törstigast i Horde", (v) => `${v.toLocaleString("sv-SE")} drycker svepta`, 20);
    pickTop((m) => statVal(m, "Food eaten"), "🍖 Buffé-kungen", (v) => `${v.toLocaleString("sv-SE")} måltider`, 20);
    pickTop((m) => statVal(m, "Number of hugs"), "🤗 Guildens Kramgoaste", (v) => `${v} kramar utdelade`, 1);
    pickTop((m) => statVal(m, "Total waves"), "👋 Guildens Trevligaste", (v) => `${v} /wave utdelade`, 3);
    pickTop((m) => statVal(m, "Total times LOL'd"), "😂 Humörspridaren", (v) => `${v} /lol i chatten`, 3);
    pickTop((m) => statVal(m, "Total facepalms"), "🤦 Facepalm-priset", (v) => `${v} /facepalm`, 1);
    pickTop((m) => statVal(m, "Number of times hearthed"), "🏠 Hemlängtan", (v) => `Hearthstone ${v} gånger`, 10);
    pickTop((m) => statVal(m, "Summons accepted"), "🌀 \"Kan nån summona?\"", (v) => `${v} summons accepterade`, 3);
    pickTop((m) => statVal(m, "Mage Portals taken"), "🚪 Portal-snyltaren", (v) => `${v} mage-portaler`, 5);
    pickTop((m) => statVal(m, "Flight paths taken"), "🦅 AFK på Wyvern", (v) => `${v} flygturer`, 20);
    pickTop((m) => statVal(m, "Health potions consumed"), "🧪 Potion-missbrukaren", (v) => `${v} Health Potions`, 10);
    pickTop((m) => statVal(m, "Mana potions consumed"), "💧 OOM-Mästaren", (v) => `${v} Mana Potions`, 10);
    pickTop((m) => statVal(m, "Elixirs consumed"), "⚗️ Apotekets Bästa Kund", (v) => `${v} elixirs svepta`, 10);
    pickTop((m) => statVal(m, "Bandages used"), "🩹 Litar inte på Healers", (v) => `${v} bandage lagda`, 10);
    pickTop((m) => statVal(m, "Resurrected by priests"), "👼 Prästens Favorit", (v) => `Ressad ${v} gånger`, 3);
    pickTop((m) => statVal(m, "Resurrected by soulstones"), "🟣 Katt med nio liv", (v) => `${v} soulstone-ressar`, 2);
    pickTop((m) => statVal(m, "Items disenchanted"), "✨ Skrot-handlaren", (v) => `${v} items disenchantade`, 20);
    pickTop((m) => statVal(m, "Greed rolls made on loot"), "💰 Snällaste Rollaren", (v) => `${v} Greed-rolls`, 10);
    pickTop((m) => statVal(m, "Quests abandoned"), "🗑️ \"Orkar inte\"-priset", (v) => `${v} övergivna quests`, 5);
    pickTop((m) => statVal(m, "Duels lost"), "🤕 Stora Strykpåsen", (v) => `${v} förlorade dueller`, 2);
    pickTop((m) => (m.details && m.details.achievements && m.details.achievements.total) || 0, "🏅 Achievement-jägaren", (v) => `${v} achievements`, 5);

    // 9. Först till 60 i sin klass (för kvarvarande klasser)
    for (const e of ding60) {
      if (e.classFirst) {
        addAward(e.member, `👑 Första 60 ${e.member.className}`, `Dingade ${formatShortSvDate(e.date)}`);
      }
    }

    return awards;
  }

  let heroAwardsPool = [];
  let heroDisplayed = []; // de 6 aktiva utmärkelserna just nu
  let heroNextCursor = 0;
  let heroLastSlot = -1;
  let heroPageIdx = 0;
  let heroRotateTimer = null;
  let heroHoverPaused = false;
  const HEROES_PER_PAGE = 6;

  function createHeroMiniCard(item) {
    const m = item.member;
    const det = m.details || {};
    const color = classColor(m.className);
    const crop = buildCropStyle(det.render.box, 4 / 5);
    const specName = det.spec && det.spec.name ? det.spec.name : m.className;
    const card = document.createElement("article");
    card.className = "hero-mini-card";
    card.style.setProperty("--cls-color", color);
    card.innerHTML = `
      <div class="hero-mini-art">
        <span class="p-card-floor" aria-hidden="true"></span>
        <img class="p-card-figure" src="${esc(det.render.main)}" alt="${esc(m.name)}" style="${crop}" loading="lazy" decoding="async" />
        <span class="p-lvl-badge ${m.level >= 60 ? "is-60" : ""}"><b>${m.level}</b><span>LVL</span></span>
        <div class="hero-award-badge">
          <span class="hero-award-title">${esc(item.title)}</span>
          <span class="hero-award-detail">${esc(item.detail)}</span>
        </div>
      </div>
      <div class="hero-mini-foot">
        <div class="hero-mini-name">${esc(m.name)}</div>
        <div class="hero-mini-sub">${esc(specName)} ${esc(m.className)}</div>
      </div>
    `;
    card.addEventListener("click", () => openCharModal(m.name));
    return card;
  }

  function swapOneRandomHero() {
    const strip = document.getElementById("homeHeroesStrip");
    if (!strip || heroAwardsPool.length <= HEROES_PER_PAGE || heroDisplayed.length < HEROES_PER_PAGE) return;

    const shownNames = new Set(heroDisplayed.map((x) => x.member.name));
    const candidates = heroAwardsPool.filter((x) => !shownNames.has(x.member.name));
    if (!candidates.length) return;

    // Välj en slumpmässig plats (inte samma två gånger i rad)
    let slot = Math.floor(Math.random() * HEROES_PER_PAGE);
    if (slot === heroLastSlot) slot = (slot + 1 + Math.floor(Math.random() * (HEROES_PER_PAGE - 1))) % HEROES_PER_PAGE;
    heroLastSlot = slot;

    // Välj nästa kandidat (lite random ur kandidaterna)
    const nextItem = candidates[heroNextCursor % candidates.length];
    heroNextCursor++;

    const oldCard = strip.children[slot];
    if (!oldCard) return;

    oldCard.classList.add("is-swapping");
    setTimeout(() => {
      if (!strip.children[slot]) return;
      heroDisplayed[slot] = nextItem;
      const newCard = createHeroMiniCard(nextItem);
      newCard.classList.add("is-swapping");
      strip.replaceChild(newCard, strip.children[slot]);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => newCard.classList.remove("is-swapping"));
      });
    }, 340);
  }

  function scheduleNextHeroSwap() {
    if (heroRotateTimer) clearTimeout(heroRotateTimer);
    // Lugnt tempo: 5.5–8.5 sekunder mellan varje enskilt kortbyte (~35–45 sek per kort)
    const delayMs = 5500 + Math.floor(Math.random() * 3000);
    heroRotateTimer = setTimeout(() => {
      const modalOpen = !document.getElementById("charModal")?.classList.contains("hidden")
        || !document.getElementById("homeEditModal")?.classList.contains("hidden");
      if (gvState.activeTab === "home" && !heroHoverPaused && !modalOpen && heroAwardsPool.length > HEROES_PER_PAGE) {
        swapOneRandomHero();
      }
      scheduleNextHeroSwap();
    }, delayMs);
  }

  function stepHomeHeroes(delta) {
    if (!heroAwardsPool.length) return;
    const totalPages = Math.max(1, Math.ceil(heroAwardsPool.length / HEROES_PER_PAGE));
    heroPageIdx = (heroPageIdx + delta + totalPages) % totalPages;
    renderHomeHeroesPage(true);
    scheduleNextHeroSwap();
  }

  function renderHomeHeroes(shuffle = false) {
    if (!heroAwardsPool.length || shuffle) {
      heroAwardsPool = buildHeroAwardsPool(gvState.members);
      heroPageIdx = 0;
      heroNextCursor = 0;
      if (shuffle) {
        for (let i = heroAwardsPool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [heroAwardsPool[i], heroAwardsPool[j]] = [heroAwardsPool[j], heroAwardsPool[i]];
        }
      }
    }
    renderHomeHeroesPage(false);
    scheduleNextHeroSwap();
  }

  function renderHomeHeroesPage(animate = false) {
    const strip = document.getElementById("homeHeroesStrip");
    const pageInfo = document.getElementById("heroPageInfo");
    if (!strip) return;
    if (!heroAwardsPool.length) {
      strip.innerHTML = `<div class="muted" style="grid-column:1/-1">Laddar hjältar…</div>`;
      return;
    }

    const start = heroPageIdx * HEROES_PER_PAGE;
    let slice = heroAwardsPool.slice(start, start + HEROES_PER_PAGE);
    if (slice.length < HEROES_PER_PAGE && heroAwardsPool.length >= HEROES_PER_PAGE) {
      slice = [...slice, ...heroAwardsPool.slice(0, HEROES_PER_PAGE - slice.length)];
    }
    heroDisplayed = [...slice];

    if (pageInfo) {
      pageInfo.textContent = `${heroAwardsPool.length} utmärkelser`;
    }

    const draw = () => {
      strip.innerHTML = "";
      for (const item of heroDisplayed) {
        strip.appendChild(createHeroMiniCard(item));
      }
      strip.classList.remove("is-fading");
    };

    if (animate) {
      strip.classList.add("is-fading");
      setTimeout(draw, 180);
    } else {
      draw();
    }
  }

  function makeEditorItemRow(item, onRemove) {
    const row = document.createElement("div");
    row.className = "he-item-row";
    row.innerHTML = `
      <input type="text" class="he-row-title" placeholder="Rubrik" value="${esc(item.title || "")}" />
      <textarea class="he-row-text" rows="2" placeholder="Beskrivning">${esc(item.text || "")}</textarea>
      <button type="button" class="btn btn-xs btn-ghost he-row-del" title="Ta bort">🗑️</button>
    `;
    row.querySelector(".he-row-del").addEventListener("click", () => {
      row.remove();
      if (onRemove) onRemove();
    });
    return row;
  }

  function getSavedGhToken() {
    try { return (localStorage.getItem(GH_TOKEN_KEY) || "").trim(); } catch (_) { return ""; }
  }

  function syncTokenUi() {
    const hasToken = Boolean(getSavedGhToken());
    document.getElementById("heTokenInputWrap")?.classList.toggle("hidden", hasToken);
    document.getElementById("heTokenSavedWrap")?.classList.toggle("hidden", !hasToken);
    const st = document.getElementById("heTokenStatus");
    if (st) st.textContent = hasToken ? "● Redo att publicera" : "";
  }

  async function publishHomeToGitHub(data, triggerBtn) {
    let token = getSavedGhToken();
    const typed = (document.getElementById("heGhToken")?.value || "").trim();
    if (!token && typed) {
      token = typed;
      try { localStorage.setItem(GH_TOKEN_KEY, token); } catch (_) {}
      syncTokenUi();
    }
    if (!token) {
      openHomeEditor();
      syncTokenUi();
      document.getElementById("heGhToken")?.focus();
      app()?.showToast("Klistra in din GitHub-token längst ner i redigeraren först!");
      return;
    }

    const origLabel = triggerBtn ? triggerBtn.textContent : "";
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = "⏳ Publicerar…";
    }

    try {
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
      };

      // 1. Hämta nuvarande sha på home-content.json
      let sha = null;
      const getRes = await fetch(`${GH_REPO_API}?t=${Date.now()}`, { headers, cache: "no-store" });
      if (getRes.ok) {
        const meta = await getRes.json();
        sha = meta.sha || null;
      } else if (getRes.status === 401 || getRes.status === 403) {
        throw new Error("AUTH");
      }

      // 2. Skicka uppdaterad home-content.json (UTF-8 -> Base64)
      const jsonStr = JSON.stringify(data, null, 2) + "\n";
      const b64 = btoa(unescape(encodeURIComponent(jsonStr)));
      const body = {
        message: "Uppdatera Hem-sidan via redigeraren",
        content: b64,
        branch: "main",
      };
      if (sha) body.sha = sha;

      const putRes = await fetch(GH_REPO_API, {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (putRes.status === 401 || putRes.status === 403) {
        throw new Error("AUTH");
      }
      if (!putRes.ok) {
        const errJson = await putRes.json().catch(() => ({}));
        throw new Error(errJson.message || `HTTP ${putRes.status}`);
      }

      // 3. Lyckat! Rensa lokalt utkast och uppdatera sidan
      homeContent = data;
      homeHasLocalDraft = false;
      try { localStorage.removeItem(HOME_DRAFT_KEY); } catch (_) {}
      renderHome();
      document.getElementById("homeEditModal")?.classList.add("hidden");
      app()?.showToast("🚀 Publicerat live! Syns för alla i guilden inom ~30 sekunder.");
    } catch (err) {
      if (err && err.message === "AUTH") {
        try { localStorage.removeItem(GH_TOKEN_KEY); } catch (_) {}
        syncTokenUi();
        openHomeEditor();
        document.getElementById("heGhToken")?.focus();
        app()?.showToast("Ogiltig eller saknad behörighet på GitHub-token (behöver Contents: Read and write).");
      } else {
        app()?.showToast(`Kunde inte publicera: ${err.message || "Nätverksfel"}`);
      }
    } finally {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = origLabel;
      }
    }
  }

  function openHomeEditor() {
    const c = homeContent;
    const n = c.news || DEFAULT_HOME_CONTENT.news;
    document.getElementById("heNewsEnabled").checked = Boolean(n.enabled);
    document.getElementById("heNewsPopup").checked = Boolean(n.popup);
    document.getElementById("heNewsTitle").value = n.title || "";
    document.getElementById("heNewsBody").value = n.body || "";
    document.getElementById("heNewsAuthor").value = n.author || "";

    document.getElementById("heOverline").value = c.overline || "";
    document.getElementById("heDiscordUrl").value = c.discordUrl || "";
    document.getElementById("heTitlePrefix").value = c.titlePrefix || "";
    document.getElementById("heTitleHighlight").value = c.titleHighlight || "";
    document.getElementById("heLead").value = c.lead || "";
    document.getElementById("heAboutTitle").value = c.aboutTitle || "";
    document.getElementById("heAboutText").value = c.aboutText || "";
    document.getElementById("heOfficersTitle").value = c.officersTitle || "";
    document.getElementById("heOfficersText").value = c.officersText || "";
    document.getElementById("heRulesTitle").value = c.rulesTitle || "";

    const pList = document.getElementById("hePillarsList");
    pList.innerHTML = "";
    (c.pillars || []).forEach((p) => pList.appendChild(makeEditorItemRow(p)));

    const rList = document.getElementById("heRulesList");
    rList.innerHTML = "";
    (c.rules || []).forEach((r) => rList.appendChild(makeEditorItemRow(r)));

    document.getElementById("heGhToken").value = "";
    syncTokenUi();
    document.getElementById("homeEditModal").classList.remove("hidden");
  }

  function collectHomeEditorData() {
    const readRows = (id) => Array.from(document.querySelectorAll(`#${id} .he-item-row`)).map((row) => ({
      title: row.querySelector(".he-row-title").value.trim(),
      text: row.querySelector(".he-row-text").value.trim(),
    })).filter((x) => x.title || x.text);

    return {
      ...homeContent,
      news: {
        enabled: Boolean(document.getElementById("heNewsEnabled")?.checked),
        popup: Boolean(document.getElementById("heNewsPopup")?.checked),
        title: (document.getElementById("heNewsTitle")?.value || "").trim(),
        body: (document.getElementById("heNewsBody")?.value || "").trim(),
        author: (document.getElementById("heNewsAuthor")?.value || "").trim(),
      },
      overline: document.getElementById("heOverline").value.trim(),
      discordUrl: document.getElementById("heDiscordUrl").value.trim() || "https://discord.gg/XwDZr3nEG",
      titlePrefix: document.getElementById("heTitlePrefix").value.trim(),
      titleHighlight: document.getElementById("heTitleHighlight").value.trim(),
      lead: document.getElementById("heLead").value.trim(),
      aboutTitle: document.getElementById("heAboutTitle").value.trim(),
      aboutText: document.getElementById("heAboutText").value.trim(),
      officersTitle: document.getElementById("heOfficersTitle").value.trim(),
      officersText: document.getElementById("heOfficersText").value.trim(),
      rulesTitle: document.getElementById("heRulesTitle").value.trim(),
      pillars: readRows("hePillarsList"),
      rules: readRows("heRulesList"),
    };
  }

  function updatePlannerBadge() {
    const badge = document.getElementById("plannerTabBadge");
    if (!badge || !app()) return;
    const count = app().getState().signedIds.size;
    badge.textContent = count;
    badge.classList.toggle("hidden", count === 0);
  }

  // === INDEXERING AV DATA ===
  function buildRecipeIndex(members) {
    const map = new Map(); // key = prof + "::" + recipe
    for (const m of members) {
      const profs = (m.details && m.details.professions) || [];
      for (const p of profs) {
        if (!Array.isArray(p.known) || !p.known.length) continue;
        for (const recipe of p.known) {
          const key = `${p.name}::${recipe}`;
          if (!map.has(key)) {
            map.set(key, { recipe, prof: p.name, makers: [] });
          }
          map.get(key).makers.push({
            name: m.name,
            className: m.className,
            level: m.level,
            skill: p.skill || 0,
            max: p.max || 300,
          });
        }
      }
    }
    const list = Array.from(map.values());
    for (const item of list) {
      item.makers.sort((a, b) => (b.skill - a.skill) || (b.level - a.level) || a.name.localeCompare(b.name, "sv"));
    }
    list.sort((a, b) => a.recipe.localeCompare(b.recipe, "sv"));
    gvState.recipeIndex = list;
  }

  // === FLIK 1: VISUELL SPELARVY ===
  function recipeCountFor(m) {
    return ((m.details && m.details.professions) || []).reduce(
      (s, p) => s + ((p.known && p.known.length) || p.recipes || 0),
      0
    );
  }

  function memberRoleKey(m) {
    const specName = m.details && m.details.spec && m.details.spec.name;
    return app() ? app().inferRole(m.className, specName) : "melee";
  }

  function setSort(sortKey, toggleIfSame = false) {
    const f = gvState.rosterFilter;
    const meta = SORT_OPTIONS.find((o) => o.key === sortKey);
    if (toggleIfSame && f.sort === sortKey) {
      f.sortDir = f.sortDir === "desc" ? "asc" : "desc";
    } else {
      f.sort = sortKey;
      f.sortDir = meta ? meta.defaultDir : "desc";
    }
    syncSortControls();
    renderRosterGrid();
  }

  function syncSortControls() {
    const f = gvState.rosterFilter;
    const sel = document.getElementById("gvSort");
    if (sel && sel.value !== f.sort) sel.value = f.sort;

    const dirBtn = document.getElementById("gvSortDir");
    if (dirBtn) {
      dirBtn.textContent = f.sortDir === "desc" ? "↓ Fallande" : "↑ Stigande";
    }

    const pillsWrap = document.getElementById("gvSortPills");
    if (pillsWrap) {
      pillsWrap.innerHTML = `<span class="gv-sort-label">Sortera:</span>`;
      for (const opt of SORT_OPTIONS) {
        const active = f.sort === opt.key;
        const arrow = active ? (f.sortDir === "desc" ? " ↓" : " ↑") : "";
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sort-pill" + (active ? " active" : "");
        btn.textContent = opt.label + arrow;
        btn.addEventListener("click", () => setSort(opt.key, true));
        pillsWrap.appendChild(btn);
      }
    }
  }

  function renderRosterClassChips() {
    const wrap = document.getElementById("gvClassChips");
    if (!wrap || !app()) return;
    wrap.innerHTML = "";

    const counts = {};
    for (const m of gvState.members) {
      counts[m.className] = (counts[m.className] || 0) + 1;
    }

    for (const cls of app().CLASS_ORDER) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "class-chip" + (gvState.rosterFilter.classes.has(cls) ? " active" : "");
      btn.style.setProperty("--cls-color", classColor(cls));
      btn.innerHTML = `<span class="dot" style="background:${classColor(cls)}"></span>${cls} <span class="muted">(${counts[cls] || 0})</span>`;
      btn.addEventListener("click", () => {
        if (gvState.rosterFilter.classes.has(cls)) gvState.rosterFilter.classes.delete(cls);
        else gvState.rosterFilter.classes.add(cls);
        renderRosterClassChips();
        renderRosterGrid();
      });
      wrap.appendChild(btn);
    }
  }

  function renderRosterGrid() {
    const grid = document.getElementById("gvRosterGrid");
    const status = document.getElementById("gvRosterStatus");
    if (!grid) return;

    const f = gvState.rosterFilter;
    const q = f.search.trim().toLowerCase();

    let list = gvState.members.filter((m) => {
      if (f.only60 && (Number(m.level) || 0) < 60) return false;
      if (f.active7d && !isActiveWithinDays(m.details && m.details.lastLogin, 7)) return false;
      if (f.rank !== "all" && String(m.rank) !== f.rank) return false;
      if (f.role !== "all" && memberRoleKey(m) !== f.role) return false;
      if (f.classes.size > 0 && !f.classes.has(m.className)) return false;
      if (q) {
        const profStr = ((m.details && m.details.professions) || []).map((p) => p.name).join(" ");
        const hay = `${m.name} ${m.surname || ""} ${m.className} ${m.race || ""} ${specSummary(m)} ${profStr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const hasActiveFilter = Boolean(f.search.trim() || f.only60 || f.active7d || f.rank !== "all" || f.role !== "all" || f.classes.size > 0);
    document.getElementById("gvResetFilters")?.classList.toggle("hidden", !hasActiveFilter);

    const dir = f.sortDir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      const da = a.details || {};
      const db = b.details || {};
      let cmp = 0;
      if (f.sort === "name") {
        cmp = a.name.localeCompare(b.name, "sv");
      } else if (f.sort === "class") {
        cmp = a.className.localeCompare(b.className, "sv");
      } else if (f.sort === "race") {
        cmp = (a.race || "").localeCompare(b.race || "", "sv");
      } else if (f.sort === "role") {
        cmp = (ROLE_SORT_ORDER[memberRoleKey(a)] ?? 9) - (ROLE_SORT_ORDER[memberRoleKey(b)] ?? 9);
      } else if (f.sort === "rank") {
        cmp = (a.rank ?? 9) - (b.rank ?? 9);
      } else if (f.sort === "signed") {
        const sa = app() && app().isSigned(a.name) ? 1 : 0;
        const sb = app() && app().isSigned(b.name) ? 1 : 0;
        cmp = sa - sb;
      } else if (f.sort === "recent") {
        const ta = da.lastLogin ? new Date(da.lastLogin).getTime() : 0;
        const tb = db.lastLogin ? new Date(db.lastLogin).getTime() : 0;
        cmp = ta - tb;
      } else if (f.sort === "hk") {
        cmp = (da.honorableKills || 0) - (db.honorableKills || 0);
      } else if (f.sort === "quests") {
        cmp = (da.questsCompleted || 0) - (db.questsCompleted || 0);
      } else if (f.sort === "hp") {
        cmp = ((da.stats && da.stats.health) || 0) - ((db.stats && db.stats.health) || 0);
      } else if (f.sort === "sp") {
        cmp = ((da.stats && da.stats.spellPower) || 0) - ((db.stats && db.stats.spellPower) || 0);
      } else if (f.sort === "ap") {
        cmp = ((da.stats && da.stats.attackPower) || 0) - ((db.stats && db.stats.attackPower) || 0);
      } else if (f.sort === "recipes") {
        cmp = recipeCountFor(a) - recipeCountFor(b);
      } else {
        cmp = (Number(a.level) || 0) - (Number(b.level) || 0);
      }
      if (cmp !== 0) return cmp * dir;
      return ((Number(b.level) || 0) - (Number(a.level) || 0)) || a.name.localeCompare(b.name, "sv");
    });

    if (status) {
      status.textContent = `Visar ${list.length} av ${gvState.members.length} medlemmar`;
    }

    if (!list.length) {
      grid.innerHTML = `<div class="gv-card" style="grid-column:1/-1;text-align:center;color:var(--muted)">Inga spelare matchade filtret.</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    for (const m of list) {
      const det = m.details || {};
      const color = classColor(m.className);
      const renderObj = det.render || {};
      const mainUrl = renderObj.main;
      const avatarUrl = renderObj.avatar;
      const specName = det.spec && det.spec.name ? det.spec.name : "";
      const roleKey = app() ? app().inferRole(m.className, specName) : "melee";
      const roleIcon = (app() && app().ROLES[roleKey] && app().ROLES[roleKey].icon) || "";
      const profs = primaryProfs(m);
      const isSigned = app() && app().isSigned(m.name);
      const rankLabel = RANK_NAMES[m.rank] || `Rank ${m.rank}`;
      const shortRace = (m.race || "").replace(" Skyborne", "");
      const lvlPct = Math.min(100, Math.round(((Number(m.level) || 1) / 60) * 100));

      const card = document.createElement("article");
      card.className = "p-card";
      card.style.setProperty("--cls-color", color);

      let artInner = "";
      if (mainUrl) {
        const crop = buildCropStyle(renderObj.box, 1);
        artInner = `
          <span class="p-card-race-bg" aria-hidden="true">${esc(shortRace || m.className)}</span>
          <span class="p-card-floor" aria-hidden="true"></span>
          <img class="p-card-figure" src="${esc(mainUrl)}" alt="${esc(m.name)}" style="${crop}" loading="lazy" decoding="async"
               onerror="this.style.display='none';this.nextElementSibling.style.display='grid';" />
          <div class="p-card-avatar-center" style="display:none">
            <div class="p-avatar-fallback">${esc(m.name.slice(0, 2).toUpperCase())}</div>
          </div>
        `;
      } else if (avatarUrl) {
        artInner = `
          <span class="p-card-race-bg" aria-hidden="true">${esc(shortRace || m.className)}</span>
          <div class="p-card-avatar-center">
            <img class="p-avatar" src="${esc(avatarUrl)}" alt="${esc(m.name)}" loading="lazy"
                 onerror="this.style.display='none';this.nextElementSibling.style.display='grid';" />
            <div class="p-avatar-fallback" style="display:none">${esc(m.name.slice(0, 2).toUpperCase())}</div>
          </div>
        `;
      } else {
        artInner = `
          <span class="p-card-race-bg" aria-hidden="true">${esc(shortRace || m.className)}</span>
          <div class="p-card-avatar-center">
            <div class="p-avatar-fallback">${esc(m.name.slice(0, 2).toUpperCase())}</div>
          </div>
        `;
      }

      const profHtml = det.professions
        ? (profs.length
          ? profs.map((p) => `<span class="p-prof-tag">${esc(p.name)} <strong>${p.skill}</strong></span>`).join("")
          : `<span class="p-prof-tag" style="opacity:0.55">Inga primära yrken</span>`)
        : `<span class="p-prof-tag" style="opacity:0.55">Profil visas vid level 10</span>`;

      let footLeft = det.lastLogin ? `Sedd ${esc(formatRelativeTime(det.lastLogin))}` : esc(rankLabel);
      if (f.sort === "hk") footLeft = `<span class="p-sort-metric">⚔️ ${(det.honorableKills || 0).toLocaleString("sv-SE")} HKs</span>`;
      else if (f.sort === "quests") footLeft = `<span class="p-sort-metric">📜 ${(det.questsCompleted || 0).toLocaleString("sv-SE")} quests</span>`;
      else if (f.sort === "hp") footLeft = `<span class="p-sort-metric">❤️ ${((det.stats && det.stats.health) || 0).toLocaleString("sv-SE")} HP</span>`;
      else if (f.sort === "sp") footLeft = `<span class="p-sort-metric">✨ ${(det.stats && det.stats.spellPower) || 0} SP</span>`;
      else if (f.sort === "ap") footLeft = `<span class="p-sort-metric">💪 ${(det.stats && det.stats.attackPower) || 0} AP</span>`;
      else if (f.sort === "recipes") footLeft = `<span class="p-sort-metric">📖 ${recipeCountFor(m)} recept</span>`;

      const specTxt = specSummary(m);
      card.innerHTML = `
        <div class="p-card-art">
          ${artInner}
          <span class="p-lvl-badge ${m.level >= 60 ? "is-60" : ""}"><b>${m.level}</b><span>LVL</span></span>
          ${m.rank <= 2 ? `<span class="p-art-rank rank-${m.rank}">${esc(rankLabel)}</span>` : ""}
          <span class="p-lvl-progress" title="Level ${m.level} av 60"><span style="width:${lvlPct}%"></span></span>
        </div>
        <div class="p-card-body">
          <div class="p-name-row">
            <span class="p-name">${esc(m.name)}</span>
            ${m.surname ? `<span class="p-surname">${esc(m.surname)}</span>` : ""}
          </div>
          <div class="p-meta-line" title="${esc(specTxt || m.className)}">
            ${esc(specTxt ? `${specTxt} ${m.className}` : m.className)} ${roleIcon}
            ${shortRace ? `<span class="muted-dot">· ${esc(shortRace)}</span>` : ""}
          </div>
          <div class="p-card-tags">${profHtml}</div>
          <div class="p-card-foot">
            <span>${footLeft}</span>
            <button type="button" class="p-sign-btn officer-only ${isSigned ? "signed" : ""}" data-sign="${esc(m.name)}">
              ${isSigned ? "✓ Anmäld" : "+ Raid"}
            </button>
          </div>
        </div>
      `;

      card.addEventListener("click", (e) => {
        const signBtn = e.target.closest("[data-sign]");
        if (signBtn && app()) {
          e.stopPropagation();
          const nowSigned = app().toggleSignup(m.name);
          signBtn.classList.toggle("signed", nowSigned);
          signBtn.textContent = nowSigned ? "✓ Anmäld" : "+ Raid";
          updatePlannerBadge();
          return;
        }
        openCharModal(m.name);
      });

      frag.appendChild(card);
    }

    grid.innerHTML = "";
    grid.appendChild(frag);
  }

  // === KARAKTÄRS-ARMORY MODAL + WOW TOOLTIP ===
  function showItemTooltip(e, item) {
    const tt = document.getElementById("wowTooltip");
    if (!tt || !item) return;
    const tip = item.tip || {};
    const qClass = `q-${item.quality || "COMMON"}`;
    const lines = [];
    lines.push(`<div class="tt-title ${qClass}">${esc(item.name)}</div>`);
    if (tip.bind) lines.push(`<div class="tt-line">${esc(tip.bind)}</div>`);
    if (tip.type || tip.sub) {
      lines.push(`<div class="tt-row tt-muted"><span>${esc(tip.type || item.slot || "")}</span><span>${esc(tip.sub || "")}</span></div>`);
    }
    if (tip.armor) lines.push(`<div class="tt-line">${esc(tip.armor)}</div>`);
    if (Array.isArray(tip.stats)) {
      for (const st of tip.stats) {
        lines.push(`<div class="${st.g ? "tt-green" : "tt-line"}">${esc(st.t)}</div>`);
      }
    }
    if (Array.isArray(tip.spells)) {
      for (const sp of tip.spells) {
        lines.push(`<div class="tt-green">${esc(sp)}</div>`);
      }
    }
    if (tip.durability) lines.push(`<div class="tt-muted">${esc(tip.durability)}</div>`);
    if (tip.req) lines.push(`<div class="tt-line">${esc(tip.req)}</div>`);

    tt.innerHTML = lines.join("");
    tt.classList.remove("hidden");
    moveItemTooltip(e);
  }

  function moveItemTooltip(e) {
    const tt = document.getElementById("wowTooltip");
    if (!tt || tt.classList.contains("hidden")) return;
    const pad = 14;
    let x = e.clientX + pad;
    let y = e.clientY + pad;
    const rect = tt.getBoundingClientRect();
    if (x + rect.width > window.innerWidth - 8) x = e.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 8) y = window.innerHeight - rect.height - 8;
    tt.style.left = `${Math.max(8, x)}px`;
    tt.style.top = `${Math.max(8, y)}px`;
  }

  function hideItemTooltip() {
    const tt = document.getElementById("wowTooltip");
    if (tt) tt.classList.add("hidden");
  }

  function showTalentTooltip(e, talent, treeName) {
    const tt = document.getElementById("wowTooltip");
    if (!tt || !talent) return;
    const lines = [
      `<div class="tt-title" style="color:var(--gold)">${esc(talent.name)}</div>`,
      `<div class="tt-muted">${esc(treeName)} • Rank ${talent.rank}</div>`,
    ];
    if (talent.desc) lines.push(`<div class="tt-line" style="margin-top:5px">${esc(talent.desc)}</div>`);
    tt.innerHTML = lines.join("");
    tt.classList.remove("hidden");
    moveItemTooltip(e);
  }

  function openCharModal(charName) {
    const m = gvState.members.find((x) => x.name === charName);
    if (!m) return;
    gvState.openCharName = charName;

    const det = m.details || {};
    const color = classColor(m.className);
    const titleEl = document.getElementById("cmTitle");
    const subEl = document.getElementById("cmSubtitle");
    const bodyEl = document.getElementById("cmBody");
    const signBtn = document.getElementById("cmToggleSignup");

    titleEl.innerHTML = `<span style="color:${color}">${esc(m.name)}</span> ${m.surname ? `<span class="muted" style="font-weight:400">${esc(m.surname)}</span>` : ""}`;
    subEl.textContent = `Level ${m.level} ${m.race || ""} ${m.className} • ${RANK_NAMES[m.rank] || "Medlem"}${det.spec && det.spec.name ? " • " + det.spec.name : ""}`;

    const syncBtn = () => {
      const signed = app() && app().isSigned(m.name);
      signBtn.textContent = signed ? "✓ Anmäld i Raid Planner" : "+ Anmäl till Raid Planner";
      signBtn.className = signed ? "btn btn-xs btn-secondary" : "btn btn-xs btn-primary";
    };
    syncBtn();
    signBtn.onclick = () => {
      if (!app()) return;
      app().toggleSignup(m.name);
      syncBtn();
      updatePlannerBadge();
      renderRosterGrid();
    };

    const renderObj = det.render || {};
    const renderUrl = renderObj.main || renderObj.avatar || "";
    const renderHtml = renderObj.main
      ? `<span class="p-card-floor" aria-hidden="true"></span><img class="p-card-figure" src="${esc(renderObj.main)}" alt="${esc(m.name)}" style="${buildCropStyle(renderObj.box, 270 / 310)}" />`
      : renderUrl
        ? `<img class="cm-render-img" src="${esc(renderUrl)}" alt="${esc(m.name)}" />`
        : `<div class="p-avatar-fallback" style="width:96px;height:96px;font-size:34px;--cls-color:${color}">${esc(m.name.slice(0, 2).toUpperCase())}</div>`;

    const eq = det.equipment || [];
    const gearHtml = eq.length
      ? `<div class="cm-gear-grid" id="cmGearGrid"></div>`
      : `<div class="muted">Ingen utrustningsdata tillgänglig ännu.</div>`;

    const st = det.stats || {};
    const attr = st.attributes || {};
    const statBoxes = [
      ["Hälsa", st.health],
      [st.powerType || "Mana", st.power],
      ["Stamina", attr.stamina && attr.stamina[1]],
      ["Strength", attr.strength && attr.strength[1]],
      ["Agility", attr.agility && attr.agility[1]],
      ["Intellect", attr.intellect && attr.intellect[1]],
      ["Spirit", attr.spirit && attr.spirit[1]],
      ["Armor", attr.armor && attr.armor[1]],
      ["Attack Power", st.attackPower],
      ["Spell Power", st.spellPower],
      ["Healing", st.spell && st.spell.healing],
      ["Crit %", st.crit != null ? `${st.crit}%` : null],
    ].filter(([, v]) => v != null && v !== 0 && v !== "0%");

    const statsHtml = statBoxes.length
      ? `<div class="cm-stats-grid">${statBoxes.map(([k, v]) => `<div class="cm-stat-box"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join("")}</div>`
      : `<div class="muted">Inga stats inlästa.</div>`;

    const trees = (det.spec && det.spec.trees) || [];
    const totalPts = trees.reduce((acc, t) => acc + (t.points || 0), 0) || 1;
    const hasDetailedTalents = trees.some((t) => Array.isArray(t.talents) && t.talents.length > 0);
    const treesHtml = trees.length
      ? `<div class="cm-trees" id="cmTreesWrap">${trees.map((t, tIdx) => {
          const pct = Math.round(((t.points || 0) / Math.max(totalPts, 31)) * 100);
          const tPills = Array.isArray(t.talents) && t.talents.length
            ? `<div class="cm-talents-list">${t.talents.map((tl, tlIdx) =>
                `<span class="cm-talent-pill" data-tidx="${tIdx}" data-tlidx="${tlIdx}">${esc(tl.name)} <span class="cm-talent-rank">${tl.rank}</span></span>`
              ).join("")}</div>`
            : "";
          return `<div class="cm-tree-bar">
            <div class="cm-tree-head"><span>${esc(t.name)}</span><span>${t.points || 0}</span></div>
            <div class="bar-track"><div class="bar-fill" style="width:${Math.min(100, pct)}%"></div></div>
            ${tPills}
          </div>`;
        }).join("")}</div>`
      : `<div class="muted">Ingen talangdata.</div>`;

    const profs = det.professions || [];
    const profsHtml = profs.length
      ? `<div class="cm-profs-list">${profs.map((p) => {
          const pct = Math.min(100, Math.round(((p.skill || 0) / (p.max || 300)) * 100));
          const recCount = (p.known && p.known.length) || p.recipes || 0;
          return `<div class="cm-prof-row">
            <div class="cm-prof-head"><strong>${esc(p.name)}</strong><span>${p.skill || 0} / ${p.max || 300}</span></div>
            <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
            ${recCount ? `<div class="muted" style="font-size:11px;margin-top:4px">${recCount} kända recept</div>` : ""}
          </div>`;
        }).join("")}</div>`
      : `<div class="muted">Inga yrken registrerade.</div>`;

    const charBossKills = extractMemberBossKills(m);
    const charBossTotal = charBossKills.reduce((s, b) => s + b.count, 0);
    const charBossMax = charBossKills.length ? charBossKills[0].count : 1;
    const bossKillsHtml = charBossKills.length
      ? `<div class="cm-boss-list">${charBossKills.map((b) => {
          const pct = Math.max(8, Math.round((b.count / charBossMax) * 100));
          return `<div class="cm-boss-row">
            <div class="cm-boss-head">
              <div><strong>${esc(b.boss)}</strong> <span class="cm-boss-inst">${esc(b.instance)}</span></div>
              <span class="cm-boss-count">×${b.count}</span>
            </div>
            <div class="cm-boss-bar"><span style="width:${pct}%"></span></div>
          </div>`;
        }).join("")}</div>`
      : `<div class="muted">Inga loggade boss-kills ännu.</div>`;

    bodyEl.innerHTML = `
      <div class="cm-left">
        <div class="cm-render-stage">${renderHtml}</div>
        <div class="cm-quick-facts">
          <div><span class="cm-fact-label">Senast aktiv</span><span class="cm-fact-val">${esc(formatRelativeTime(det.lastLogin))}</span></div>
          <div><span class="cm-fact-label">Honorable Kills</span><span class="cm-fact-val">${det.honorableKills || 0}</span></div>
          <div><span class="cm-fact-label">Quests klara</span><span class="cm-fact-val">${det.questsCompleted || 0}</span></div>
          <div><span class="cm-fact-label">Utrustning</span><span class="cm-fact-val">${eq.length} slots</span></div>
        </div>
      </div>
      <div class="cm-right">
        <div class="cm-section"><h4>🛡️ Utrustning (${eq.length})</h4>${gearHtml}</div>
        <div class="cm-section"><h4>📊 Stats</h4>${statsHtml}</div>
        <div class="cm-section"><h4>✨ Talanger</h4>${treesHtml}</div>
        <div class="cm-section"><h4>💀 Boss-kills (${charBossKills.length} bossar • ${charBossTotal} kills)</h4>${bossKillsHtml}</div>
        <div class="cm-section"><h4>🔨 Yrken</h4>${profsHtml}</div>
      </div>
    `;

    // Fyll gear-rutor med ikoner & hover-tooltip
    const gearGrid = document.getElementById("cmGearGrid");
    if (gearGrid) {
      for (const item of eq) {
        const row = document.createElement("div");
        row.className = "cm-gear-item";
        const iconUrl = gvState.itemIcons[String(item.id)] || "";
        const qCls = `q-${item.quality || "COMMON"}`;
        row.innerHTML = `
          ${iconUrl ? `<img class="cm-gear-icon ${qCls}" src="${esc(iconUrl)}" alt="" loading="lazy" />` : `<div class="cm-gear-icon ${qCls}"></div>`}
          <div class="cm-gear-text">
            <div class="cm-gear-name ${qCls}">${esc(item.name)}</div>
            <div class="cm-gear-slot">${esc(item.slot || "")}</div>
          </div>
        `;
        row.addEventListener("mouseenter", (e) => showItemTooltip(e, item));
        row.addEventListener("mousemove", moveItemTooltip);
        row.addEventListener("mouseleave", hideItemTooltip);
        gearGrid.appendChild(row);
      }
    }

    // Hover-tooltip för enskilda talents
    bodyEl.querySelectorAll(".cm-talent-pill").forEach((pill) => {
      const t = trees[Number(pill.dataset.tidx)];
      const tl = t && t.talents && t.talents[Number(pill.dataset.tlidx)];
      if (!tl) return;
      pill.addEventListener("mouseenter", (e) => showTalentTooltip(e, tl, t.name));
      pill.addEventListener("mousemove", moveItemTooltip);
      pill.addEventListener("mouseleave", hideItemTooltip);
    });

    // Klick på yrke hoppar till Crafting-fliken
    bodyEl.querySelectorAll("[data-jump-prof]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("charModal").classList.add("hidden");
        hideItemTooltip();
        gvState.craftFilter.prof = btn.dataset.jumpProf;
        gvState.craftFilter.search = "";
        const inp = document.getElementById("gvCraftSearch");
        if (inp) inp.value = "";
        switchTab("crafting");
      });
    });

    document.getElementById("charModal").classList.remove("hidden");
  }

  // === FLIK 3: STATISTIK & TOPPLISTOR ===
  function renderStats() {
    const ms = gvState.members;
    if (!ms.length) return;

    const total = ms.length;
    const lv60 = ms.filter((m) => m.level >= 60).length;
    const avgLvl = (ms.reduce((s, m) => s + (m.level || 1), 0) / total).toFixed(1);
    const active7d = ms.filter((m) => isActiveWithinDays(m.details && m.details.lastLogin, 7)).length;
    const totalHk = ms.reduce((s, m) => s + ((m.details && m.details.honorableKills) || 0), 0);
    const totalQuests = ms.reduce((s, m) => s + ((m.details && m.details.questsCompleted) || 0), 0);

    document.getElementById("gvStatsKpis").innerHTML = [
      ["Medlemmar", total, "Nordens Väktare (Horde)"],
      ["Level 60", lv60, `${Math.round((lv60 / total) * 100)}% av guilden`],
      ["Snittlevel", avgLvl, "Alla karaktärer"],
      ["Aktiva (7 dagar)", active7d, `${Math.round((active7d / total) * 100)}% online nyligen`],
      ["Honorable Kills", totalHk.toLocaleString("sv-SE"), "Totalt i guilden"],
      ["Klara Quests", totalQuests.toLocaleString("sv-SE"), "Totalt i guilden"],
    ].map(([label, val, sub]) => `
      <div class="kpi-card">
        <div class="kpi-label">${esc(label)}</div>
        <div class="kpi-value">${esc(val)}</div>
        <div class="kpi-sub">${esc(sub)}</div>
      </div>
    `).join("");

    // Race to 60
    const brackets = [
      { label: "Level 60", min: 60, max: 60 },
      { label: "Level 50–59", min: 50, max: 59 },
      { label: "Level 40–49", min: 40, max: 49 },
      { label: "Level 30–39", min: 30, max: 39 },
      { label: "Level 20–29", min: 20, max: 29 },
      { label: "Level 1–19", min: 1, max: 19 },
    ];
    const bCounts = brackets.map((b) => ({
      ...b,
      count: ms.filter((m) => m.level >= b.min && m.level <= b.max).length,
    }));
    const maxB = Math.max(1, ...bCounts.map((b) => b.count));
    document.getElementById("gvLevelLadder").innerHTML = bCounts.map((b) => `
      <div class="stat-bar-row">
        <strong>${b.label}</strong>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.round((b.count / maxB) * 100)}%"></div></div>
        <span class="stat-bar-num">${b.count} (${Math.round((b.count / total) * 100)}%)</span>
      </div>
    `).join("");

    // Klassfördelning
    const clsOrder = app() ? app().CLASS_ORDER : [];
    const clsData = clsOrder.map((cls) => {
      const all = ms.filter((m) => m.className === cls);
      return { cls, count: all.length, lv60: all.filter((m) => m.level >= 60).length };
    }).sort((a, b) => b.count - a.count);

    document.getElementById("gvClassStack").innerHTML = clsData
      .filter((c) => c.count > 0)
      .map((c) => `<div style="width:${(c.count / total) * 100}%;background:${classColor(c.cls)}" title="${c.cls}: ${c.count}"></div>`)
      .join("");

    document.getElementById("gvClassLegend").innerHTML = clsData.map((c) => `
      <div class="class-legend-item" style="--cls-color:${classColor(c.cls)}">
        <span style="color:${classColor(c.cls)};font-weight:700">${c.cls}</span>
        <span><strong>${c.count}</strong> <span class="muted">(${c.lv60}×60)</span></span>
      </div>
    `).join("");

    // Roller
    const roles = ["tank", "healer", "melee", "ranged"];
    const roleCounts = roles.map((rk) => {
      const all = ms.filter((m) => app().inferRole(m.className, m.details && m.details.spec && m.details.spec.name) === rk);
      return {
        rk,
        label: `${app().ROLES[rk].icon} ${app().ROLES[rk].label}`,
        count: all.length,
        lv60: all.filter((m) => m.level >= 60).length,
      };
    });
    const maxR = Math.max(1, ...roleCounts.map((r) => r.count));
    document.getElementById("gvRoleSplit").innerHTML = roleCounts.map((r) => `
      <div class="stat-bar-row">
        <span>${r.label}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.round((r.count / maxR) * 100)}%"></div></div>
        <span class="stat-bar-num">${r.count} (${r.lv60}×60)</span>
      </div>
    `).join("");

    // Raser
    const raceMap = {};
    for (const m of ms) {
      const r = m.race || "Okänd";
      raceMap[r] = (raceMap[r] || 0) + 1;
    }
    const raceArr = Object.entries(raceMap).sort((a, b) => b[1] - a[1]);
    const maxRace = Math.max(1, ...raceArr.map((x) => x[1]));
    document.getElementById("gvRaceBars").innerHTML = raceArr.map(([race, cnt]) => `
      <div class="stat-bar-row">
        <span>${esc(race)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${Math.round((cnt / maxRace) * 100)}%"></div></div>
        <span class="stat-bar-num">${cnt} (${Math.round((cnt / total) * 100)}%)</span>
      </div>
    `).join("");

    // Först till 60 — Hall of Fame
    const f60El = document.getElementById("gvFirst60");
    if (f60El) {
      const ding60 = getDing60List(ms);
      if (!ding60.length) {
        f60El.innerHTML = `<div class="muted">Ingen tidsstämplad Level 60-data ännu.</div>`;
      } else {
        const grid = document.createElement("div");
        grid.className = "first60-grid";
        for (const e of ding60) {
          const medal = e.pos === 1 ? "🥇" : e.pos === 2 ? "🥈" : e.pos === 3 ? "🥉" : `#${e.pos}`;
          const row = document.createElement("div");
          row.className = "first60-item";
          row.style.setProperty("--cls-color", classColor(e.member.className));
          row.innerHTML = `
            <div class="first60-left">
              <span class="first60-pos">${medal}</span>
              <span style="color:${classColor(e.member.className)};font-weight:700">${esc(e.member.name)}</span>
              ${e.classFirst ? `<span class="first60-cls-tag">1:a ${esc(e.member.className)}</span>` : ""}
            </div>
            <span class="first60-date">${esc(formatShortSvDate(e.date))}</span>
          `;
          row.addEventListener("click", () => openCharModal(e.member.name));
          grid.appendChild(row);
        }
        f60El.innerHTML = "";
        f60El.appendChild(grid);
      }
    }

    // Topplistor (Hall of Fame & Hall of Shame)
    const boards = [
      { title: "⚔️ PvP-GUD (Honorable Kills)", get: (m) => Math.max((m.details && m.details.honorableKills) || 0, statVal(m, "Total Honorable Kills")), fmt: (v) => v.toLocaleString("sv-SE") },
      { title: "🚩 BG-Kungen (Vunna BGs)", get: (m) => statVal(m, "Battlegrounds won"), fmt: (v) => `${v} vinster` },
      { title: "🤺 Duellmästaren (Vunna dueller)", get: (m) => statVal(m, "Duels won"), fmt: (v) => `${v} st` },
      { title: "👹 Mob-slaktaren (Mobs dödade)", get: (m) => statVal(m, "Creatures killed"), fmt: (v) => v.toLocaleString("sv-SE") },
      { title: "💀 Gravstenssamlaren (PvE-deaths)", get: (m) => Math.max(0, statVal(m, "Total deaths") - statVal(m, "Total deaths from other players")), fmt: (v) => `${v.toLocaleString("sv-SE")} PvE` },
      { title: "🏰 Wipe-magneten (Dungeon & Raid)", get: (m) => statVal(m, "Total raid and dungeon deaths"), fmt: (v) => `${v} deaths` },
      { title: "🪦 PvP-Martyren (PvP-deaths)", get: (m) => statVal(m, "Total deaths from other players"), fmt: (v) => `${v.toLocaleString("sv-SE")} PvP` },
      { title: "⛺ Lägerelds-kungen (Tält & XP-buff)", get: (m) => statVal(m, "Times camped"), fmt: (v) => `${v} ggr` },
      { title: "🐴 Stallmästaren (Flest mounts)", get: (m) => (m.details && m.details.mounts) || 0, fmt: (v) => `${v} st` },
      { title: "🐾 Zookötaren (Flest pets)", get: (m) => (m.details && m.details.pets) || 0, fmt: (v) => `${v} st` },
      { title: "🎲 Loot-Goblin (Flest Need-rolls)", get: (m) => statVal(m, "Need rolls made on loot"), fmt: (v) => `${v} rolls` },
      { title: "📜 Quest-Maskinen (Klara quests)", get: (m) => (m.details && m.details.questsCompleted) || 0, fmt: (v) => v.toLocaleString("sv-SE") },
      { title: "📖 Mäster-crafter (Kända recept)", get: (m) => recipeCountFor(m), fmt: (v) => `${v} st` },
      { title: "🎣 Storfiskaren (Fångade fiskar)", get: (m) => statVal(m, "Fish caught"), fmt: (v) => `${v.toLocaleString("sv-SE")} st` },
    ];

    const lbWrap = document.getElementById("gvLeaderboards");
    lbWrap.innerHTML = "";
    for (const b of boards) {
      const top5 = ms
        .map((m) => ({ m, val: b.get(m) }))
        .filter((x) => x.val > 0)
        .sort((a, b2) => b2.val - a.val)
        .slice(0, 5);

      const card = document.createElement("div");
      card.className = "gv-card";
      card.innerHTML = `<h3>${b.title}</h3>`;
      if (!top5.length) {
        card.innerHTML += `<div class="muted">Ingen data än.</div>`;
      } else {
        top5.forEach((entry, idx) => {
          const row = document.createElement("div");
          row.className = "lb-row";
          row.innerHTML = `
            <div class="lb-left">
              <span class="lb-rank">#${idx + 1}</span>
              <span style="color:${classColor(entry.m.className)};font-weight:700">${esc(entry.m.name)}</span>
              <span class="muted">Lv ${entry.m.level}</span>
            </div>
            <span class="lb-val">${esc(b.fmt(entry.val))}</span>
          `;
          row.addEventListener("click", () => openCharModal(entry.m.name));
          card.appendChild(row);
        });
      }
      lbWrap.appendChild(card);
    }
  }

  // === FLIK 4: KILL-LIST (VERIFIERADE RAIDS & AVKLARADE DUNGEONS) ===
  const VERIFIED_RAIDS = [
    {
      id: "onyxia",
      name: "Onyxia's Lair",
      size: "40-manna",
      totalBosses: 1,
      release: "Öppnar 9 dec 2026",
      note: "Kräver Drakefire Amulet-attunement",
      instanceMatches: ["onyxia's lair", "onyxias lair"],
      bosses: [
        { name: "Onyxia", match: ["onyxia"] },
      ],
    },
    {
      id: "barrow-deeps",
      name: "The Barrow Deeps",
      size: "10-manna",
      totalBosses: 8,
      release: "Öppnar 9 dec 2026",
      note: "WoW Forever-raid under Mount Hyjal • Sista 3 bossarna kräver Brooch of the Wardens",
      instanceMatches: ["the barrow deeps", "barrow deeps"],
      bosses: [
        { name: "Chillhowl", match: ["chillhowl"] },
        { name: "Elder Tangleclaw", match: ["tangleclaw"] },
        { name: "Khalith the Dreadspinner", match: ["khalith", "dreadspinner"] },
        { name: "Well of Sorrow", match: ["well of sorrow"] },
        { name: "Amethrax", match: ["amethrax"] },
        { name: "Ravus and Darlissa", match: ["ravus", "darlissa"], locked: true },
        { name: "Del'lynar Songwood", match: ["del'lynar", "songwood"], locked: true },
        { name: "Sonya Darkhallow", match: ["sonya", "darkhallow"], locked: true },
      ],
    },
    {
      id: "hyjal-summit",
      name: "Hyjal Summit",
      size: "20-manna",
      totalBosses: 13,
      release: "Öppnar 9 dec 2026",
      note: "WoW Forever-raid vid Nordrassil • Bosslistan fylls i automatiskt så fort bossar loggas",
      instanceMatches: ["hyjal summit", "mount hyjal"],
      bosses: [],
    },
  ];

  const DUNGEON_META = {
    "Upper Blackrock Spire": { minLvl: 58, maxLvl: 60, cat: "endgame", size: "10-manna" },
    "Stratholme": { minLvl: 58, maxLvl: 60, cat: "endgame", size: "5-manna" },
    "Scholomance": { minLvl: 58, maxLvl: 60, cat: "endgame", size: "5-manna" },
    "Shaper's Terrace": { minLvl: 58, maxLvl: 60, cat: "forever", size: "5-manna", isForever: true },
    "Dire Maul": { minLvl: 56, maxLvl: 60, cat: "endgame", size: "5-manna" },
    "Alcaz Prison": { minLvl: 55, maxLvl: 60, cat: "forever", size: "5-manna", isForever: true },
    "Lower Blackrock Spire": { minLvl: 55, maxLvl: 60, cat: "endgame", size: "5-manna" },
    "Blackrock Depths": { minLvl: 52, maxLvl: 60, cat: "endgame", size: "5-manna" },
    "Sunken Temple": { minLvl: 50, maxLvl: 56, cat: "leveling", size: "5-manna" },
    "Maraudon": { minLvl: 46, maxLvl: 55, cat: "leveling", size: "5-manna" },
    "City of Dalaran": { minLvl: 45, maxLvl: 55, cat: "forever", size: "5-manna", isForever: true },
    "Zul'Farrak": { minLvl: 44, maxLvl: 54, cat: "leveling", size: "5-manna" },
    "Uldaman": { minLvl: 41, maxLvl: 51, cat: "leveling", size: "5-manna" },
    "Razorfen Downs": { minLvl: 37, maxLvl: 46, cat: "leveling", size: "5-manna" },
    "Scarlet Monastery": { minLvl: 34, maxLvl: 45, cat: "leveling", size: "5-manna" },
    "Razorfen Kraul": { minLvl: 29, maxLvl: 38, cat: "leveling", size: "5-manna" },
    "Gnomeregan": { minLvl: 29, maxLvl: 38, cat: "leveling", size: "5-manna" },
    "Ruins of Lordaeron": { minLvl: 25, maxLvl: 35, cat: "forever", size: "5-manna", isForever: true },
    "Blackfathom Deeps": { minLvl: 24, maxLvl: 32, cat: "leveling", size: "5-manna" },
    "Shadowfang Keep": { minLvl: 22, maxLvl: 30, cat: "leveling", size: "5-manna" },
    "Deadmines": { minLvl: 17, maxLvl: 26, cat: "leveling", size: "5-manna" },
    "Wailing Caverns": { minLvl: 17, maxLvl: 24, cat: "leveling", size: "5-manna" },
    "Ragefire Chasm": { minLvl: 13, maxLvl: 18, cat: "leveling", size: "5-manna" },
  };

  const killsFilterState = { cat: "all", sort: "kills" };

  function parseBossStatKey(key) {
    const m = String(key || "").match(/^(.+?)\s+kills\s*\((.+?)\)$/i);
    if (!m) return null;
    return { boss: m[1].trim(), instance: m[2].trim() };
  }

  function extractMemberBossKills(member) {
    const vals = (member && member.details && member.details.statistics && member.details.statistics.values) || {};
    const list = [];
    for (const [k, rawVal] of Object.entries(vals)) {
      const parsed = parseBossStatKey(k);
      if (!parsed) continue;
      const count = Number(rawVal) || 0;
      if (count <= 0) continue;
      list.push({ boss: parsed.boss, instance: parsed.instance, count });
    }
    list.sort((a, b) => b.count - a.count || a.boss.localeCompare(b.boss, "sv"));
    return list;
  }

  function aggregateGuildBossKills(members) {
    const map = new Map();
    for (const m of members) {
      const vals = (m.details && m.details.statistics && m.details.statistics.values) || {};
      for (const [k, rawVal] of Object.entries(vals)) {
        const parsed = parseBossStatKey(k);
        if (!parsed) continue;
        const count = Number(rawVal) || 0;
        if (count <= 0) continue;
        const id = `${parsed.instance.toLowerCase()}::${parsed.boss.toLowerCase()}`;
        if (!map.has(id)) {
          map.set(id, {
            id,
            boss: parsed.boss,
            instance: parsed.instance,
            totalKills: 0,
            players: [],
          });
        }
        const entry = map.get(id);
        entry.totalKills += count;
        entry.players.push({ member: m, count });
      }
    }
    for (const entry of map.values()) {
      entry.players.sort((a, b) => b.count - a.count || (b.member.level || 0) - (a.member.level || 0));
    }
    return [...map.values()];
  }

  function buildKillAvatarStrip(players, maxShow = 14) {
    if (!players || !players.length) return "";
    const shown = players.slice(0, maxShow);
    const rest = players.length - shown.length;
    const items = shown.map(({ member, count }) => {
      const col = classColor(member.className);
      const av = member.details && member.details.render && member.details.render.avatar;
      const title = `${member.name} (Lv ${member.level} ${member.className}) — ${count} kill${count === 1 ? "" : "s"}`;
      if (av) {
        return `<button type="button" class="kill-avatar" style="--cls-color:${col}" data-open-char="${esc(member.name)}" title="${esc(title)}"><img src="${esc(av)}" alt="${esc(member.name)}" loading="lazy" /></button>`;
      }
      return `<button type="button" class="kill-avatar kill-avatar-txt" style="--cls-color:${col}" data-open-char="${esc(member.name)}" title="${esc(title)}">${esc(member.name.slice(0, 2).toUpperCase())}</button>`;
    }).join("");
    const more = rest > 0 ? `<span class="kill-avatar-more" title="+${rest} fler spelare i guilden">+${rest}</span>` : "";
    return `<div class="kill-avatars">${items}${more}</div>`;
  }

  function renderKills() {
    const ms = gvState.members;
    const kpiWrap = document.getElementById("gvKillsKpis");
    const raidsWrap = document.getElementById("gvRaidsGrid");
    const dungeonsWrap = document.getElementById("gvDungeonKills");
    if (!kpiWrap || !raidsWrap || !dungeonsWrap) return;

    const allKills = aggregateGuildBossKills(ms);

    // Matcha loggade boss-kills mot verifierade raids
    const matchedIds = new Set();
    const raidModels = VERIFIED_RAIDS.map((raid) => {
      const raidBossLogs = allKills.filter((k) => {
        const instLow = k.instance.toLowerCase();
        return raid.instanceMatches.some((im) => instLow.includes(im));
      });
      raidBossLogs.forEach((k) => matchedIds.add(k.id));

      let bossRows = [];
      if (raid.bosses.length) {
        bossRows = raid.bosses.map((b) => {
          const hit = raidBossLogs.find((k) => {
            const bLow = k.boss.toLowerCase();
            return b.match.some((mStr) => bLow.includes(mStr));
          });
          return {
            name: b.name,
            locked: !!b.locked,
            totalKills: hit ? hit.totalKills : 0,
            players: hit ? hit.players : [],
          };
        });
        // Lägg till eventuella extra loggade bossar i samma raid
        for (const k of raidBossLogs) {
          const already = raid.bosses.some((b) => b.match.some((mStr) => k.boss.toLowerCase().includes(mStr)));
          if (!already) {
            bossRows.push({ name: k.boss, locked: false, totalKills: k.totalKills, players: k.players });
          }
        }
      } else {
        bossRows = raidBossLogs
          .sort((a, b) => b.totalKills - a.totalKills)
          .map((k) => ({ name: k.boss, locked: false, totalKills: k.totalKills, players: k.players }));
      }

      const clearedCount = bossRows.filter((b) => b.totalKills > 0).length;
      const totalKills = bossRows.reduce((s, b) => s + b.totalKills, 0);
      return { ...raid, bossRows, clearedCount, totalKills };
    });

    const dungeonKills = allKills.filter((k) => !matchedIds.has(k.id));
    const uniqueDungeons = new Set(dungeonKills.map((k) => k.instance)).size;
    const totalBossKills = allKills.reduce((s, k) => s + k.totalKills, 0);
    const totalDungeonRuns = ms.reduce((s, m) => s + statVal(m, "Total 5-player dungeons entered") + statVal(m, "Total 10-player raids entered"), 0);
    const totalRaidBosses = raidModels.reduce((s, r) => s + r.totalBosses, 0);
    const clearedRaidBosses = raidModels.reduce((s, r) => s + r.clearedCount, 0);
    const topBoss = [...dungeonKills].sort((a, b) => b.totalKills - a.totalKills)[0];

    kpiWrap.innerHTML = [
      ["Raid-progress (Fas 1)", `${clearedRaidBosses} / ${totalRaidBosses}`, `${VERIFIED_RAIDS.length} verifierade raids (öppnar 9 dec)`],
      ["Avklarade Dungeons", `${uniqueDungeons} st`, `${dungeonKills.length} unika dungeon-bossar besegrade`],
      ["Totalt Boss-kills", totalBossKills.toLocaleString("sv-SE"), topBoss ? `Mest farmad: ${topBoss.boss} (×${topBoss.totalKills})` : "Live från guild-datan"],
      ["Körda Dungeons", totalDungeonRuns.toLocaleString("sv-SE"), "5-manna & 10-manna sammanlagt"],
    ].map(([label, val, sub]) => `
      <div class="kpi-card">
        <div class="kpi-label">${label}</div>
        <div class="kpi-value">${val}</div>
        <div class="kpi-sub">${esc(sub)}</div>
      </div>
    `).join("");

    // Rendera Verifierade Raids
    raidsWrap.innerHTML = raidModels.map((r) => {
      const pct = r.totalBosses ? Math.round((r.clearedCount / r.totalBosses) * 100) : 0;
      const statusBadge = r.clearedCount >= r.totalBosses
        ? `<span class="raid-status-badge cleared">✓ AVKLARAD</span>`
        : r.clearedCount > 0
          ? `<span class="raid-status-badge progress">⚔️ ${r.clearedCount} / ${r.totalBosses}</span>`
          : `<span class="raid-status-badge upcoming">${esc(r.release)}</span>`;

      let rowsHtml = "";
      if (r.bossRows.length) {
        rowsHtml = `<div class="raid-boss-list">${r.bossRows.map((b) => {
          const down = b.totalKills > 0;
          return `<div class="raid-boss-row ${down ? "is-down" : ""}">
            <div class="raid-boss-left">
              <span class="raid-boss-dot ${down ? "down" : ""}">${down ? "✓" : "•"}</span>
              <span class="raid-boss-name">${esc(b.name)}</span>
              ${b.locked ? `<span class="raid-lock-tag" title="Kräver Brooch of the Wardens / The Watchers-rykte">🔒 Låst vinge</span>` : ""}
            </div>
            <div class="raid-boss-right">
              ${down ? buildKillAvatarStrip(b.players, 6) : ""}
              <span class="raid-boss-count ${down ? "down" : ""}">${down ? `×${b.totalKills}` : "0"}</span>
            </div>
          </div>`;
        }).join("")}</div>`;
      } else {
        rowsHtml = `<div class="raid-pending-note">
          <span>${r.totalBosses} bossar vid Nordrassil</span>
          <span class="muted">Fullständig bosslista låses upp vid raidsläppet 9 dec 2026 och loggas automatiskt här så fort guilden fäller första bossen.</span>
        </div>`;
      }

      return `<div class="gv-card raid-card ${r.clearedCount > 0 ? "has-kills" : ""}">
        <div class="raid-card-head">
          <div>
            <div class="raid-card-tags">
              <span class="raid-size-tag">${esc(r.size)}</span>
              <span class="raid-verified-tag">VERIFIERAD</span>
            </div>
            <h3>${esc(r.name)}</h3>
          </div>
          ${statusBadge}
        </div>
        <p class="raid-card-note">${esc(r.note)}</p>
        <div class="raid-progress-wrap">
          <div class="raid-progress-meta">
            <span>Progress</span>
            <strong>${r.clearedCount} / ${r.totalBosses} bossar${r.totalKills ? ` • ×${r.totalKills} kills` : ""}</strong>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>
        ${rowsHtml}
      </div>`;
    }).join("");

    // Filtrera & sortera Dungeons
    const cat = killsFilterState.cat;
    const sort = killsFilterState.sort;
    let filtered = dungeonKills.filter((k) => {
      const meta = DUNGEON_META[k.instance] || { minLvl: 50, maxLvl: 60, cat: "leveling", size: "5-manna" };
      if (cat === "all") return true;
      if (cat === "forever") return !!meta.isForever;
      if (cat === "endgame") return meta.cat === "endgame" || meta.maxLvl >= 60;
      if (cat === "leveling") return meta.cat === "leveling" && meta.maxLvl < 60;
      return true;
    });

    filtered.sort((a, b) => {
      const ma = DUNGEON_META[a.instance] || { minLvl: 0, maxLvl: 0 };
      const mb = DUNGEON_META[b.instance] || { minLvl: 0, maxLvl: 0 };
      if (sort === "players") return b.players.length - a.players.length || b.totalKills - a.totalKills;
      if (sort === "level") return mb.maxLvl - ma.maxLvl || mb.minLvl - ma.minLvl || b.totalKills - a.totalKills;
      if (sort === "name") return a.instance.localeCompare(b.instance, "sv") || a.boss.localeCompare(b.boss, "sv");
      return b.totalKills - a.totalKills || b.players.length - a.players.length;
    });

    const maxKills = dungeonKills.length ? Math.max(...dungeonKills.map((k) => k.totalKills)) : 1;

    if (!filtered.length) {
      dungeonsWrap.innerHTML = `<div class="gv-card muted">Inga dungeon-bossar matchar filtret.</div>`;
    } else {
      dungeonsWrap.innerHTML = filtered.map((k) => {
        const meta = DUNGEON_META[k.instance] || { minLvl: 0, maxLvl: 0, size: "5-manna" };
        const pct = Math.max(4, Math.round((k.totalKills / maxKills) * 100));
        const lvlTag = meta.minLvl ? `<span class="dk-tag">Lv ${meta.minLvl}–${meta.maxLvl}</span>` : "";
        const foreverTag = meta.isForever ? `<span class="dk-tag dk-tag-forever">WoW Forever</span>` : "";
        const sizeTag = meta.size === "10-manna" ? `<span class="dk-tag dk-tag-raid">10-manna</span>` : "";
        return `<div class="dk-card">
          <div class="dk-top">
            <div class="dk-title-wrap">
              <div class="dk-boss">${esc(k.boss)}</div>
              <div class="dk-instance">${esc(k.instance)} ${lvlTag}${foreverTag}${sizeTag}</div>
            </div>
            <div class="dk-count-wrap">
              <strong class="dk-kills">×${k.totalKills}</strong>
              <span class="dk-players">${k.players.length} spelare</span>
            </div>
          </div>
          <div class="dk-bar"><span style="width:${pct}%"></span></div>
          ${buildKillAvatarStrip(k.players, 14)}
        </div>`;
      }).join("");
    }

    // Gör alla avatarer i Kill-list klickbara (öppnar Armory)
    document.querySelectorAll("#tab-kills [data-open-char]").forEach((btn) => {
      btn.addEventListener("click", () => openCharModal(btn.dataset.openChar));
    });
  }

  // === FLIK 5: CRAFTING (LV 50+ BiS & RAID CONSUMABLES) ===
  const CRAFT_CATEGORIES = [
    { key: "all", label: "Alla BiS (50+)" },
    { key: "flasks", label: "🧪 Flasks & Elixirs" },
    { key: "potions", label: "⚗️ Potions & Transmute" },
    { key: "enchants", label: "✨ BiS Enchants" },
    { key: "food", label: "🍖 Raid-Mat & Oils/Stones" },
    { key: "gear", label: "🛡️ BiS Gear (50+)" },
    { key: "eng", label: "💣 Raid Engineering" },
  ];

  const CRAFT_ROLE_LABELS = {
    melee: "Melee",
    caster: "Caster",
    healer: "Healer",
    tank: "Tank",
    utility: "Utility / PvP",
  };

  // Kuraterad lista över Lv 50+ BiS-recept, Raid Consumables & Enchants (Classic + WoW Forever)
  // Format: [name, prof, cat, roles[], note]
  const BIS_CRAFT_CATALOG = [
    // --- ALCHEMY: FLASKS & ELIXIRS ---
    ["Flask of the Titans", "Alchemy", "flasks", ["tank"], "+1200 Max HP i 2h (kvar efter död)"],
    ["Flask of Supreme Power", "Alchemy", "flasks", ["caster"], "+150 Spell Damage i 2h (kvar efter död)"],
    ["Flask of Distilled Wisdom", "Alchemy", "flasks", ["healer", "caster"], "+2000 Max Mana i 2h (kvar efter död)"],
    ["Flask of Chromatic Resistance", "Alchemy", "flasks", ["tank", "utility"], "+25 All Resistances i 2h"],
    ["Elixir of the Mongoose", "Alchemy", "flasks", ["melee", "tank"], "+25 Agi & +2% Crit (BiS Melee/Hunter)"],
    ["Elixir of Giants", "Alchemy", "flasks", ["melee", "tank"], "+25 Strength i 1h"],
    ["Elixir of Greater Agility", "Alchemy", "flasks", ["melee", "tank"], "+25 Agility i 1h"],
    ["Greater Arcane Elixir", "Alchemy", "flasks", ["caster"], "+35 Spell Damage i 1h"],
    ["Arcane Elixir", "Alchemy", "flasks", ["caster"], "+20 Spell Damage i 1h"],
    ["Elixir of Shadow Power", "Alchemy", "flasks", ["caster"], "+40 Shadow Damage (Warlock/Shadow Priest)"],
    ["Elixir of Greater Firepower", "Alchemy", "flasks", ["caster"], "+40 Fire Damage i 30 min"],
    ["Elixir of Frost Power", "Alchemy", "flasks", ["caster"], "+15 Frost Damage (Mage)"],
    ["Elixir of Holy Power", "Alchemy", "flasks", ["healer", "caster"], "WoW Forever — Holy Spell/Healing Power"],
    ["Elixir of the Owl", "Alchemy", "flasks", ["healer", "caster"], "WoW Forever — Intellect & Spirit/MP5"],
    ["Greater Cleric's Elixir", "Alchemy", "flasks", ["healer"], "WoW Forever — Healing Power"],
    ["Mageblood Potion", "Alchemy", "flasks", ["healer", "caster"], "+12 MP5 i 1h (BiS Healer/Caster)"],
    ["Elixir of Fortitude", "Alchemy", "flasks", ["tank"], "+120 Max HP i 1h"],
    ["Elixir of Superior Defense", "Alchemy", "flasks", ["tank"], "+450 Armor i 1h"],
    ["Gift of Arthas", "Alchemy", "flasks", ["tank"], "+10 Shadow Res & +8 phys dmg debuff på attacker"],
    ["Elixir of Brute Force", "Alchemy", "flasks", ["melee", "tank"], "+18 Str & +18 Sta i 1h"],
    ["Elixir of Demonslaying", "Alchemy", "flasks", ["melee"], "+265 Attack Power mot demoner"],

    // --- ALCHEMY: POTIONS & TRANSMUTE ---
    ["Major Mana Potion", "Alchemy", "potions", ["healer", "caster"], "Återställer 1350–2250 mana"],
    ["Major Healing Potion", "Alchemy", "potions", ["tank", "melee", "healer", "caster"], "Återställer 1050–1750 HP"],
    ["Major Rejuvenation Potion", "Alchemy", "potions", ["healer", "tank"], "HP + Mana samtidigt"],
    ["Mighty Rage Potion", "Alchemy", "potions", ["melee", "tank"], "+45–75 Rage & +60 Str (BiS Warrior)"],
    ["Greater Stoneshield Potion", "Alchemy", "potions", ["tank"], "+2000 Armor i 2 min (BiS Tank)"],
    ["Limited Invulnerability Potion", "Alchemy", "potions", ["tank", "melee", "caster", "healer"], "Immun mot fysisk skada i 6 sek (LIP)"],
    ["Free Action Potion", "Alchemy", "potions", ["utility", "melee", "tank"], "Immun mot stuns & roots i 30 sek (FAP)"],
    ["Living Action Potion", "Alchemy", "potions", ["utility", "melee", "tank"], "Tar bort & ger immunitet mot stuns/roots"],
    ["Restorative Potion", "Alchemy", "potions", ["utility", "tank", "healer"], "Dispelar 1 magic/curse/poison/disease var 5:e sek"],
    ["Purification Potion", "Alchemy", "potions", ["utility"], "Tar bort curse, disease & poison"],
    ["Greater Fire Protection Potion", "Alchemy", "potions", ["tank", "melee", "caster", "healer"], "Absorberar 1950–3250 Fire dmg (GFPP)"],
    ["Greater Nature Protection Potion", "Alchemy", "potions", ["tank", "melee", "caster", "healer"], "Absorberar 1950–3250 Nature dmg (GNPP)"],
    ["Greater Shadow Protection Potion", "Alchemy", "potions", ["tank", "melee", "caster", "healer"], "Absorberar 1950–3250 Shadow dmg (GSPP)"],
    ["Greater Frost Protection Potion", "Alchemy", "potions", ["tank", "melee", "caster", "healer"], "Absorberar 1950–3250 Frost dmg"],
    ["Greater Arcane Protection Potion", "Alchemy", "potions", ["tank", "melee", "caster", "healer"], "Absorberar 1950–3250 Arcane dmg"],
    ["Transmute: Arcanite", "Alchemy", "potions", ["utility"], "Endgame-material till BiS-vapen & Lionheart"],
    ["Transmute: Undeath to Water", "Alchemy", "potions", ["utility"], "Essence of Water (BiS-crafts & enchants)"],
    ["Transmute: Water to Air", "Alchemy", "potions", ["utility"], "Essence of Air (Agility-enchants & BiS)"],
    ["Transmute: Earth to Water", "Alchemy", "potions", ["utility"], "Essence of Water"],

    // --- ENCHANTING: BiS ENCHANTS ---
    ["Enchant Weapon - Crusader", "Enchanting", "enchants", ["melee", "tank"], "Proc: +100 Str & 75–125 heal (BiS Melee)"],
    ["Enchant Weapon - Agility", "Enchanting", "enchants", ["melee", "tank"], "+15 Agility på 1H-vapen"],
    ["Enchant 2H Weapon - Agility", "Enchanting", "enchants", ["melee"], "+25 Agility på 2H-vapen (BiS Hunter/Feral)"],
    ["Enchant Weapon - Spell Power", "Enchanting", "enchants", ["caster"], "+30 Spell Damage på vapen (BiS Caster)"],
    ["Enchant Weapon - Healing Power", "Enchanting", "enchants", ["healer"], "+55 Healing Power på vapen (BiS Healer)"],
    ["Enchant Weapon - Mighty Intellect", "Enchanting", "enchants", ["healer", "caster"], "+22 Intellect på vapen"],
    ["Enchant Weapon - Mighty Spirit", "Enchanting", "enchants", ["healer"], "+20 Spirit på vapen"],
    ["Enchant Weapon - Strength", "Enchanting", "enchants", ["melee", "tank"], "+15 Strength på vapen"],
    ["Enchant Weapon - Lifestealing", "Enchanting", "enchants", ["melee", "utility"], "Livstjälande proc"],
    ["Enchant 2H Weapon - Superior Impact", "Enchanting", "enchants", ["melee"], "+9 Weapon Damage på 2H"],
    ["Enchant 2H Weapon - Major Intellect", "Enchanting", "enchants", ["healer", "caster"], "+9 Intellect på 2H"],
    ["Enchant 2H Weapon - Major Spirit", "Enchanting", "enchants", ["healer"], "+9 Spirit på 2H"],
    ["Enchant Chest - Greater Stats", "Enchanting", "enchants", ["melee", "tank", "caster", "healer"], "+4 All Stats (BiS Chest)"],
    ["Enchant Chest - Stats", "Enchanting", "enchants", ["melee", "tank", "caster", "healer"], "+3 All Stats"],
    ["Enchant Chest - Major Health", "Enchanting", "enchants", ["tank"], "+100 Health på Chest"],
    ["Enchant Chest - Major Mana", "Enchanting", "enchants", ["healer", "caster"], "+100 Mana på Chest"],
    ["Enchant Bracer - Superior Strength", "Enchanting", "enchants", ["melee", "tank"], "+9 Strength (BiS Melee/Tank)"],
    ["Enchant Bracer - Superior Stamina", "Enchanting", "enchants", ["tank"], "+9 Stamina (BiS Tank)"],
    ["Enchant Bracer - Healing Power", "Enchanting", "enchants", ["healer"], "+24 Healing Power (BiS Healer)"],
    ["Enchant Bracer - Mana Regeneration", "Enchanting", "enchants", ["healer", "caster"], "+4 MP5 (BiS Healer/Caster)"],
    ["Enchant Bracer - Superior Agility", "Enchanting", "enchants", ["melee"], "WoW Forever — Superior Agility på Bracer"],
    ["Enchant Bracer - Greater Intellect", "Enchanting", "enchants", ["caster", "healer"], "+7 Intellect på Bracer"],
    ["Enchant Bracer - Superior Spirit", "Enchanting", "enchants", ["healer"], "+9 Spirit på Bracer"],
    ["Enchant Gloves - Greater Agility", "Enchanting", "enchants", ["melee"], "+7 Agility (BiS Rogue/Hunter/Fury)"],
    ["Enchant Gloves - Greater Strength", "Enchanting", "enchants", ["melee", "tank"], "+7 Strength (BiS Warrior)"],
    ["Enchant Gloves - Minor Haste", "Enchanting", "enchants", ["melee", "tank"], "+1% Attack Speed"],
    ["Enchant Gloves - Threat", "Enchanting", "enchants", ["tank"], "+2% Threat (BiS Main Tank)"],
    ["Enchant Gloves - Shadow Power", "Enchanting", "enchants", ["caster"], "+20 Shadow Damage"],
    ["Enchant Gloves - Fire Power", "Enchanting", "enchants", ["caster"], "+20 Fire Damage"],
    ["Enchant Gloves - Frost Power", "Enchanting", "enchants", ["caster"], "+20 Frost Damage"],
    ["Enchant Gloves - Healing Power", "Enchanting", "enchants", ["healer"], "+30 Healing Power (BiS Healer)"],
    ["Enchant Gloves - Superior Agility", "Enchanting", "enchants", ["melee"], "+15 Agility (BiS Melee/Hunter)"],
    ["Enchant Boots - Minor Speed", "Enchanting", "enchants", ["melee", "caster", "healer", "tank"], "+8% Movement Speed (BiS för alla)"],
    ["Enchant Boots - Greater Agility", "Enchanting", "enchants", ["melee"], "+7 Agility på Boots"],
    ["Enchant Boots - Greater Stamina", "Enchanting", "enchants", ["tank"], "+7 Stamina på Boots"],
    ["Enchant Cloak - Lesser Agility", "Enchanting", "enchants", ["melee"], "+3 Agility (BiS Cloak)"],
    ["Enchant Cloak - Superior Defense", "Enchanting", "enchants", ["tank"], "+70 Armor (BiS Tank)"],
    ["Enchant Cloak - Greater Resistance", "Enchanting", "enchants", ["tank", "utility"], "+5 All Resistances"],
    ["Enchant Cloak - Greater Fire Resistance", "Enchanting", "enchants", ["tank", "utility"], "+15 Fire Resistance"],
    ["Enchant Cloak - Greater Nature Resistance", "Enchanting", "enchants", ["tank", "utility"], "+15 Nature Resistance"],
    ["Enchant Cloak - Dodge", "Enchanting", "enchants", ["tank"], "+1% Dodge (BiS Tank)"],
    ["Enchant Cloak - Subtlety", "Enchanting", "enchants", ["caster", "healer", "melee"], "-2% Threat (BiS DPS/Healer)"],
    ["Enchant Shield - Greater Stamina", "Enchanting", "enchants", ["tank"], "+7 Stamina (BiS Tank Shield)"],
    ["Enchant Shield - Superior Spirit", "Enchanting", "enchants", ["healer"], "+9 Spirit på Shield"],
    ["Enchant Necklace - Spell Power", "Enchanting", "enchants", ["caster"], "WoW Forever — Spell Power på Neck"],
    ["Enchant Necklace - Healing Power", "Enchanting", "enchants", ["healer"], "WoW Forever — Healing Power på Neck"],

    // --- RAID-MAT, OILS & STONES ---
    ["Grilled Squid", "Cooking", "food", ["melee"], "+10 Agility i 10 min (BiS Rogue/Hunter/Feral)"],
    ["Smoked Desert Dumplings", "Cooking", "food", ["melee", "tank"], "+20 Strength i 15 min (BiS Warrior)"],
    ["Blessed Sunfruit", "Cooking", "food", ["melee", "tank"], "+10 Strength i 10 min"],
    ["Nightfin Soup", "Cooking", "food", ["healer", "caster"], "+8 MP5 i 10 min (BiS Healer/Caster)"],
    ["Runn Tum Tuber Surprise", "Cooking", "food", ["caster", "healer"], "+10 Intellect i 10 min"],
    ["Dirge's Kickin' Chimaerok Chops", "Cooking", "food", ["tank"], "+25 Stamina i 15 min (BiS Tank)"],
    ["Tender Wolf Steak", "Cooking", "food", ["tank", "melee"], "+12 Stamina & +12 Spirit"],
    ["Monster Omelette", "Cooking", "food", ["tank", "melee"], "+12 Stamina & +12 Spirit"],
    ["Brilliant Wizard Oil", "Enchanting", "food", ["caster"], "+36 Spell Damage & +1% Spell Crit (BiS Caster)"],
    ["Brilliant Mana Oil", "Enchanting", "food", ["healer"], "+12 MP5 & +25 Healing Power (BiS Healer)"],
    ["Wizard Oil", "Enchanting", "food", ["caster"], "+24 Spell Damage på vapen"],
    ["Lesser Mana Oil", "Enchanting", "food", ["healer", "caster"], "+8 MP5 på vapen"],
    ["Elemental Sharpening Stone", "Blacksmithing", "food", ["melee"], "+2% Melee Crit i 30 min (BiS Offhand/2H)"],
    ["Dense Sharpening Stone", "Blacksmithing", "food", ["melee"], "+8 Weapon Damage i 30 min"],
    ["Dense Weightstone", "Blacksmithing", "food", ["melee"], "+8 Blunt Weapon Damage i 30 min"],

    // --- BiS GEAR (LV 50+): BLACKSMITHING ---
    ["Lionheart Helm", "Blacksmithing", "gear", ["melee"], "BiS Fury Warrior-hjälm (+2% Hit, +2% Crit, +18 Str)"],
    ["Titanic Leggings", "Blacksmithing", "gear", ["melee"], "BiS Fury Warrior-byxor (+2% Hit, +1% Crit, +30 Str)"],
    ["Stronghold Gauntlets", "Blacksmithing", "gear", ["tank", "melee"], "Pre-BiS/PvP Plate Gloves (Immune Disarm, +1% Crit)"],
    ["Nightfall", "Blacksmithing", "gear", ["melee", "caster"], "Raid-support 2H Axe (+15% Spell Damage debuff på boss)"],
    ["Annihilator", "Blacksmithing", "gear", ["melee", "tank"], "Armor-shred debuff 1H Axe"],
    ["Arcanite Reaper", "Blacksmithing", "gear", ["melee", "utility"], "Ikonisk 2H PvP/Pre-BiS Axe"],
    ["Sulfuron Hammer", "Blacksmithing", "gear", ["melee"], "Bas-hammaren till Legendary Sulfuras"],
    ["Dark Iron Helm", "Blacksmithing", "gear", ["tank"], "Fire Resistance Tank Helm"],
    ["Dark Iron Bracers", "Blacksmithing", "gear", ["tank"], "Fire Resistance Tank Bracers"],
    ["Dark Iron Leggings", "Blacksmithing", "gear", ["tank"], "Fire Resistance Tank Leggings"],
    ["Dark Iron Boots", "Blacksmithing", "gear", ["tank"], "Fire Resistance Tank Boots"],
    ["Dark Iron Gauntlets", "Blacksmithing", "gear", ["tank"], "Fire Resistance Tank Gauntlets"],
    ["Enchanted Thorium Breastplate", "Blacksmithing", "gear", ["tank"], "Pre-BiS Tank Chest"],
    ["Enchanted Thorium Helm", "Blacksmithing", "gear", ["tank"], "Pre-BiS Tank Helm"],
    ["Enchanted Thorium Leggings", "Blacksmithing", "gear", ["tank"], "Pre-BiS Tank Leggings"],
    ["Whitesoul Helm", "Blacksmithing", "gear", ["healer"], "Pre-BiS Plate Healing Helm"],
    ["Sageblade", "Blacksmithing", "gear", ["caster"], "BiS Spell Damage-svärd"],
    ["Blackguard", "Blacksmithing", "gear", ["tank"], "Tank-svärd med Parry/Stamina"],
    ["Thorium Shield Spike", "Blacksmithing", "gear", ["tank"], "Extra skada & threat på sköld-block"],

    // --- BiS GEAR (LV 50+): LEATHERWORKING ---
    ["Devilsaur Gauntlets", "Leatherworking", "gear", ["melee"], "Pre-BiS Melee DPS (2-set: +2% Hit)"],
    ["Devilsaur Leggings", "Leatherworking", "gear", ["melee"], "Pre-BiS Melee DPS (2-set: +2% Hit)"],
    ["Hide of the Wild", "Leatherworking", "gear", ["healer"], "BiS Healer Cloak (+42 Healing Power)"],
    ["Shifting Cloak", "Leatherworking", "gear", ["melee", "tank"], "Pre-BiS/BiS Agility & Dodge Cloak"],
    ["Onyxia Scale Cloak", "Leatherworking", "gear", ["tank", "melee", "caster", "healer"], "Obligatorisk mot Shadow Flame (BWL)"],
    ["Black Dragonscale Breastplate", "Leatherworking", "gear", ["melee"], "Pre-BiS Hunter/Enhancement Mail Set"],
    ["Black Dragonscale Shoulders", "Leatherworking", "gear", ["melee"], "Pre-BiS Hunter/Enhancement Mail Set"],
    ["Black Dragonscale Leggings", "Leatherworking", "gear", ["melee"], "Pre-BiS Hunter/Enhancement Mail Set"],
    ["Black Dragonscale Boots", "Leatherworking", "gear", ["melee"], "Pre-BiS Hunter/Enhancement Mail Set"],
    ["Corehound Belt", "Leatherworking", "gear", ["healer"], "BiS Leather Healing Belt (+62 Healing)"],
    ["Corehound Boots", "Leatherworking", "gear", ["tank", "melee"], "Fire Resistance Leather Boots"],
    ["Chromatic Cloak", "Leatherworking", "gear", ["tank", "utility"], "All-Resistance Tank Cloak"],
    ["Chromatic Gauntlets", "Leatherworking", "gear", ["melee"], "BiS Mail DPS Gauntlets"],
    ["Helm of Fire", "Leatherworking", "gear", ["utility"], "Fire Resistance / Utility"],
    ["Stormshroud Armor", "Leatherworking", "gear", ["melee"], "Pre-BiS Rogue/Feral Leather"],
    ["Stormshroud Pants", "Leatherworking", "gear", ["melee"], "Pre-BiS Rogue/Feral Leather"],
    ["Stormshroud Shoulders", "Leatherworking", "gear", ["melee"], "Pre-BiS Rogue/Feral Leather"],
    ["Warbear Harness", "Leatherworking", "gear", ["tank"], "Pre-BiS Feral Druid Tank"],
    ["Warbear Woolies", "Leatherworking", "gear", ["tank"], "Pre-BiS Feral Druid Tank"],

    // --- BiS GEAR (LV 50+): TAILORING ---
    ["Robe of the Archmage", "Tailoring", "gear", ["caster"], "BiS Mage Chest (+40 SP, +1% Crit, Mana-use)"],
    ["Truefaith Vestments", "Tailoring", "gear", ["healer"], "BiS Priest Chest (+73 Healing, +6 MP5)"],
    ["Robe of the Void", "Tailoring", "gear", ["caster"], "BiS Warlock Chest (+46 Shadow Damage)"],
    ["Bloodvine Vest", "Tailoring", "gear", ["caster"], "BiS Caster DPS (+2% Spell Hit, +27 SP)"],
    ["Bloodvine Leggings", "Tailoring", "gear", ["caster"], "BiS Caster DPS (+1% Spell Hit, +37 SP)"],
    ["Bloodvine Boots", "Tailoring", "gear", ["caster"], "BiS Caster DPS (+1% Spell Hit, +19 SP)"],
    ["Felcloth Gloves", "Tailoring", "gear", ["caster"], "Pre-BiS Warlock/Shadow Priest (+33 Shadow Dmg)"],
    ["Felcloth Hood", "Tailoring", "gear", ["caster"], "Pre-BiS Shadow Damage Helm (+30 Shadow Dmg)"],
    ["Felcloth Pants", "Tailoring", "gear", ["caster"], "Pre-BiS Shadow Damage Pants (+26 Shadow Dmg)"],
    ["Felcloth Robe", "Tailoring", "gear", ["caster"], "Pre-BiS Shadow Damage Robe"],
    ["Felcloth Shoulders", "Tailoring", "gear", ["caster"], "Pre-BiS Shadow Damage Shoulders"],
    ["Gloves of Spell Mastery", "Tailoring", "gear", ["caster"], "BiS +2% Spell Crit Gloves"],
    ["Flarecore Gloves", "Tailoring", "gear", ["caster", "tank"], "Fire Resistance Cloth Gloves"],
    ["Flarecore Mantle", "Tailoring", "gear", ["caster", "tank"], "Fire Resistance Cloth Shoulders"],
    ["Flarecore Robe", "Tailoring", "gear", ["caster", "tank"], "Fire Resistance Cloth Robe"],
    ["Flarecore Leggings", "Tailoring", "gear", ["caster", "tank"], "Fire Resistance Cloth Leggings"],
    ["Mooncloth", "Tailoring", "gear", ["utility"], "Endgame-tyg till väskor & BiS-gear"],
    ["Mooncloth Bag", "Tailoring", "gear", ["utility"], "16-slot väska"],
    ["Bottomless Bag", "Tailoring", "gear", ["utility"], "18-slot BiS-väska"],
    ["Mooncloth Robe", "Tailoring", "gear", ["healer"], "Pre-BiS Healing Robe"],
    ["Mooncloth Boots", "Tailoring", "gear", ["healer"], "Pre-BiS Healing Boots"],
    ["Mooncloth Gloves", "Tailoring", "gear", ["healer"], "Pre-BiS Healing Gloves"],
    ["Belt of the Archmage", "Tailoring", "gear", ["caster"], "Pre-BiS/BiS Caster Belt"],

    // --- RAID ENGINEERING ---
    ["Goblin Sapper Charge", "Engineering", "eng", ["melee", "tank", "caster", "utility"], "BiS AoE-burst i raids (450–750 Fire dmg)"],
    ["Dense Dynamite", "Engineering", "eng", ["melee", "tank", "caster", "utility"], "Extra AoE-skada utan att tappa autos"],
    ["Thorium Grenade", "Engineering", "eng", ["utility", "tank", "melee"], "3 sek AoE-stun & skada"],
    ["Force Reactive Disk", "Engineering", "eng", ["tank"], "BiS AoE-threat sköld för Tanks"],
    ["Biznicks 247x128 Accurascope", "Engineering", "eng", ["melee"], "+3% Ranged Hit Scope (BiS Hunter)"],
    ["Sniper Scope", "Engineering", "eng", ["melee"], "+7 Ranged Weapon Damage Scope"],
    ["Arcanite Dragonling", "Engineering", "eng", ["melee", "caster"], "Flame Buffet-debuff (+Fire dmg på boss)"],
    ["Gnomish Battle Chicken", "Engineering", "eng", ["melee", "tank"], "+5% Party Attack Speed buff!"],
    ["Masterwork Target Dummy", "Engineering", "eng", ["tank", "utility"], "Räddar wipe vid tank-död / trash"],
    ["Field Repair Bot 74A", "Engineering", "eng", ["utility"], "Reparera gear mitt i raiden"],
    ["Thorium Shells", "Engineering", "eng", ["melee"], "BiS ammunition (Guns)"],
    ["Goblin Jumper Cables XL", "Engineering", "eng", ["utility", "healer"], "Wipe-recovery ress efter fight"],
    ["Ultra-Flash Shadow Reflector", "Engineering", "eng", ["utility"], "Reflekterar Shadow-spells (PvP/Raid)"],
    ["Gyrofreeze Ice Reflector", "Engineering", "eng", ["utility"], "Reflekterar Frost-spells"],
    ["Hyper-Radiant Flame Reflector", "Engineering", "eng", ["utility"], "Reflekterar Fire-spells"],
  ];

  // Fångar även WoW Forever-unika Lv 50+ endgame-recept automatiskt (utan att släppa in låglevel-skräp)
  const LOW_LEVEL_BLOCK_RX = /\b(minor|lesser|weak|small|light|coarse|rough|linen|wool|silk|copper|bronze|tin|silver|iron|spotted|boiled|charred|roasted|slitherskin|brilliant smallfish|longjaw|bristle|loch|rainbow fin|discolored|water breathing|swim speed|catseye|detect|frost oil|shadow oil|rage potion|healing potion|mana potion)\b/i;

  function classifyExtraEndgameRecipe(recipe, prof) {
    const r = String(recipe || "");
    const low = r.toLowerCase();
    if (LOW_LEVEL_BLOCK_RX.test(low) && !/minor speed|minor haste|lesser agility|lesser mana oil/i.test(low)) return null;

    if (prof === "Alchemy") {
      if (/^flask of /i.test(r)) return { cat: "flasks", roles: ["caster", "healer", "tank"], note: "Endgame Flask (2h)" };
      if (/^greater .+ protection potion$/i.test(r)) return { cat: "potions", roles: ["tank", "melee", "caster", "healer"], note: "Raid Protection Potion" };
      if (/^major .+ potion$/i.test(r)) return { cat: "potions", roles: ["healer", "caster", "tank"], note: "Endgame Raid Potion" };
      if (/^transmute:/i.test(r)) return { cat: "potions", roles: ["utility"], note: "Endgame Transmute" };
      if (/^(greater |elixir of (greater |superior |major |supreme |holy |shadow |fire |frost |the ))/i.test(r) && !/fortitude|defense|intellect|spirit|strength|wisdom/i.test(low)) {
        return { cat: "flasks", roles: ["melee", "caster", "healer"], note: "Endgame Elixir" };
      }
    }
    if (prof === "Enchanting") {
      if (/^enchant (necklace|ring) - /i.test(r)) return { cat: "enchants", roles: ["caster", "healer", "melee", "tank"], note: "WoW Forever Endgame Enchant" };
      if (/^enchant (weapon|2h weapon) - (major|superior|mighty|spell|healing|agility|strength|crusader|unholy|icy|fiery)/i.test(r)) {
        return { cat: "enchants", roles: ["melee", "caster", "healer"], note: "Endgame Weapon Enchant" };
      }
      if (/^enchant (chest|bracer|gloves|boots|cloak|shield) - (major|superior|greater|healing|spell|mana|threat|dodge|subtlety)/i.test(r)) {
        return { cat: "enchants", roles: ["melee", "caster", "healer", "tank"], note: "Endgame Enchant" };
      }
      if (/\b(wizard oil|mana oil)\b/i.test(r)) return { cat: "food", roles: ["caster", "healer"], note: "Raid Weapon Oil" };
    }
    return null;
  }

  const craftUiState = {
    cat: "all",
    role: "all",
    onlyKnown: true,
  };

  function buildBisCraftEntries() {
    // Bygg snabb lookup från gvState.recipeIndex (lowercase prof::recipe -> makers[])
    const idxMap = new Map();
    const activeMap = new Map();
    for (const m of gvState.members) {
      activeMap.set(m.name, isActiveWithinDays(m.details && m.details.lastLogin, 7));
    }
    for (const item of gvState.recipeIndex) {
      const k = `${item.prof.toLowerCase()}::${item.recipe.toLowerCase()}`;
      const makers = item.makers.map((mk) => ({
        ...mk,
        active7d: Boolean(activeMap.get(mk.name)),
      }));
      makers.sort((a, b) => (Number(b.active7d) - Number(a.active7d)) || (b.skill - a.skill) || (b.level - a.level) || a.name.localeCompare(b.name, "sv"));
      idxMap.set(k, { recipe: item.recipe, prof: item.prof, makers });
    }

    const entries = [];
    const seen = new Set();

    for (const [name, prof, cat, roles, note] of BIS_CRAFT_CATALOG) {
      const k = `${prof.toLowerCase()}::${name.toLowerCase()}`;
      seen.add(k);
      const hit = idxMap.get(k);
      entries.push({
        recipe: hit ? hit.recipe : name,
        prof,
        cat,
        roles,
        note,
        makers: hit ? hit.makers : [],
      });
    }

    // Lägg även till eventuella extra WoW Forever-endgame-recept som någon i guilden lärt sig
    for (const [k, hit] of idxMap.entries()) {
      if (seen.has(k)) continue;
      const extra = classifyExtraEndgameRecipe(hit.recipe, hit.prof);
      if (!extra) continue;
      seen.add(k);
      entries.push({
        recipe: hit.recipe,
        prof: hit.prof,
        cat: extra.cat,
        roles: extra.roles,
        note: extra.note,
        makers: hit.makers,
      });
    }

    return entries;
  }

  function renderCraftFilterChips(allEntries) {
    const catWrap = document.getElementById("gvCraftCatChips");
    if (catWrap) {
      catWrap.innerHTML = "";
      for (const c of CRAFT_CATEGORIES) {
        const count = allEntries.filter((e) => {
          if (craftUiState.onlyKnown && !e.makers.length) return false;
          if (c.key !== "all" && e.cat !== c.key) return false;
          return true;
        }).length;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "craft-cat-chip" + (craftUiState.cat === c.key ? " active" : "");
        btn.innerHTML = `${c.label} <span class="muted">(${count})</span>`;
        btn.addEventListener("click", () => {
          craftUiState.cat = c.key;
          renderCrafting();
        });
        catWrap.appendChild(btn);
      }
    }

    const profWrap = document.getElementById("gvProfChips");
    if (profWrap) {
      const allProfs = ["all", ...CRAFT_PROFS];
      profWrap.innerHTML = "";
      for (const prof of allProfs) {
        const count = allEntries.filter((e) => {
          if (craftUiState.onlyKnown && !e.makers.length) return false;
          if (craftUiState.cat !== "all" && e.cat !== craftUiState.cat) return false;
          if (prof !== "all" && e.prof !== prof) return false;
          return true;
        }).length;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "prof-chip" + (gvState.craftFilter.prof === prof ? " active" : "");
        btn.innerHTML = `${prof === "all" ? "Alla yrken" : esc(prof)} <span class="muted">(${count})</span>`;
        btn.addEventListener("click", () => {
          gvState.craftFilter.prof = prof;
          renderCrafting();
        });
        profWrap.appendChild(btn);
      }
    }
  }

  function renderCrafting() {
    const wrap = document.getElementById("gvCraftResults");
    const status = document.getElementById("gvCraftStatus");
    const kpiWrap = document.getElementById("gvCraftKpis");
    if (!wrap) return;

    const allEntries = buildBisCraftEntries();
    const knownEntries = allEntries.filter((e) => e.makers.length > 0);
    const consumablesKnown = knownEntries.filter((e) => ["flasks", "potions", "food", "eng"].includes(e.cat)).length;
    const enchantsKnown = knownEntries.filter((e) => e.cat === "enchants").length;
    const gearKnown = knownEntries.filter((e) => e.cat === "gear").length;

    const maxCrafters = new Set();
    for (const m of gvState.members) {
      for (const p of (m.details && m.details.professions) || []) {
        if (CRAFT_PROFS.includes(p.name) && (p.skill || 0) >= 300) maxCrafters.add(m.name);
      }
    }

    if (kpiWrap) {
      kpiWrap.innerHTML = [
        ["BiS-recept täckta", `${knownEntries.length} / ${allEntries.length}`, "Lv 50+ BiS & Raid-recept i guilden"],
        ["Raid Consumables", `${consumablesKnown} st`, "Flasks, Elixirs, Potions, Mat & Eng"],
        ["BiS Enchants", `${enchantsKnown} st`, "Redo inför Onyxia, Barrow Deeps & Hyjal"],
        ["300-Crafters", `${maxCrafters.size} st`, `${gearKnown} BiS Gear-recept tillgängliga`],
      ].map(([label, val, sub]) => `
        <div class="kpi-card">
          <div class="kpi-label">${label}</div>
          <div class="kpi-value">${val}</div>
          <div class="kpi-sub">${esc(sub)}</div>
        </div>
      `).join("");
    }

    renderCraftFilterChips(allEntries);

    const q = gvState.craftFilter.search.trim().toLowerCase();
    const profFilter = gvState.craftFilter.prof;
    const catFilter = craftUiState.cat;
    const roleFilter = craftUiState.role;
    const onlyKnown = craftUiState.onlyKnown;

    const filtered = allEntries.filter((e) => {
      if (onlyKnown && !e.makers.length) return false;
      if (profFilter !== "all" && e.prof !== profFilter) return false;
      if (catFilter !== "all" && e.cat !== catFilter) return false;
      if (roleFilter !== "all" && !e.roles.includes(roleFilter)) return false;
      if (q) {
        const inName = e.recipe.toLowerCase().includes(q);
        const inProf = e.prof.toLowerCase().includes(q);
        const inNote = (e.note || "").toLowerCase().includes(q);
        const inRole = e.roles.some((r) => r.includes(q) || (CRAFT_ROLE_LABELS[r] || "").toLowerCase().includes(q));
        const inMaker = e.makers.some((mk) => mk.name.toLowerCase().includes(q));
        if (!inName && !inProf && !inNote && !inRole && !inMaker) return false;
      }
      return true;
    });

    // Sortera: kända före saknade -> flest crafters -> alfabetiskt
    filtered.sort((a, b) => {
      const ka = a.makers.length > 0 ? 1 : 0;
      const kb = b.makers.length > 0 ? 1 : 0;
      if (kb !== ka) return kb - ka;
      if (b.makers.length !== a.makers.length) return b.makers.length - a.makers.length;
      return a.recipe.localeCompare(b.recipe, "sv");
    });

    if (status) {
      status.textContent = `Visar ${filtered.length} BiS-recept (Lv 50+)`;
    }

    if (!filtered.length) {
      wrap.innerHTML = `<div class="gv-card" style="grid-column:1/-1;text-align:center;color:var(--muted)">Inga Lv 50+ BiS-recept matchade filtret.${onlyKnown ? " Prova att avmarkera <b>Bara guilden kan göra</b> för att se recept som ingen lärt sig än." : ""}</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    for (const item of filtered) {
      const hasMakers = item.makers.length > 0;
      const card = document.createElement("div");
      card.className = "recipe-card" + (hasMakers ? "" : " recipe-missing");
      const roleBadges = item.roles.map((r) => `<span class="craft-role-tag role-${r}">${esc(CRAFT_ROLE_LABELS[r] || r)}</span>`).join("");
      card.innerHTML = `
        <div class="recipe-card-head">
          <div>
            <div class="recipe-title">${esc(item.recipe)}</div>
            ${item.note ? `<div class="recipe-note">${esc(item.note)}</div>` : ""}
          </div>
          <span class="recipe-prof">${esc(item.prof)}</span>
        </div>
        <div class="recipe-meta-row">
          <div class="recipe-roles">${roleBadges}</div>
          <span class="recipe-maker-count ${hasMakers ? "has" : ""}">${hasMakers ? `${item.makers.length} i guilden` : "Saknas i guilden än"}</span>
        </div>
        <div class="recipe-makers"></div>
      `;

      const makersEl = card.querySelector(".recipe-makers");
      if (hasMakers) {
        const shownMakers = item.makers.slice(0, 12);
        const extraCount = item.makers.length - shownMakers.length;
        for (const mk of shownMakers) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "maker-pill";
          b.style.setProperty("--cls-color", classColor(mk.className));
          b.title = `${mk.name} — ${item.prof} ${mk.skill}/${mk.max}${mk.active7d ? " (Aktiv senaste 7d)" : ""}`;
          b.innerHTML = `${mk.active7d ? `<span class="maker-active-dot" title="Aktiv senaste 7 dagarna"></span>` : ""}${esc(mk.name)} <span class="muted">(${mk.skill})</span>`;
          b.addEventListener("click", () => openCharModal(mk.name));
          makersEl.appendChild(b);
        }
        if (extraCount > 0) {
          const more = document.createElement("span");
          more.className = "kill-avatar-more";
          more.textContent = `+${extraCount} fler`;
          makersEl.appendChild(more);
        }
      }
      frag.appendChild(card);
    }
    wrap.innerHTML = "";
    wrap.appendChild(frag);
  }

  // === EVENT-BINDNINGAR ===
  function bindGuildEvents() {
    document.querySelectorAll("#mainTabs .tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });
    document.querySelectorAll("[data-goto-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.gotoTab));
    });

    // Nyhets-popup & Aktuellt-banner
    document.getElementById("btnOpenNewsPopup")?.addEventListener("click", openNewsPopup);
    document.getElementById("btnDismissNews")?.addEventListener("click", dismissNewsPopup);
    const npm = document.getElementById("newsPopupModal");
    if (npm) {
      npm.addEventListener("click", (e) => { if (e.target === npm) dismissNewsPopup(); });
      npm.querySelector("[data-close]")?.addEventListener("click", dismissNewsPopup);
    }

    // Officers-inloggning & utloggning
    document.getElementById("btnOfficerAuth")?.addEventListener("click", () => {
      if (isOfficerLoggedIn()) logoutOfficer();
      else openOfficerLogin(null);
    });
    document.getElementById("btnToggleOfficerPw")?.addEventListener("click", () => {
      const inp = document.getElementById("officerPasswordInput");
      if (inp) inp.type = inp.type === "password" ? "text" : "password";
    });
    document.getElementById("officerLoginForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const pw = (document.getElementById("officerPasswordInput")?.value || "").trim();
      const remember = document.getElementById("officerRemember")?.checked;
      let ok = false;
      try {
        const hash = await sha256Hex(pw);
        if (hash) ok = (hash === OFFICER_PASS_HASH);
        else ok = (btoa(pw) === "S2F0cmluZU0=");
      } catch (_) {
        ok = (btoa(pw) === "S2F0cmluZU0=");
      }
      if (ok) {
        try {
          if (remember) localStorage.setItem(OFFICER_AUTH_KEY, OFFICER_PASS_HASH);
          else sessionStorage.setItem(OFFICER_AUTH_KEY, OFFICER_PASS_HASH);
        } catch (_) {}
        syncOfficerUi();
        document.getElementById("officerLoginModal")?.classList.add("hidden");
        app()?.showToast("🔓 Inloggad som Officer!");
        if (pendingLoginTab) {
          const next = pendingLoginTab;
          pendingLoginTab = null;
          switchTab(next);
        } else {
          app()?.syncSharedComp?.();
        }
      } else {
        document.getElementById("officerLoginError")?.classList.remove("hidden");
      }
    });
    document.getElementById("raidSyncStatus")?.addEventListener("click", () => {
      if (document.getElementById("raidSyncStatus")?.classList.contains("is-clickable")) {
        openHomeEditor();
      }
    });
    const olm = document.getElementById("officerLoginModal");
    if (olm) olm.addEventListener("click", (e) => { if (e.target === olm) olm.classList.add("hidden"); });

    // Redigeringsläge & Hjälte-karusell på Hem-fliken
    document.getElementById("btnPrevHeroes")?.addEventListener("click", () => stepHomeHeroes(-1));
    document.getElementById("btnNextHeroes")?.addEventListener("click", () => stepHomeHeroes(1));
    document.getElementById("btnShuffleHeroes")?.addEventListener("click", () => renderHomeHeroes(true));
    const showcase = document.getElementById("homeShowcase");
    if (showcase) {
      showcase.addEventListener("mouseenter", () => { heroHoverPaused = true; });
      showcase.addEventListener("mouseleave", () => { heroHoverPaused = false; });
    }
    document.getElementById("btnEditHome")?.addEventListener("click", openHomeEditor);
    document.getElementById("btnResetHomeDraft")?.addEventListener("click", async () => {
      try { localStorage.removeItem(HOME_DRAFT_KEY); } catch (_) {}
      homeHasLocalDraft = false;
      homeContent = JSON.parse(JSON.stringify(DEFAULT_HOME_CONTENT));
      await loadHomeContent();
      app()?.showToast("Återställde till publicerade texter.");
    });
    document.getElementById("heAddPillar")?.addEventListener("click", () => {
      document.getElementById("hePillarsList")?.appendChild(makeEditorItemRow({ title: "", text: "" }));
    });
    document.getElementById("heAddRule")?.addEventListener("click", () => {
      document.getElementById("heRulesList")?.appendChild(makeEditorItemRow({ title: "", text: "" }));
    });
    document.getElementById("heSaveLocal")?.addEventListener("click", () => {
      homeContent = collectHomeEditorData();
      homeHasLocalDraft = true;
      try { localStorage.setItem(HOME_DRAFT_KEY, JSON.stringify(homeContent)); } catch (_) {}
      renderHome();
      document.getElementById("homeEditModal").classList.add("hidden");
      app()?.showToast("Sparade lokalt utkast! Tryck '🚀 Publicera live' när du vill lägga ut för alla.");
    });
    document.getElementById("heSaveToken")?.addEventListener("click", () => {
      const val = (document.getElementById("heGhToken")?.value || "").trim();
      if (!val) {
        app()?.showToast("Klistra in din GitHub-token först.");
        return;
      }
      try { localStorage.setItem(GH_TOKEN_KEY, val); } catch (_) {}
      document.getElementById("heGhToken").value = "";
      syncTokenUi();
      app()?.showToast("🔑 GitHub-token sparad lokalt i din webbläsare!");
    });
    document.getElementById("heClearToken")?.addEventListener("click", () => {
      try { localStorage.removeItem(GH_TOKEN_KEY); } catch (_) {}
      syncTokenUi();
      app()?.showToast("Tog bort sparad GitHub-token.");
    });
    document.getElementById("hePublishLive")?.addEventListener("click", (e) => {
      const data = collectHomeEditorData();
      publishHomeToGitHub(data, e.currentTarget);
    });
    document.getElementById("btnQuickPublish")?.addEventListener("click", (e) => {
      publishHomeToGitHub(homeContent, e.currentTarget);
    });
    document.getElementById("heCopyJson")?.addEventListener("click", async () => {
      const jsonStr = JSON.stringify(collectHomeEditorData(), null, 2);
      try {
        await navigator.clipboard.writeText(jsonStr);
        app()?.showToast("Kopierade home-content.json!");
      } catch (_) {
        app()?.showToast("Kunde inte kopiera automatiskt.");
      }
    });
    const hem = document.getElementById("homeEditModal");
    if (hem) {
      hem.addEventListener("click", (e) => { if (e.target === hem) hem.classList.add("hidden"); });
    }

    document.getElementById("gvSearch")?.addEventListener("input", (e) => {
      gvState.rosterFilter.search = e.target.value;
      renderRosterGrid();
    });
    document.getElementById("gvOnly60")?.addEventListener("change", (e) => {
      gvState.rosterFilter.only60 = e.target.checked;
      renderRosterGrid();
    });
    document.getElementById("gvActive7d")?.addEventListener("change", (e) => {
      gvState.rosterFilter.active7d = e.target.checked;
      renderRosterGrid();
    });
    document.getElementById("gvRankFilter")?.addEventListener("change", (e) => {
      gvState.rosterFilter.rank = e.target.value;
      renderRosterGrid();
    });
    document.getElementById("gvRoleFilter")?.addEventListener("change", (e) => {
      gvState.rosterFilter.role = e.target.value;
      renderRosterGrid();
    });
    document.getElementById("gvSort")?.addEventListener("change", (e) => {
      setSort(e.target.value, false);
    });
    document.getElementById("gvSortDir")?.addEventListener("click", () => {
      gvState.rosterFilter.sortDir = gvState.rosterFilter.sortDir === "desc" ? "asc" : "desc";
      syncSortControls();
      renderRosterGrid();
    });
    document.getElementById("gvResetFilters")?.addEventListener("click", () => {
      gvState.rosterFilter.search = "";
      gvState.rosterFilter.only60 = false;
      gvState.rosterFilter.active7d = false;
      gvState.rosterFilter.rank = "all";
      gvState.rosterFilter.role = "all";
      gvState.rosterFilter.classes.clear();
      const s = document.getElementById("gvSearch"); if (s) s.value = "";
      const o60 = document.getElementById("gvOnly60"); if (o60) o60.checked = false;
      const a7 = document.getElementById("gvActive7d"); if (a7) a7.checked = false;
      const rk = document.getElementById("gvRankFilter"); if (rk) rk.value = "all";
      const rl = document.getElementById("gvRoleFilter"); if (rl) rl.value = "all";
      renderRosterClassChips();
      renderRosterGrid();
    });
    syncSortControls();

    document.getElementById("gvCraftSearch")?.addEventListener("input", (e) => {
      gvState.craftFilter.search = e.target.value;
      renderCrafting();
    });
    document.getElementById("gvCraftRole")?.addEventListener("change", (e) => {
      craftUiState.role = e.target.value || "all";
      renderCrafting();
    });
    document.getElementById("gvCraftOnlyKnown")?.addEventListener("change", (e) => {
      craftUiState.onlyKnown = Boolean(e.target.checked);
      renderCrafting();
    });

    // Stäng karaktärsmodal & dölj alltid svävande tooltip vid stängning/scroll/navigering
    const cm = document.getElementById("charModal");
    if (cm) {
      cm.addEventListener("click", (e) => {
        if (e.target === cm) {
          cm.classList.add("hidden");
          hideItemTooltip();
        }
      });
      cm.addEventListener("mouseleave", hideItemTooltip);
      cm.querySelector("[data-close='charModal']")?.addEventListener("click", hideItemTooltip);
    }
    document.getElementById("cmBody")?.addEventListener("scroll", hideItemTooltip, { passive: true });
    window.addEventListener("scroll", hideItemTooltip, { passive: true });
    window.addEventListener("hashchange", hideItemTooltip);
    window.addEventListener("popstate", hideItemTooltip);
    window.addEventListener("blur", hideItemTooltip);
    document.addEventListener("mousemove", (e) => {
      const tt = document.getElementById("wowTooltip");
      if (!tt || tt.classList.contains("hidden")) return;
      if (cm?.classList.contains("hidden") || !e.target.closest?.(".cm-gear-item, .cm-talent-pill")) {
        hideItemTooltip();
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.getElementById("charModal")?.classList.add("hidden");
        hideItemTooltip();
      }
    });

    // Kill-list filter & sortering
    const killsFilterWrap = document.getElementById("gvKillsFilters");
    if (killsFilterWrap) {
      killsFilterWrap.querySelectorAll("[data-kfilter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          killsFilterState.cat = btn.dataset.kfilter || "all";
          killsFilterWrap.querySelectorAll("[data-kfilter]").forEach((b) => {
            b.classList.toggle("active", b === btn);
          });
          renderKills();
        });
      });
    }
    const killsSortEl = document.getElementById("gvKillsSort");
    if (killsSortEl) {
      killsSortEl.addEventListener("change", () => {
        killsFilterState.sort = killsSortEl.value || "kills";
        renderKills();
      });
    }

    window.addEventListener("nv:signups-changed", () => {
      updatePlannerBadge();
      if (gvState.activeTab === "roster") renderRosterGrid();
    });

    window.addEventListener("nv:data-ready", (e) => {
      const data = e.detail && e.detail.guildData;
      if (!data) return;
      gvState.guildData = data;
      gvState.members = Array.isArray(data.members) ? data.members : [];
      gvState.itemIcons = (data.catalog && data.catalog.items) || {};
      buildRecipeIndex(gvState.members);
      heroAwardsPool = [];
      renderRosterClassChips();
      updatePlannerBadge();
      renderHome();
      renderRosterGrid();
      if (gvState.activeTab === "kills") renderKills();
      if (gvState.activeTab === "crafting") renderCrafting();
      if (gvState.activeTab === "stats") renderStats();
    });
  }

  syncOfficerUi();
  bindGuildEvents();
  loadHomeContent();

  // Om data redan hann laddas innan guild-views.js kördes
  if (app() && app().getState().rawGuildData) {
    const data = app().getState().rawGuildData;
    gvState.guildData = data;
    gvState.members = Array.isArray(data.members) ? data.members : [];
    gvState.itemIcons = (data.catalog && data.catalog.items) || {};
    buildRecipeIndex(gvState.members);
    renderRosterClassChips();
    updatePlannerBadge();
  }

  // Välj startflik baserat på URL-hash (#comp= -> Raid Planner, annars #roster/#kills/#crafting/#planner/#stats eller default #home)
  if (location.hash.startsWith("#comp=")) {
    switchTab("planner", false);
  } else if (["#home", "#roster", "#kills", "#crafting", "#planner", "#stats"].includes(location.hash)) {
    switchTab(location.hash.slice(1), false);
  } else {
    switchTab("home", false);
  }
})();
