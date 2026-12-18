# C&C LAB 홈페이지

환경공학과 C&C 연구실 홈페이지입니다. 서버나 별도 프로그램 없이 HTML 파일만으로 동작합니다.

## 바로 보기

`index.html` 을 더블클릭하면 브라우저에서 열립니다.
(글꼴은 인터넷이 연결되어 있을 때 Noto Sans KR 로 표시되고, 없으면 기본 글꼴로 표시됩니다.)

## 폴더 구성

```
index.html          메인 (연구실 소개 → 'Welcome to C&C' 글자 구멍이 커지며 연구 분야 4개가 로고 원에서 펼쳐지는 구간(화면에 들어오면 약 2초 자동 재생, 새로고침마다 한 번) → 숫자 패널·논문 카드 → 공지)
                    문구는 관리자 "메인 화면 문구", 박스 4개는 "연구 분야" 목록의 위 4개 (그림 assets/themes/*.svg)
research.html       연구 분야 카드 → ?area=ID 상세 페이지 (개요·세부 주제·상세 내용([사진 N] 가능)·키워드), 관리자 "연구 분야"에서 수정
introduction.html   연구실 소개 (인사말 / Vision / History)
member.html         Researcher(Professor 줄 + Researcher 줄, 한 줄 4명 카드, 클릭 시 상세: Profile·Interests·Academic Activities·Research Activities·Publications·Patents. 한 줄에 주소를 적거나 [글자](주소) 로 쓰면 링크, 논문 제목이 Publication 목록과 같으면 자동 연결) / Alumni (학번 · 영문 이름 · 학위 · 현재 소속, 학번 순)
admin.html          로그인 후 내용 편집 (data/admin-config.js 에 계정)
research.html       연구 분야 4개
publication.html    논문·특허·저서 (Paper/Conference/Patents/Books 탭. 요약 화면은 국내·해외 최근 5건씩, ?region=dom|int 로 전체 목록 + 연도·키워드 검색)
project.html        진행중 / 완료 프로젝트
board.html          Notice / News / Activity (블로그형 글: 제목·본문·사진 여러 장)
information.html    연락처, 오시는 길, 지도

data/content.js   ★ 모든 내용은 이 파일에서 수정 ★
css/style.css       디자인 (색상은 맨 위 :root 변수)
js/site.js          화면을 그리는 공통 스크립트 (수정 불필요)
js/hero.js          메인 상단 소개 화면의 움직이는 배경
assets/fonts/       사이트 글꼴 KoPubWorld돋움체 Medium(본문)·Bold(제목), 원본 TTF
assets/logo.png     로고 (초록) / logo_white.png (흰색)
assets/kgu-logo.png 경기대 로고 (어두운 배경용, 글자 흰색) / kgu-logo-dark.png (밝은 배경용)
assets/research/    연구 분야 그림 (SVG, 사진으로 교체 가능)
assets/members/     멤버 사진을 넣는 곳 (폴더를 만들어 사용)
assets/papers/      논문 PDF를 넣는 곳
assets/album/       Activity 사진을 직접 넣을 때 쓰는 곳 (관리자 페이지로 올리면 assets/uploads/ 에 저장됨)
```

## 내용 수정하는 법 1 — 관리자 페이지 (권장)

`admin.html` 을 열고(푸터의 "관리자" 링크) 로그인하면 멤버·논문·공지 등을 화면에서 고칠 수 있습니다.
아이디와 비밀번호는 `data/admin-config.js` 에 있습니다(비밀번호는 해시로만 저장).

1. 왼쪽 메뉴에서 항목을 골라 수정합니다. 사진은 파일을 선택하거나 경로를 적습니다.
2. **이 브라우저에서 미리보기**: 이 컴퓨터에서 홈페이지를 열면 바로 수정본이 보입니다(확인용).
3. **GitHub에 올리기 (모두에게 반영)**: GitHub 저장소의 `data/content.js` 가 새 내용으로 바뀌고,
   1~2분 뒤 홈페이지 주소에 접속하는 모든 사람에게 반영됩니다. 파일로 올린 사진은 `assets/uploads/` 에 저장됩니다.
4. **파일로 내려받기**: GitHub 없이 직접 파일을 교체하고 싶을 때만 씁니다.

> 홈페이지는 서버 프로그램 없이 파일만으로 동작하므로, 2번까지는 내 브라우저에만 저장됩니다.
> 3번 "GitHub에 올리기"까지 해야 실제 홈페이지가 바뀝니다.

### GitHub 토큰 설정 (처음 한 번)

"GitHub에 올리기"는 GitHub 개인 접근 토큰이 있어야 동작합니다. 관리자 페이지의 **토큰 설정** 버튼을 누르면
안내가 나옵니다. 요약하면:

1. https://github.com/settings/personal-access-tokens/new (GitHub 로그인 필요)
2. Repository access: Only select repositories → `cnc-lab`
3. Permissions → Contents → Read and write
4. 만든 토큰을 관리자 페이지 "토큰 설정"에 붙여넣고 "저장하고 연결 확인"

