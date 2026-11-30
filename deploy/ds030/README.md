# DS-030 로컬 릴리스 도구

이 디렉터리는 개발 빌드와 사용 릴리스를 분리하는 도구·템플릿이다. **현재 운영에는 설치하지 않았다.** 저장소 사본을 sudo로 실행해도 서비스 제어는 거부된다. 설치 경로·root 소유 프로파일·고정 도구·작업 승인과 실제 호스트 검증이 필요하다.

## 검증

`node --test tests/ds030/*.test.mjs`는 합성 파일과 가짜 서비스 적용부로 실행한다. 운영 unit·사용 DB·실제 계정을 시험하지 않는다. 기존 앱 CI는 이 명령과 기존 verify:u1을 모두 실행한다.

## 독립 빌드

`node scripts/ds030-verify-isolated.mjs --plan --file <승인된-build-plan.json>`을 사용한다. 계획은 짧은 job, source(절대 경로), workingBytes(최대 동시 증가분 추정, 최소 1GiB), input.revision, input.files[{path,sha256}]를 담는다. 깊은 고정 입력 복사본을 읽을 때는 workspace에 이 스크립트가 있는 프로젝트 루트만 지정할 수 있다. 파일 목록은 별도 검토로 확정하며 전체 미커밋 트리를 자동 선택하지 않는다.

workspace(생략 시 source)의 **ds030-work/<job>/source**로 명시한 파일만 복사한다. Unix 소켓 길이 제한이나 숨김 경로 정적 파일 거부에 걸리면 복사 전에 거부한다. 출력 폴더는 Git에서 제외한다. 기존 경로·의존물·DB와 겹침을 거부하고 운영/provider 환경을 상속하지 않는다. 파일 목록/해시·메모리·디스크·실제 cgroup CPU/메모리/nice 제한을 확인한 뒤 npm ci와 verify:u1을 실행한다. HOME·npm cache·브라우저·TMPDIR도 작업 전용이다. prepareBrowser=true는 일반 권한으로 Playwright Chromium을 준비한다. tools.caddy의 source·sha256를 지정하면 해시를 확인한 독립 사본만 테스트에 전달한다. 테스트 DB/키는 기존 synthetic fixture가 만든다. 성공/실패와 사용 서비스 전후 불변 확인은 해당 작업의 evidence/verification.json에 남긴다. 종료 뒤 고유한 ds030-verify-*.scope의 잔여 프로세스도 정리한다. 빌드 복사본은 자동 삭제하지 않는다.

호스트에 브라우저 라이브러리가 없으면 tools.browserLibraries에 {name,source,sha256} 목록을 명시한다. basename만 허용하며 링크·중복·변조 입력을 거부하고 작업 전용 사본을 만든다. LD_LIBRARY_PATH는 해당 시험 자식 프로세스에만 설정한다. 전역 패키지 설치나 기존 시험 라이브러리 수정은 하지 않는다.

글꼴/설정도 없다면 tools.browserFonts의 {name,source,sha256} 목록으로 독립 사본과 전용 fontconfig/cache를 만든다. FONTCONFIG_FILE/PATH는 시험 자식 프로세스에만 설정하며 사용자 전역 설정을 수정하지 않는다.

## 릴리스 봉인과 게시

비특권 작업 공간에서 dist/server·dist/web·독립 node_modules·runtime/bin/node·package.json·ops/Caddyfile·ops/maintenance.Caddyfile을 준비한다. 실제 경로로 구체화한 Caddy 설정은 기존 접속·헤더·라우팅·내부 차단을 보존하고 admin off를 유지한다. 환경/DB/키/백업은 묶지 않는다. 내부 링크만 허용하며 hardlink·외부 링크·특수 파일·추가/누락/변조 파일을 거부한다.

Caddy 실행에는 항상 --adapter caddyfile을 명시한다. maintenance.Caddyfile이라는 이름만으로 형식을 자동 인식한다고 가정하지 않는다. 게시 전 파일·manifest·중첩 디렉터리를 동기화하고 완료 경로의 부모도 동기화한다. 이 저장 완료 확인이 실패하면 성공한 게시로 보고하지 않는다.

`node deploy/ds030/release-control.mjs seal --source <준비한-번들> --metadata <입력-메타데이터.json>`은 id·revision·architecture·필수 inputDigest(SHA-256)를 받아 manifest.json을 작성한다. 앱/의존물 코드를 root로 실행하지 않는다. 봉인은 기동·자료 호환·화면 검증을 대신하지 않는다.

관리자 게시 입력은 이미 root가 소유하고 모든 부모/파일이 비특권 사용자에게 쓰기 불가능한 staging/<job>/payload여야 한다. stage는 보호 계획의 importSource(.local/ds030/<job>/bundle)와 승인 manifest 해시로만 새 private payload를 인수한다. 디렉터리 FD·O_NOFOLLOW·단일 일반 파일·해시를 확인하고 상대 내부 링크를 재구성하며, 앱/패키지 코드를 실행하지 않는다. 저장소 사본의 관리자 실행은 여전히 거부한다. publish는 검증한 고정 해시로 새 ID만 게시하고 기존 ID를 덮지 않는다.

