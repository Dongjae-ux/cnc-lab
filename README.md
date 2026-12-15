# C&C LAB 홈페이지

환경공학과 C&C 연구실 홈페이지입니다. 서버나 별도 프로그램 없이 HTML 파일만으로 동작합니다.

## 바로 보기

`index.html` 을 더블클릭하면 브라우저에서 열립니다.
(글꼴은 인터넷이 연결되어 있을 때 Noto Sans KR 로 표시되고, 없으면 기본 글꼴로 표시됩니다.)

## 폴더 구성

```
index.html          메인 (움직이는 상단 그림 + About Us + Research 슬라이드 + 최근 논문 + 공지)
introduction.html   연구실 소개 (인사말 / Vision / History)
member.html         Researcher(교수·박사·석사·학부 줄별 5명 카드, 클릭 시 상세) / Alumni
admin.html          로그인 후 내용 편집 (data/admin-config.js 에 계정)
research.html       연구 분야 4개
publication.html    논문·특허·저서 (7개 분류, 연도·키워드 검색)
project.html        진행중 / 완료 프로젝트
board.html          공지사항 / 앨범
information.html    연락처, 오시는 길, 지도

data/site-data.js   ★ 모든 내용은 이 파일에서 수정 ★
css/style.css       디자인 (색상은 맨 위 :root 변수)
js/site.js          화면을 그리는 공통 스크립트 (수정 불필요)
js/hero.js          메인 상단 애니메이션
assets/logo.png     로고 (초록) / logo_white.png (흰색)
assets/kgu-logo.png 경기대 로고 (어두운 배경용, 글자 흰색) / kgu-logo-dark.png (밝은 배경용)
assets/research/    연구 분야 그림 (SVG, 사진으로 교체 가능)
assets/members/     멤버 사진을 넣는 곳 (폴더를 만들어 사용)
assets/papers/      논문 PDF를 넣는 곳
assets/album/       앨범 사진을 넣는 곳
```

## 내용 수정하는 법 1 — 관리자 페이지 (권장)

`admin.html` 을 열고(푸터의 "관리자" 링크) 로그인하면 멤버·논문·공지 등을 화면에서 고칠 수 있습니다.
아이디와 비밀번호는 `data/admin-config.js` 에 있습니다(비밀번호는 해시로만 저장).

1. 왼쪽 메뉴에서 항목을 골라 수정합니다. 사진은 파일을 선택하거나 경로를 적습니다.
2. **이 브라우저에 적용**: 이 컴퓨터에서 홈페이지를 열면 바로 수정본이 보입니다(확인용).
3. **site-data.js 내려받기**: 받은 파일로 홈페이지 폴더의 `data/site-data.js` 를 덮어쓰고 서버/GitHub에 올리면 모두에게 반영됩니다.

> 홈페이지는 서버 프로그램 없이 파일만으로 동작하므로, 2번까지는 내 브라우저에만 저장됩니다.
> 3번 파일 교체까지 해야 실제 홈페이지가 바뀝니다.

비밀번호를 바꾸려면 로그인 화면 아래 "비밀번호 해시 만들기"에 새 비밀번호를 넣고, 나온 값을
`data/admin-config.js` 의 `passwordHash` 에 붙여넣습니다. 아이디는 같은 파일의 `id` 입니다.

## 내용 수정하는 법 2 — 파일 직접 편집

`data/site-data.js` 를 메모장이나 VS Code로 열어 따옴표 안의 글자만 바꾸면 됩니다.
파일 안에 항목마다 한국어 설명이 달려 있습니다.

### 멤버 추가

`members.researchers` 배열에 아래 블록을 복사해 붙여넣습니다. `role` 에 따라 줄(Professor / Ph.D. / M.S. / Undergraduate)이 정해지고, 한 줄에 5명씩 자동으로 배치됩니다.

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
  type: "int_journal",   // int_journal | dom_journal | int_conf | dom_conf | patent | report | book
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

## 인터넷에 올리기

폴더 전체를 그대로 올리면 됩니다. 무료로는 GitHub Pages 가 가장 간단합니다.

1. GitHub 에 저장소를 만들고 이 폴더의 파일을 전부 업로드
2. Settings → Pages → Branch: main, 폴더: / (root) → Save
3. 몇 분 뒤 `https://계정이름.github.io/저장소이름/` 에서 접속 가능

학교 서버에 올릴 때도 폴더를 그대로 복사하면 됩니다.
