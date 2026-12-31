/* =====================================================================
   C&C LAB - 관리자(편집) 페이지 스크립트
   로그인 → 내용 수정 → "이 브라우저에 적용"(미리보기) / "content.js 내려받기"(배포)
   ===================================================================== */
(function () {
  "use strict";
  // GitHub 토큰을 암호화되지 않은 http 페이지에서 다루지 않도록, http 로 열리면 https 관리자 주소로 보냄 (내 컴퓨터 미리보기는 예외)
  if (location.protocol === "http:" && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
    location.replace("https://dongjae-ux.github.io/cnc-lab/admin.html");
    return;
  }
  const OVERRIDE_KEY = "cnc_site_data_override";   // 사이트가 읽는 수정본
  const DRAFT_KEY = "cnc_admin_draft";             // 작업 중 자동 저장
  const SESSION_KEY = "cnc_admin_session";
  const TOKEN_KEY = "cnc_gh_token";                 // GitHub 접근 토큰 (이 브라우저에만 저장)
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));

  /* ---------- SHA-256 (비밀번호 비교용, 외부 라이브러리 없이) ---------- */
  function sha256(ascii) {
    function rightRotate(v, a) { return (v >>> a) | (v << (32 - a)); }
    const maxWord = Math.pow(2, 32); let result = "";
    const words = [], asciiBitLength = ascii.length * 8;
    let hash = sha256.h = sha256.h || [], k = sha256.k = sha256.k || [], primeCounter = k.length;
    const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (Math.pow(candidate, .5) * maxWord) | 0;
        k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += "\x80";
    while (ascii.length % 64 - 56) ascii += "\x00";
    for (let i = 0; i < ascii.length; i++) {
      const j = ascii.charCodeAt(i); if (j >> 8) return "";
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = ((asciiBitLength / maxWord) | 0);
    words[words.length] = (asciiBitLength);
    for (let j = 0; j < words.length;) {
      const w = words.slice(j, j += 16), oldHash = hash;
      hash = hash.slice(0, 8);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2], a = hash[0], e = hash[4];
        const temp1 = hash[7] + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) + ((e & hash[5]) ^ ((~e) & hash[6])) + k[i]
          + (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) | 0);
        const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (let i = 0; i < 8; i++) for (let j = 3; j + 1; j--) { const b = (hash[i] >> (j * 8)) & 255; result += ((b < 16) ? 0 : "") + b.toString(16); }
    return result;
  }
  // 비밀번호에 한글 등 비ASCII 문자가 있으면 UTF-8 바이트열로 바꿔서 처리
  const hashPw = (pw) => sha256(unescape(encodeURIComponent(pw)));

  /* ---------- 로그인 ---------- */
  const cfg = window.ADMIN_CONFIG || {};
  const loginEl = $("#login"), appEl = $("#app");
  function isLoggedIn() { return sessionStorage.getItem(SESSION_KEY) === "1"; }
  function showApp() { loginEl.hidden = true; appEl.hidden = false; boot(); }
  $("#login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    const ok = f.id.value.trim() === cfg.id && hashPw(f.pw.value) === cfg.passwordHash;
    if (ok) { sessionStorage.setItem(SESSION_KEY, "1"); showApp(); }
    else { $("#login-err").textContent = "아이디 또는 비밀번호가 올바르지 않습니다."; f.pw.value = ""; f.pw.focus(); }
  });
  $("#hash-in").addEventListener("input", (e) => { $("#hash-out").textContent = e.target.value ? hashPw(e.target.value) : ""; });
  // (이미 로그인된 상태의 자동 진입은 파일 맨 아래에서 — 아래 변수들이 먼저 준비되어야 함)

  /* ====================================================================
     편집 화면
     ==================================================================== */
  const ROLE_OPTS = [["professor", "Professor (교수)"], ["postdoc", "Post-doc / Researcher (연구원)"], ["phd", "Ph.D. Student (박사과정)"], ["ms", "M.S. Student (석사과정)"], ["undergrad", "Undergraduate (학부연구생)"]];
  const ROLE_ORDER = ROLE_OPTS.map((r) => r[0]);
  const PUB_OPTS = [
    ["int_journal", "Paper (학술지 논문) - 해외"], ["dom_journal", "Paper (학술지 논문) - 국내"],
    ["int_conf", "Conference - 해외"], ["dom_conf", "Conference - 국내"],
    ["int_patent", "Patents - 해외"], ["dom_patent", "Patents - 국내"],
    ["int_book", "Books - 해외"], ["dom_book", "Books - 국내"],
  ];
  const LEGACY_PUB = { patent: "dom_patent", book: "dom_book", report: "dom_book" };
  const STATUS_OPTS = [["current", "진행중"], ["previous", "완료"]];

  /* 항목 정의: t = text | textarea | number | select | image | lines(줄마다 하나) | csv(쉼표 구분) */
  const SECTIONS = [
    { group: "기본" },
    { id: "lab", label: "연구실 기본 정보", path: "lab", kind: "object", desc: "헤더 로고, 이름, 저작권 문구", fields: [
      { k: "nameKo", l: "연구실 이름(국문)" }, { k: "nameEn", l: "연구실 이름(영문)" },
      { k: "university", l: "대학" }, { k: "department", l: "학과" },
      { k: "logo", l: "연구실 로고", t: "image" }, { k: "logo2", l: "대학 로고 (비우면 표시 안 함)", t: "image" }, { k: "logo2Alt", l: "대학 로고 설명(alt)" },
      { k: "siteTitle", l: "브라우저 탭 제목" }, { k: "copyright", l: "저작권 문구" },
    ] },
    { id: "home", label: "메인 화면 문구", path: "home", kind: "object", desc: "첫 화면 맨 위의 연구실 소개(움직이는 배경 위 글), 그 아래 'Research Areas' 구간의 큰 글씨, 각 구역 제목. Research Areas 구간은 흰 바탕에 큰 글씨가 글자 모양으로 뚫려 있고, 화면에 들어오면(살짝만 스크롤해도) 약 2초 동안 글자가 커지면서 뒤의 연구 분야 4개(연구 분야 목록의 위 4개)가 로고 원에서 저절로 펼쳐집니다.", fields: [
      { k: "heroSmall", l: "상단 작은 글씨" }, { k: "heroTitle", l: "상단 큰 제목" }, { k: "heroText", l: "상단 소개문", t: "textarea" },
      { k: "heroImage", l: "상단 배경 사진 (가로로 긴 사진, 왼쪽이 어두운 사진 권장. 비우면 움직이는 초록 배경)", t: "image" },
      { k: "heroTone", l: "상단 배경 밝기", t: "select", opts: [["dark", "어두운 배경 = 흰 글씨 + 왼쪽을 어둡게 덮음"], ["light", "밝은 배경 = 진한 글씨, 사진을 덮지 않음 (왼쪽이 빈 밝은 그림용)"]], hint: "배경 사진을 바꾸면 여기도 맞춰 주세요. 보통 사진은 '어두운 배경'이 안전합니다." },
      { k: "heroImageMobile", l: "휴대폰·태블릿용 상단 그림 (밝은 배경일 때만 사용. 글 아래에 놓입니다)", t: "image" },
      { k: "heroImageNight", l: "밤 배경 그림 (한국 시간 오후 6시 ~ 오전 6시. 비우면 하루 종일 위 그림)", t: "image" },
      { k: "heroImageNightMobile", l: "휴대폰·태블릿용 밤 그림", t: "image" },
      { k: "revealText", l: "Research Areas 구간 큰 글씨 (영문 한 줄 권장)", hint: "글자 안에 'o'가 있으면 그 글자 속으로 확대됩니다. 예: Welcome to C&C" },
      { k: "logoPoster", l: "가운데 로고를 누르면 열리는 포스터 (세로 그림 권장, 비우면 기본 포스터)", t: "image" },
      { k: "recentPapersTitle", l: "논문 카드 구역 제목", half: true }, { k: "recentPapersCount", l: "논문 카드 개수 (기본 4, 국제 논문만 최신순)", t: "number", half: true },
      { k: "noticeTitle", l: "공지 제목", half: true }, { k: "noticeCount", l: "공지 개수", t: "number", half: true },
    ] },
    { id: "stats", label: "메인 숫자 패널", path: "home.stats", kind: "list", title: (i) => i.label, sub: (i) => (i.value === "" || i.value == null) ? "자동" : String(i.value),
      desc: "논문 카드 위의 숫자 패널입니다. 숫자를 비우면 아이콘 종류에 따라 사이트 내용에서 자동으로 셉니다(전체/완료/진행중 과제 수, 논문·특허·저서 전체 수, 구성원 수). 수상은 직접 적습니다. 직접 적으면 그 값이 보입니다.",
      blank: { label: "", value: "", icon: "award" }, fields: [
      { k: "label", l: "이름 (영문 권장)", half: true }, { k: "value", l: "숫자 (비우면 자동)", half: true },
      { k: "icon", l: "아이콘 (자동 계산 기준)", t: "select", opts: [["allproject", "전체 과제 = 진행중 + 완료 (클립보드)"], ["project", "완료 과제 (클립보드)"], ["ongoing", "진행중 과제 (클립보드)"], ["pub", "논문 (트로피)"], ["member", "구성원 (책)"], ["award", "수상 (사람들) — 숫자 직접 입력"]] },
    ] },
    { group: "소개" },
    { id: "greeting", label: "인사말 (Greeting)", path: "introduction.greeting", kind: "object", fields: [
      { k: "title", l: "제목" }, { k: "text", l: "본문 (문단마다 줄바꿈)", t: "textarea", cls: "tall" }, { k: "image", l: "사진 (단체사진 등, 없어도 됨)", t: "image" },
    ] },
    { id: "vision", label: "비전 (Vision)", path: "introduction.vision", kind: "object", fields: [
      { k: "title", l: "제목", half: true }, { k: "slogan", l: "슬로건 (큰 글씨)", half: true }, { k: "text", l: "설명", t: "textarea" },
    ] },
    { id: "values", label: "핵심 가치 카드", path: "introduction.vision.values", kind: "list", title: (i) => i.title, blank: { title: "", text: "" }, fields: [
      { k: "title", l: "제목" }, { k: "text", l: "설명", t: "textarea" },
    ] },
    { id: "history", label: "연혁 (History)", path: "introduction.history", kind: "list", title: (i) => i.text, sub: (i) => i.year, desc: "위에 있는 항목이 먼저 표시됩니다. 최신을 위에 두세요.",
      blank: { year: String(new Date().getFullYear()), text: "" }, fields: [
      { k: "year", l: "연도 (또는 연.월)", half: true }, { k: "text", l: "내용" },
    ] },
    { group: "멤버" },
    { id: "researchers", label: "구성원 (Researcher)", path: "members.researchers", kind: "list",
      desc: "교수·박사·석사·학부연구생을 모두 여기서 관리합니다. 홈페이지에서는 '구분'이 교수이면 Professor 줄에, 나머지는 모두 Researcher 줄에 한 줄 4명씩 표시됩니다. '구분'은 개인 페이지의 직함에만 쓰입니다. 순서는 ▲▼ 로 바꿉니다.",
      title: (i) => i.nameKo, sub: (i) => (ROLE_OPTS.find((r) => r[0] === i.role) || [])[1],
      blank: { nameKo: "", nameEn: "", role: "ms", title: "", photo: "", email: "", phone: "", office: "", since: "", topic: "", tags: [], profile: [], interests: [], activities: [], research: [], publications: [], patents: [] }, fields: [
      { k: "nameKo", l: "이름(국문)", half: true }, { k: "nameEn", l: "이름(영문)", half: true },
      { k: "role", l: "구분 (표시되는 줄)", t: "select", opts: ROLE_OPTS, half: true }, { k: "title", l: "직함 (비우면 구분명 표시)", half: true, hint: "예: 교수 / Professor" },
      { k: "email", l: "이메일", half: true }, { k: "phone", l: "전화", half: true },
      { k: "office", l: "연구실 위치", half: true }, { k: "since", l: "입학/합류 시기", half: true, hint: "예: Since Spring 2025" },
      { k: "topic", l: "연구 주제 (한 줄)" },
      { k: "tags", l: "연구 분야 태그 (사진 아래 색깔 상자, 쉼표로 구분)", t: "csv", hint: "짧게 4개까지 권장. 예: 혐기성소화, 바이오가스. 비우면 '연구 주제'가 대신 나옵니다. 색은 내용에 맞게 자동으로 정해집니다: 물·분리막 파랑, 폐자원·바이오에너지 주황, 탄소·ESG·미생물 초록, 촉매·전기화학 보라, 수소 빨강, AI 남색, 농업·퇴비와 그 밖에 회색." },
      { k: "photo", l: "사진", t: "image" },
      { k: "profile", l: "Profile (학력·경력)", t: "lines", hint: "한 줄에 하나. **2010 - Present** 처럼 **로 감싸면 굵게 표시" },
      { k: "interests", l: "Research Interests", t: "lines", hint: "한 줄에 하나" },
      { k: "activities", l: "Academic Activities (학회 활동, 수상, 편집위원 등)", t: "lines", hint: "한 줄에 하나. 예: 2024 - Present, 대한환경공학회 편집위원" },
      { k: "research", l: "Research Activities (연구 활동·프로젝트·학회 발표)", t: "lines", hint: "한 줄에 하나" },
      { k: "publications", l: "Publications (논문)", t: "lines", cls: "tall", hint: "한 줄에 하나. 뒤에 주소(https://doi.org/…)를 적으면 'Link' 단추가 생깁니다. 주소를 안 적어도 Publication 에 등록된 논문과 제목이 같으면 그 논문의 링크로 자동 연결됩니다. [글자](주소) 로 쓰면 글자에 링크가 걸립니다." },
      { k: "patents", l: "Patents (특허)", t: "lines", hint: "한 줄에 하나. 뒤에 주소(특허정보 사이트 등)를 적으면 'Link' 단추가 생깁니다." },
    ] },
    { id: "alumni", label: "졸업생 (Alumni)", path: "members.alumni", kind: "list", title: (i) => i.nameEn || i.nameKo, sub: (i) => [i.studentId, i.degree].filter(Boolean).join(" · "),
      desc: "홈페이지에는 학번 · 이름(영문) · 학위 · 현재 소속 순으로, 학번 오름차순으로 표시됩니다. 학번이 없는 사람은 맨 뒤에 갑니다.",
      blank: { studentId: "", nameKo: "", nameEn: "", degree: "", current: "" }, fields: [
      { k: "studentId", l: "학번 (Student ID)", half: true, hint: "예: 2019" }, { k: "degree", l: "학위 (Degree)", half: true, hint: "예: M.S. 2025 / Ph.D. 2024" },
      { k: "nameEn", l: "이름(영문, 홈페이지에 표시)", half: true }, { k: "nameKo", l: "이름(국문, 관리용)", half: true },
      { k: "current", l: "현재 소속 (Current, 영문)", hint: "예: Senior Researcher, OO Institute" },
    ] },
    { group: "연구" },
    { id: "research", label: "연구 소개글", path: "research", kind: "object", fields: [{ k: "overview", l: "Research 페이지 상단 소개", t: "textarea", cls: "tall" }] },
    { id: "areas", label: "연구 분야 (메인 박스 4개 + Research 페이지)", path: "research.areas", kind: "list", title: (i) => i.titleKo || i.titleEn, sub: (i) => i.summary,
      desc: "메인 첫 화면 'Research Areas'의 박스 4개(위에서 4개)와 Research 페이지의 카드·상세 페이지가 이 목록을 함께 씁니다. 카드나 박스를 누르면 상세 페이지(research.html?area=ID)가 열립니다.",
      blank: { id: "", titleKo: "", titleEn: "", image: "", summary: "", description: [], topics: [], content: "", images: [], keywords: [] }, fields: [
      { k: "id", l: "고유 ID (영문, 띄어쓰기 없이)", hint: "링크 주소에 쓰임. 예: climate" },
      { k: "titleKo", l: "분야 이름 (국문)", half: true }, { k: "titleEn", l: "영문 이름 (검색용, 화면에는 안 보임)", half: true },
      { k: "image", l: "대표 그림 (가로로 긴 그림 권장, 메인 박스·카드·상세 상단에 쓰임)", t: "image" },
      { k: "summary", l: "한 줄 소개 (메인 박스·카드에 표시)", t: "textarea" },
      { k: "description", l: "연구 개요 (상세 페이지, 문단마다 줄바꿈)", t: "lines", cls: "tall" },
      { k: "topics", l: "세부 연구 주제 (한 줄에 하나)", t: "lines", hint: "'주제 | 설명' 처럼 | 로 나누면 주제가 굵게, 설명이 아래에 표시됩니다. 예: 가스 발효 | CO₂와 H₂를 미생물로 에탄올로 전환. 뒤에 ' | assets/videos/파일.mp4' 를 더 붙이면 그 주제는 넓은 카드가 되고 재생 버튼을 누르면 영상이 재생됩니다(사진 경로도 됨). 영상 파일은 GitHub 저장소의 assets/videos 폴더에 올려 주세요." },
      { k: "content", l: "상세 내용 (자유롭게, 문단마다 줄바꿈)", t: "textarea", cls: "tall", hint: "글 중간에 [사진 1], [사진 2] 라고 적으면 그 자리에 아래 사진이 들어갑니다. 안 적은 사진은 글 아래에 모아서 보여줍니다." },
      { k: "images", l: "사진·그림 (여러 장)", t: "images" },
      { k: "keywords", l: "키워드 (쉼표로 구분)", t: "csv" },
    ] },
    { group: "성과" },
    { id: "publications", label: "논문·특허·저서", path: "publications", kind: "list", title: (i) => i.title, sub: (i) => i.year,
      desc: "연도가 최신인 논문 4개(같은 연도면 나중에 등록한 것부터)가 메인 화면에 카드로 자동 표시됩니다. 카드를 누르면 '원문 링크'로 이동합니다. 그림은 맨 아래 '메인 카드 그림'에 파일을 올리면 되고, 논문 목록 페이지에도 함께 보입니다.",
      blank: { type: "dom_journal", year: new Date().getFullYear(), title: "", authors: "", venue: "", journal: "", image: "", link: "" }, fields: [
      { k: "type", l: "분류 (종류 + 국내/해외)", t: "select", opts: PUB_OPTS, half: true }, { k: "year", l: "연도", t: "number", half: true },
      { k: "title", l: "제목" }, { k: "authors", l: "저자" }, { k: "venue", l: "학술지/학회, 권, 쪽" },
      { k: "journal", l: "학술지 짧은 이름 (메인 카드 위쪽에 '학술지 (연도)' 로 표시, 비우면 위 항목의 쉼표 앞부분)" },
      { k: "link", l: "원문 링크 (DOI 등) 또는 PDF 경로", hint: "예: https://doi.org/10.1016/... 또는 assets/papers/2026-paper.pdf — 메인 카드와 PDF 버튼이 이 주소로 연결됩니다" },
      { k: "image", l: "메인 카드 그림 (graphical abstract)", t: "image" },
    ] },
    { id: "projects", label: "프로젝트", path: "projects", kind: "list", title: (i) => i.title, sub: (i) => (STATUS_OPTS.find((r) => r[0] === i.status) || [])[1],
      blank: { status: "current", title: "", members: "", funder: "", period: "" }, fields: [
      { k: "status", l: "상태", t: "select", opts: STATUS_OPTS, half: true }, { k: "period", l: "기간", half: true, hint: "예: 2025.03 ~ 2028.02" },
      { k: "title", l: "과제명" }, { k: "members", l: "참여자" }, { k: "funder", l: "지원 기관" },
    ] },
    { group: "게시판" },
    { id: "notices", label: "공지사항 (Notice)", path: "notices", kind: "list", sortBy: "date", title: (i) => i.title, sub: (i) => i.date,
      desc: "Board > Notice 에 보입니다. 메인 화면 아래 목록에는 공지가 있으면 공지가, 없으면 News 가 보입니다.",
      blank: { date: new Date().toISOString().slice(0, 10), title: "", content: "", link: "" }, fields: [
      { k: "date", l: "날짜", t: "date", half: true }, { k: "link", l: "외부 링크 (있으면 본문 대신 이동)", half: true },
      { k: "title", l: "제목" }, { k: "content", l: "본문", t: "textarea", cls: "tall" },
    ] },
    { id: "news", label: "News", path: "news", kind: "list", sortBy: "date", title: (i) => i.title, sub: (i) => i.date,
      desc: "Board > News 에 보입니다 (수상, 학회 소식 등). 날짜가 최근인 글이 위로 자동 정렬됩니다.",
      blank: { date: new Date().toISOString().slice(0, 10), title: "", content: "", link: "" }, fields: [
      { k: "date", l: "날짜", t: "date", half: true }, { k: "link", l: "외부 링크 (있으면 본문 대신 이동)", half: true },
      { k: "title", l: "제목" }, { k: "content", l: "본문", t: "textarea", cls: "tall" },
    ] },
    { id: "activities", label: "Activity (블로그 글)", path: "activities", kind: "list", sortBy: "date", title: (i) => i.title, sub: (i) => i.date,
      desc: "블로그처럼 글과 사진을 올리는 곳입니다. ＋ 추가 → 제목·날짜·본문을 쓰고 사진을 여러 장 올린 뒤 'GitHub에 올리기'를 누르면 게시됩니다. 고칠 때는 목록에서 글을 골라 수정하고 다시 올리면 됩니다. 홈페이지에는 날짜가 최신인 글이 먼저 보입니다.",
      blank: { date: new Date().toISOString().slice(0, 10), title: "", content: "", images: [] }, fields: [
      { k: "title", l: "제목" }, { k: "date", l: "날짜", t: "date", half: true },
      { k: "content", l: "본문", t: "textarea", cls: "tall", hint: "Enter 로 문단을 나눕니다. 사진을 글 중간에 넣으려면 그 자리에 [사진 1], [사진 2] 처럼 적으세요(번호는 아래 사진 순서). 적지 않은 사진은 글 아래에 모아서 보입니다." },
      { k: "images", l: "사진 (여러 장)", t: "images" },
    ] },
    { group: "정보" },
    { id: "information", label: "연락처·오시는 길", path: "information", kind: "object", fields: [
      { k: "addressKo", l: "주소(국문)" }, { k: "addressEn", l: "주소(영문)" },
      { k: "phone", l: "전화", half: true }, { k: "fax", l: "팩스", half: true },
      { k: "email", l: "이메일" },
      { k: "mapEmbedUrl", l: "구글지도 퍼가기", hint: "구글지도 → 공유 → 지도 퍼가기 → 'HTML 복사' 한 내용을 그대로 붙여넣으세요 (<iframe …> 전체를 넣어도 주소만 자동으로 남깁니다)" },
      { k: "directions", l: "찾아오시는 길 (한 줄에 하나)", t: "lines" },
      { k: "recruit", l: "Join Us 안내문", t: "textarea" },
    ] },
    { id: "familySites", label: "푸터 바로가기", path: "familySites", kind: "list", title: (i) => i.label, blank: { label: "", href: "" }, fields: [
      { k: "label", l: "이름", half: true }, { k: "href", l: "주소", half: true },
    ] },
  ];

  /* ---------- 상태 ---------- */
  let data = null, dirty = false, current = null, selIndex = 0;
  const getPath = (o, p) => p.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o);
  const ensurePath = (o, p, init) => { const ks = p.split("."); let a = o; ks.forEach((k, i) => { if (a[k] == null) a[k] = (i === ks.length - 1) ? init : {}; a = a[k]; }); return getPath(o, p); };

  /* 작업 중 초안: 고친 내용 + "편집을 시작한 시점의 내용(기준본)"을 함께 저장.
     올릴 때 그 사이 다른 사람이 올린 내용이 있으면, 기준본과 비교해서 내가 고친 곳만 최신 내용 위에 얹습니다. */
  let baseData = null, draftBaseSaved = false;
  function clearDraft() {
    ["", "_base", "_basedata", "_sha", "_time"].forEach((s) => localStorage.removeItem(DRAFT_KEY + s));
    draftBaseSaved = false;
  }
  const timeLabel = (iso) => { try { return new Date(iso).toLocaleString("ko-KR", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; } };
  // 이 브라우저에 임시저장 (고칠 때마다 자동으로, '임시저장' 단추나 Ctrl+S 로도). 성공하면 true
  function saveDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data)); localStorage.setItem(DRAFT_KEY + "_base", baseUpdatedAt);
      if (!draftBaseSaved) {
        if (baseData) localStorage.setItem(DRAFT_KEY + "_basedata", JSON.stringify(baseData)); else localStorage.removeItem(DRAFT_KEY + "_basedata");
        if (loadedSha) localStorage.setItem(DRAFT_KEY + "_sha", loadedSha); else localStorage.removeItem(DRAFT_KEY + "_sha");
        draftBaseSaved = true;
      }
      localStorage.setItem(DRAFT_KEY + "_time", new Date().toISOString());
      return true;
    } catch (e) { return false; }   // 용량 초과 (사진을 파일로 많이 넣은 경우)
  }
  function setDirty(v) {
    dirty = v;
    const s = $("#status");
    const ok = v ? saveDraft() : true;
    s.textContent = !v ? "저장된 상태"
      : ok ? `● 수정됨 — 임시저장됨 ${timeLabel(new Date())} · 아직 GitHub에 올리지 않았습니다`
      : "● 수정됨 — ⚠ 임시저장 실패(사진 용량 초과). GitHub에 올리기 전까지 창을 닫지 마세요";
    s.classList.toggle("dirty", v);
  }
  function tempSave() {
    if (!data) return;
    if (!dirty) { toast("고친 내용이 없습니다. (지금 화면이 GitHub에 올라가 있는 내용과 같습니다)"); return; }
    if (!saveDraft()) {
      alert("임시저장하지 못했습니다. 브라우저 저장 공간이 부족합니다.\n사진을 '파일 선택'으로 많이 넣으면 생깁니다. 지금 'GitHub에 올리기'를 누르면 사진이 파일로 올라가면서 해결됩니다.");
      return;
    }
    toast(`✔ 임시저장했습니다 (${timeLabel(new Date())}). 이 컴퓨터의 이 브라우저에서 관리자 페이지를 다시 열면 이어서 편집할 수 있습니다. 다른 사람에게 보이려면 'GitHub에 올리기'를 누르세요.`);
  }
  window.addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

  async function boot() {
    // 시작 데이터: 작업중 초안 > GitHub 의 최신 내용(여러 사람이 수정할 때 서로 덮어쓰지 않도록) > 브라우저 미리보기본 > 파일
    let base = clone(window.SITE_DATA || {});
    try { const o = localStorage.getItem(OVERRIDE_KEY); if (o) base = JSON.parse(o); } catch (e) { }
    if (ghReady()) {
      toast("GitHub에서 최신 내용 불러오는 중…");
      try { const latest = await fetchLatest(); if (latest) base = latest; }
      catch (e) { toast("GitHub에서 최신 내용을 못 가져와 이 브라우저의 내용으로 시작합니다: " + e.message, true); }
    }
    // 기준본 = 지금 불러온 최신 내용. 초안을 이어서 쓰면 기준본은 초안을 만들 때 저장해 둔 것
    // (예전 초안에는 기준본이 없음 → 올릴 때 GitHub 기록에서 찾음)
    let resumed = false;
    try {
      const d = localStorage.getItem(DRAFT_KEY);
      const savedAt = localStorage.getItem(DRAFT_KEY + "_time");
      const when = savedAt ? `${timeLabel(savedAt)}에 임시저장한` : "임시저장된";
      if (d && d !== JSON.stringify(base) && confirm(`${when} 내용이 있습니다(아직 GitHub에 올리지 않음). 이어서 편집할까요?\n\n· 확인: 임시저장한 내용으로 이어서 편집 (그 사이 다른 사람이 올린 내용은, 서로 다른 곳을 고쳤다면 올릴 때 자동으로 합칩니다)\n· 취소: 임시저장본을 버리고 GitHub의 최신 내용으로 시작`)) {
        const bd = localStorage.getItem(DRAFT_KEY + "_basedata");
        baseData = bd ? JSON.parse(bd) : null;
        baseUpdatedAt = localStorage.getItem(DRAFT_KEY + "_base") || "";
        loadedSha = localStorage.getItem(DRAFT_KEY + "_sha") || null;
        base = JSON.parse(d); resumed = true;
      } else clearDraft();
    } catch (e) { }
    if (!resumed) { baseData = normalize(clone(base)); baseUpdatedAt = base.updatedAt || ""; }
    data = normalize(base);
    renderSide();
    select(SECTIONS.find((s) => s.id));
    draftBaseSaved = resumed;   // 이어서 쓰는 초안은 기준본 정보를 이미 갖고 있음
    setDirty(resumed);

    $("#btn-apply").addEventListener("click", () => {
      // 미리보기는 아직 올린 게 아니므로 임시저장본도 그대로 둠 (다시 열었을 때 이어서 편집할 수 있게)
      try { data.updatedAt = new Date().toISOString(); localStorage.setItem(OVERRIDE_KEY, JSON.stringify(data)); if (dirty) saveDraft(); toast("이 브라우저에 적용했습니다. '사이트 보기'로 확인하세요. 다른 사람에게 보이려면 'GitHub에 올리기'를 누르세요."); }
      catch (e) { alert("저장 용량을 초과했습니다. 사진을 줄이거나 파일 경로 방식으로 바꿔 주세요."); }
    });
    $("#btn-save").addEventListener("click", tempSave);
    document.addEventListener("keydown", (e) => {   // Ctrl+S (맥은 ⌘+S) = 임시저장
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === "s" || e.key === "S")) { e.preventDefault(); tempSave(); }
    });
    $("#btn-download").addEventListener("click", download);
    $("#btn-publish").addEventListener("click", publish);
    initTokenBox();
    $("#btn-reset").addEventListener("click", async () => {
      if (!confirm("지금까지 고친 내용을 버리고 " + (ghReady() ? "GitHub에 올라가 있는 최신 내용" : "파일(data/content.js) 내용") + "으로 되돌릴까요?")) return;
      localStorage.removeItem(OVERRIDE_KEY); clearDraft();
      let base = clone(window.SITE_DATA);
      if (ghReady()) { try { const latest = await fetchLatest(); if (latest) base = latest; } catch (e) { toast(e.message, true); } }
      baseUpdatedAt = base.updatedAt || "";
      baseData = normalize(clone(base));
      data = normalize(base);
      select(current); setDirty(false);
    });
    $("#btn-logout").addEventListener("click", () => { if (dirty && !confirm("저장하지 않은 내용이 있습니다. 로그아웃할까요?")) return; sessionStorage.removeItem(SESSION_KEY); location.reload(); });
  }

  // 예전 형식(professor / professors / students) → researchers 로 통합
  function normalize(d) {
    d.members = d.members || {};
    if (!d.members.researchers) {
      const profs = d.members.professors || (d.members.professor ? [d.members.professor] : []);
      d.members.researchers = [...profs.map((p) => ({ role: "professor", ...p })), ...(d.members.students || [])];
    }
    delete d.members.professor; delete d.members.professors; delete d.members.students;
    d.members.alumni = d.members.alumni || [];
    d.introduction = d.introduction || { greeting: {}, vision: { values: [] }, history: [] };
    // 예전 앨범 → Activity 글, 예전 논문 분류 → 국내/해외 조합
    if (!d.activities) d.activities = (d.album || []).map((a) => ({ date: a.date || "", title: a.caption || "", content: "", images: a.image ? [a.image] : [] }));
    d.notices = d.notices || []; d.news = d.news || [];
    delete d.album;
    (d.publications || []).forEach((p) => { if (LEGACY_PUB[p.type]) p.type = LEGACY_PUB[p.type]; });
    d.home = d.home || {};
    delete d.home.aboutTitle; delete d.home.aboutText; delete d.home.quickLinks;
    // 예전 스크롤 장면 → 글자 확대 구간 (박스 4개는 연구 분야 목록에서 가져옴)
    if (!d.home.revealText) d.home.revealText = "Welcome to C&C";
    if (d.home.heroSmall == null) d.home.heroSmall = "Welcome to";
    if (d.home.heroTitle == null) d.home.heroTitle = "C&C Laboratory";
    delete d.home.slides; delete d.home.slideInterval; delete d.home.themes;
    d.research = d.research || { overview: "", areas: [] };
    (d.research.areas || []).forEach((a) => { a.topics = a.topics || []; a.images = a.images || []; if (a.content == null) a.content = ""; });
    if (!d.home.stats) d.home.stats = [{ label: "Completed Projects", value: "", icon: "project" }, { label: "Publications", value: "", icon: "pub" }, { label: "Research Members", value: "", icon: "member" }, { label: "Winning Awards", value: "0", icon: "award" }];
    return d;
  }

  // 저장용 파일 내용 만들기 (구성원은 교수 → 박사 → 석사 → 학부 순으로 정렬)
  function serialize(how) {
    data.members.researchers.sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
    data.updatedAt = new Date().toISOString();   // 사이트가 오래된 미리보기본을 알아보는 데 씀
    const header = `/* C&C LAB 홈페이지 콘텐츠 파일 (관리자 페이지에서 ${new Date().toLocaleString("ko-KR")} ${how})\n   직접 고치는 방법은 README.md 참고. */\n`;
    return header + "window.SITE_DATA = " + JSON.stringify(data, null, 2) + ";\n";
  }

  function download() {
    const blob = new Blob([serialize("내려받음")], { type: "text/javascript;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "content.js"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    try { localStorage.setItem(OVERRIDE_KEY, JSON.stringify(data)); clearDraft(); } catch (e) { }
    setDirty(false);
    toast("content.js 를 내려받았습니다. 홈페이지 폴더의 data/content.js 를 이 파일로 교체하세요.");
  }

  function toast(msg, isErr) { const s = $("#status"); s.textContent = msg; s.classList.toggle("dirty", !!isErr); }

  /* ====================================================================
     GitHub 에 바로 저장 (GitHub Contents API)
     - 사진을 파일로 올린 경우(data URL) 먼저 assets/uploads/ 에 파일로 올리고 경로로 바꿉니다.
     - 그 다음 data/content.js 를 새 내용으로 덮어씁니다.
     ==================================================================== */
  const GH = cfg.github || {};
  const ghReady = () => !!(GH.owner && GH.repo);
  const getToken = () => localStorage.getItem(TOKEN_KEY) || "";
  const utf8b64 = (s) => btoa(unescape(encodeURIComponent(s)));

  const ownerNote = () => `이 저장소의 주인은 GitHub 계정 "${GH.owner}" 입니다. 다른 사람이 수정하려면 저장소의 Collaborators 로 초대받은 뒤 classic 토큰(Tokens (classic), repo 권한)을 만들어야 합니다. 다른 계정에서 만든 fine-grained 토큰은 이 저장소를 고를 수 없어 쓰기가 안 됩니다.`;
  // 토큰 종류: github_pat_… = fine-grained, ghp_… = classic
  const tokenKind = (t) => t.startsWith("github_pat_") ? "fine" : t.startsWith("ghp_") ? "classic" : "unknown";

  /* 토큰이 왜 안 되는지 실제로 확인. 읽기만이 아니라 쓰기(댕글링 blob 생성: 저장소에 아무 흔적도 남지 않음)까지 시험해서
     "Contents 권한이 Read-only" 같은 경우도 잡아냅니다. 문제가 없으면 { ok: true, login } 을 돌려줍니다. */
  async function diagnoseToken(t) {
    const H = { Authorization: "Bearer " + t, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
    const repo = `${GH.owner}/${GH.repo}`, kind = tokenKind(t);
    const me = await fetch("https://api.github.com/user", { headers: H });
    if (me.status === 401) return { ok: false, msg: "토큰이 올바르지 않거나 만료되었습니다. GitHub → Settings → Developer settings 에서 토큰이 아직 유효한지(Expiration) 확인하고, 새로 만들었다면 생성 직후 화면에 한 번만 보이는 값을 빠짐없이 복사해서 넣으세요." };
    const login = me.ok ? (await me.json()).login : "?";
    const info = await fetch(`https://api.github.com/repos/${repo}`, { headers: H });
    if (info.status === 404) return { ok: false, msg: `토큰 계정 "${login}" 으로는 저장소 ${repo} 가 보이지 않습니다. fine-grained 토큰이라면 Repository access 에서 "${GH.repo}" 를 고르세요.` };
    const perm = info.ok ? (await info.json()).permissions : null;
    if (perm && !perm.push) return { ok: false, msg: `토큰 계정 "${login}" 은(는) 이 저장소의 Collaborator 가 아닙니다(쓰기 권한 없음). ${ownerNote()}` };
    // 실제 쓰기 시험: 어디에도 연결되지 않는 blob 하나를 만들어 봄 (파일·커밋이 생기지 않음)
    const w = await fetch(`https://api.github.com/repos/${repo}/git/blobs`, { method: "POST", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ content: "cnc-lab admin write test", encoding: "utf-8" }) });
    if (w.status === 201) return { ok: true, login };
    if (w.status === 403 || w.status === 404) {
      if (kind === "fine" && login !== GH.owner) return { ok: false, msg: `토큰 계정 "${login}" 은(는) Collaborator 지만, 다른 사람 저장소에는 fine-grained 토큰(github_pat_…)으로 쓸 수 없습니다. GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic) 에서 "repo" 권한을 켠 classic 토큰(ghp_…)을 새로 만들어 넣으세요.` };
      if (kind === "fine") return { ok: false, msg: `토큰 계정 "${login}" 은(는) 맞지만 토큰에 쓰기 권한이 없습니다. GitHub → Settings → Developer settings → Fine-grained tokens 에서 이 토큰을 열어 Repository access 에 "${GH.repo}" 가 있는지, Permissions → Repository permissions → Contents 가 "Read and write" 인지 확인하고 Update 하세요 (Read-only 가 가장 흔한 원인입니다).` };
      if (kind === "classic") return { ok: false, msg: `토큰 계정 "${login}" 은(는) 맞지만 classic 토큰에 "repo" 권한(scope)이 없습니다. 토큰을 열어 repo 체크박스를 켜고 Update token 하거나 새로 만드세요.` };
      return { ok: false, msg: `토큰 계정 "${login}" 으로 쓰기가 거부되었습니다(HTTP ${w.status}). 토큰이 GitHub Personal access token(github_pat_… 또는 ghp_…)이 맞는지 확인하세요.` };
    }
    const j = await w.json().catch(() => ({}));
    return { ok: false, msg: `쓰기 시험 실패 (HTTP ${w.status}): ${j.message || ""}` };
  }

  async function gh(method, path, body, noAuth) {
    const headers = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json" };
    if (!noAuth) headers.Authorization = "Bearer " + getToken();
    const base = path.startsWith("user") ? `https://api.github.com/${path}` : `https://api.github.com/repos/${GH.owner}/${GH.repo}${path ? "/" + path : ""}`;
    const res = await fetch(base, { method, headers, body: body ? JSON.stringify(body) : undefined });
    if (res.status === 404 && method === "GET") return null;
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      let why = res.status === 401 ? "토큰이 올바르지 않거나 만료되었습니다. '토큰 설정'에서 다시 입력하세요."
        : res.status === 409 ? "다른 곳에서 동시에 수정되었습니다. 잠시 후 다시 시도하세요."
        : (json.message || res.statusText);
      if (res.status === 403 || (res.status === 404 && method !== "GET")) {
        // 쓰기가 거부됨: 토큰을 진단해서 정확한 원인을 알려줌
        try { const d = await diagnoseToken(getToken()); why = d.ok ? `쓰기 권한은 있는데 거부되었습니다(${json.message || res.statusText}). 잠시 후 다시 시도하세요.` : d.msg; }
        catch (e) { why = `쓰기 권한이 없습니다. '토큰 설정'에서 '저장하고 연결 확인'을 눌러 원인을 확인하세요.`; }
      }
      throw new Error(`GitHub 오류 (${res.status}): ${why}`);
    }
    return json;
  }

  // 토큰 없이 공개 저장소에서 파일 정보(sha)와 내용을 읽음
  let loadedSha = null;   // 편집 시작 시점의 content.js 버전 (다른 사람이 그 사이 고쳤는지 확인용)
  let baseUpdatedAt = ""; // 편집 시작 시점 내용의 updatedAt (올리기 전에 GitHub 의 것과 비교)
  async function fetchLatestMeta(ref) {
    const file = GH.dataFile || "data/content.js";
    const meta = await gh("GET", `contents/${file}?ref=${encodeURIComponent(ref || GH.branch || "main")}&t=${Date.now()}`, null, !getToken());
    if (!meta) return null;
    let text;
    if (meta.content) text = decodeURIComponent(escape(atob(meta.content.replace(/\n/g, ""))));
    else text = await (await fetch(meta.download_url + (meta.download_url.includes("?") ? "&" : "?") + "t=" + Date.now())).text();
    const i = text.indexOf("window.SITE_DATA"); const s = text.indexOf("{", i), e = text.lastIndexOf("}");
    if (i < 0 || s < 0 || e < 0) throw new Error("content.js 형식을 읽을 수 없습니다.");
    return { sha: meta.sha, data: JSON.parse(text.slice(s, e + 1)) };
  }
  async function fetchLatest() {
    const r = await fetchLatestMeta();
    if (!r) return null;
    loadedSha = r.sha;
    return r.data;
  }

  /* 기준본이 없는 예전 초안용: content.js 의 최근 기록에서 updatedAt 이 같은 가장 오래된 버전을 찾음
     (관리자에서 올릴 때만 updatedAt 이 바뀌므로, 그 값을 처음 만든 버전이 편집을 시작한 시점의 내용) */
  async function findBaseFromHistory(at) {
    if (!at) return null;
    const file = GH.dataFile || "data/content.js";
    const list = await gh("GET", `commits?path=${encodeURIComponent(file)}&sha=${encodeURIComponent(GH.branch || "main")}&per_page=15`, null, !getToken());
    let found = null;
    for (const c of list || []) {
      const v = await fetchLatestMeta(c.sha);
      if (v && (v.data.updatedAt || "") === at) found = v.data;
      else if (found) break;
    }
    return found;
  }

  /* 3방향 합치기: 기준본(b)에서 내가 고친 곳(l)만 최신본(r) 위에 얹음. 둘 다 같은 곳을 다르게 고쳤으면 conflicts 에 위치를 넣음 */
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  const cl = (x) => (x === undefined ? undefined : clone(x));
  const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
  function merge3(b, l, r, path, conflicts) {
    if (same(l, b)) return cl(r);                   // 나는 안 고친 곳 → 최신 내용
    if (same(r, b) || same(l, r)) return cl(l);     // 다른 사람은 안 고친 곳 → 내 내용
    if (isObj(b) && isObj(l) && isObj(r)) {
      const o = {};
      new Set([...Object.keys(r), ...Object.keys(l)]).forEach((k) => {
        const v = merge3(b[k], l[k], r[k], path.concat(k), conflicts);
        if (v !== undefined) o[k] = v;
      });
      return o;
    }
    if (Array.isArray(b) && Array.isArray(l) && Array.isArray(r)) return mergeList(b, l, r, path, conflicts);
    conflicts.push(path); return cl(l);
  }
  // 목록: 길이가 같으면 칸마다 합치고, 다르면(추가·삭제) 항목 단위로 — 내가 지운 항목은 빼고 내가 새로 넣은(고친) 항목은 같은 자리 근처에 넣음
  function mergeList(b, l, r, path, conflicts) {
    if (b.length === l.length && b.length === r.length) return b.map((_, i) => merge3(b[i], l[i], r[i], path.concat(i), conflicts));
    const key = (x) => JSON.stringify(x);
    const bs = new Set(b.map(key)), ls = new Set(l.map(key)), rs = new Set(r.map(key));
    const lRemoved = new Set(b.filter((x) => !ls.has(key(x))).map(key));
    const rRemoved = new Set(b.filter((x) => !rs.has(key(x))).map(key));
    const lAdded = l.filter((x) => !bs.has(key(x))), rAdded = r.filter((x) => !bs.has(key(x)));
    // 같은 항목을 두 사람이 각각 고친 경우(둘 다 지우고 둘 다 새로 넣음)는 자동으로 못 합침
    if ([...lRemoved].some((k) => rRemoved.has(k)) && lAdded.length && rAdded.length) {
      const i = b.findIndex((x) => lRemoved.has(key(x)) && rRemoved.has(key(x)));
      conflicts.push(path.concat(i)); return cl(l);
    }
    const res = r.filter((x) => !lRemoved.has(key(x)));
    l.forEach((x, i) => {
      if (bs.has(key(x)) || rs.has(key(x))) return;
      let pos = 0;
      for (let j = i - 1; j >= 0; j--) { const k = key(l[j]); const at = res.findIndex((y) => key(y) === k); if (at >= 0) { pos = at + 1; break; } }
      res.splice(pos, 0, clone(x));
    });
    return res;
  }
  // 충돌 위치를 사람이 읽을 수 있게: "연구 분야 → 탄소중립 및 온실가스 자원화"
  function placeLabel(p) {
    let best = null;
    SECTIONS.forEach((s) => {
      if (!s.path) return;
      const sp = s.path.split(".");
      if (sp.every((k, i) => String(p[i]) === k) && (!best || sp.length > best.sp.length)) best = { s, sp };
    });
    if (!best) return p.join(" > ");
    const i = p[best.sp.length];
    if (best.s.kind === "list" && typeof i === "number") {
      const list = getPath(data, best.s.path) || [];
      const t = list[i] && best.s.title ? best.s.title(list[i]) : "";
      return `${best.s.label} → ${t || (i + 1) + "번째 항목"}`;
    }
    return best.s.label;
  }

  async function putFile(path, base64, message) {
    const cur = await gh("GET", `contents/${path}?ref=${encodeURIComponent(GH.branch || "main")}`);
    return gh("PUT", `contents/${path}`, { message, content: base64, branch: GH.branch || "main", sha: cur && cur.sha ? cur.sha : undefined });
  }

  // 데이터 안의 data URL 사진을 찾아 파일로 올리고 경로로 바꿈
  async function uploadInlineImages(progress) {
    const jobs = [];
    (function walk(o) {
      if (!o || typeof o !== "object") return;
      Object.keys(o).forEach((k) => {
        const v = o[k];
        if (typeof v === "string" && v.startsWith("data:image/")) jobs.push({ o, k });
        else if (typeof v === "object") walk(v);
      });
    })(data);
    for (let i = 0; i < jobs.length; i++) {
      const { o, k } = jobs[i];
      const m = o[k].match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/);
      if (!m) continue;
      const ext = m[1] === "jpeg" ? "jpg" : m[1];
      const name = `${Date.now().toString(36)}-${i}.${ext}`;
      const path = `${GH.uploadDir || "assets/uploads"}/${name}`;
      progress(`사진 올리는 중 (${i + 1}/${jobs.length})…`);
      await putFile(path, m[2], `사진 추가: ${name}`);
      o[k] = path;
    }
    return jobs.length;
  }

  async function publish() {
    if (!ghReady()) { alert("data/admin-config.js 의 github 설정(owner, repo)이 비어 있습니다."); return; }
    if (!getToken()) { openTokenBox("먼저 GitHub 접근 토큰을 설정해야 합니다."); return; }
    const btn = $("#btn-publish"); btn.disabled = true;
    try {
      const file = GH.dataFile || "data/content.js";
      // 편집하는 동안 다른 사람이 먼저 올렸으면: 내가 고친 곳만 최신 내용 위에 얹어서 올림 (그 사람의 수정은 그대로 유지)
      toast("GitHub의 최신 내용과 비교하는 중…");
      const cur = await fetchLatestMeta();
      const remoteAt = cur ? (cur.data.updatedAt || "") : "";
      if (cur && (!loadedSha || cur.sha !== loadedSha || remoteAt !== baseUpdatedAt)) {
        let base = baseData ? clone(baseData) : null;
        if (!base) {
          toast("편집을 시작한 시점의 내용을 GitHub 기록에서 찾는 중…");
          try { const h = await findBaseFromHistory(baseUpdatedAt); if (h) base = normalize(h); } catch (e) { }
        }
        if (!base) {
          alert("편집을 시작한 뒤에 다른 사람이 먼저 GitHub에 올렸는데, 편집을 시작한 시점의 내용을 찾지 못해 자동으로 합칠 수 없습니다.\n지금 올리면 그 사람이 고친 내용이 지워지므로 올리지 않았습니다.\n\n고친 내용을 메모해 두고 '되돌리기'로 최신 내용을 불러온 뒤 다시 고쳐서 올려 주세요.");
          toast("올리지 않았습니다. 다른 사람이 먼저 올린 내용이 있습니다 → '되돌리기' 후 다시 고쳐 주세요.", true);
          return;
        }
        const conflicts = [];
        const latest = normalize(clone(cur.data));
        const mine = clone(data);
        delete base.updatedAt; delete mine.updatedAt; delete latest.updatedAt;
        const merged = merge3(base, mine, latest, [], conflicts);
        if (conflicts.length) {
          const places = [...new Set(conflicts.map(placeLabel))];
          alert("다른 사람도 같은 곳을 고쳐서 자동으로 합칠 수 없습니다:\n\n- " + places.join("\n- ") + "\n\n올리지 않았습니다. 위 부분에서 고친 내용을 메모해 두고 '되돌리기'로 최신 내용을 불러온 뒤 다시 고쳐서 올려 주세요.");
          toast("올리지 않았습니다. 같은 곳을 다른 사람도 고쳤습니다: " + places.join(", "), true);
          return;
        }
        data = merged;
        loadedSha = cur.sha; baseUpdatedAt = remoteAt; baseData = latest;
        select(current);
        toast("다른 사람이 올린 내용과 합쳤습니다. 올리는 중…");
      }
      const n = await uploadInlineImages((m) => toast(m));
      if (n) { select(current); }  // 사진 경로가 바뀌었으니 화면 갱신
      toast("content.js 저장하는 중…");
      const r = await putFile(file, utf8b64(serialize("GitHub에 올림")), `홈페이지 내용 수정 (${new Date().toLocaleString("ko-KR")})`);
      if (r && r.content && r.content.sha) loadedSha = r.content.sha;
      baseUpdatedAt = data.updatedAt || "";   // 방금 올린 내용이 이제 기준
      baseData = clone(data);
      // GitHub에 올렸으면 이 브라우저의 미리보기본은 지움 (다른 사람의 수정이 가려지지 않도록)
      try { localStorage.removeItem(OVERRIDE_KEY); clearDraft(); } catch (e) { }
      setDirty(false);
      toast(`GitHub에 저장했습니다. 1~2분 뒤 ${GH.siteUrl || "홈페이지"} 에 반영됩니다 (안 보이면 Ctrl+F5 로 새로고침).`);
    } catch (e) {
      toast(e.message, true);
      if (/401/.test(e.message)) openTokenBox(e.message);
    } finally { btn.disabled = false; }
  }

  /* ---------- 토큰 설정 상자 ---------- */
  function openTokenBox(msg) {
    const box = $("#token-box"); box.hidden = false;
    const m = $("#token-msg"); m.textContent = msg || (getToken() ? "토큰이 저장되어 있습니다. 바꾸려면 새 토큰을 입력하세요." : ""); m.className = "token-msg" + (msg ? " err" : "");
    box.scrollIntoView({ behavior: "smooth" });
    $("#token-in").focus();
  }
  function initTokenBox() {
    const repo = `${GH.owner}/${GH.repo}`;
    $("#token-repo").textContent = repo; $("#token-repo2").textContent = GH.repo || ""; $("#token-owner").textContent = GH.owner || "";
    $("#btn-token").addEventListener("click", () => openTokenBox());
    $("#token-close").addEventListener("click", () => { $("#token-box").hidden = true; });
    $("#token-del").addEventListener("click", () => { localStorage.removeItem(TOKEN_KEY); $("#token-in").value = ""; const m = $("#token-msg"); m.textContent = "토큰을 지웠습니다."; m.className = "token-msg"; });
    $("#token-save").addEventListener("click", async () => {
      const t = $("#token-in").value.trim(), m = $("#token-msg");
      if (!t) { m.textContent = "토큰을 입력하세요."; m.className = "token-msg err"; return; }
      m.textContent = "연결 확인 중… (읽기와 쓰기 권한을 실제로 시험합니다)"; m.className = "token-msg";
      try {
        const d = await diagnoseToken(t);
        if (!d.ok) throw new Error(d.msg);
        localStorage.setItem(TOKEN_KEY, t);
        m.textContent = `연결되었습니다: ${repo} (계정 ${d.login}, ${tokenKind(t) === "fine" ? "fine-grained" : tokenKind(t) === "classic" ? "classic" : ""} 토큰). 쓰기 시험까지 통과했으므로 'GitHub에 올리기'를 쓸 수 있습니다.`; m.className = "token-msg ok";
        $("#token-in").value = "";
      } catch (e) { localStorage.removeItem(TOKEN_KEY); m.textContent = e.message; m.className = "token-msg err"; }
    });
  }

  /* ---------- 왼쪽 메뉴 ---------- */
  function renderSide() {
    $("#side").innerHTML = SECTIONS.map((s) => s.group ? `<div class="group">${esc(s.group)}</div>` : `<button data-id="${s.id}">${esc(s.label)}</button>`).join("");
    $("#side").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) select(SECTIONS.find((s) => s.id === b.dataset.id)); });
  }
  function select(sec) {
    current = sec; selIndex = 0;
    document.querySelectorAll("#side button").forEach((b) => b.classList.toggle("active", b.dataset.id === sec.id));
    renderPanel();
  }

  /* ---------- 오른쪽 패널 ---------- */
  function renderPanel() {
    const p = $("#panel"), sec = current;
    if (sec.kind === "object") {
      const obj = ensurePath(data, sec.path, {});
      p.innerHTML = `<h2>${esc(sec.label)}</h2><p class="desc">${esc(sec.desc || "")}</p><div class="form">${formHtml(sec.fields, obj)}</div>`;
      bindForm($(".form", p), sec.fields, obj);
    } else {
      const list = ensurePath(data, sec.path, []);
      p.innerHTML = `<h2>${esc(sec.label)}</h2><p class="desc">${esc(sec.desc || "항목을 누르면 오른쪽에서 수정할 수 있습니다. ▲▼ 로 순서를 바꿉니다.")}</p>
        <div class="list-layout"><div class="item-list" id="items"></div><div id="item-form"></div></div>`;
      renderList();
    }
  }

  /* 목록: ＋ 추가 → 맨 위에 생김. ⠿ 를 잡고 끌어서 순서 변경(▲▼ 도 됨).
     sortBy 가 있는 목록(공지, Activity)은 그 항목(날짜) 기준으로 항상 자동 정렬됨 */
  function sortList(sec, list, keep) {
    if (!sec.sortBy) return;
    const k = sec.sortBy;
    list.sort((a, b) => String(b[k] || "").localeCompare(String(a[k] || "")));
    if (keep) selIndex = Math.max(0, list.indexOf(keep));
  }
  function renderList() {
    const sec = current, list = getPath(data, sec.path);
    const el = $("#items");
    const rowTitle = (it) => esc(sec.title(it) || "(제목 없음)") + (sec.sub && sec.sub(it) ? `<small>${esc(sec.sub(it))}</small>` : "");
    const rows = () => list.length ? list.map((it, i) => `
      <div class="row ${i === selIndex ? "active" : ""}" data-i="${i}" ${sec.sortBy ? "" : 'draggable="true"'}>
        ${sec.sortBy ? "" : `<span class="grip" title="끌어서 순서 바꾸기">&#x2807;</span>`}
        <span class="t">${rowTitle(it)}</span>
        ${sec.sortBy ? "" : `<button title="위로" data-act="up">&#9650;</button><button title="아래로" data-act="down">&#9660;</button>`}<button class="del" title="삭제" data-act="del">&#10005;</button>
      </div>`).join("") : `<div class="empty">항목이 없습니다.</div>`;
    el.innerHTML = `<div class="add"><button class="btn small primary" data-act="add">＋ 추가</button>
        <span class="add-hint">${sec.sortBy ? "날짜가 최근인 것이 위로 자동 정렬됩니다" : "새 항목은 맨 위에 생깁니다. ⠿ 를 잡고 끌어서 순서를 바꿀 수 있습니다"}</span></div>
      <div class="rows">${rows()}</div>`;
    const rowsEl = $(".rows", el);
    const refreshRows = () => { rowsEl.innerHTML = rows(); };
    el.onclick = (e) => {
      const b = e.target.closest("button"), row = e.target.closest(".row");
      const i = row ? +row.dataset.i : -1;
      if (b && b.dataset.act === "add") { const it = clone(sec.blank); list.unshift(it); selIndex = 0; sortList(sec, list, it); setDirty(true); renderList(); return; }
      if (!row) return;
      if (b && b.dataset.act === "del") { if (confirm(`"${sec.title(list[i]) || "이 항목"}" 을(를) 삭제할까요?`)) { list.splice(i, 1); selIndex = Math.max(0, Math.min(selIndex, list.length - 1)); setDirty(true); renderList(); } return; }
      if (b && b.dataset.act === "up" && i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; selIndex = i - 1; setDirty(true); renderList(); return; }
      if (b && b.dataset.act === "down" && i < list.length - 1) { [list[i + 1], list[i]] = [list[i], list[i + 1]]; selIndex = i + 1; setDirty(true); renderList(); return; }
      selIndex = i; renderList();
    };
    // 끌어서 순서 바꾸기
    let dragI = null;
    el.ondragstart = (e) => { const row = e.target.closest(".row"); if (!row) return; dragI = +row.dataset.i; e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", String(dragI)); } catch (err) { } row.classList.add("dragging"); };
    el.ondragover = (e) => { const row = e.target.closest(".row"); if (!row || dragI == null) return; e.preventDefault(); e.dataTransfer.dropEffect = "move"; el.querySelectorAll(".row.over").forEach((r) => r.classList.remove("over")); if (+row.dataset.i !== dragI) row.classList.add("over"); };
    el.ondrop = (e) => { const row = e.target.closest(".row"); if (!row || dragI == null) return; e.preventDefault(); const to = +row.dataset.i; if (to !== dragI) { const [m] = list.splice(dragI, 1); list.splice(to, 0, m); selIndex = to; setDirty(true); } dragI = null; renderList(); };
    el.ondragend = () => { dragI = null; el.querySelectorAll(".row").forEach((r) => r.classList.remove("over", "dragging")); };
    const f = $("#item-form");
    if (!list.length) { f.innerHTML = `<div class="form-empty">＋ 추가 버튼으로 항목을 만드세요.</div>`; return; }
    const it = list[selIndex];
    f.innerHTML = `<div class="form">${formHtml(sec.fields, it)}</div>`;
    bindForm($(".form", f), sec.fields, it, (k) => {
      if (sec.sortBy && k === sec.sortBy) { sortList(sec, list, it); refreshRows(); return; }
      const row = rowsEl.querySelector(`.row[data-i="${selIndex}"] .t`);
      if (row) row.innerHTML = rowTitle(it);
    });
  }

  /* ---------- 폼 ---------- */
  function formHtml(fields, obj) {
    let html = "", half = [];
    const flush = () => { if (half.length) { html += `<div class="row2">${half.join("")}</div>`; half = []; } };
    fields.forEach((f) => {
      const v = obj[f.k];
      let input;
      const label = `<label>${esc(f.l)}${f.hint ? "" : ""}</label>`;
      switch (f.t) {
        case "textarea": input = `<textarea class="${f.cls || ""}" data-k="${f.k}">${esc(v)}</textarea>`; break;
        case "lines": input = `<textarea class="${f.cls || ""}" data-k="${f.k}" data-t="lines">${esc((v || []).join("\n"))}</textarea>`; break;
        case "csv": input = `<input type="text" data-k="${f.k}" data-t="csv" value="${esc((v || []).join(", "))}">`; break;
        case "number": input = `<input type="number" data-k="${f.k}" data-t="number" value="${esc(v)}">`; break;
        case "date": input = `<input type="date" data-k="${f.k}" value="${esc(v)}">`; break;
        case "select": input = `<select data-k="${f.k}">${f.opts.map((o) => `<option value="${o[0]}" ${o[0] === v ? "selected" : ""}>${esc(o[1])}</option>`).join("")}</select>`; break;
        case "image": input = `<div class="img-field"><div class="thumb" style="background-image:url('${esc(v || "")}')"></div><div>
            <input type="text" data-k="${f.k}" value="${esc(v)}" placeholder="assets/members/photo.jpg">
            <input type="file" accept="image/*" data-file="${f.k}">
            <div class="hint">파일 경로를 적거나, 파일을 선택하면 그림이 데이터에 포함됩니다(사진은 자동으로 줄여서 저장). 파일이 많으면 assets 폴더에 넣고 경로를 적는 쪽이 가볍습니다.</div></div></div>`; break;
        case "images": input = `<div class="imgs-field" data-imgs="${f.k}"></div>`; break;
        default: input = `<input type="text" data-k="${f.k}" value="${esc(v)}">`;
      }
      const block = `<div class="f">${label}${input}${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ""}</div>`;
      if (f.half) { half.push(block); if (half.length === 2) flush(); } else { flush(); html += block; }
    });
    flush();
    return html;
  }

  function bindForm(root, fields, obj, onChange) {
    root.querySelectorAll("[data-k]").forEach((el) => {
      el.addEventListener("input", () => {
        const t = el.dataset.t, k = el.dataset.k;
        if (t === "lines") obj[k] = el.value.split("\n").map((s) => s.trim()).filter(Boolean);
        else if (t === "csv") obj[k] = el.value.split(",").map((s) => s.trim()).filter(Boolean);
        else if (t === "number") obj[k] = el.value === "" ? "" : Number(el.value);
        else if (k === "mapEmbedUrl") {
          // <iframe src="..."> 전체를 붙여넣으면 src 주소만 남김
          const m = el.value.match(/<iframe[^>]*\ssrc\s*=\s*["']([^"']+)["']/i);
          if (m) el.value = m[1].replace(/&amp;/g, "&");
          obj[k] = el.value.trim();
        }
        else obj[k] = el.value;
        if (el.type === "text" && el.parentElement.parentElement.classList.contains("img-field")) {
          el.parentElement.parentElement.querySelector(".thumb").style.backgroundImage = `url('${el.value}')`;
        }
        setDirty(true); onChange && onChange(k);
      });
    });
    root.querySelectorAll(".imgs-field").forEach((box) => renderImages(box, obj, box.dataset.imgs, onChange));
    root.querySelectorAll("[data-file]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const file = inp.files[0]; if (!file) return;
        shrinkImage(file, 1200).then((url) => {
          const k = inp.dataset.file; obj[k] = url;
          const text = root.querySelector(`input[type=text][data-k="${k}"]`); text.value = url.length > 60 ? "(파일 데이터 포함됨 — 경로로 바꾸려면 지우고 입력)" : url;
          inp.closest(".img-field").querySelector(".thumb").style.backgroundImage = `url('${url}')`;
          setDirty(true); onChange && onChange();
        });
      });
    });
  }

  // 여러 장 사진 항목 (Activity 글): 올리기·순서 바꾸기·삭제
  function renderImages(box, obj, k, onChange) {
    const arr = obj[k] = Array.isArray(obj[k]) ? obj[k] : (obj[k] ? [obj[k]] : []);
    box.innerHTML = `<div class="imgs">${arr.map((u, i) => `
        <div class="im"><div class="th" style="background-image:url('${esc(u)}')"></div><span class="no">사진 ${i + 1}</span>
          <span class="ops"><button type="button" title="앞으로" data-a="up" data-i="${i}">&#9664;</button><button type="button" title="뒤로" data-a="down" data-i="${i}">&#9654;</button><button type="button" class="del" title="삭제" data-a="del" data-i="${i}">&#10005;</button></span></div>`).join("")}
      </div>
      <div class="imgs-add"><label class="btn small">＋ 사진 올리기 (여러 장 선택 가능)<input type="file" accept="image/*" multiple hidden></label>
        <input type="text" placeholder="또는 파일 경로를 적고 Enter (예: assets/album/a.jpg)"></div>
      <div class="hint">사진 번호는 왼쪽부터입니다. 본문에 [사진 1] 처럼 적으면 그 자리에 들어가고, 안 적은 사진은 글 아래에 모아서 보입니다. 사진은 자동으로 줄여서 올립니다.</div>`;
    const changed = () => { setDirty(true); onChange && onChange(); renderImages(box, obj, k, onChange); };
    box.querySelector(".imgs").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const i = +b.dataset.i, a = b.dataset.a;
      if (a === "del") { if (!confirm(`사진 ${i + 1} 을(를) 지울까요?`)) return; arr.splice(i, 1); }
      else if (a === "up" && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
      else if (a === "down" && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
      else return;
      changed();
    });
    box.querySelector("input[type=file]").addEventListener("change", async (e) => {
      const files = [...e.target.files]; if (!files.length) return;
      toast(`사진 ${files.length}장 준비 중…`);
      for (const f of files) arr.push(await shrinkImage(f, 1600));
      changed();
    });
    box.querySelector("input[type=text]").addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault(); const v = e.target.value.trim(); if (!v) return;
      arr.push(v); changed();
    });
  }

  // 사진을 최대 크기(max px)로 줄여 data URL 로 변환
  function shrinkImage(file, max) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        resolve(file.type === "image/png" ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.85));
        URL.revokeObjectURL(img.src);
      };
      img.src = URL.createObjectURL(file);
    });
  }

  // 같은 탭에서 이미 로그인했으면(새로고침 등) 바로 편집 화면으로
  if (isLoggedIn()) showApp();
})();