## 관리자 제어

설치될 경로는 /opt/notify-me-release/control/<control-id>/release-control.mjs다. root 소유 /var/lib/notify-me-release/profile.json과 jobs/<job>/plan.json을 읽는다. profile.example.json·job.example.json은 일부러 유효하지 않은 예시이며 그대로는 실행되지 않는다. 실제 비밀은 이 파일에 넣지 않는다.

| 명령 | 용도 |
|---|---|
| plan --job <job> | 고정 계획·manifest·설정 읽기 전용 확인 |
| stage --job <job> | 보호 계획에 고정한 사용자 번들에서 새 private staging으로 안전한 인수 |
| publish --job <job> | 신뢰된 staging에서 새 완료 릴리스 게시 |
| begin --job <job> --from <A> --to <B> | 별도 서비스 전환 승인 뒤 독립 관리자 작업 시작 |
| resume --job <job> | 같은 작업·마감으로 최대 1회 재개, 후보 반복 금지 |
| verify --job <job> --release <A또는B> | 로컬 health·PID/cwd/실행 파일·포트·웹 해시·영속 참조의 복합 확인 |
| status --job <job> | 과거 작업 결과와 현재 선택 표시. 현재 준비 상태는 verify로 별도 확인 |
| cleanup --job <job> | 건강한 선택 확인 뒤 자기 임시 설정만 제거 |
| recover --job <job> --to <A> | 자동 조정 작업이 멈춘 뒤 별도 수동 승인으로 A 복구 |

명령은 설치된 고정 Node로 실행한다. 실제 도구·단위·설치 값과 실행 명령은 적용 승인 자료에서 확정한다. root가 제어 도구를 실행한다는 사실이 업무 자료에 대한 OS 권한을 없애지는 않는다. root 소유 설치 파일·권한 검사와 허용된 경로/명령 인터페이스를 함께 적용한다.

## 복구와 시간

처음 서비스 재시작을 요청하기 전부터 단조 경과를 기록한다. 후보 90초(명령 30/확인 60), 복구 180초(명령 60/확인 120), 마무리 30초다. 명령은 프로세스 그룹까지 한정 종료하며 systemd에 남은 job은 별도로 취소/종료 확인한다. 복구는 프록시 중지→후보 종료 확인→A 설정 고정→두 대상의 한정 reset-failed→앱 A 확인→프록시 A 기동 순서다. 초기화/기동이 불확실하면 반복하지 않고 수동 대응으로 끝낸다.

수동 대응 때 자동 관리자 작업 notify-me-release-<job>.service가 inactive/failed인지 먼저 확인한다. 필요하면 해당 관리자 작업만 stop하고 상태를 재확인한다. jobs/<job>/manual-approval.json에 별도 승인 id, scope=manual-recovery, release=A를 기록한 뒤 recover를 실행한다. 같은 수동 승인 ID는 다시 사용하지 않는다. 자동 작업과 동일 flock을 사용하며 새 수동 작업의 시간을 자동 300초 성공으로 소급하지 않는다.

시작 제한 초기화는 대상별 한 번씩 요청한다. 이미 unload되어 카운터가 없는 대상은 고정 언어의 정확한 해당 unit 진단과 종료 코드만 무해한 결과로 처리한다. 권한 거부·다른 unit·다른 오류는 무시하지 않는다. 중단 후 복구 재개에서도 원래 마감 안에 자기 임시 설정을 정리하고, 정리 실패는 그대로 남긴다.

DB·계정·키·권위 볼륨·백업을 복원/초기화하는 명령은 없다. 실패 시 기존 자료와 증거를 보존한다. 공개 로그에는 고정 결과/오류 분류만 남기고 환경·업무 데이터·원본 설정을 출력하지 않는다.

## 적용 전 남은 조건

실제 systemd/Caddy의 비운영 시험은 `node scripts/ds030-rehearse.mjs --run`으로 분리한다. 새 시험 ID가 자동 생성되며 `--run <새-ID> [success|failed|interrupted]`로 특정 사례도 지정할 수 있다. 일반 권한·전용 이름/루트·loopback 43443/43444·합성 HTTP 앱만 사용하며 운영용 CLI는 시험 적용부를 가져오지 않는다. 같은 작업·기존 unit·경로·포트·관리자 환경에 충돌이 있으면 거부한다. 자기 생성 unit만 정리하며 원격 CI에서 이 실제 호스트 시험을 자동 실행하지 않는다.

로직 시험·합성 리허설과 실제 관리자 권한·제품 ARM64·부팅·운영 300초 실측은 다르다. 초기 이관에는 현재 화면을 보존하는 A의 기동/자료 호환 증거와 명시적 원본 PID/실행·프록시 경로/해시, initialBaselineAcknowledged가 필요하다. 이를 현재 API 메모리의 동일 버전 증거로 해석하지 않는다. 실제 관리자 설치·서비스 변경은 구체 적용 승인 뒤에만 수행한다. 환경 준비 기록의 검증 보고서와 설치·복구 절차를 함께 확인한다.
