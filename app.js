(() => {
  "use strict";

  const LOCAL_URL = "nordensvaktare.json";
  const UPSTREAM_URL = "https://bootcutter.github.io/Sticky-Fingers/nordensvaktare.json";
  const SHARED_COMP_URL = "raid-comp.json";
  const GH_COMP_API = "https://api.github.com/repos/CapoHamilton/Nordensvaktare/contents/raid-comp.json";
  const GH_TOKEN_KEY = "nv_gh_publish_token_v1";
  const STORAGE_KEY = "nv_raid_planner_v1";
  const ROSTER_CACHE_KEY = "nv_roster_cache_v1";

  const CLASS_COLORS = {
    Warrior: "#C79C6E",
    Paladin: "#F58CBA",
    Hunter: "#ABD473",
    Rogue: "#FFF569",
    Priest: "#FFFFFF",
    Shaman: "#0070DE",
    Mage: "#69CCF0",
    Warlock: "#9482C9",
    Druid: "#FF7D0A",
  };

  const CLASS_ORDER = ["Warrior", "Paladin", "Shaman", "Priest", "Druid", "Rogue", "Hunter", "Mage", "Warlock"];

  const ROLES = {
    tank:   { icon: "🛡️", label: "Tank" },
    healer: { icon: "💚", label: "Healer" },
    melee:  { icon: "⚔️", label: "Melee" },
    ranged: { icon: "🏹", label: "Ranged" },
  };
  const ROLE_CYCLE = ["tank", "healer", "melee", "ranged"];

  const FORMATS = {
    "10":   { raids: 1, groups: 2, label: "10-manna" },
    "20":   { raids: 1, groups: 4, label: "20-manna" },
    "40":   { raids: 1, groups: 8, label: "40-manna" },
    "2x10": { raids: 2, groups: 2, label: "Split 2×10" },
    "2x20": { raids: 2, groups: 4, label: "Split 2×20" },
    "2x40": { raids: 2, groups: 8, label: "Split 2×40" },
  };

  // App state
  const state = {
    guildName: "Nordens Väktare",
    generatedAt: null,
    format: "20",
    players: [],            // { id, name, level, className, race, rank, spec, role, isPug }
    roleOverrides: {},      // playerId -> role
    signedIds: new Set(),   // markerade för raid
    pugs: [],               // manuellt tillagda spelare
    board: [],              // board[raidIdx][groupIdx][slotIdx] = playerId | null
    filters: {
      search: "",
      lv60: false,
      signedOnly: false,
      classes: new Set(),   // tom = alla klasser
    },
    dragPayload: null,      // { playerId, from: null | { r, g, s } }
  };

  // --- Hjälpfunktioner ---
  function inferRole(className, spec) {
    const s = (spec || "").toLowerCase();
    if (className === "Warrior") return s.includes("prot") ? "tank" : "melee";
    if (className === "Paladin") {
      if (s.includes("prot")) return "tank";
      if (s.includes("ret")) return "melee";
      return "healer";
    }
    if (className === "Shaman") {
      if (s.includes("enh")) return "melee";
      if (s.includes("elem")) return "ranged";
      return "healer";
    }
    if (className === "Priest") return s.includes("shadow") ? "ranged" : "healer";
    if (className === "Druid") {
      if (s.includes("feral")) return "melee";
      if (s.includes("bal")) return "ranged";
      return "healer";
    }
    if (className === "Rogue") return "melee";
    if (className === "Hunter" || className === "Mage" || className === "Warlock") return "ranged";
    return "melee";
  }

  function makeEmptyBoard(formatKey) {
    const cfg = FORMATS[formatKey] || FORMATS["20"];
    const b = [];
    for (let r = 0; r < cfg.raids; r++) {
      const groups = [];
      for (let g = 0; g < cfg.groups; g++) {
        groups.push([null, null, null, null, null]);
      }
      b.push(groups);
    }
    return b;
  }

  function getPlayerById(id) {
    return state.players.find((p) => p.id === id) || null;
  }

  function getPlayerPlacement(id) {
    for (let r = 0; r < state.board.length; r++) {
      for (let g = 0; g < state.board[r].length; g++) {
        for (let s = 0; s < 5; s++) {
          if (state.board[r][g][s] === id) return { r, g, s };
        }
      }
    }
    return null;
  }

  function removePlayerFromBoard(id) {
    const pos = getPlayerPlacement(id);
    if (pos) state.board[pos.r][pos.g][pos.s] = null;
  }

  function resizeBoardKeepPlayers(newFormat) {
    const oldPlaced = [];
    for (let r = 0; r < state.board.length; r++) {
      for (let g = 0; g < state.board[r].length; g++) {
        for (let s = 0; s < 5; s++) {
          if (state.board[r][g][s]) {
            oldPlaced.push({ id: state.board[r][g][s], r, g, s });
          }
        }
      }
    }
    state.format = newFormat;
    state.board = makeEmptyBoard(newFormat);
    const cfg = FORMATS[newFormat];
    for (const item of oldPlaced) {
      if (item.r < cfg.raids && item.g < cfg.groups && item.s < 5) {
        state.board[item.r][item.g][item.s] = item.id;
      }
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2800);
  }

  // --- Sparning, automatisk Cloud-synk & URL-delning ---
  let localCompUpdatedAt = 0;
  let cloudSaveTimer = null;
  let cloudSaving = false;

  function setSyncStatus(text, cls = "", clickable = false) {
    const el = document.getElementById("raidSyncStatus");
    if (!el) return;
    el.textContent = text;
    el.className = "raid-sync-status" + (cls ? " " + cls : "") + (clickable ? " is-clickable" : "");
  }

  function buildCompPayload(ts = Date.now()) {
    return {
      updatedAt: ts,
      format: state.format,
      roleOverrides: state.roleOverrides,
      signedIds: Array.from(state.signedIds),
      pugs: state.pugs,
      board: state.board,
    };
  }

  function applyCompPayload(d) {
    if (!d || typeof d !== "object") return;
    if (d.format && FORMATS[d.format]) state.format = d.format;
    if (d.roleOverrides) state.roleOverrides = d.roleOverrides;
    if (Array.isArray(d.signedIds)) state.signedIds = new Set(d.signedIds);
    if (Array.isArray(d.pugs)) state.pugs = d.pugs;
    if (Array.isArray(d.board)) state.board = d.board;
    if (typeof d.updatedAt === "number") localCompUpdatedAt = d.updatedAt;
  }

  function saveLocal(skipCloud = false) {
    const now = Date.now();
    localCompUpdatedAt = now;
    const payload = buildCompPayload(now);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {}
    if (!skipCloud) scheduleCloudSave();
  }

  function loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      applyCompPayload(JSON.parse(raw));
    } catch (_) {}
  }

  function getGhToken() {
    try { return (localStorage.getItem(GH_TOKEN_KEY) || "").trim(); } catch (_) { return ""; }
  }

  function scheduleCloudSave() {
    if (!document.body.classList.contains("is-officer")) return;
    const token = getGhToken();
    if (!token) {
      setSyncStatus("💾 Lokalt (koppla GitHub-token)", "", true);
      return;
    }
    setSyncStatus("⏳ Sparar snart…", "is-saving");
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(() => pushSharedRaidComp(), 2400);
  }

  async function pushSharedRaidComp() {
    const token = getGhToken();
    if (!token || cloudSaving) return;
    cloudSaving = true;
    setSyncStatus("⏳ Sparar till guilden…", "is-saving");
    try {
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
      };
      let sha = null;
      const getRes = await fetch(`${GH_COMP_API}?t=${Date.now()}`, { headers, cache: "no-store" });
      if (getRes.ok) {
        const meta = await getRes.json();
        sha = meta.sha || null;
      } else if (getRes.status === 401 || getRes.status === 403) {
        setSyncStatus("⚠️ Token saknar rättighet", "", true);
        return;
      }

      const payload = buildCompPayload(localCompUpdatedAt || Date.now());
      const jsonStr = JSON.stringify(payload, null, 2) + "\n";
      const b64 = btoa(unescape(encodeURIComponent(jsonStr)));
      const body = {
        message: "Auto-synk raid comp (Raid Planner)",
        content: b64,
        branch: "main",
      };
      if (sha) body.sha = sha;

      const putRes = await fetch(GH_COMP_API, {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (putRes.ok) {
        setSyncStatus("☁️ Synkad för officers", "is-synced");
      } else {
        setSyncStatus("⚠️ Synkfel", "", true);
      }
    } catch (_) {
      setSyncStatus("⚠️ Offline (sparat lokalt)");
    } finally {
      cloudSaving = false;
    }
  }

  async function loadSharedRaidComp(force = false) {
    if (location.protocol === "file:") return;
    if (!force && location.hash.startsWith("#comp=")) return;
    try {
      const res = await fetch(`${SHARED_COMP_URL}?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const cloud = await res.json();
      const cloudTs = Number(cloud && cloud.updatedAt) || 0;
      if (cloudTs > localCompUpdatedAt) {
        applyCompPayload(cloud);
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cloud)); } catch (_) {}
        if (state.rawGuildData) {
          hydratePlayers(state.rawGuildData);
          renderAll();
          window.dispatchEvent(new CustomEvent("nv:signups-changed"));
        }
        setSyncStatus("☁️ Synkad för officers", "is-synced");
        showToast("Laddade senaste delade raidcompen!");
      } else if (getGhToken()) {
        setSyncStatus("☁️ Synkad för officers", "is-synced");
      } else {
        setSyncStatus("💾 Lokalt (koppla GitHub-token)", "", true);
      }
    } catch (_) {}
  }

  function loadFromUrlHash() {
    if (!location.hash.startsWith("#comp=")) return false;
    try {
      const b64 = location.hash.slice(6);
      const json = decodeURIComponent(escape(atob(b64)));
      const d = JSON.parse(json);
      if (d.f && FORMATS[d.f]) state.format = d.f;
      if (d.r) state.roleOverrides = d.r;
      if (Array.isArray(d.s)) state.signedIds = new Set(d.s);
      if (Array.isArray(d.p)) state.pugs = d.p;
      if (Array.isArray(d.b)) state.board = d.b;
      showToast("Laddade delad raidcomp från länken!");
      return true;
    } catch (_) {
      return false;
    }
  }

  function buildShareUrl() {
    const compact = {
      f: state.format,
      r: state.roleOverrides,
      s: Array.from(state.signedIds),
      p: state.pugs,
      b: state.board,
    };
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(compact))));
    return location.origin + location.pathname + "#comp=" + b64;
  }

  // --- Datainläsning ---
  function hydratePlayers(guildData) {
    const guild = guildData.guild || {};
    state.guildName = guild.name || "Nordens Väktare";
    state.generatedAt = guildData.generatedAt || null;

    const basePlayers = (guildData.members || []).map((m) => {
      const spec = m.spec || (m.details && m.details.spec && m.details.spec.name) || "";
      const id = m.name;
      const role = state.roleOverrides[id] || inferRole(m.className, spec);
      return {
        id,
        name: m.name,
        level: Number(m.level) || 1,
        className: m.className || "Warrior",
        race: m.race || "",
        rank: m.rank,
        spec,
        role,
        isPug: false,
      };
    });

    // Lägg till sparade PUGs
    const merged = [...basePlayers];
    for (const pug of state.pugs) {
      if (!merged.some((x) => x.id === pug.id)) {
        merged.push({ ...pug, role: state.roleOverrides[pug.id] || pug.role, isPug: true });
      }
    }

    // Sortera: högst level först, sedan namn
    merged.sort((a, b) => (b.level - a.level) || a.name.localeCompare(b.name, "sv"));
    state.players = merged;

    // Säkerställ att board matchar valt format
    const cfg = FORMATS[state.format];
    if (!state.board.length || state.board.length !== cfg.raids || state.board[0].length !== cfg.groups) {
      state.board = makeEmptyBoard(state.format);
    }

    const lv60Count = state.players.filter((p) => p.level >= 60).length;
    const updatedTxt = state.generatedAt
      ? " • Uppdaterad " + new Date(state.generatedAt).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" })
      : "";
    document.getElementById("guildMeta").textContent =
      `${state.players.length} medlemmar (${lv60Count} st Lv 60) • WoW Forever EU${updatedTxt}`;

    // Exponera rådata till guild-views.js
    state.rawGuildData = guildData;
    window.dispatchEvent(new CustomEvent("nv:data-ready", { detail: { guildData, state } }));
  }

  function tsOf(data) {
    if (!data || !data.generatedAt) return 0;
    const t = new Date(data.generatedAt).getTime();
    return Number.isNaN(t) ? 0 : t;
  }

  function hasFullProfiles(data) {
    return Boolean(data && Array.isArray(data.members) && data.members.some((m) => m.details && (m.details.render || m.details.equipment)));
  }

  function saveRosterCache(data) {
    if (!hasFullProfiles(data)) return;
    try {
      localStorage.setItem(ROSTER_CACHE_KEY, JSON.stringify(data));
    } catch (_) {}
  }

  function loadRosterCache() {
    try {
      const raw = localStorage.getItem(ROSTER_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return hasFullProfiles(parsed) ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function describeRosterDiff(prevData, nextData) {
    if (!prevData || !Array.isArray(prevData.members)) return null;
    const prevMap = new Map(prevData.members.map((m) => [m.name, Number(m.level) || 0]));
    let added = 0;
    let levelUps = 0;
    for (const m of nextData.members || []) {
      if (!prevMap.has(m.name)) {
        added++;
      } else if ((Number(m.level) || 0) > prevMap.get(m.name)) {
        levelUps++;
      }
    }
    const parts = [];
    if (added > 0) parts.push(`+${added} nya`);
    if (levelUps > 0) parts.push(`${levelUps} level-up${levelUps > 1 ? "s" : ""}`);
    return parts.length ? parts.join(", ") : null;
  }

  async function fetchJsonSafe(url, timeoutMs = 8000) {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const sep = url.includes("?") ? "&" : "?";
      const res = await fetch(`${url}${sep}t=${Date.now()}`, {
        cache: "no-store",
        signal: ctrl ? ctrl.signal : undefined,
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data && Array.isArray(data.members) && data.members.length > 0 ? data : null;
    } catch (_) {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function loadRoster(forceLive = false) {
    // 1. Direktvisning (0 ms) från fullständig localStorage-cache vid sidstart
    if (!forceLive && !state.rawGuildData) {
      const cached = loadRosterCache();
      if (cached) {
        hydratePlayers(cached);
        renderAll();
      }
    }

    const prevData = state.rawGuildData;
    const prevTs = tsOf(prevData);
    const prevFull = hasFullProfiles(prevData);
    let bestData = null;

    // 2. Hämta egen lokal nordensvaktare.json (snabbast, har fulla profiler + 3D-renders)
    if (location.protocol !== "file:") {
      const localData = await fetchJsonSafe(LOCAL_URL, 6000);
      if (localData) bestData = localData;
    }

    // 3. Vid manuell uppdatering, eller om lokal fil saknas / är äldre än 45 min: kolla upstream och välj nyaste
    const localAgeMin = bestData ? (Date.now() - tsOf(bestData)) / 60000 : Infinity;
    if (forceLive || !bestData || localAgeMin > 45) {
      const upstreamData = await fetchJsonSafe(UPSTREAM_URL, 8000);
      if (upstreamData && tsOf(upstreamData) > tsOf(bestData)) {
        bestData = upstreamData;
      }
    }

    const shouldApply = bestData && (
      tsOf(bestData) > prevTs ||
      (!prevFull && hasFullProfiles(bestData)) ||
      !prevData
    );

    if (shouldApply) {
      const diffTxt = prevFull ? describeRosterDiff(prevData, bestData) : null;
      hydratePlayers(bestData);
      renderAll();
      saveRosterCache(bestData);
      if (forceLive || diffTxt) {
        showToast(diffTxt ? `Roster uppdaterad! (${diffTxt})` : "Hämtade färsk roster för Nordens Väktare!");
      }
      return;
    }

    if (forceLive) {
      showToast(bestData ? "Du har redan senaste rostern!" : "Kunde inte nå ny roster just nu.");
      return;
    }

    // Sista fallback (t.ex. offline via file://)
    if (!state.rawGuildData && window.NV_FALLBACK_GUILD) {
      hydratePlayers(window.NV_FALLBACK_GUILD);
      renderAll();
    }
  }

  // --- Optimeringsmotor (Horde Classic / WoW Forever med både Shaman & Paladin) ---
  function optimizeComp() {
    let pool = state.players.filter((p) => state.signedIds.has(p.id));
    if (pool.length === 0) {
      // Om ingen är anmäld än: markera automatiskt alla Lv 60!
      const lv60 = state.players.filter((p) => p.level >= 60);
      if (lv60.length === 0) {
        showToast("Markera några spelare i rostern först!");
        return;
      }
      lv60.forEach((p) => state.signedIds.add(p.id));
      pool = lv60;
      showToast(`Inga anmälda — markerade automatiskt alla ${lv60.length} st Lv 60!`);
    }

    const cfg = FORMATS[state.format];
    const capacityPerRaid = cfg.groups * 5;
    const totalCapacity = cfg.raids * capacityPerRaid;

    // Prioritera högst level och roller (tanks -> healers -> shamans/paladins -> övriga)
    const sortedPool = [...pool].sort((a, b) => {
      if (b.level !== a.level) return b.level - a.level;
      return a.name.localeCompare(b.name, "sv");
    }).slice(0, totalCapacity);

    // 1. Fördela spelare mellan raids (1 eller 2 raids)
    const raidBuckets = Array.from({ length: cfg.raids }, () => []);
    if (cfg.raids === 1) {
      raidBuckets[0] = sortedPool;
    } else {
      // Balanserad split: fördela roll för roll + klass för klass
      const roleOrder = ["tank", "healer", "melee", "ranged"];
      const classCounts = Array.from({ length: cfg.raids }, () => ({}));
      const roleCounts = Array.from({ length: cfg.raids }, () => ({ tank: 0, healer: 0, melee: 0, ranged: 0 }));
      const levelSums = Array.from({ length: cfg.raids }, () => 0);

      for (const role of roleOrder) {
        const ofRole = sortedPool
          .filter((p) => p.role === role)
          .sort((a, b) => a.className.localeCompare(b.className) || (b.level - a.level));

        for (const p of ofRole) {
          let bestRaid = 0;
          let bestScore = Infinity;
          for (let r = 0; r < cfg.raids; r++) {
            if (raidBuckets[r].length >= capacityPerRaid) continue;
            // Kostnadsfunktion: rollbalans + klasspridning (särskilt Shaman/Paladin/loot) + totalstorlek + level
            const sameClass = classCounts[r][p.className] || 0;
            const classWeight = (p.className === "Shaman" || p.className === "Paladin") ? 18 : 10;
            const score =
              roleCounts[r][role] * 30 +
              sameClass * classWeight +
              raidBuckets[r].length * 6 +
              (levelSums[r] / Math.max(1, raidBuckets[r].length)) * 0.05;
            if (score < bestScore) {
              bestScore = score;
              bestRaid = r;
            }
          }
          raidBuckets[bestRaid].push(p);
          roleCounts[bestRaid][role]++;
          classCounts[bestRaid][p.className] = (classCounts[bestRaid][p.className] || 0) + 1;
          levelSums[bestRaid] += p.level;
        }
      }
    }

    // 2. Optimera grupperna (Grupp 1..N) inom varje raid
    state.board = makeEmptyBoard(state.format);
    for (let r = 0; r < cfg.raids; r++) {
      state.board[r] = optimizeGroupsForRaid(raidBuckets[r], cfg.groups);
    }

    saveLocal();
    renderAll();
    showToast(`Optimerade ${sortedPool.length} spelare i ${cfg.label}!`);
  }

  function optimizeGroupsForRaid(players, numGroups) {
    const groups = Array.from({ length: numGroups }, () => []);
    const remaining = [...players];

    const take = (predicate, maxCount = Infinity) => {
      const taken = [];
      for (let i = 0; i < remaining.length && taken.length < maxCount; ) {
        if (predicate(remaining[i])) {
          taken.push(remaining.splice(i, 1)[0]);
        } else {
          i++;
        }
      }
      return taken;
    };

    const tanks = take((p) => p.role === "tank");
    const shamans = take((p) => p.className === "Shaman");
    // Dela upp shamans: melee/enh shamans först till melee, resto shamans kan ändå ge Windfury i melee-grupp!
    shamans.sort((a, b) => (a.role === "melee" ? -1 : 1) - (b.role === "melee" ? -1 : 1));
    const melee = take((p) => p.role === "melee");
    const ranged = take((p) => p.role === "ranged");
    const healers = take((p) => p.role === "healer");

    // Grupp 0 = Tank-grupp (Tanks + 1 Shaman för Windfury/threat + ev. Paladin/Healer)
    for (const t of tanks) {
      if (groups[0].length < 5) groups[0].push(t);
      else melee.unshift(t);
    }
    if (groups[0].length > 0 && groups[0].length < 5 && shamans.length > 0) {
      groups[0].push(shamans.shift());
    }

    // Fyll Grupp 0 med melee om den har tank(s) och plats kvar (max 1 healer i tankgruppen om inga melee)
    while (groups[0].length > 0 && groups[0].length < 5 && melee.length > 0) {
      groups[0].push(melee.shift());
    }

    // Skapa Melee-grupper (börja från Grupp 1, eller Grupp 0 om inga tanks)
    let gCursor = groups[0].length > 0 ? 1 : 0;
    while (melee.length > 0 && gCursor < numGroups) {
      // Lägg in 1 Shaman i varje melee-grupp för Windfury Totem!
      if (shamans.length > 0 && groups[gCursor].length < 5) {
        groups[gCursor].push(shamans.shift());
      }
      while (groups[gCursor].length < 5 && melee.length > 0) {
        groups[gCursor].push(melee.shift());
      }
      gCursor++;
    }

    // Placera Ranged/Casters i nästa grupper (gärna Hunters i sista melee-gruppen om plats finns för Trueshot Aura!)
    const hunters = [];
    const casters = [];
    for (const r of ranged) {
      if (r.className === "Hunter") hunters.push(r);
      else casters.push(r);
    }

    // Fyll halvfyllda melee-grupper med Hunters först (Trueshot Aura!)
    for (let g = 0; g < numGroups && hunters.length > 0; g++) {
      if (groups[g].length > 0 && groups[g].length < 5) {
        while (groups[g].length < 5 && hunters.length > 0) {
          groups[g].push(hunters.shift());
        }
      }
    }

    const allRangedLeft = [...casters, ...hunters];
    // Kvarvarande Shamans (t.ex. Resto/Elem) läggs med healers eller casters
    const leftovers = [...allRangedLeft, ...shamans, ...healers, ...melee];

    for (const p of leftovers) {
      // Försök hitta en grupp som matchar rollen bäst eller första lediga
      let placed = false;
      for (let g = 0; g < numGroups; g++) {
        if (groups[g].length === 0) {
          groups[g].push(p);
          placed = true;
          break;
        }
        if (groups[g].length < 5) {
          const sameRole = groups[g].some((x) => x.role === p.role);
          if (sameRole) {
            groups[g].push(p);
            placed = true;
            break;
          }
        }
      }
      if (!placed) {
        for (let g = 0; g < numGroups; g++) {
          if (groups[g].length < 5) {
            groups[g].push(p);
            break;
          }
        }
      }
    }

    // Konvertera till fast 5-slotsarray med playerId | null
    return groups.map((grp) => {
      const slots = [null, null, null, null, null];
      grp.slice(0, 5).forEach((p, i) => { slots[i] = p.id; });
      return slots;
    });
  }

  // --- Analys & Buff-check ---
  function analyzeRaid(raidGroups) {
    const members = [];
    for (const grp of raidGroups) {
      for (const id of grp) {
        if (id) {
          const p = getPlayerById(id);
          if (p) members.push(p);
        }
      }
    }

    const counts = { tank: 0, healer: 0, melee: 0, ranged: 0 };
    const cls = {};
    for (const p of members) {
      counts[p.role] = (counts[p.role] || 0) + 1;
      cls[p.className] = (cls[p.className] || 0) + 1;
    }

    // Kolla Windfury-täckning i melee-grupper (grupper med >= 2 melee/tanks)
    let meleeGroups = 0;
    let meleeGroupsWithShaman = 0;
    for (const grp of raidGroups) {
      const ps = grp.map(getPlayerById).filter(Boolean);
      const meleeCount = ps.filter((p) => p.role === "melee" || p.role === "tank").length;
      if (meleeCount >= 2) {
        meleeGroups++;
        if (ps.some((p) => p.className === "Shaman")) meleeGroupsWithShaman++;
      }
    }

    const buffs = [
      {
        label: `Windfury (${cls.Shaman || 0} Shaman)`,
        status: !cls.Shaman ? "miss" : (meleeGroups > 0 && meleeGroupsWithShaman < meleeGroups ? "warn" : "ok"),
        title: meleeGroups > 0 ? `${meleeGroupsWithShaman}/${meleeGroups} melee/tank-grupper har Shaman` : "Shaman-totems",
      },
      {
        label: `Blessings (${cls.Paladin || 0} Pal)`,
        status: (cls.Paladin || 0) >= 2 ? "ok" : ((cls.Paladin || 0) === 1 ? "warn" : "miss"),
        title: "Horde Paladins i WoW Forever (Blessing of Kings / Might / Wisdom / Salvation)",
      },
      { label: `Fortitude (${cls.Priest || 0})`, status: cls.Priest ? "ok" : "miss" },
      { label: `MotW (${cls.Druid || 0})`, status: cls.Druid ? "ok" : "miss" },
      { label: `Intellect (${cls.Mage || 0})`, status: cls.Mage ? "ok" : "miss" },
      { label: `Battle Shout (${cls.Warrior || 0})`, status: cls.Warrior ? "ok" : "miss" },
      { label: `Curses/SS (${cls.Warlock || 0})`, status: cls.Warlock ? "ok" : "miss" },
      { label: `Tranq Shot (${cls.Hunter || 0})`, status: cls.Hunter ? "ok" : "warn" },
      {
        label: `Decurse (${(cls.Mage || 0) + (cls.Druid || 0)})`,
        status: ((cls.Mage || 0) + (cls.Druid || 0)) > 0 ? "ok" : "miss",
      },
    ];

    return { members, counts, cls, buffs };
  }

  // --- Rendering ---
  function renderClassChips() {
    const wrap = document.getElementById("classChips");
    wrap.innerHTML = "";
    for (const c of CLASS_ORDER) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "class-chip" + (state.filters.classes.has(c) ? " active" : "");
      btn.style.color = CLASS_COLORS[c];
      btn.textContent = c;
      btn.addEventListener("click", () => {
        if (state.filters.classes.has(c)) state.filters.classes.delete(c);
        else state.filters.classes.add(c);
        renderClassChips();
        renderRoster();
      });
      wrap.appendChild(btn);
    }
  }

  function createPlayerCard(p, location = null) {
    const card = document.createElement("div");
    const isSigned = state.signedIds.has(p.id);
    const placedPos = location || getPlayerPlacement(p.id);

    card.className = "player-card" + (isSigned ? " signed" : "") + (!location && placedPos ? " placed" : "");
    card.style.setProperty("--cls-color", CLASS_COLORS[p.className] || "#ddd");
    card.draggable = true;

    card.addEventListener("dragstart", (e) => {
      state.dragPayload = { playerId: p.id, from: location };
      card.classList.add("dragging");
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", p.id);
    });
    card.addEventListener("dragend", () => {
      card.classList.remove("dragging");
      state.dragPayload = null;
    });

    if (!location) {
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "signup-check";
      cb.checked = isSigned;
      cb.title = "Markera som anmäld till raiden";
      cb.addEventListener("change", () => {
        if (cb.checked) state.signedIds.add(p.id);
        else {
          state.signedIds.delete(p.id);
          removePlayerFromBoard(p.id);
        }
        saveLocal();
        renderAll();
      });
      card.appendChild(cb);
    }

    const roleBtn = document.createElement("button");
    roleBtn.type = "button";
    roleBtn.className = "role-pill";
    roleBtn.textContent = ROLES[p.role]?.icon || "⚔️";
    roleBtn.title = `Roll: ${ROLES[p.role]?.label || p.role} (klicka för att byta)`;
    roleBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const next = ROLE_CYCLE[(ROLE_CYCLE.indexOf(p.role) + 1) % ROLE_CYCLE.length];
      p.role = next;
      state.roleOverrides[p.id] = next;
      saveLocal();
      renderAll();
    });
    card.appendChild(roleBtn);

    const info = document.createElement("div");
    info.className = "player-info";
    const nameEl = document.createElement("div");
    nameEl.className = "player-name";
    nameEl.textContent = p.name + (p.isPug ? " (PUG)" : "");
    const metaEl = document.createElement("div");
    metaEl.className = "player-meta";
    metaEl.textContent = `Lv ${p.level} • ${p.spec || p.className}`;
    info.appendChild(nameEl);
    info.appendChild(metaEl);
    card.appendChild(info);

    if (!location && placedPos) {
      const tag = document.createElement("span");
      tag.className = "placed-tag";
      const raidPrefix = state.board.length > 1 ? (placedPos.r === 0 ? "A-" : "B-") : "";
      tag.textContent = `${raidPrefix}G${placedPos.g + 1}`;
      card.appendChild(tag);
    }

    if (location) {
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "remove-btn";
      rm.textContent = "✕";
      rm.title = "Flytta tillbaka till bänken";
      rm.addEventListener("click", (e) => {
        e.stopPropagation();
        state.board[location.r][location.g][location.s] = null;
        saveLocal();
        renderAll();
      });
      card.appendChild(rm);
    }

    return card;
  }

  function renderRoster() {
    const list = document.getElementById("rosterList");
    const q = state.filters.search.trim().toLowerCase();

    const filtered = state.players.filter((p) => {
      if (state.filters.lv60 && p.level < 60) return false;
      if (state.filters.signedOnly && !state.signedIds.has(p.id)) return false;
      if (state.filters.classes.size > 0 && !state.filters.classes.has(p.className)) return false;
      if (q) {
        const hay = `${p.name} ${p.className} ${p.spec} ${p.role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // Visa anmälda överst, sedan högst level
    filtered.sort((a, b) => {
      const as = state.signedIds.has(a.id) ? 1 : 0;
      const bs = state.signedIds.has(b.id) ? 1 : 0;
      if (bs !== as) return bs - as;
      if (b.level !== a.level) return b.level - a.level;
      return a.name.localeCompare(b.name, "sv");
    });

    document.getElementById("signupCounter").textContent =
      `${state.signedIds.size} markerade • visar ${filtered.length}/${state.players.length}`;

    list.innerHTML = "";
    for (const p of filtered) {
      list.appendChild(createPlayerCard(p, null));
    }
  }

  function renderBoard() {
    const container = document.getElementById("raidsContainer");
    const cfg = FORMATS[state.format];
    container.innerHTML = "";

    for (let r = 0; r < cfg.raids; r++) {
      const raidGroups = state.board[r];
      const stats = analyzeRaid(raidGroups);
      const cap = cfg.groups * 5;

      const sec = document.createElement("div");
      sec.className = "raid-section";

      // Raid header
      const hdr = document.createElement("div");
      hdr.className = "raid-header";
      const raidName = cfg.raids > 1 ? `Raid ${r === 0 ? "A" : "B"} (${cap}-manna)` : `Raid Comp (${cap}-manna)`;
      hdr.innerHTML = `
        <div class="raid-title">
          <h2>${raidName}</h2>
          <span class="stat-pill">${stats.members.length} / ${cap} spelare</span>
        </div>
        <div class="raid-stats">
          <span class="stat-pill">🛡️ ${stats.counts.tank} Tank</span>
          <span class="stat-pill">💚 ${stats.counts.healer} Heal</span>
          <span class="stat-pill">⚔️ ${stats.counts.melee} Melee</span>
          <span class="stat-pill">🏹 ${stats.counts.ranged} Ranged</span>
        </div>
      `;
      sec.appendChild(hdr);

      // Buff-bar
      const buffBar = document.createElement("div");
      buffBar.className = "buff-bar";
      for (const b of stats.buffs) {
        const badge = document.createElement("span");
        badge.className = `buff-badge ${b.status}`;
        badge.textContent = (b.status === "ok" ? "✓ " : b.status === "warn" ? "! " : "✕ ") + b.label;
        if (b.title) badge.title = b.title;
        buffBar.appendChild(badge);
      }
      sec.appendChild(buffBar);

      // Groups grid
      const grid = document.createElement("div");
      grid.className = "groups-grid";

      for (let g = 0; g < cfg.groups; g++) {
        const grp = raidGroups[g];
        const grpPlayers = grp.map(getPlayerById).filter(Boolean);
        const meleeInGrp = grpPlayers.filter((p) => p.role === "melee" || p.role === "tank").length;
        const hasShaman = grpPlayers.some((p) => p.className === "Shaman");

        let grpTagHtml = `<span class="group-tag">${grpPlayers.length}/5</span>`;
        if (meleeInGrp >= 2 && hasShaman) {
          grpTagHtml = `<span class="group-tag wf-ok">⚡ Windfury</span>`;
        } else if (meleeInGrp >= 2 && !hasShaman) {
          grpTagHtml = `<span class="group-tag wf-miss">⚠ Saknar Shaman</span>`;
        }

        const box = document.createElement("div");
        box.className = "group-box";
        box.innerHTML = `<div class="group-header"><span>Grupp ${g + 1}</span>${grpTagHtml}</div>`;

        const slotsWrap = document.createElement("div");
        slotsWrap.className = "slots";

        for (let s = 0; s < 5; s++) {
          const slot = document.createElement("div");
          const pid = grp[s];
          const player = pid ? getPlayerById(pid) : null;
          slot.className = "slot" + (player ? " filled" : "");

          slot.addEventListener("dragover", (e) => {
            e.preventDefault();
            slot.classList.add("drag-over");
          });
          slot.addEventListener("dragleave", () => slot.classList.remove("drag-over"));
          slot.addEventListener("drop", (e) => {
            e.preventDefault();
            slot.classList.remove("drag-over");
            const payload = state.dragPayload;
            if (!payload) return;
            handleDropOnSlot(payload, r, g, s);
          });

          if (player) {
            slot.appendChild(createPlayerCard(player, { r, g, s }));
          } else {
            const lbl = document.createElement("span");
            lbl.className = "slot-empty-label";
            lbl.textContent = "Dra spelare hit";
            slot.appendChild(lbl);
          }

          slotsWrap.appendChild(slot);
        }

        box.appendChild(slotsWrap);
        grid.appendChild(box);
      }

      sec.appendChild(grid);
      container.appendChild(sec);
    }
  }

  function handleDropOnSlot(payload, targetR, targetG, targetS) {
    const { playerId, from } = payload;
    const existingTargetId = state.board[targetR][targetG][targetS];

    if (from && from.r === targetR && from.g === targetG && from.s === targetS) return;

    if (from) {
      // Swap eller flytta mellan två platser på brädet
      state.board[from.r][from.g][from.s] = existingTargetId || null;
      state.board[targetR][targetG][targetS] = playerId;
    } else {
      // Från roster: ta bort ev. gammal placering på brädet och lägg in
      removePlayerFromBoard(playerId);
      state.board[targetR][targetG][targetS] = playerId;
      state.signedIds.add(playerId);
    }

    saveLocal();
    renderAll();
  }

  function renderAll() {
    document.getElementById("formatSelect").value = state.format;
    renderRoster();
    renderBoard();
  }

  // --- Discord-export ---
  function buildDiscordExport() {
    const cfg = FORMATS[state.format];
    const lines = [`**Nordens Väktare — ${cfg.label}**`, "```"];
    for (let r = 0; r < cfg.raids; r++) {
      const stats = analyzeRaid(state.board[r]);
      if (cfg.raids > 1) {
        lines.push(`=== RAID ${r === 0 ? "A" : "B"} (${stats.members.length}/${cfg.groups * 5}) ===`);
      }
      lines.push(`Tank: ${stats.counts.tank} | Heal: ${stats.counts.healer} | Melee: ${stats.counts.melee} | Ranged: ${stats.counts.ranged}`);
      for (let g = 0; g < cfg.groups; g++) {
        const names = state.board[r][g]
          .map(getPlayerById)
          .filter(Boolean)
          .map((p) => `${p.name} (${p.className.slice(0, 3)}/${ROLES[p.role].label[0]})`);
        if (names.length > 0) {
          lines.push(`G${g + 1}: ${names.join(", ")}`);
        }
      }
      if (r < cfg.raids - 1) lines.push("");
    }
    lines.push("```");
    return lines.join("\n");
  }

  // --- Event wiring ---
  function bindEvents() {
    document.getElementById("formatSelect").addEventListener("change", (e) => {
      resizeBoardKeepPlayers(e.target.value);
      saveLocal();
      renderAll();
    });

    document.getElementById("btnOptimize").addEventListener("click", optimizeComp);

    document.getElementById("btnClearBoard").addEventListener("click", () => {
      state.board = makeEmptyBoard(state.format);
      saveLocal();
      renderAll();
      showToast("Tömde raid-platserna.");
    });

    document.getElementById("btnRefresh").addEventListener("click", () => loadRoster(true));

    document.getElementById("btnShare").addEventListener("click", async () => {
      const url = buildShareUrl();
      try {
        await navigator.clipboard.writeText(url);
        showToast("Delbar länk kopierad till urklipp!");
      } catch (_) {
        prompt("Kopiera länken:", url);
      }
    });

    document.getElementById("btnDiscord").addEventListener("click", () => {
      document.getElementById("exportText").value = buildDiscordExport();
      document.getElementById("exportModal").classList.remove("hidden");
    });

    document.getElementById("btnCopyExport").addEventListener("click", async () => {
      const txt = document.getElementById("exportText").value;
      try {
        await navigator.clipboard.writeText(txt);
        showToast("Discord-text kopierad!");
      } catch (_) {}
      document.getElementById("exportModal").classList.add("hidden");
    });

    // Sök & filter
    document.getElementById("searchInput").addEventListener("input", (e) => {
      state.filters.search = e.target.value;
      renderRoster();
    });
    document.getElementById("filterLv60").addEventListener("change", (e) => {
      state.filters.lv60 = e.target.checked;
      renderRoster();
    });
    document.getElementById("filterSignedOnly").addEventListener("change", (e) => {
      state.filters.signedOnly = e.target.checked;
      renderRoster();
    });
    document.getElementById("btnSelectLv60").addEventListener("click", () => {
      state.players.filter((p) => p.level >= 60).forEach((p) => state.signedIds.add(p.id));
      saveLocal();
      renderAll();
      showToast("Markerade alla Lv 60 som anmälda!");
    });
    document.getElementById("btnUnselectAll").addEventListener("click", () => {
      state.signedIds.clear();
      state.board = makeEmptyBoard(state.format);
      saveLocal();
      renderAll();
    });

    // Släppa spelare tillbaka på bänken för att ta bort från brädet
    const bench = document.getElementById("benchDropzone");
    bench.addEventListener("dragover", (e) => {
      if (state.dragPayload && state.dragPayload.from) {
        e.preventDefault();
        bench.classList.add("drag-over");
      }
    });
    bench.addEventListener("dragleave", () => bench.classList.remove("drag-over"));
    bench.addEventListener("drop", (e) => {
      e.preventDefault();
      bench.classList.remove("drag-over");
      if (state.dragPayload && state.dragPayload.from) {
        const { r, g, s } = state.dragPayload.from;
        state.board[r][g][s] = null;
        saveLocal();
        renderAll();
      }
    });

    // Modaler
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById(btn.dataset.close).classList.add("hidden");
      });
    });

    document.getElementById("btnAddPug").addEventListener("click", () => {
      document.getElementById("pugName").value = "";
      document.getElementById("pugSpec").value = "";
      document.getElementById("pugModal").classList.remove("hidden");
      document.getElementById("pugName").focus();
    });

    document.getElementById("btnConfirmPug").addEventListener("click", () => {
      const name = document.getElementById("pugName").value.trim();
      if (!name) return;
      const cls = document.getElementById("pugClass").value;
      const role = document.getElementById("pugRole").value;
      const level = Number(document.getElementById("pugLevel").value) || 60;
      const spec = document.getElementById("pugSpec").value.trim() || ROLES[role].label;
      const pug = { id: name, name, level, className: cls, race: "", spec, role, isPug: true };
      state.pugs = state.pugs.filter((x) => x.id !== name);
      state.pugs.push(pug);
      state.roleOverrides[name] = role;
      state.signedIds.add(name);
      if (!state.players.some((x) => x.id === name)) state.players.unshift(pug);
      saveLocal();
      renderAll();
      document.getElementById("pugModal").classList.add("hidden");
      showToast(`La till ${name} och markerade som anmäld.`);
    });

    document.getElementById("btnImportNames").addEventListener("click", () => {
      document.getElementById("importText").value = "";
      document.getElementById("importModal").classList.remove("hidden");
      document.getElementById("importText").focus();
    });

    document.getElementById("btnConfirmImport").addEventListener("click", () => {
      const raw = document.getElementById("importText").value;
      const tokens = raw
        .split(/[\n,;]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      const tokenSet = new Set(tokens);
      let matched = 0;
      for (const p of state.players) {
        if (tokenSet.has(p.name.toLowerCase())) {
          state.signedIds.add(p.id);
          matched++;
        }
      }
      saveLocal();
      renderAll();
      document.getElementById("importModal").classList.add("hidden");
      showToast(`Markerade ${matched} matchande spelare!`);
    });
  }

  // Brygga för extra flikar (guild-views.js)
  window.NV_APP = {
    CLASS_COLORS,
    CLASS_ORDER,
    ROLES,
    inferRole,
    getState: () => state,
    showToast,
    syncSharedComp: () => loadSharedRaidComp(false),
    isSigned: (id) => state.signedIds.has(id),
    toggleSignup: (id) => {
      if (state.signedIds.has(id)) {
        state.signedIds.delete(id);
        removePlayerFromBoard(id);
      } else {
        state.signedIds.add(id);
      }
      saveLocal();
      renderAll();
      window.dispatchEvent(new CustomEvent("nv:signups-changed"));
      return state.signedIds.has(id);
    },
  };

  // Init
  loadLocal();
  loadFromUrlHash();
  renderClassChips();
  bindEvents();
  loadRoster(false);
  loadSharedRaidComp(false);
})();
