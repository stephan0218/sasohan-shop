# sasohan-shop

SASOHAN(@sasohan.fix) 사소한 문제 해결템 큐레이션 페이지. 인스타 바이오에 거는 자체 링크 페이지이자, 나중에 큐레이션 몰·PB로 키울 씨앗이에요.

빌드 도구 없는 정적 사이트예요(HTML/CSS/vanilla JS). 상품 정보는 `data/products.json` 하나만 고치면 돼요.

```
index.html          화면
css/style.css       디자인 (맨 위 :root 토큰만 고쳐요)
js/config.js        설정 (분석 도구 켜기)
js/track.js         클릭 기록 track(name, props)
js/app.js           방금 올라온 편·큐레이션 섹션·번호 검색·상세
data/products.json  상품 데이터 (카드 하나 = 릴스 한 편)
images/             우리가 찍은/만든 썸네일 (쿠팡 이미지 긁어 오지 않기)
```

## 로컬에서 보기

`data/products.json`을 `fetch`로 읽어서, 파일을 더블클릭(`file://`)하면 목록이 안 떠요. 폴더에서 간단한 서버를 띄우세요.

```sh
python3 -m http.server 8000
# http://localhost:8000        전체
# http://localhost:8000/#7     7편 상세가 바로 열림
# http://localhost:8000/?no=7  위와 같음
```

## 새 편 추가하기

`data/products.json`은 `{ "sections": [...], "products": [...] }` 두 칸이에요. 새 편은 `products` 배열에 한 줄을 더하고, 넣을 섹션의 `products` 번호 목록에 그 번호를 더해요(여러 섹션 가능). `products` 배열 순서는 상관없어요.

```json
{
  "no": 13,
  "title": "상품 이름",
  "brand": "브랜드(없으면 빈칸)",
  "option": "구성(예: 6개, 2종 세트)",
  "problem": "불편 한 줄, 질문형으로?",
  "solution": "해결 한 줄.",
  "tip": ["후기에서 건진 팁 1", "팁 2"],
  "badges": ["무타공", "리뷰 1,234"],
  "space": "주방",
  "price": 12900,
  "image": "images/13.jpg",
  "type": "coupang",
  "format": "reels",
  "link": "https://link.coupang.com/a/xxxx",
  "channel": "sasohan-13",
  "date": "2026-12-10"
}
```

| 필드 | 설명 |
|---|---|
| `no` | 릴스 편 번호. 1부터, **인스타 캡션 번호 그대로**. 릴스·썸네일에 쓴 번호와 같아야 번호 검색이 맞아요 |
| `id` | 번호 없는 카드뉴스만. `no` 대신 `"card-pungji"`처럼 적어요. 사진 배지가 `카드뉴스`로 뜨고, 번호 검색·`#번호`에는 안 걸려요(`#card-pungji`로는 열려요). 섹션 `products`에도 이 id를 적어요 |
| `problem` | 상세 시트 굵은 글씨. 해결책이 아니라 불편을 찌르는 질문 |
| `badges` | 상세 시트의 작은 알약 배지. 최대 2개만 보여요. 확인한 사실만(리뷰 수, 무타공, 치수 등). **가격대 배지(`1만 원대` 등)는 `price`에서 자동으로 붙어요** |
| `space` | 공간 이름. 상세 라벨 `NO. 07 · 주방`에만 쓰여요 |
| `price` | 숫자로(콤마 없이). 화면에서 `12,900원`으로 보여요. 가격이 없으면 `null` — 가격 자리가 숨겨져요 |
| `priceText` | (선택) 정확한 가격을 모를 때 `price`는 `null`로 두고 `"5천 원대"`처럼 적어요 |
| `image` | `images/NN.jpg` 경로(두 자리 번호). 비워 두면 `SASOHAN` · `NO. 07` 플레이스홀더가 떠요. 파일이 없거나 깨져도 플레이스홀더로 바뀌어요 |
| `tip` | 후기에서 건진 팁. 문자열 하나 또는 배열(1~2개 권장). 상세의 '후기에서 건진 팁' 상자에 목록으로 나와요 |
| `imagePosition` | (선택) 3:4 칸에서 사진을 어디 기준으로 자를지(CSS object-position). 기본 가운데. 훅 문구가 위에 있으면 `"center 0%"`, 아래에 있으면 `"center 100%"` |
| `format` | `reels` / `cardnews`. 카드뉴스는 `no` 없이 `id`로 적고, 라벨이 `카드뉴스 · 창문`처럼 나와요 |
| `sizeGuide` | (선택) 상세의 "사기 전에 재보세요" 치수 표. `{ "title": "사기 전에 재보세요", "rows": [["스위치판 가로", "8.2cm 이하"], ...] }` |
| `imageNote` | (선택) 상세 아래 작은 안내(예: "카드 속 사진은 연출 이미지예요.") |
| `type` | `coupang` / `groupbuy`(공구) / `pb`(자체 상품). 버튼은 `구매하기`(coupang·pb) / `공동구매`(groupbuy), 화면에는 출처 문구를 쓰지 않고, 스크린리더용 버튼 설명에만 `쿠팡 판매 상품` / `공동구매 페이지로 이동` / `SASOHAN 자체 상품`이 붙어요 |
| `link` | 구매 링크. `"TODO"`이거나 비어 있으면 버튼이 `준비 중`으로 꺼지고 출처 표기도 숨겨요 |
| `alternatives` | (선택) 다른 선택지 `[{ "label": "상품 이름", "link": "https://..." }]`. 상세 시트에만 "다른 선택지 보기 ›" 글자 링크로 보이고, 그리드 구매하기는 대표 `link`만 써요 |
| `date` | 업로드 날짜(`YYYY-MM-DD`). "방금 올라온 편" 순서를 정해요 |
| `dayOrder` | (선택) 같은 날 여러 편을 올렸고 번호 순서와 업로드 순서가 다를 때만. 나중에 올린 편에 큰 숫자를 적어요(없으면 0) |
| `channel` | 쿠팡 파트너스 채널 ID(예 `sasohan-10`). 클릭 기록에 같이 남아요 |

