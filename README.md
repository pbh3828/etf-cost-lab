# ETF 비용연구소

Node.js 내장 HTTP 서버와 SQLite를 사용하는 동적 웹앱입니다. 별도 패키지 설치가 필요 없습니다.

```bash
npm start
```

브라우저에서 `http://localhost:4174`를 엽니다.

## 배포

이 프로젝트는 서버 API와 SQLite를 사용하므로 GitHub Pages가 아닌 Node.js 호스팅이 필요합니다. 저장소의 `render.yaml`을 이용해 Render에서 Blueprint로 배포할 수 있습니다. 서버는 호스팅 환경의 `PORT` 값을 자동으로 사용하며 `/api/meta`가 상태 확인 경로입니다.

## 데이터 갱신

운영 환경에서 `ADMIN_TOKEN`을 지정한 후 `POST /api/admin/import`로 월별 데이터를 넣습니다.
요청 헤더는 `Authorization: Bearer <ADMIN_TOKEN>`, 본문은 아래 형태입니다.

```json
{"items":[{"code":"360750","company":"미래에셋자산운용","name":"TIGER 미국S&P500","indexKey":"sp500","indexName":"미국 S&P 500 · 환노출 · PR","groupKey":"sp500_pr_uh_1x","hedgeType":"UNHEDGED","returnType":"PR","leverage":1,"replication":"PHYSICAL","baseFee":0.07,"extraCost":0.05,"tradeFee":0.03,"disclosureDate":"2026-07-31","sourceUrl":"https://dis.kofia.or.kr/..."}]}
```

권장 수집 원본은 금융투자협회 전자공시의 최신 투자설명서·자산운용보고서입니다. 종목코드, 상장상태, 기초지수명은 KRX Data Marketplace와 대조합니다. 원문 PDF URL과 공시 기준일을 함께 저장해야 추후 검증할 수 있습니다.

## 동일 상품군 규칙

`groupKey`는 기초지수, 환헤지 여부, 수익률 방식(PR/TR/NTR), 배율, 복제 방식을 결합해 만듭니다. 예: `sp500_pr_uh_1x`. API는 같은 그룹에 ETF가 3개 이상일 때만 비교 목록에 노출합니다.
