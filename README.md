# 제목거울 (PRJ-0395)

블로그 글을 올리기 전에 제목 길이, 핵심어 위치, 긴 문장과 문단, 반복 표현, 어려운 말을 이유와 함께 점검하는 웹앱입니다. 네이버 블로그·티스토리·워드프레스는 글 주소만 넣으면 됩니다. 점검은 기기 안에서 하고, 로그인한 사람의 글만 점검 기록에 저장해 다시 불러올 수 있습니다.

```bash
npm install
npm run dev    # http://localhost:3000
npm test       # 점검 규칙 시험
```

로그인·기록·공유 링크에는 `DATABASE_URL`과 `KAKAO_`/`NAVER_`/`GOOGLE_`로 시작하는 `CLIENT_ID`, `CLIENT_SECRET`이 필요합니다. 없으면 해당 기능만 꺼집니다.

`GEMINI_API_KEY`를 넣으면 "AI로 고치기"가 켜집니다.

진행 상황과 결정 사항은 [docs/인수인계.md](docs/인수인계.md)를 보세요.