### 첫 화면 구성 (`sections`)

들어오는 사람은 대부분 "방금 본 릴스의 상품"을 찾으러 와요. 그래서 첫 화면은 이 순서예요.

1. 번호 검색
2. **방금 올라온 편**: 업로드 최신순(`date` → 같은 날이면 `dayOrder` → 번호 큰 순) 3개. 구매 링크가 없어도 `준비 중`으로 그대로 보여요. 카드뉴스는 빠져요. 자동이라 따로 적을 게 없어요.
3. **큐레이션 섹션**: `sections`에 적은 순서대로. 섹션 하나는 `{ "id", "name", "desc", "order", "products": [8, 6, 4] }`예요.

| 필드 | 설명 |
|---|---|
| `id` | 영문 id. 한번 정하면 바꾸지 않기 |
| `name` | 섹션 제목(예 `아침·외출 준비`) |
| `desc` | 제목 아래 한 줄. 해결책이 아니라 짧은 불편 문장으로 |
| `order` | 섹션 순서 |
| `products` | 섹션에 넣을 편 번호. 적은 순서대로 보이되, 구매 링크가 있는 상품이 먼저, `준비 중`은 뒤로 가요 |

"방금 올라온 편"에 나온 상품은 아래 섹션에서 빠져요(첫 화면에 같은 상품이 두 번 나오지 않게). 그래서 비게 된 섹션은 숨겨져요. 상세의 "같이 많이 보는 것"은 이와 상관없이 모든 상품에서 골라요. 어느 섹션에도 없는 편은 맨 뒤 "그 밖의 해결템"에 나와요. 모바일은 섹션마다 가로로 넘기는 줄, 760px 이상은 그리드예요.

상세 시트 아래 **같이 많이 보는 것**은 같은 섹션의 다른 상품 3개까지(구매 가능 먼저, 모자라면 다른 섹션에서 채움)를 자동으로 보여 줘요. 누르면 시트 안에서 그 상품 상세로 바뀌어요.

### 쿠팡 파트너스 링크·채널 ID 넣기

1. 쿠팡 파트너스 → 링크 생성에서 상품을 찾고, **채널 ID**에 `sasohan-NN`(편 번호)을 넣어 단축 링크를 만들어요. 그러면 파트너스 리포트에서 편별 실적이 갈려요.
2. 만든 `https://link.coupang.com/a/...` 링크를 그 편의 `link`에, 같은 채널 ID를 `channel`에 넣어요.
3. 나중에 공구·PB로 바꾸면 `type`과 `link`만 바꿔요. 카드·번호는 그대로예요.

### 썸네일 넣기

- `images/01.jpg`처럼 **두 자리 번호**로 저장하고 `image`에 `"images/01.jpg"`를 적어요.
- 카드뉴스는 `images/card-pungji.jpg`처럼 `card-` 이름으로 저장해 번호 파일과 안 겹치게 해요.
- 지금은 인스타에 올린 릴스 커버(01~10은 360×640, 11부터 720×1280)와 카드뉴스 첫 장(480×640)을 그대로 써요. 사진 칸은 인스타 프로필 그리드와 같은 3:4(`object-fit: cover`)라 9:16 릴스 커버는 위아래가 조금 잘려요(인스타 그리드와 같은 모습). 훅 문구가 잘리면 그 상품에 `imagePosition`을 넣어요. 칸 비율은 `css/style.css`의 `--thumb-ratio`. 용량은 150KB 이하로(인스타 앱 안 브라우저에서 빨리 뜨게).
- 릴스 커버나 우리가 찍은 실물 사진을 써요. 쿠팡 상품 이미지는 긁어 오지 않아요.

