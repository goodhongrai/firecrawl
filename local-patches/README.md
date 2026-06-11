# Local Patches

업스트림 `firecrawl/firecrawl`을 풀(pull)할 때마다 사라지는 자체 수정 사항을 관리하는 디렉터리입니다.

## 구성

- `local-patches/*.patch` — 적용할 패치 (파일명 알파벳 순으로 적용됨)
- `scripts/update-and-rebuild.sh` — 업스트림 풀 → 패치 재적용 → docker 재빌드

## 현재 패치 목록

| 파일 | 내용 |
|---|---|
| `0001-searxng-non-latin-lang.patch` | SearXNG 검색 시 한글/일본어/중국어 등 비라틴 쿼리가 0건 반환되던 문제 수정. 쿼리의 유니코드 블록을 보고 언어를 자동 감지해서 SearXNG `language` 파라미터에 반영. |

## 일상 실행

처음 띄울 때:

```bash
docker compose up -d
```

업스트림 업데이트가 있을 때:

```bash
./scripts/update-and-rebuild.sh
```

스크립트는 작업 트리가 깨끗한 상태에서 실행해야 합니다(`local-patches/`, `scripts/` 변경은 무시함). 이미 적용된 패치는 자동으로 건너뜁니다.

환경 변수:

- `FIRECRAWL_BRANCH` — pull 받을 브랜치 (기본 `main`)
- `FIRECRAWL_COMPOSE_SERVICES` — 재빌드할 서비스 (기본 `api`, 공백으로 여러 개 지정 가능)

## 새 수정 추가하기

1. 소스 코드를 직접 수정한다.
2. 동작 확인 후, 변경분을 패치로 추출한다.

   ```bash
   git diff -- <수정한_경로들> > local-patches/000N-<짧은-설명>.patch
   ```

3. 패치 파일을 커밋한다. (소스 수정분도 같이 커밋해두면 이력 추적이 쉬워짐)
4. 다음 업스트림 풀부터는 `./scripts/update-and-rebuild.sh`가 알아서 다시 적용한다.

## 패치 충돌이 났을 때

업스트림이 패치가 건드리는 코드를 변경하면 스크립트가 `Patch does not apply cleanly` 에러로 멈춥니다. 이 경우:

1. 충돌난 패치를 보고 어떤 부분이 바뀌었는지 파악
2. 새 업스트림 상태에서 같은 수정을 수동으로 반영
3. 위 "새 수정 추가하기" 절차로 패치를 다시 추출해 기존 파일을 덮어쓰기
