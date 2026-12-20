# 스듀 일정 조율

친구 6명(대빵, 코드, 누피, 가나디, 만두, 두들)이 스타듀밸리 게임 날짜와 저녁 시간대를 맞추는 모바일 웹입니다.  
프론트는 순수 HTML/CSS/JS이고, 저장은 Vercel Serverless Functions와 Upstash Redis를 사용합니다. 모든 날짜·시간은 한국 시간(Asia/Seoul) 기준입니다.

## 1. `vercel dev`로 로컬에서 실행하기

1. [Node.js](https://nodejs.org/)와 [Vercel CLI](https://vercel.com/docs/cli)를 설치합니다.

```bash
npm install -g vercel
```

2. 프로젝트 폴더에서 패키지를 설치합니다.

```bash
npm install
```

3. 프로젝트 루트에 `.env.local` 파일을 만들고 아래 값을 넣습니다. Upstash를 아직 연결하지 않았다면 Redis URL/TOKEN은 Vercel 대시보드의 값을 복사해 넣으면 됩니다.

```env
APP_PASSWORD=1101
UPSTASH_REDIS_REST_URL=여기에_URL
UPSTASH_REDIS_REST_TOKEN=여기에_TOKEN
```

`KV_REST_API_URL` / `KV_REST_API_TOKEN` 이름도 서버에서 함께 인식합니다.

4. 로컬 서버를 실행합니다.

```bash
vercel dev
```

브라우저에서 `http://localhost:3000` 으로 접속합니다.

## 2. Vercel에서 Upstash Redis 연결하기

1. [Vercel](https://vercel.com/)에 로그인한 뒤 이 프로젝트를 Import 합니다.
2. 프로젝트의 **Storage** 또는 **Marketplace**에서 **Upstash Redis**를 선택합니다.
3. Redis 데이터베이스를 만들거나 기존 DB를 고른 다음, 이 프로젝트에 Connect 합니다.
4. 연결이 끝나면 아래 환경변수가 자동으로 들어갑니다.
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
   - 또는 `KV_REST_API_URL`
   - `KV_REST_API_TOKEN`
5. 연결 후 한 번 재배포하면 API가 Redis에 읽고 쓸 수 있습니다.

## 3. 환경변수 `APP_PASSWORD=1101` 설정하기

1. Vercel 프로젝트의 **Settings → Environment Variables**로 이동합니다.
2. Key에 `APP_PASSWORD`, Value에 `1101`을 입력합니다.
3. Production, Preview, Development에 모두 적용합니다.
4. 저장한 뒤 프로젝트를 다시 배포합니다.

비밀번호는 프론트엔드 코드에 넣지 않습니다. 일정 등록·선정 저장 요청이 올 때마다 서버에서만 검사합니다.

## 4. GitHub에 푸시해서 배포하기

1. GitHub에 새 저장소를 만듭니다.
2. 로컬에서 커밋하고 원격에 올립니다.

```bash
git init
git add .
git commit -m "Add stardew schedule coordinator"
git branch -M main
git remote add origin https://github.com/<계정>/<저장소>.git
git push -u origin main
```

3. Vercel에서 **Add New Project**로 해당 GitHub 저장소를 Import 합니다.
4. Framework Preset은 Other로 두고 Deploy 합니다.
5. 배포가 끝나면 Upstash Redis 연결과 `APP_PASSWORD`가 들어가 있는지 확인합니다.
6. 이후 `main`에 푸시할 때마다 Vercel이 자동으로 다시 배포합니다.

## 사용 방법

- 홈: 월간 캘린더에서 날짜별 최대 동시 가능 인원을 확인합니다.
- 일정 등록: 이름 → 날짜 → 시간대 → 비밀번호 순으로 가능 시간을 저장합니다.
- 일정 선정: 날짜와 시간대를 고른 뒤 비밀번호로 다음 일정을 확정합니다.
- 디스코드 링크는 `js/config.js`의 `DISCORD_URL`만 바꾸면 됩니다.

## API

- `GET /api/availability?month=YYYY-MM`
- `POST /api/availability`
- `GET /api/schedule`
- `POST /api/schedule`

Redis 키는 월 단위 해시 `avail:YYYY-MM`와 다음 일정 `schedule:next`를 사용합니다.