## 클릭 기록 (분석)

구매 버튼 클릭(`buy_click`, `source`=grid·detail, `variant`=main·alt-1…), 상세 열기(`detail_open`, `source`=tile·search·deeplink·hash·related), 번호 검색(`search`), 같이 많이 보는 것 클릭(`related_click`, `from`·`to`)을 모두 `track(name, props)` 한 함수로 모아요. 기본은 아무 데도 보내지 않고 브라우저 콘솔에만 찍어요. 어떤 문제·섹션 카드가 많이 눌리는지가 나중 PB 기획 데이터예요.

`js/config.js`에서 한 줄로 켜요.

- **GoatCounter (추천, 무료)**: goatcounter.com에서 사이트 코드를 만들고 `analytics: { provider: "goatcounter", goatcounter: "코드" }`. 이벤트가 `buy_click/no=7/space=주방/source=grid/variant=main/type=coupang/channel=sasohan-07`처럼 경로로 쌓여서 대시보드에서 편·공간별로 바로 볼 수 있어요.
- **Cloudflare Web Analytics (무료)**: `analytics: { provider: "cloudflare", cloudflareToken: "토큰" }`. 방문 수만 집계돼요(버튼별 이벤트는 받지 않아요). Cloudflare Pages에 올렸다면 대시보드에서 Web Analytics를 켜는 것만으로도 같아요.

## 배포

레포가 비공개라 무료 GitHub Pages는 못 써요. 아래 둘 중 하나에 그대로 올려요. **빌드 명령 없음, 출력 폴더는 레포 루트(`/`)**.

### Cloudflare Pages

1. Cloudflare 대시보드 → Workers & Pages → Create → Pages → **Connect to Git** → GitHub 개인 계정 연결 → `sasohan-shop` 선택.
2. Framework preset: `None`, Build command: **비움**, Build output directory: **`/`** (또는 `.`).
3. Save and Deploy. `main`에 push할 때마다 자동 배포되고, PR 브랜치는 미리보기 주소가 생겨요.
4. (선택) Custom domains에서 도메인 연결.

### Vercel

1. vercel.com → Add New → Project → GitHub 개인 계정에서 `sasohan-shop` Import.
2. Framework Preset: **Other**, Build Command: **비움**(Override 켜고 빈칸), Output Directory: **`.`**(루트), Install Command: 비움.
3. Deploy. 이후 `main` push마다 자동 배포돼요.

배포 뒤 인스타 바이오 링크에 주소를 넣고, 릴스 캡션에는 `바이오 링크에서 N번`처럼 번호를 안내해요. 특정 편으로 바로 보내려면 `주소/#N`을 써요.

## 고지

쿠팡 파트너스 고지 문구는 페이지 맨 아래(모든 섹션 뒤)에 작은 회색 글씨로 있고, 헤더 오른쪽에 `광고` 표기가 있어요. 고지 문장은 지우지 마세요(파트너스 약관·공정위 추천·보증 심사지침).

## 디자인 규칙 (TDS 방식)

`css/style.css` 맨 위 `:root` 토큰에서만 값을 가져와요. 새 값을 직접 쓰지 말고 토큰을 쓰세요.

- 글꼴 Pretendard(시스템 글꼴 폴백). 세리프는 SASOHAN 워드마크에만.
- 글자 5단계 13·15·17·20·26(TDS Typography 7·6·5·4·2), 굵기 400·600·700, 줄간격 본문 1.5·제목 1.4.
- 여백 8의 배수(4는 미세 조정만). 모서리는 카드 20, 버튼·칩 완전 둥글게 두 가지뿐.
- 색 4가지: 본문 #1d1d1f, 보조 #6e6e73(연회색 위 4.7:1), 바탕 #f5f5f7, 강조는 검정 버튼. 카드·시트는 흰 면.
- 상품 카드는 사진(번호 배지) → 상품명 2줄 고정 → 가격 → 구매하기. 카드를 누르면 상세, 구매하기는 바로 쿠팡. 불편 질문은 상세에만.
- 터치 영역은 44px 이상.

## 섹션 이동 탭

번호 검색 아래 탭 줄은 필터가 아니라 이동용이에요. 섹션 순서대로 그려지고 상품이 없는 섹션은 빠져요. 탭 이름은 `sections[].tab`(없으면 `name`). 누르면 `track("tab_click", { id })`를 남겨요.
