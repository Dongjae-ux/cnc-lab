/* =====================================================================
   C&C LAB - 공통 스크립트
   data/content.js 의 내용을 읽어 헤더/푸터/각 페이지를 그립니다.
   일반적인 내용 수정에는 이 파일을 건드릴 필요가 없습니다.
   ===================================================================== */
(function () {
  "use strict";
  /* ---------- 데이터 불러오기 ----------
     admin.html 에서 "이 브라우저에 적용"을 누르면 수정본이 이 브라우저(localStorage)에
     저장되고, 파일보다 우선해서 표시됩니다. 다른 사람에게도 보이게 하려면 admin.html 에서
     내려받은 content.js 로 data/content.js 를 교체해야 합니다. */
  const OVERRIDE_KEY = "cnc_site_data_override";
  let D = window.SITE_DATA, previewMode = false;
  try {
    const o = localStorage.getItem(OVERRIDE_KEY);
    if (o) {
      const ov = JSON.parse(o);
      // 파일(GitHub에 올라간 내용)이 이 브라우저의 미리보기본보다 새로우면 미리보기본은 버림
      // (다른 사람이 올린 수정이 가려지는 것을 막기 위해). updatedAt 은 관리자 페이지가 올릴 때 적음.
      const fileTime = (window.SITE_DATA || {}).updatedAt || "", ovTime = ov.updatedAt || "";
      if (fileTime && fileTime >= ovTime) localStorage.removeItem(OVERRIDE_KEY);
      else { D = ov; window.SITE_DATA = D; previewMode = true; }
    }
  } catch (e) { /* 저장된 수정본이 깨졌으면 파일 내용을 사용 */ }
  if (!D) { console.error("data/content.js 를 찾을 수 없습니다."); return; }
  // 예전 형식(professor / professors / students 로 나뉜 경우) → researchers 로 통합
  D.members = D.members || {};
  if (!D.members.researchers) {
    const profs = D.members.professors || (D.members.professor ? [D.members.professor] : []);
    D.members.researchers = [...profs.map((p) => ({ role: "professor", ...p })), ...(D.members.students || [])];
  }
  D.members.alumni = D.members.alumni || [];
  D.publications = D.publications || []; D.projects = D.projects || []; D.notices = D.notices || []; D.news = D.news || [];
  // 예전 앨범(album) → Activity 글로 변환
  if (!D.activities) D.activities = (D.album || []).map((a) => ({ date: a.date || "", title: a.caption || "", content: "", images: a.image ? [a.image] : [] }));
  // 예전 논문 분류 → 국내/해외 + 종류 조합으로 변환
  const LEGACY_TYPE = { patent: "dom_patent", book: "dom_book", report: "dom_book" };
  D.publications.forEach((p) => { if (LEGACY_TYPE[p.type]) p.type = LEGACY_TYPE[p.type]; });

  /* ---------- 유틸 ---------- */
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // **굵게** 표기를 <b>로 변환 (프로필 연도 표시용)
  const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  // 링크까지 되는 한 줄: [글자](주소) 는 글자에 링크, 주소만 적으면 "Link" 표시.
  // 주소가 없고 이 사이트의 논문 목록에 같은 제목이 있으면 그 논문의 링크(DOI)로 연결함.
  const normT = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9가-힣]+/g, "");
  const findPub = (line) => {
    const n = normT(line); if (n.length < 15) return null;
    let best = null;
    (D.publications || []).forEach((p, i) => {
      const t = normT(p.title); if (t.length < 15) return;
      if ((n.includes(t) || t.includes(n)) && (!best || t.length > best.len)) best = { p, i, len: t.length };
    });
    return best;
  };
  const richLink = (s) => {
    const keep = [];
    const hold = (html) => { keep.push(html); return `\u0000${keep.length - 1}\u0000`; };
    let h = rich(s)
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, t, u) => hold(`<a href="${u}" target="_blank" rel="noopener">${t}</a>`))
      .replace(/https?:\/\/[^\s<]+/g, (u) => hold(`<a class="pdf-ico sm" href="${u}" target="_blank" rel="noopener">Link</a>`));
    if (!keep.length) {
      const f = findPub(s);
      if (f) h += f.p.link ? ` <a class="pdf-ico sm" href="${esc(f.p.link)}" target="_blank" rel="noopener">Link</a>`
        : ` <a class="pdf-ico sm alt" href="publication.html?tab=${pubCat(f.p.type)}#pub-${f.i}">목록</a>`;
    }
    return h.replace(/\u0000(\d+)\u0000/g, (m, i) => keep[+i]);
  };
  const paras = (v) => (Array.isArray(v) ? v : String(v || "").split("\n")).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join("");
  // 관리자 페이지는 항상 실제 홈페이지 주소로 연다 (PC에 저장한 옛 사본의 관리자 페이지로 올리면 최신 내용이 지워지므로)
  const ADMIN_URL = "https://dongjae-ux.github.io/cnc-lab/admin.html";
  const qs = new URLSearchParams(location.search);
  const page = document.body.dataset.page || "home";
  const $ = (sel, root) => (root || document).querySelector(sel);

  const AVATAR = "data:image/svg+xml;utf8," + encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 110 140'><rect width='110' height='140' fill='#e8ede9'/><circle cx='55' cy='52' r='24' fill='#b9c7bd'/><path d='M15 135c4-30 22-44 40-44s36 14 40 44z' fill='#b9c7bd'/></svg>`);
  const photo = (src) => src ? esc(src) : AVATAR;

  const ICON = {
    search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>`,
    home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg>`,
    phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/></svg>`,
    mail: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>`,
    flag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M5 21V4h12l-2 4 2 4H5"/></svg>`,
    pin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>`,
    topic: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 3h6v5l4 9a2 2 0 0 1-2 3H7a2 2 0 0 1-2-3l4-9z"/></svg>`,
  };

  // 논문 분류: 탭(종류) 4개 × 국내/해외. type 값은 "dom_journal", "int_conf" 처럼 지역_종류
  const PUB_CATS = [
    { id: "journal", label: "Paper" },
    { id: "conf", label: "Conference" },
    { id: "patent", label: "Patents" },
    { id: "book", label: "Books" },
  ];
  // 화면에 나오는 순서: International(해외)이 위, Domestic(국내)이 아래
  const PUB_REGIONS = [{ id: "int", label: "International", ko: "해외" }, { id: "dom", label: "Domestic", ko: "국내" }];
  const pubCat = (type) => String(type || "").split("_")[1] || "journal";
  const pubRegion = (type) => String(type || "").split("_")[0] === "int" ? "int" : "dom";
  const catLabel = (id) => (PUB_CATS.find((c) => c.id === id) || PUB_CATS[0]).label;
  const pubLabel = (type) => (pubRegion(type) === "int" ? "International " : "Domestic ") + catLabel(pubCat(type));

  // 멤버 구분(줄) 순서와 이름
  const ROLES = [
    { id: "professor", label: "Professor" },
    { id: "postdoc", label: "Post-doc / Researcher" },
    { id: "phd", label: "Ph.D. Students" },
    { id: "ms", label: "M.S. Students" },
    { id: "undergrad", label: "Undergraduate Students" },
  ];
  const roleLabel = (id) => (ROLES.find((r) => r.id === id) || { label: "Member" }).label;

  const NAV = [
    { id: "introduction", label: "Introduction", href: "introduction.html", sub: [
      { label: "Greeting", href: "introduction.html#greeting" },
      { label: "Vision", href: "introduction.html#vision" },
      { label: "History", href: "introduction.html#history" },
    ] },
    { id: "member", label: "Member", href: "member.html", sub: [
      { label: "Researcher", href: "member.html?tab=researcher" },
      { label: "Alumni", href: "member.html?tab=alumni" },
    ] },
    { id: "research", label: "Research", href: "research.html", sub: [
      { label: "Overview", href: "research.html" },
      ...D.research.areas.map((a) => ({ label: a.titleKo || a.titleEn, href: "research.html?area=" + encodeURIComponent(a.id) })),
    ] },
    { id: "publication", label: "Publication", href: "publication.html", sub:
      PUB_CATS.map((t) => ({ label: t.label, href: "publication.html?tab=" + t.id })) },
    { id: "project", label: "Project", href: "project.html" },
    { id: "board", label: "Board", href: "board.html", sub: [
      { label: "Notice", href: "board.html?tab=notice" },
      { label: "News", href: "board.html?tab=news" },
      { label: "Activity", href: "board.html?tab=activity" },
    ] },
    { id: "information", label: "Information", href: "information.html" },
  ];

  /* ---------- 헤더 ---------- */
  function renderHeader() {
    const h = $("#site-header");
    if (!h) return;
    h.innerHTML = `
      <div class="hdr-inner">
        <a class="logo" href="index.html" aria-label="${esc(D.lab.nameEn)} 홈">
          <img class="cc" src="${esc(D.lab.logo)}" alt="${esc(D.lab.nameKo)}">
          ${D.lab.logo2 ? `<span class="divider"></span><img class="univ" src="${esc(D.lab.logo2)}" alt="${esc(D.lab.logo2Alt || D.lab.university)}">` : ""}
        </a>
        <nav class="top-nav" aria-label="Top Menu">
          <ul>
            ${NAV.map((n) => `
              <li class="${n.sub ? "has-sub" : ""} ${n.id === page ? "active" : ""}">
                <a href="${n.href}">${n.label}</a>
                ${n.sub ? `<ul class="sub">${n.sub.map((s) => `<li><a href="${s.href}">${esc(s.label)}</a></li>`).join("")}</ul>` : ""}
              </li>`).join("")}
          </ul>
        </nav>
        <button class="search-btn" aria-label="검색">${ICON.search}</button>
        <button class="menu-toggle" aria-label="메뉴 열기">&#9776;</button>
      </div>
      <div class="search-layer">
        <div class="container">
          <form class="search-form"><input type="search" placeholder="검색어를 입력해주세요." aria-label="검색어"><button type="submit">검색</button></form>
          <ul class="search-results"></ul>
        </div>
      </div>`;

    $(".menu-toggle", h).addEventListener("click", () => $(".top-nav", h).classList.toggle("open"));
    const layer = $(".search-layer", h);
    $(".search-btn", h).addEventListener("click", () => {
      layer.classList.toggle("open");
      if (layer.classList.contains("open")) $("input", layer).focus();
    });
    $(".search-form", h).addEventListener("submit", (e) => { e.preventDefault(); runSearch($("input", layer).value.trim(), $(".search-results", layer)); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") layer.classList.remove("open"); });
  }

  function runSearch(q, out) {
    if (!q) { out.innerHTML = ""; return; }
    const k = q.toLowerCase();
    const hit = (...f) => f.some((v) => String(v || "").toLowerCase().includes(k));
    const r = [];
    const m = D.members;
    m.researchers.forEach((p, i) => hit(p.nameKo, p.nameEn, p.topic, (p.tags || []).join(" "), (p.interests || []).join(" "), (p.research || []).join(" "))
      && r.push({ tag: roleLabel(p.role), t: p.nameKo + " " + p.nameEn, href: "member.html?tab=researcher&id=" + i }));
    (m.alumni || []).forEach((s) => hit(s.nameKo, s.nameEn, s.thesis) && r.push({ tag: "Alumni", t: s.nameKo + " " + s.nameEn, href: "member.html?tab=alumni" }));
    D.research.areas.forEach((a) => hit(a.titleEn, a.titleKo, a.summary, a.content, (a.topics || []).join(" "), (a.keywords || []).join(" ")) && r.push({ tag: "Research", t: a.titleKo + " / " + a.titleEn, href: "research.html?area=" + encodeURIComponent(a.id) }));
    D.publications.forEach((p, i) => hit(p.title, p.authors, p.venue, p.year) && r.push({ tag: pubLabel(p.type), t: p.title, href: "publication.html?tab=" + pubCat(p.type) + "#pub-" + i }));
    D.activities.forEach((a, i) => hit(a.title, a.content, a.date) && r.push({ tag: "Activity", t: a.title, href: "board.html?tab=activity&id=" + i }));
    const I = D.introduction || {};
    if (hit((I.greeting || {}).text, (I.vision || {}).text, (I.vision || {}).slogan)) r.push({ tag: "Introduction", t: "연구실 소개 / Vision", href: "introduction.html" });
    (I.history || []).forEach((h) => hit(h.year, h.text) && r.push({ tag: "History", t: h.year + " " + h.text, href: "introduction.html#history" }));
    D.projects.forEach((p) => hit(p.title, p.members, p.funder) && r.push({ tag: "Project", t: p.title, href: "project.html?tab=" + p.status }));
    D.notices.forEach((n) => hit(n.title, n.content) && r.push({ tag: "Notice", t: n.title, href: "board.html?tab=notice" }));
    D.news.forEach((n) => hit(n.title, n.content) && r.push({ tag: "News", t: n.title, href: "board.html?tab=news" }));
    out.innerHTML = r.length
      ? r.map((x) => `<li><a href="${x.href}"><span class="tag">${esc(x.tag)}</span>${esc(x.t)}</a></li>`).join("")
      : `<li class="empty">"${esc(q)}" 에 대한 검색 결과가 없습니다.</li>`;
  }

  /* ---------- 푸터 ---------- */
  function renderFooter() {
    const f = $("#site-footer");
    if (!f) return;
    const I = D.information;
    f.innerHTML = `
      <div class="container">
        <div class="ft-top">
          <a class="ft-name" href="index.html">${esc(D.lab.nameEn)} / ${esc(D.lab.nameKo)}</a>
          <div class="ft-links">
            <a href="${esc(D.privacyUrl || "#")}" target="_blank" rel="noopener">개인정보처리방침</a><span>|</span><a href="information.html">찾아오시는 길</a><span>|</span><a href="${ADMIN_URL}" style="color:#999;font-weight:400">관리자</a>
          </div>
        </div>
        <div class="ft-bottom">
          <div>
            <p>${esc(I.addressKo)}</p>
            <p>T. ${esc(I.phone)}${I.fax ? " / F. " + esc(I.fax) : ""} &nbsp; E. ${esc(I.email)}</p>
            <p class="copy">${esc(D.lab.copyright)}</p>
          </div>
          <div class="family">
            <select aria-label="바로가기" onchange="if(this.value){window.open(this.value,'_blank');this.selectedIndex=0;}">
              <option value="">바로가기</option>
              ${(D.familySites || []).map((s) => `<option value="${esc(s.href)}">${esc(s.label)}</option>`).join("")}
            </select>
          </div>
        </div>
      </div>
      <button class="to-top" aria-label="맨 위로">&#8593;</button>`;
    const top = $(".to-top", f);
    top.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    window.addEventListener("scroll", () => top.classList.toggle("show", window.scrollY > 400), { passive: true });
  }

  /* ---------- 서브 페이지 상단 ---------- */
  function banner(title, crumbs) {
    return `
      <section class="page-banner"><div class="container">
        <h1>${esc(title)}</h1>
        <div class="crumb">${ICON.home}${crumbs.map((c) => `<span class="sep">&middot;</span><span>${esc(c)}</span>`).join("")}</div>
      </div></section>
      <div class="path-bar"><div class="container">
        <a class="home" href="index.html" aria-label="홈">${ICON.home}</a>
        ${crumbs.map((c) => `<div class="seg">${esc(c)}</div>`).join("")}
      </div></div>`;
  }
  const tabsHtml = (tabs, active, base) =>
    `<div class="tabs">${tabs.map((t) => `<a href="${base}?tab=${t.id}" class="${t.id === active ? "active" : ""}">${esc(t.label)}</a>`).join("")}</div>`;

  /* ---------- 논문 항목 ----------
     각 논문은 publications 배열의 순서(index)를 고유 번호로 씁니다.
     메인에서 제목을 누르면 publication.html 의 해당 항목으로 이동합니다. */
  const pubHref = (p) => `publication.html?tab=${pubCat(p.type)}#pub-${p._i}`;
  function pubItem(p, opts) {
    const toPage = opts && opts.linkToPage;
    const title = toPage
      ? `<a class="pub-title" href="${pubHref(p)}">${esc(p.title)}</a>`
      : (p.link ? `<a class="pub-title" href="${esc(p.link)}" target="_blank" rel="noopener">${esc(p.title)}</a>`
                : `<span class="pub-title">${esc(p.title)}</span>`);
    return `<li class="pub-item" id="pub-${p._i}">
      ${p.image ? `<div class="pub-thumb"><img src="${esc(p.image)}" alt="" loading="lazy"></div>` : ""}
      <div class="pub-main">${title}
        <div class="pub-meta"><span class="authors">${esc(p.authors)}</span><br>${esc(p.venue)}<br>${esc(p.year)}</div>
      </div>
      ${p.link ? `<a class="pdf-ico" href="${esc(p.link)}" target="_blank" rel="noopener" title="원문 링크 (DOI)">Link</a>` : ""}
    </li>`;
  }
  // 연도가 최신인 것부터, 같은 연도면 관리자 목록에서 위에 있는 것부터
  const sortedPubs = () => D.publications.map((p, i) => ({ ...p, _i: i })).sort((a, b) => (b.year - a.year) || (a._i - b._i));

  /* ---------- 메인 논문 카드 ---------- */
  const journalName = (p) => p.journal || String(p.venue || "").split(",")[0].trim() || pubLabel(p.type);
  function pubCard(p) {
    const j = journalName(p);
    const href = p.link || pubHref(p);
    const ext = p.link && /^https?:/i.test(p.link);
    const fig = p.image
      ? `<img src="${esc(p.image)}" alt="" loading="lazy">`
      : `<div class="fig-placeholder"><span>${esc(j)}</span></div>`;
    return `<a class="pub-card" href="${esc(href)}" ${ext ? 'target="_blank" rel="noopener"' : ""} title="${esc(p.title)}">
      <div class="head">${esc(j)} (${esc(p.year)})</div>
      <div class="fig">${fig}</div>
      <div class="body">
        <h3>${esc(p.title)}</h3>
        <div class="authors">${esc(p.authors)}</div>
        <div class="journal">${esc(j)}</div>
      </div>
    </a>`;
  }

  /* ---------- 메인 숫자 패널 (값을 비우면 자동 계산) ---------- */
  const STAT_ICONS = {
    project: `<svg viewBox="0 0 64 64" fill="none" stroke="url(#sg)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="10" width="40" height="48" rx="5"/><rect x="24" y="5" width="16" height="9" rx="2" fill="#fff"/><path d="M20 25h16M20 34h12M20 43h8"/><circle cx="42" cy="44" r="9" fill="#fff"/><path d="M38 44l3 3 5-6"/></svg>`,
    pub: `<svg viewBox="0 0 64 64" fill="none" stroke="url(#sg)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10h24v14a12 12 0 0 1-24 0z"/><path d="M20 14h-7a7 7 0 0 0 7 11M44 14h7a7 7 0 0 1-7 11"/><path d="M32 36v8M24 50h16M26 44h12v6H26z"/><path d="M32 16l2 4 4 .5-3 3 .8 4-3.8-2-3.8 2 .8-4-3-3 4-.5z" fill="url(#sg)" stroke="none"/><path d="M12 40c-2 6 0 12 4 14M52 40c2 6 0 12-4 14"/></svg>`,
    member: `<svg viewBox="0 0 64 64" fill="none" stroke="url(#sg)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M32 16c-6-5-14-5-22-3v36c8-2 16-2 22 3 6-5 14-5 22-3V13c-8-2-16-2-22 3z"/><path d="M32 16v36"/><path d="M15 24c4-1 8-1 12 1M15 32c4-1 8-1 12 1M37 24c4-1 8-1 12 1M37 32c4-1 8-1 12 1"/></svg>`,
    award: `<svg viewBox="0 0 64 64" fill="none" stroke="url(#sg)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="32" cy="18" r="8" fill="url(#sg)" stroke="none"/><circle cx="15" cy="24" r="6" fill="url(#sg)" stroke="none"/><circle cx="49" cy="24" r="6" fill="url(#sg)" stroke="none"/><path d="M20 46a12 12 0 0 1 24 0v6H20z" fill="url(#sg)" stroke="none"/><path d="M8 48a8 8 0 0 1 10-8M56 48a8 8 0 0 0-10-8"/><circle cx="50" cy="52" r="5"/><path d="M46 56l-6 4"/></svg>`,
  };
  function statPanel(stats) {
    if (!stats || !stats.length) return "";
    const auto = {
      project: (D.projects || []).filter((p) => p.status === "previous").length,   // 완료 과제
      ongoing: (D.projects || []).filter((p) => p.status === "current").length,    // 진행중 과제
      allproject: (D.projects || []).length,                                         // 전체 과제 (진행중 + 완료)
      pub: (D.publications || []).length,
      member: ((D.members || {}).researchers || []).length,
    };
    return `<div class="stat-panel">
      <svg width="0" height="0" style="position:absolute"><defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1f7a3a"/><stop offset="1" stop-color="#2fb3a3"/></linearGradient></defs></svg>
      ${stats.map((s) => {
        // 이름이 Ongoing/Current 이면 아이콘 설정과 상관없이 진행중 과제 수를 셈
        const key = s.icon === "project" && /ongoing|current|진행/i.test(s.label || "") ? "ongoing" : s.icon;
        return `<div class="stat">
        <div class="ico">${STAT_ICONS[s.icon] || STAT_ICONS[(s.icon === "ongoing" || s.icon === "allproject") ? "project" : "pub"]}</div>
        <div class="num">${esc(s.value !== "" && s.value != null ? s.value : (auto[key] != null ? auto[key] : ""))}</div>
        <div class="lbl">${esc(s.label)}</div>
      </div>`; }).join("")}
    </div>`;
  }

  function noticeItem(n) {
    const body = n.link ? "" : `<div class="body">${esc(n.content)}</div>`;
    const row = n.link
      ? `<a class="row" href="${esc(n.link)}" target="_blank" rel="noopener"><span class="nt">${esc(n.title)}</span><span class="nd">${esc(n.date)}</span></a>`
      : `<div class="row" role="button" tabindex="0"><span class="nt">${esc(n.title)}</span><span class="nd">${esc(n.date)}</span></div>`;
    return `<li class="notice-item">${row}${body}</li>`;
  }
  function bindNotices(root) {
    root.querySelectorAll(".notice-item .row[role=button]").forEach((r) => {
      const toggle = () => r.parentElement.classList.toggle("open");
      r.addEventListener("click", toggle);
      r.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
    });
  }
  const sortedNotices = (list) => [...(list || D.notices)].sort((a, b) => String(b.date).localeCompare(String(a.date)));

  /* ====================================================================
     페이지별 렌더링
     ==================================================================== */
  const PAGES = {};

  /* ---- 메인 ---- */
  // 첫 화면 연구 테마 기본값 (관리자에서 비어 있으면 이것을 보여줌)
  const DEFAULT_THEMES = [
    { title: "기후변화 대응 & 탄소전환", titleEn: "Climate Change Mitigation & Carbon Conversion", desc: "이산화탄소를 포집하고 유용한 물질로 전환하는 탄소중립 기술을 연구합니다.", image: "assets/themes/climate.jpg", href: "research.html?area=climate" },
    { title: "자원순환 & 바이오에너지", titleEn: "Resource Recovery & Bioenergy", desc: "폐수와 폐기물에서 유용한 자원을 회수하고 바이오매스를 지속가능한 에너지로 전환합니다.", image: "assets/themes/carbon-neutral.jpg", href: "research.html?area=carbon-neutral" },
    { title: "ESG & 환경영향평가", titleEn: "ESG & Life Cycle Assessment", desc: "기업의 환경영향과 탄소배출량을 분석하고 산업별 특성에 맞는 ESG 전략을 제시합니다.", image: "assets/themes/esg.jpg", href: "research.html?area=esg" },
    { title: "AI 기반 환경공정 최적화", titleEn: "AI-Based Environmental Process Optimization", desc: "인공지능과 실험 데이터를 활용하여 환경공정의 성능을 예측하고 최적의 운전 조건을 찾습니다.", image: "assets/themes/ai.jpg", href: "research.html?area=ai" },
  ];
  // 밤 배경: 한국 시간 오후 6시 ~ 오전 6시. 주소 뒤에 ?hero=night / ?hero=day 를 붙이면 시간과 상관없이 미리 볼 수 있음
  const isNight = () => {
    const force = qs.get("hero");
    if (force === "night" || force === "day") return force === "night";
    const h = (new Date().getUTCHours() + 9) % 24;
    return h >= 18 || h < 6;
  };
  const heroPicture = (H, night) => {
    const light = H.heroTone === "light";
    const wide = night ? H.heroImageNight : H.heroImage;
    const small = night ? (H.heroImageNightMobile || H.heroImageNight) : H.heroImageMobile;
    return `${light && small ? `<source media="(max-width: 1100px)" srcset="${esc(small)}">` : ""}<img class="hero-bg" src="${esc(wide)}" alt="">`;
  };
  // 페이지를 켜 둔 채 6시를 넘기면 배경도 바뀜
  const watchNight = (H, hero) => {
    const check = () => {
      const night = isNight();
      if (hero.classList.contains("night") === night) return;
      hero.classList.toggle("night", night);
      $("picture", hero).innerHTML = heroPicture(H, night);
    };
    setInterval(check, 30000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
  };
  PAGES.home = (main) => {
    const H = D.home;
    const hasNight = !!(H.heroImage && H.heroImageNight);
    const night = hasNight && isNight();
    // 첫 화면 박스 4개 = Research 페이지의 연구 분야(위에서 4개). 한 곳에서만 고치면 둘 다 바뀜
    const areas = ((D.research || {}).areas || []).slice(0, 4);
    const themes = areas.length ? areas.map((a) => ({ title: a.titleKo, titleEn: a.titleEn, desc: a.summary, image: a.image, href: "research.html?area=" + encodeURIComponent(a.id) })) : DEFAULT_THEMES;
    const revealText = H.revealText || "Welcome to C&C";
    main.innerHTML = `
      <section class="hero${H.heroImage ? " has-image" : ""}${H.heroImage && H.heroTone === "light" ? " light" : ""}${night ? " night" : ""}" id="hero">
        ${H.heroImage ? `<picture>${heroPicture(H, night)}</picture>` : `<canvas id="hero-canvas" aria-hidden="true"></canvas>`}
        <div class="hero-content">
          <div class="hero-small">${esc(H.heroSmall)}</div>
          <h1 class="hero-title">${esc(H.heroTitle)}</h1>
          <p class="hero-text">${esc(H.heroText)}</p>
        </div>
      </section>

      <section class="reveal" id="reveal">
        <h2 class="sr-only">${esc(revealText)}</h2>
        <div class="reveal-stage">
          <div class="themes-wrap">
            <div class="themes-head"><span class="themes-label">Research Areas</span><a class="themes-more" href="research.html">전체 보기 &rarr;</a></div>
            <div class="themes">
              <div class="themes-logo" role="button" tabindex="0" aria-label="연구실 포스터 보기" aria-haspopup="dialog" title="눌러 보세요"><img src="${esc(D.lab.logo)}" alt="" draggable="false"></div>
              ${themes.map((t) => `
              <a class="theme" href="${esc(t.href || "research.html")}">
                ${t.image ? `<img src="${esc(t.image)}" alt="">` : ""}
                <div class="tb">
                  <h2>${esc(t.title || "")}</h2>
                  <p>${esc(t.desc || "")}</p>
                  <span class="go">자세히 보기 &rarr;</span>
                </div>
              </a>`).join("")}
            </div>
          </div>
          <div class="rv-cover" aria-hidden="true">
            <svg class="rv-mask" xmlns="http://www.w3.org/2000/svg">
              <defs><mask id="rv-m"><rect width="100%" height="100%" fill="#fff"/><text id="rv-text" fill="#000" text-anchor="middle" dominant-baseline="central" font-weight="700">${esc(revealText)}</text></mask></defs>
              <rect width="100%" height="100%" fill="#359038"/><!-- 글자 구멍 뒤에 깔리는 로고 초록: 글자가 로고 색으로 보임 -->
              <rect width="100%" height="100%" fill="#f4f6f5" mask="url(#rv-m)"/>
            </svg>
            <div class="rv-hint">Scroll <span class="arrow">&#8595;</span></div>
          </div>
        </div>
      </section>

      <section class="section"><div class="container">
        ${statPanel(H.stats)}
        <div class="section-head"><h2 class="section-title">${esc(H.recentPapersTitle || "Publications")}</h2><a class="more-link" href="publication.html?tab=journal&region=int">+ more</a></div>
        <div class="pub-cards">
          ${sortedPubs().filter((p) => pubCat(p.type) === "journal" && pubRegion(p.type) === "int").slice(0, H.recentPapersCount || 4).map(pubCard).join("")}
        </div>
      </div></section>

      <section class="section" style="padding-top:0"><div class="container">
        <h2 class="section-title">${esc(H.noticeTitle)}</h2>
        <ul class="notice-list">${sortedNotices(D.notices.length ? D.notices : D.news).slice(0, H.noticeCount || 3).map(noticeItem).join("")}</ul>
        <a class="more-link" href="board.html?tab=${D.notices.length ? "notice" : "news"}">더보기 &rarr;</a>
      </div></section>

      <!-- Research Areas 로고를 누르면 열리는 포스터 (벽보처럼 위에서 펼쳐짐). X·바깥 클릭·Esc 로 닫힘 -->
      <div class="poster-pop" id="poster-pop" role="dialog" aria-modal="true" aria-label="C&C Lab 포스터" aria-hidden="true">
        <button type="button" class="poster-close" aria-label="닫기">&times;</button>
        <div class="poster-frame"><span class="poster-pin"></span><img src="${esc(H.logoPoster || "assets/recruit-poster.jpg")}" alt="C&C Lab 모집 포스터" draggable="false"></div>
      </div>`;
    bindNotices(main);
    if (hasNight) watchNight(H, $("#hero", main));
    if (!H.heroImage && window.initHero) window.initHero();   // 사진이 없을 때만 움직이는 배경
    initReveal($("#reveal", main));
    initPoster(main);
  };

  /* 세부 연구 주제 카드의 영상: 재생 버튼을 누르면 소리와 함께 재생. 영상을 누르면 일시정지, 끝나면 '다시 보기' */
  function initAreaVideo(main) {
    Array.from(main.querySelectorAll(".rd-topic-media video")).forEach((v) => {
      const box = v.parentElement, btn = $(".rd-replay", box), label = $("em", btn);
      const showBtn = (text) => { label.textContent = text; box.classList.add("paused"); };
      const play = () => { if (v.ended) v.currentTime = 0; box.classList.remove("paused"); const p = v.play(); if (p && p.catch) p.catch(() => showBtn("재생")); };
      btn.addEventListener("click", play);
      v.addEventListener("click", () => { if (v.paused) play(); else v.pause(); });
      v.addEventListener("pause", () => { if (!v.ended) showBtn(v.currentTime > 0 ? "이어 보기" : "재생"); });
      v.addEventListener("ended", () => showBtn("다시 보기"));
      v.addEventListener("error", () => { box.classList.add("broken"); });
      // 첫 화면이 검은 영상은 1초 지점을 미리 보여줌 (아직 재생 전일 때만)
      v.addEventListener("loadedmetadata", () => { if (v.paused && v.currentTime === 0 && v.duration > 2) { try { v.currentTime = 1; } catch (_) {} } }, { once: true });
      showBtn("재생");
    });
  }

  /* 로고 원을 클릭(또는 Enter/스페이스)하면 포스터가 열리고, X·어두운 바깥·Esc 로 닫힘 */
  function initPoster(main) {
    const logo = $(".themes-logo", main), pop = $("#poster-pop", main);
    if (!logo || !pop) return;
    const closeBtn = $(".poster-close", pop);
    const open = () => { pop.classList.add("show"); pop.setAttribute("aria-hidden", "false"); closeBtn.focus({ preventScroll: true }); };
    const close = () => { if (!pop.classList.contains("show")) return; pop.classList.remove("show"); pop.setAttribute("aria-hidden", "true"); logo.focus({ preventScroll: true }); };
    logo.addEventListener("click", open);
    logo.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); open(); } });
    closeBtn.addEventListener("click", close);
    pop.addEventListener("click", (e) => { if (!e.target.closest(".poster-frame")) close(); });  // 포스터 바깥(어두운 곳) 클릭
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  }

  /* 첫 화면 '확대되며 드러나는' 구간 (SK하이닉스 메인과 같은 방식)
     .reveal 이 긴 트랙이고 그 안의 .reveal-stage 가 화면에 고정됩니다.
     흰 덮개(.rv-cover)에 글자 모양으로 구멍이 뚫려 있고(SVG mask), 스크롤한 만큼 글자를 키우면
     구멍이 커지면서 뒤의 연구 테마 4개가 드러납니다. 글자 중 첫 'o' 안으로 확대되므로
     마지막에는 화면 전체가 구멍 안에 들어가고, 덮개는 그 즈음 서서히 투명해집니다. */
  function initReveal(root) {
    if (!root) return;
    const stage = $(".reveal-stage", root), cover = $(".rv-cover", root), svg = $(".rv-mask", root), text = $("#rv-text", root);
    const hint = $(".rv-hint", root), themes = $(".themes-wrap", root);
    // 구간이 화면에 거의 다 들어오면(살짝만 스크롤해도) 글자 확대 → 덮개 걷힘 → 박스 펼침이
    // 스크롤과 상관없이 약 2초 동안 저절로 재생됨. 페이지를 연 뒤 한 번만(새로고침하면 다시 나옴).
    // 끝난 뒤에는 덮개 없이 화면 한 장 높이의 보통 구간으로 바뀌어, 위로 올려도 글씨가 다시 나오지 않음
    let done = false, playing = false, collapsed = false, idleTimer = 0, touching = false;
    const DURATION = 2400;                                   // 자동 재생 시간(ms)
    // 끝난 순간에는 보이는 것만 고정하고(덮개 제거, 박스 펼침) 트랙 높이는 건드리지 않음.
    const finish = () => {
      if (done) return;
      done = true;
      render(1);
      cover.classList.add("gone");
      themes.classList.add("in");
      themes.style.transform = "";
      window.removeEventListener("scroll", onScroll);
      window.addEventListener("scroll", armCollapse, { passive: true });
      window.addEventListener("scrollend", collapse, { passive: true });
      window.addEventListener("touchstart", () => { touching = true; }, { passive: true });
      window.addEventListener("touchend", () => { touching = false; armCollapse(); }, { passive: true });
      window.addEventListener("touchcancel", () => { touching = false; armCollapse(); }, { passive: true });
      armCollapse();
    };
    // 긴 트랙을 화면 한 장 높이로 줄이는 일은 스크롤이 완전히 멈춘 뒤에 함.
    // (휠·터치의 부드러운 스크롤 애니메이션이 진행 중일 때 높이를 줄이고 위치를 옮기면,
    //  브라우저가 예전 좌표로 계속 애니메이션해 화면이 아래로 훅 내려갔음)
    const armCollapse = () => { clearTimeout(idleTimer); if (!collapsed) idleTimer = setTimeout(collapse, 260); };
    const collapse = () => {
      if (collapsed) return;
      if (touching) return;                                  // 손가락이 닿아 있는 동안은 기다림
      collapsed = true;
      clearTimeout(idleTimer);
      window.removeEventListener("scroll", armCollapse);
      window.removeEventListener("scrollend", collapse);
      // 구간이 화면에서 보이는 위치를 재고, 높이를 줄인 뒤 같은 위치가 되도록 스크롤을 옮김 (보이는 것은 그대로).
      // 사이트 전체에 scroll-behavior: smooth 가 걸려 있어 반드시 instant 로 옮겨야 함
      // (그냥 scrollTo 를 쓰면 1,000px 넘게 '부드럽게' 움직이는 애니메이션이 되어 화면이 훅 내려감)
      const jump = (dy) => window.scrollBy({ top: dy, left: 0, behavior: "instant" });
      const stageTop = stage.getBoundingClientRect().top;
      root.classList.add("done");
      const moved = stage.getBoundingClientRect().top - stageTop;
      if (Math.abs(moved) > 0.5) jump(moved);
      // 혹시 브라우저가 다음 프레임에 위치를 다시 틀면 한 번 더 바로잡음
      requestAnimationFrame(() => { const d = stage.getBoundingClientRect().top - stageTop; if (Math.abs(d) > 40) jump(d); });
    };
    let ox = 0, oy = 0, fs = 100, W = 0, H = 0;
    const layout = () => {
      W = stage.clientWidth; H = stage.clientHeight;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      text.removeAttribute("transform");
      text.setAttribute("x", W / 2); text.setAttribute("y", H * 0.46);
      text.setAttribute("font-size", 100);
      const w = text.getComputedTextLength() || 1;
      fs = Math.max(28, Math.min(H * 0.26, 100 * (W * 0.84) / w));
      text.setAttribute("font-size", fs);
      // 확대 중심: 글자 부분이 구멍이므로, 첫 'o' 의 왼쪽 획(두꺼운 부분) 한가운데로 확대해야
      // 마지막에 화면 전체가 구멍 안에 들어감. (소문자 높이 중심은 글자 칸 중심보다 조금 아래)
      const s = text.textContent, i = s.search(/[oO]/);
      ox = W / 2; oy = H * 0.46;
      if (i >= 0) { try { const e = text.getExtentOfChar(i); ox = e.x + e.width * 0.17; oy = e.y + e.height * (s[i] === "o" ? 0.6 : 0.5); } catch (err) { /* 글꼴 로딩 전이면 가운데 */ } }
      if (!playing && !done) render(0);
    };
    const range = () => root.offsetHeight - stage.offsetHeight;
    // p: 0(흰 덮개에 글자) → 1(덮개 없이 박스 4개). 시간에 따라 play() 가 0→1 로 올림
    // 확대는 천천히 시작해 가운데에서 가장 빠르고 끝에서 다시 느려지는 곡선(ease-in-out).
    // 덮개는 글자가 가장 빨리 움직이는 중간 구간에 맞춰 일찍부터 천천히 투명해져서,
    // 글자 사이의 흰 부분이 화면을 휙휙 지나가며 번쩍이는 일이 없음.
    const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
    const render = (p) => {
      const q = Math.min(1, p / 0.85);                      // 0~0.85 구간 동안 확대
      const target = Math.min(48, (0.9 * Math.max(W, H)) / (0.13 * fs)); // 덮개가 먼저 사라지므로 적당한 배율이면 충분
      const s = 1 + easeInOut(q) * (target - 1);
      text.setAttribute("transform", `translate(${ox} ${oy}) scale(${s}) translate(${-ox} ${-oy})`);
      const fade = 1 - smooth((p - 0.28) / 0.44);            // 0.28~0.72 사이 덮개가 부드럽게 투명
      cover.style.opacity = fade;
      cover.classList.toggle("gone", fade <= 0.001);
      hint.style.opacity = Math.max(0, 1 - p / 0.1);
      const k = smooth(p / 0.85);
      themes.style.transform = `scale(${1.05 - 0.05 * k})`;
      themes.classList.toggle("in", p > 0.4);                // 로고 원에서 박스 4개가 펼쳐짐
    };
    // 자동 재생: 스크롤을 계속 하지 않아도 끝까지 감. 그 사이 사용자가 구간 끝을 지나치면 바로 마무리
    const play = () => {
      if (playing || done) return;
      playing = true;
      window.removeEventListener("scroll", onScroll);
      const t0 = performance.now();
      const step = (now) => {
        if (done) return;
        const p = Math.min(1, (now - t0) / DURATION);
        render(p);
        if (p >= 1 || root.getBoundingClientRect().top <= -range()) finish(); else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const check = () => {
      if (done || playing) return;
      const top = root.getBoundingClientRect().top;
      if (top <= -range()) { finish(); return; }             // 이미 지나친 상태 (새로고침 뒤 위치 복원 등)
      if (top <= H * 0.3) {                                  // 구간이 화면의 70% 이상 들어오면 시작
        if (top > 0) window.scrollTo({ top: root.offsetTop, behavior: "smooth" }); // 남은 조금은 저절로 맞춤
        play();
      }
    };
    let ticking = false;
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; check(); }); } };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => { if (!done && !playing) layout(); });
    layout();
    check();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!done && !playing) layout(); });
  }

  /* ---- Introduction ---- */
  PAGES.introduction = (main) => {
    const I = D.introduction || {}, G = I.greeting || {}, V = I.vision || {}, Hs = I.history || [];
    const hash = (location.hash || "#greeting").slice(1);
    const tabs = [{ id: "greeting", label: "Greeting" }, { id: "vision", label: "Vision" }, { id: "history", label: "History" }];
    const label = (tabs.find((t) => t.id === hash) || tabs[0]).label;
    main.innerHTML = banner("Introduction", ["INTRODUCTION", label]) + `
      <div class="page-body"><div class="container">
        <div class="tabs">${tabs.map((t) => `<a href="#${t.id}" class="${t.id === hash ? "active" : ""}">${t.label}</a>`).join("")}</div>

        <section id="greeting">
          <div class="intro-greeting ${G.image ? "" : "no-image"}">
            <div><h3>${esc(G.title || "Greeting")}</h3>${paras(G.text)}</div>
            ${G.image ? `<div class="img"><img src="${esc(G.image)}" alt=""></div>` : ""}
          </div>
        </section>

        <section id="vision">
          <h3 class="sub-heading">${esc(V.title || "Vision")}</h3>
          <div class="vision-box">
            <div class="label">Our Vision</div>
            ${V.slogan ? `<div class="slogan">${esc(V.slogan)}</div>` : ""}
            ${V.text ? `<p>${esc(V.text)}</p>` : ""}
          </div>
          ${(V.values && V.values.length) ? `<div class="value-grid">${V.values.map((v) => `<div class="value-card"><h4>${esc(v.title)}</h4><p>${esc(v.text)}</p></div>`).join("")}</div>` : ""}
        </section>

        <section id="history">
          <h3 class="sub-heading">History</h3>
          ${Hs.length ? `<ul class="timeline">${Hs.map((h) => `<li><span class="year">${esc(h.year)}</span><span class="ev">${esc(h.text)}</span></li>`).join("")}</ul>` : `<p>연혁이 아직 등록되지 않았습니다.</p>`}
        </section>
      </div></div>`;
    const syncTabs = () => { const h = (location.hash || "#greeting").slice(1); main.querySelectorAll(".tabs a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + h)); };
    window.addEventListener("hashchange", syncTabs);
    if (location.hash) { const t = $(location.hash); if (t) setTimeout(() => t.scrollIntoView(), 50); }
  };

  /* ---- 연구 분야 태그: 글자에 들어 있는 단어로 분야를 찾아 색을 정함 (위에 있는 줄이 먼저. 색은 css/style.css 의 .rtag) ---- */
  const TAG_FIELDS = [
    ["ai", /인공지능|머신러닝|딥러닝|데이터|IoT|\bAI\b|machine learning|artificial intelligence/i],
    ["h2", /수소|hydrogen|fuel cell/i],
    ["carbon", /탄소|온실가스|메탄화|기후|ESG|LCA|전과정|CCU|CCS|CO₂|CO2|carbon|methanation|climate/i],
    ["cat", /촉매|전기|나노|흡착|소재|cataly|electro|nano|adsorp|MOF/i],
    ["bio", /미생물|생명공학|염기서열|유전체|NGS|microb|biotech|sequencing/i],
    ["agri", /농업|퇴비|바이오차|토양|agricult|compost|biochar|soil/i],
    ["energy", /폐자원|폐기물|바이오|에너지화|소화|자원화|수열액화|항공유|\bHTL\b|\bSAF\b|waste.to|bio.?(energy|gas|oil|fuel)|digestion|resource recovery|liquefaction/i],
    ["water", /물|수처리|수질|폐수|하수|상수|분리막|습지|유가자원|water|membrane|wetland|sewer|DOM\b/i],
  ];
  const tagField = (t) => (TAG_FIELDS.find(([, re]) => re.test(t)) || ["etc"])[0];
  // 태그를 안 적은 사람은 '연구 주제' 를 쉼표·세미콜론·| 로 나눠 앞 4개를 보여줌
  const personTags = (p) => {
    const own = (p.tags || []).filter(Boolean);
    return own.length ? own : String(p.topic || "").split(/[,;|]/).map((x) => x.trim()).filter((x) => x && x !== "-").slice(0, 4);
  };
  const tagsHtml = (p) => {
    const t = personTags(p);
    return t.length ? `<div class="rtags">${t.map((x) => `<span class="rtag ${tagField(x)}">${esc(x)}</span>`).join("")}</div>` : "";
  };

  /* ---- 멤버 ---- */
  PAGES.member = (main) => {
    const tab = qs.get("tab") === "alumni" ? "alumni" : "researcher";
    const M = D.members;
    const tabs = [{ id: "researcher", label: "Researcher" }, { id: "alumni", label: "Alumni" }];
    const label = (tabs.find((t) => t.id === tab) || tabs[0]).label;
    let body = "", crumbs = ["MEMBER", label];

    const idParam = qs.get("id");
    const person = tab === "researcher" && idParam != null ? M.researchers[+idParam] : null;

    if (person) {
      /* ---- 한 명 상세 ---- */
      const p = person;
      crumbs = ["MEMBER", "Researcher", p.nameKo];
      const section = (title, items, linked) => items && items.length
        ? `<h4>${title}</h4><ul class="bullet">${items.map((x) => `<li>${linked ? richLink(x) : rich(x)}</li>`).join("")}</ul>` : "";
      body = `
        <a class="back-link" href="member.html?tab=researcher">&larr; Researcher 목록</a>
        <div class="person-detail">
          <div class="photo"><img src="${photo(p.photo)}" alt="${esc(p.nameKo)}"></div>
          <div>
            <h2 class="name-ko">${esc(p.nameKo)}</h2>
            <h3 class="name-en">${esc(p.nameEn)}</h3>
            <div class="title">${esc(p.title || roleLabel(p.role).replace(" Students", " Student"))}</div>
            ${tagsHtml(p)}
            <ul class="contact">
              ${p.email ? `<li>${ICON.mail}<a href="mailto:${esc(p.email)}">${esc(p.email)}</a></li>` : ""}
              ${p.phone ? `<li>${ICON.phone}${esc(p.phone)}</li>` : ""}
              ${p.office ? `<li>${ICON.pin}${esc(p.office)}</li>` : ""}
              ${p.since ? `<li>${ICON.flag}${esc(p.since)}</li>` : ""}
              ${p.topic ? `<li class="topic">${ICON.topic}${esc(p.topic)}</li>` : ""}
            </ul>
            ${section("Profile", p.profile)}
            ${section("Research Interests", p.interests)}
            ${section("Academic Activities", p.activities, true)}
            ${section("Research Activities", p.research, true)}
            ${section("Publications", p.publications, true)}
            ${section("Patents", p.patents, true)}
          </div>
        </div>`;
    } else if (tab === "researcher") {
      /* ---- Professor 줄 → Researcher 줄 (교수 외 전원), 한 줄 4명 ---- */
      const groups = [
        { label: "Professor", match: (r) => r === "professor" },
        { label: "Researcher", match: (r) => r !== "professor" },
      ];
      const rows = groups.map((g) => {
        const list = M.researchers.map((p, i) => ({ p, i })).filter((x) => g.match(x.p.role));
        if (!list.length) return "";
        return `<h3 class="sub-heading role-heading">${g.label}<small>${list.length}</small></h3>
          <div class="people-grid">${list.map(({ p, i }) => `
            <a class="person-card" href="member.html?tab=researcher&id=${i}">
              <div class="photo"><img src="${photo(p.photo)}" alt="${esc(p.nameKo)}"></div>
              <div class="name">${esc(p.nameKo)}<small>${esc(p.nameEn)}</small></div>
              ${tagsHtml(p)}
            </a>`).join("")}</div>`;
      }).join("");
      body = rows || `<p>등록된 구성원이 없습니다.</p>`;
    } else {
      // 학번 순(오름차순). 학번이 없는 사람은 맨 뒤, 그 안에서는 관리자 순서
      // 아무 내용도 안 적힌 항목은 표시하지 않음 (관리자 목록에는 그대로 남아 있음)
      const filled = (a) => [a.studentId, a.nameKo, a.nameEn, a.degree, a.current].some((v) => String(v || "").trim());
      const list = (M.alumni || []).filter(filled).map((a, i) => ({ a, i })).sort((x, y) => {
        const p = String(x.a.studentId || ""), q = String(y.a.studentId || "");
        if (!p && !q) return x.i - y.i; if (!p) return 1; if (!q) return -1;
        return p.localeCompare(q, "en", { numeric: true }) || (x.i - y.i);
      }).map((x) => x.a);
      body = list.length ? `<table class="alumni-table">
        <thead><tr><th>Student ID</th><th>Name</th><th>Degree</th><th>Current</th></tr></thead>
        <tbody>${list.map((a) => `<tr>
          <td>${esc(a.studentId || "")}</td>
          <td>${esc(a.nameEn || a.nameKo)}</td>
          <td>${esc(a.degree)}</td><td>${esc(a.current)}</td></tr>`).join("")}</tbody>
      </table>` : `<p>등록된 졸업생이 없습니다.</p>`;
    }
    main.innerHTML = banner("Member", crumbs) +
      `<div class="page-body"><div class="container">${tabsHtml(tabs, tab, "member.html")}${body}</div></div>`;
  };

  /* ---- 연구 ---- */
  PAGES.research = (main) => {
    const R = D.research, areas = R.areas || [];
    const areaUrl = (a) => "research.html?area=" + encodeURIComponent(a.id);
    const idx = areas.findIndex((a) => a.id === qs.get("area"));
    if (idx >= 0) {
      /* ---- 연구 분야 하나의 상세 페이지 ---- */
      const a = areas[idx], prev = areas[idx - 1], next = areas[idx + 1];
      // 세부 연구 주제: "주제 | 설명 | 영상이나 사진 경로(선택)" 또는 "주제: 설명" 한 줄씩 (빈 줄은 카드로 만들지 않음)
      const topics = (a.topics || []).filter((t) => String(t || "").trim()).map((t) => {
        t = String(t);
        if (t.includes("|")) { const p = t.split("|").map((x) => x.trim()); return { h: p[0], d: p[1] || "", media: p[2] || "" }; }
        const m = t.match(/^(.+?):\s+(.+)$/); return m ? { h: m[1], d: m[2], media: "" } : { h: t, d: "", media: "" };
      });
      const topicCard = (t) => {
        if (!t.media) return `<div class="rd-topic"><b>${rich(t.h)}</b>${t.d ? `<p>${rich(t.d)}</p>` : ""}</div>`;
        const isVideo = /\.(mp4|webm|mov|m4v)(\?|$)/i.test(t.media);
        return `<div class="rd-topic rd-topic-media">
          <div class="rd-topic-text"><b>${rich(t.h)}</b>${t.d ? `<p>${rich(t.d)}</p>` : ""}</div>
          <div class="rd-topic-visual">${isVideo
            ? `<video src="${esc(t.media)}" playsinline preload="metadata"></video><button type="button" class="rd-replay" aria-label="영상 재생"><span>▶</span><em>재생</em></button>`
            : `<img src="${esc(t.media)}" alt="">`}</div>
        </div>`;
      };
      main.innerHTML = banner("Research", ["RESEARCH", a.titleKo || a.titleEn]) + `
        <div class="page-body"><div class="container">
          <a class="back-link" href="research.html">&larr; Research 목록</a>
          <article class="rd">
            <header class="rd-head">
              ${a.image ? `<div class="rd-hero"><img src="${esc(a.image)}" alt=""></div>` : ""}
              <div class="rd-title">
                <h2>${esc(a.titleKo || "")}</h2>
                ${a.summary ? `<p class="rd-summary">${esc(a.summary)}</p>` : ""}
              </div>
            </header>
            ${(a.description || []).length ? `<section class="rd-sec"><h3>연구 개요</h3>${paras(a.description)}</section>` : ""}
            ${topics.length ? `<section class="rd-sec"><h3>세부 연구 주제</h3><div class="rd-topics">${topics.map(topicCard).join("")}</div></section>` : ""}
            ${a.content || (a.images || []).length ? `<section class="rd-sec post-body">${a.content ? "<h3>상세 내용</h3>" : "<h3>사진</h3>"}${postBody({ content: a.content || "", images: a.images || [] })}</section>` : ""}
            ${a.keywords && a.keywords.length ? `<section class="rd-sec"><h3>Keywords</h3><div class="keywords">${a.keywords.map((k) => `<span>${esc(k)}</span>`).join("")}</div></section>` : ""}
            <nav class="post-nav">
              ${prev ? `<a class="pn" href="${areaUrl(prev)}"><small>이전 분야</small>${esc(prev.titleKo || prev.titleEn)}</a>` : "<span></span>"}
              <a class="to-list" href="research.html">목록</a>
              ${next ? `<a class="pn next" href="${areaUrl(next)}"><small>다음 분야</small>${esc(next.titleKo || next.titleEn)}</a>` : "<span></span>"}
            </nav>
          </article>
        </div></div>`;
      window.scrollTo(0, 0);
      initAreaVideo(main);
      return;
    }
    /* ---- 목록: 소개글 + 연구 분야 카드 (메인 첫 화면의 박스와 같은 내용) ---- */
    main.innerHTML = banner("Research", ["RESEARCH", "Overview"]) + `
      <div class="page-body"><div class="container">
        <p class="research-intro">${esc(R.overview)}</p>
        <div class="ra-grid">
          ${areas.map((a) => `<a class="ra-card" href="${areaUrl(a)}">
            <div class="thumb">${a.image ? `<img src="${esc(a.image)}" alt="">` : ""}</div>
            <div class="body">
              <h3>${esc(a.titleKo || "")}</h3>
              ${a.summary ? `<p>${esc(a.summary)}</p>` : ""}
              <span class="go">자세히 보기 &rarr;</span>
            </div></a>`).join("")}
        </div>
      </div></div>`;
    // 예전 주소(research.html#분야ID)로 들어오면 상세 페이지로
    const old = location.hash.slice(1);
    if (old && areas.some((a) => a.id === old)) location.replace("research.html?area=" + encodeURIComponent(old));
  };

  /* ---- 논문 ---- */
  PAGES.publication = (main) => {
    // tab = 종류(journal/conf/patent/book). 예전 주소(int_journal 등)도 받아줌
    const raw = qs.get("tab") || "journal";
    const tab = PUB_CATS.some((c) => c.id === raw) ? raw : pubCat(raw);
    const label = catLabel(tab);
    const all = sortedPubs().filter((p) => pubCat(p.type) === tab);
    const RECENT = 5;   // 요약 화면에서 국내/해외 각각 보여주는 개수
    // region 이 있으면 그 구분(국내/해외)의 전체 목록 화면. 메인·검색에서 #pub-N 으로 들어오면 그 항목이 있는 구분의 전체 목록으로
    let region = qs.get("region");
    if (!region && location.hash.startsWith("#pub-")) {
      const hit = all.find((p) => "#pub-" + p._i === location.hash);
      if (hit) region = pubRegion(hit.type);
    }
    const base = `publication.html?tab=${tab}`;

    if (region) {
      /* ---- 전체 목록 (한 구분) ---- */
      const reg = PUB_REGIONS.find((r) => r.id === region) || PUB_REGIONS[0];
      const mine = all.filter((p) => pubRegion(p.type) === reg.id);
      const years = [...new Set(mine.map((p) => p.year))].sort((a, b) => b - a);
      main.innerHTML = banner("Publication", ["PUBLICATION", label, reg.label]) + `
        <div class="page-body"><div class="container">
          ${tabsHtml(PUB_CATS, tab, "publication.html")}
          <div class="region-switch">
            <a class="back" href="${base}">&larr; ${esc(label)} 요약</a>
            ${PUB_REGIONS.map((r) => `<a class="${r.id === reg.id ? "active" : ""}" href="${base}&region=${r.id}">${r.label} <small>${r.ko}</small></a>`).join("")}
          </div>
          <form class="filter-bar">
            <select name="year" aria-label="연도"><option value="">전체 연도</option>${years.map((y) => `<option value="${y}">${y}</option>`).join("")}</select>
            <input type="search" name="q" placeholder="제목, 저자, 학술지 검색" aria-label="검색어" value="${esc(qs.get("q") || "")}">
            <button type="reset">초기화</button><button type="submit" class="primary">검색</button>
          </form>
          <section class="pub-region" data-region="${reg.id}">
            <h3 class="sub-heading region-heading">${reg.label} ${label}<small>${reg.ko}</small><span class="count-note"></span></h3>
            <ul class="pub-list"></ul>
          </section>
        </div></div>`;
      const form = $(".filter-bar", main), sec = $(".pub-region", main);
      const apply = () => {
        const y = form.year.value, k = form.q.value.trim().toLowerCase();
        const r = mine.filter((p) => (!y || String(p.year) === y) && (!k || [p.title, p.authors, p.venue].join(" ").toLowerCase().includes(k)));
        $(".pub-list", sec).innerHTML = r.length ? r.map(pubItem).join("") : `<li class="pub-item"><span style="color:#888">등록된 항목이 없습니다.</span></li>`;
        $(".count-note", sec).textContent = (y || k) ? `${r.length}건 / 전체 ${mine.length}건` : `총 ${mine.length}건`;
      };
      form.addEventListener("submit", (e) => { e.preventDefault(); apply(); });
      form.addEventListener("reset", () => setTimeout(apply, 0));
      form.year.addEventListener("change", apply);
      apply();
      // 메인 "최근 논문"에서 눌러 들어온 경우: 해당 항목으로 이동하고 강조
      if (location.hash.startsWith("#pub-")) {
        const t = $(location.hash, main);
        if (t) { t.classList.add("highlight"); setTimeout(() => t.scrollIntoView({ block: "center" }), 50); }
      }
      return;
    }

    /* ---- 요약: 국내 / 해외 각각 최근 RECENT 건 + 전체보기 ---- */
    main.innerHTML = banner("Publication", ["PUBLICATION", label]) + `
      <div class="page-body"><div class="container">
        ${tabsHtml(PUB_CATS, tab, "publication.html")}
        ${PUB_REGIONS.map((r) => {
          const mine = all.filter((p) => pubRegion(p.type) === r.id);
          if (!mine.length && all.length) return "";   // 한쪽(예: 해외 특허)만 비어 있으면 그 칸은 숨김
          const more = `${base}&region=${r.id}`;
          return `
          <section class="pub-region" data-region="${r.id}">
            <h3 class="sub-heading region-heading">${r.label} ${label}<small>${r.ko}</small>
              <span class="count-note">총 ${mine.length}건</span>${mine.length ? `<a class="view-all" href="${more}">전체보기 &rarr;</a>` : ""}</h3>
            <ul class="pub-list">${mine.length ? mine.slice(0, RECENT).map(pubItem).join("") : `<li class="pub-item"><span style="color:#888">등록된 항목이 없습니다.</span></li>`}</ul>
            ${mine.length > RECENT ? `<div class="more-row"><a class="btn-more" href="${more}">전체 ${mine.length}건 보기</a></div>` : ""}
          </section>`; }).join("")}
      </div></div>`;
  };

  /* ---- 프로젝트 ---- */
  PAGES.project = (main) => {
    const tab = qs.get("tab") || "current";
    const tabs = [{ id: "current", label: "Current Projects" }, { id: "previous", label: "Previous Projects" }];
    const all = D.projects.filter((p) => p.status === tab);
    main.innerHTML = banner("Project", ["PROJECT"]) + `
      <div class="page-body"><div class="container">
        <form class="filter-bar"><input type="search" name="q" placeholder="검색어를 입력해주세요." aria-label="검색어"><button type="submit" class="primary">검색</button></form>
        ${tabsHtml(tabs, tab, "project.html")}
        <ul class="project-list"></ul>
      </div></div>`;
    const form = $(".filter-bar", main), list = $(".project-list", main);
    const apply = () => {
      const k = form.q.value.trim().toLowerCase();
      const r = all.filter((p) => !k || [p.title, p.members, p.funder, p.period].join(" ").toLowerCase().includes(k));
      list.innerHTML = r.length ? r.map((p) => `<li class="project-item">
          <div class="pt">${esc(p.title)}<span class="badge ${p.status === "previous" ? "prev" : ""}">${p.status === "previous" ? "완료" : "진행중"}</span></div>
          <div class="pm">${[p.members, p.funder, p.period].filter(Boolean).map(esc).join("<br>")}</div>
        </li>`).join("") : `<li class="project-item" style="color:#888">등록된 프로젝트가 없습니다.</li>`;
    };
    form.addEventListener("submit", (e) => { e.preventDefault(); apply(); });
    apply();
  };

  /* ---- 게시판 ---- */
  PAGES.board = (main) => {
    const rawTab = qs.get("tab") || "notice";
    const tab = rawTab === "album" ? "activity" : rawTab;
    const tabs = [{ id: "notice", label: "Notice" }, { id: "news", label: "News" }, { id: "activity", label: "Activity" }];
    const label = (tabs.find((t) => t.id === tab) || tabs[0]).label;
    const crumbs = ["BOARD", label];
    let body;
    if (tab === "activity") {
      // 최신 날짜가 먼저. 원래 배열 순서(index)는 주소의 id 로 씀
      const posts = D.activities.map((a, i) => ({ a, i })).sort((x, y) => String(y.a.date).localeCompare(String(x.a.date)) || (x.i - y.i));
      const id = qs.get("id");
      if (id != null && D.activities[+id]) {
        const a = D.activities[+id];
        const pos = posts.findIndex((p) => p.i === +id);
        const prev = posts[pos + 1], next = posts[pos - 1];
        crumbs.push(a.title || "");
        body = `<article class="post">
          <header class="post-head"><h2>${esc(a.title)}</h2><div class="post-date">${esc(a.date || "")}</div></header>
          <div class="post-body">${postBody(a)}</div>
          <nav class="post-nav">
            ${prev ? `<a class="pn" href="board.html?tab=activity&id=${prev.i}"><small>이전 글</small>${esc(prev.a.title)}</a>` : "<span></span>"}
            <a class="to-list" href="board.html?tab=activity">목록</a>
            ${next ? `<a class="pn next" href="board.html?tab=activity&id=${next.i}"><small>다음 글</small>${esc(next.a.title)}</a>` : "<span></span>"}
          </nav>
        </article>`;
      } else {
        body = posts.length ? `<div class="post-grid">${posts.map(({ a, i }) => {
          const cover = (a.images || [])[0];
          const snippet = String(a.content || "").replace(/\[사진\s*\d+\]/g, "").replace(/\s+/g, " ").trim().slice(0, 90);
          return `<a class="post-card" href="board.html?tab=activity&id=${i}">
            <div class="img">${cover ? `<img src="${esc(cover)}" alt="" loading="lazy">` : `<span>${esc(a.title || "")}</span>`}</div>
            <div class="pc-body"><h3>${esc(a.title)}</h3>${snippet ? `<p>${esc(snippet)}${a.content.length > 90 ? "…" : ""}</p>` : ""}<div class="date">${esc(a.date || "")}${(a.images || []).length ? ` · 사진 ${a.images.length}장` : ""}</div></div>
          </a>`; }).join("")}</div>` : `<p>등록된 글이 없습니다.</p>`;
      }
    } else {
      const list = sortedNotices(tab === "news" ? D.news : D.notices);
      body = list.length ? `<ul class="notice-list">${list.map(noticeItem).join("")}</ul>` : `<p>등록된 글이 없습니다.</p>`;
    }
    main.innerHTML = banner("Board", crumbs) +
      `<div class="page-body"><div class="container">${tabsHtml(tabs, tab, "board.html")}${body}</div></div>`;
    bindNotices(main);
  };

  /* Activity 글 본문: 줄바꿈으로 문단을 나누고, "[사진 1]" 처럼 적은 자리에 그 사진을 넣음.
     본문에 안 적은 사진은 글 아래에 모아서 보여줌. */
  function postBody(a) {
    const imgs = a.images || [], used = new Set();
    const fig = (n) => { const u = imgs[n - 1]; if (!u) return ""; used.add(n - 1); return `<figure class="post-img"><img src="${esc(u)}" alt="사진 ${n}" loading="lazy"></figure>`; };
    const paras = String(a.content || "").split(/\n/).map((line) => {
      const t = line.trim();
      if (!t) return "";
      if (/^\[사진\s*\d+\]$/.test(t)) return fig(+t.match(/\d+/)[0]);
      return `<p>${esc(t).replace(/\[사진\s*(\d+)\]/g, (_, n) => fig(+n))}</p>`;
    }).join("");
    const rest = imgs.map((u, i) => used.has(i) ? "" : `<figure class="post-img"><img src="${esc(u)}" alt="사진 ${i + 1}" loading="lazy"></figure>`).join("");
    return paras + (rest ? `<div class="post-gallery">${rest}</div>` : "");
  }

  /* ---- Information ---- */
  // 구글지도 '지도 퍼가기'는 <iframe src="..."></iframe> 전체를 붙여넣는 경우가 많으므로 src 주소만 뽑아 씀
  const embedSrc = (v) => {
    const s = String(v || "").trim();
    const m = s.match(/<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i);
    return (m ? m[1] : s).replace(/&amp;/g, "&");
  };

  PAGES.information = (main) => {
    const I = D.information;
    const mapUrl = embedSrc(I.mapEmbedUrl);
    main.innerHTML = banner("Information", ["INFORMATION"]) + `
      <div class="page-body"><div class="container">
        <div class="info-grid">
          <div>
            <h3 class="sub-heading">Contact</h3>
            <table class="info-table">
              <tr><th>연구실</th><td>${esc(D.lab.nameKo)} (${esc(D.lab.nameEn)})<br>${esc(D.lab.university)} ${esc(D.lab.department)}</td></tr>
              <tr><th>주소</th><td>${esc(I.addressKo)}<br><span style="color:#888">${esc(I.addressEn)}</span></td></tr>
              <tr><th>전화</th><td>${esc(I.phone)}${I.fax ? `<br>Fax. ${esc(I.fax)}` : ""}</td></tr>
              <tr><th>이메일</th><td><a href="mailto:${esc(I.email)}">${esc(I.email)}</a></td></tr>
            </table>
            ${I.directions && I.directions.length ? `<h3 class="sub-heading">찾아오시는 길</h3><ul class="bullet">${I.directions.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>` : ""}
          </div>
          <div>
            <h3 class="sub-heading">Map</h3>
            <div class="map-box">${mapUrl ? `<iframe src="${esc(mapUrl)}" loading="lazy" allowfullscreen referrerpolicy="no-referrer-when-downgrade" title="지도"></iframe>` : "관리자 페이지 → 연락처/오시는 길 → '구글지도 퍼가기' 에<br>구글지도 '지도 퍼가기' 코드를 넣으면 지도가 표시됩니다."}</div>
          </div>
        </div>
        ${I.recruit ? `<div class="recruit-box"><b>Join Us</b><br>${esc(I.recruit)}</div>` : ""}
      </div></div>`;
  };

  /* ---------- 실행 ---------- */
  document.title = (page === "home" ? "" : (NAV.find((n) => n.id === page) || { label: "" }).label.toUpperCase() + " - ") + D.lab.siteTitle;
  renderHeader();
  (PAGES[page] || PAGES.home)($("#main"));
  renderFooter();

  // 관리자 수정본을 보고 있을 때 표시 (이 브라우저에서만 보임)
  if (previewMode) {
    const b = document.createElement("div");
    b.className = "preview-badge";
    b.innerHTML = `관리자 수정본 보는 중 <a href="${ADMIN_URL}">편집</a><button type="button">원본으로</button>`;
    b.querySelector("button").addEventListener("click", () => {
      if (confirm("이 브라우저에 저장된 수정본을 지우고 파일(data/content.js) 내용으로 되돌릴까요?\n(내려받지 않은 수정 내용은 사라집니다)")) {
        localStorage.removeItem(OVERRIDE_KEY); location.reload();
      }
    });
    document.body.appendChild(b);
  }
})();