토큰은 그 브라우저에만 저장됩니다. 다른 컴퓨터에서 수정하려면 거기서도 한 번 입력하면 됩니다.
토큰이 만료되면(최대 1년) 같은 방법으로 다시 발급합니다. 저장소 정보는 `data/admin-config.js` 의 `github` 에 있습니다.

비밀번호를 바꾸려면 로그인 화면 아래 "비밀번호 해시 만들기"에 새 비밀번호를 넣고, 나온 값을
`data/admin-config.js` 의 `passwordHash` 에 붙여넣습니다. 아이디는 같은 파일의 `id` 입니다.

## 내용 수정하는 법 2 — 파일 직접 편집

`data/content.js` 를 메모장이나 VS Code로 열어 따옴표 안의 글자만 바꾸면 됩니다.
파일 안에 항목마다 한국어 설명이 달려 있습니다.

### 멤버 추가

`members.researchers` 배열에 아래 블록을 복사해 붙여넣습니다. `role` 이 professor 이면 Professor 줄, 나머지는 모두 Researcher 줄에 한 줄 4명씩 자동으로 배치됩니다(`role` 은 개인 페이지의 직함에 쓰임).

```js
{
  nameKo: "홍길동", nameEn: "Gil-dong Hong",
  role: "ms",                       // professor | postdoc | phd | ms | undergrad
  photo: "assets/members/hong.jpg", // 사진 없으면 ""
  email: "hong@university.ac.kr", phone: "", office: "",
  since: "Since Spring 2026", topic: "연구 주제",
  profile: ["**2024** B.S., Environmental Engineering, Kyonggi University"],
  interests: ["Anaerobic digestion"],
  research: ["참여 논문 / 학회 발표 / 프로젝트를 한 줄씩"],
},
```

졸업하면 그 블록을 `members.alumni` 로 옮기고 `degree`, `thesis`, `current` 를 채웁니다.

### 논문 추가

`publications` 배열에 추가합니다. `type` 으로 분류가 정해집니다.

```js
{
  type: "int_journal",   // 국내/해외_종류: dom_journal | int_journal | dom_conf | int_conf | dom_patent | int_patent | dom_book | int_book
  year: 2026,
  title: "논문 제목",
  authors: "저자",
  venue: "학술지, 권, 쪽",
  link: "assets/papers/2026-paper.pdf",   // 또는 https://doi.org/... , 없으면 ""
},
```

메인 화면의 "최근 논문"은 연도가 최신인 순서로 자동으로 뽑힙니다.

### 공지 추가

`notices` 배열에 `{ date, title, content, link }` 를 추가합니다. 날짜가 최신인 순서로 정렬됩니다.

### 로고 / 색상

- 로고 교체: `assets/logo.png` 를 같은 이름으로 덮어쓰기 (배경이 투명한 PNG 권장)
- 색상: `css/style.css` 맨 위 `:root` 의 `--green-700`, `--dark` 등을 수정

### 지도

구글 지도에서 연구실 위치 검색 → 공유 → 지도 퍼가기 → `<iframe src="...">` 의 주소를
`information.mapEmbedUrl` 에 붙여넣으면 Information 페이지에 지도가 나옵니다.

## 인터넷 주소

- 홈페이지: http://cnclab.kyonggi.ac.kr/ (카페24 호스팅 cnclab1, 학교 DNS 가 이 서버를 가리킴)
- 같은 홈페이지(GitHub Pages): https://dongjae-ux.github.io/cnc-lab/
- 관리자: https://dongjae-ux.github.io/cnc-lab/admin.html (토큰 보호를 위해 https 인 이 주소만 씀. http 로 열면 여기로 이동)
- 저장소: https://github.com/Dongjae-ux/cnc-lab

저장소의 main 이 바뀌면(관리자 페이지의 "GitHub에 올리기" 포함) 1~2분 뒤 두 곳에 함께 반영됩니다.
- GitHub Pages: Settings → Pages 에서 main 브랜치 / root 로 배포
- 카페24: `.github/workflows/deploy-cafe24.yml` 이 바뀐 파일만 FTP 로 올림.
  필요한 설정: Secrets 의 `CAFE24_FTP_PASSWORD`, Variables 의 `CAFE24_DIR` (= `/www/`),
  카페24 보안관리 → FTP/Shell 접속설정에서 해외 접속 허용 (GitHub 서버가 미국에 있음).
- `sub01/…`, `sub02/…`, `bbs/board.php`, `main.php`, `admin/index.php` 는 옛 홈페이지 주소를 새 페이지로 넘기는 파일입니다 (카페24에서만 동작).
- 옛 홈페이지 파일은 `.github/workflows/cafe24-golive.yml` 이 웹에서 안 보이는 보관 폴더로 옮겨 두었습니다.
