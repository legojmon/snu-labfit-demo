(() => {
  "use strict";

  const LF = window.LF;
  const { esc, byId } = LF;
  const publicContacts = new Set(["동계 과제 담당조교 공개", "연구실 창구 공개"]);
  let selectedDepartment = "";

  const departments = new Map();
  for (const lab of LF.labs) {
    if (!departments.has(lab.department)) departments.set(lab.department, []);
    departments.get(lab.department).push(lab);
  }
  const departmentStats = [...departments].map(([department, items]) => ({
    department, total: items.length, open: items.filter(lab => publicContacts.has(lab.contact)).length,
  })).sort((a, b) => b.total - a.total || a.department.localeCompare(b.department, "ko"));

  function bars(entries, empty) {
    if (!entries.length) return `<p class="muted small">${empty}</p>`;
    const max = Math.max(...entries.map(([, count]) => count));
    return `<ul class="mini-bars">${entries.map(([label, count]) => `<li><span>${esc(label)}</span><span class="bar" aria-hidden="true"><span style="width:${count / max * 100}%"></span></span><span>${count}</span></li>`).join("")}</ul>`;
  }

  function renderDashboard() {
    const view = byId("admin-dashboard-view");
    const totalOpen = departmentStats.reduce((sum, item) => sum + item.open, 0);
    const eceLabs = LF.directory.filter(record => record.kind === "lab" && record.college === "공과대학" && /전기·?정보/.test(record.department)).length;
    const missing = LF.tasks.filter(task => task.requirementType === "미기재").length;
    const none = LF.tasks.filter(task => task.requirementType === "없음").length;
    const approved = LF.tasks.reduce((sum, task) => sum + LF.card(task).filter(row => row.state === "승인").length, 0);
    const failures = {};
    let lookups = 0;
    for (const entry of LF.state.logs) {
      if (entry.count == null) continue;
      lookups++;
      for (const [key, count] of Object.entries(entry.failures || {})) failures[key] = (failures[key] || 0) + count;
    }
    const questionFields = {};
    for (const item of LF.questions()) questionFields[item.field] = (questionFields[item.field] || 0) + 1;
    const sample = LF.demo.연구인턴십_신청선발_예시?.[0];
    const tile = (label, value, note) => `<div><dt>${label}</dt><dd>${value}</dd>${note ? `<p class="muted small">${note}</p>` : ""}</div>`;
    view.innerHTML = `
      <div class="view-bar"><h1>공대 연구참여 현황</h1><span class="muted small">2026 동계 · 연구실 조사 2026.11.23.</span></div>
      <dl class="kpis">
        ${tile("학부생 창구 공개", `${Math.round(100 * totalOpen / LF.labs.length)}%`, `${totalOpen}/${LF.labs.length}곳 · 공대 9개 학부·학과`)}
        ${tile("과제 개방률", `${Math.round(100 * LF.tasksByLab.size / eceLabs)}%`, `전기정보 ${LF.tasksByLab.size}/${eceLabs}곳`)}
        ${tile("선이수 미기재", `${Math.round(100 * missing / LF.tasks.length)}%`, `${missing}/${LF.tasks.length}건`)}
        ${tile("과제 카드 공개 항목", `${Math.round(100 * approved / (LF.tasks.length * 14))}%`, `${approved}/${LF.tasks.length * 14}칸`)}
      </dl>
      <div class="dashboard-layout">
        <section>
          <h2 class="section-title">학부·학과별 학부생 창구 공개</h2>
          <div class="coverage-chart">
            ${departmentStats.map(({ department, total, open }) => {
              const share = 100 * open / total;
              return `<button class="coverage-bar" type="button" data-department="${esc(department)}" aria-expanded="${department === selectedDepartment}">
                <span>${esc(department)}</span><span class="coverage-track" aria-hidden="true"><span class="coverage-fill" style="width:${share}%"></span></span><span>${open}/${total} · ${Math.round(share)}%</span>
              </button>`;
            }).join("")}
          </div>
          <div id="department-labs" class="department-labs" hidden>
            <div class="toolbar"><h3 id="department-labs-title"></h3><label class="field"><span class="visually-hidden">연구실 검색</span><input id="department-lab-search" type="search" placeholder="연구실, 지도교수, 창구"></label><span id="department-lab-count" class="muted small"></span></div>
            <div class="table-wrap"><table><thead><tr><th scope="col">연구실</th><th scope="col">지도교수</th><th scope="col">학부생 창구</th></tr></thead><tbody id="department-labs-rows"></tbody></table></div>
          </div>
        </section>
        <div class="dashboard-side">
          <section>
            <h2 class="section-title">선이수 요건 표기 <span class="muted small">전기정보 ${LF.tasks.length}건</span></h2>
            ${bars([["구체 요건", LF.tasks.length - missing - none], ["없음", none], ["미기재(-)", missing]], "")}
          </section>
          <section>
            <h2 class="section-title">조회에서 부족했던 요건 <span class="muted small">조회 ${lookups}회</span></h2>
            ${bars(Object.entries(failures).sort((a, b) => b[1] - a[1]).slice(0, 6), "학생 조회가 쌓이면 표시됩니다.")}
          </section>
          <section>
            <h2 class="section-title">학생 질문 항목</h2>
            ${bars(Object.entries(questionFields).sort((a, b) => b[1] - a[1]).slice(0, 6), "질문이 없습니다.")}
          </section>
          <section>
            <h2 class="section-title">지원·선발 <span class="muted small">공대 데이터 연결 필요</span></h2>
            <table class="compact-table"><tbody>
              <tr><th scope="row">과제</th><td>${LF.tasks.length}건</td></tr>
              <tr><th scope="row">선발 인원</th><td>${esc(sample?.선발수 ?? 13)}명</td></tr>
              <tr><th scope="row">지원자</th><td>39명 ${LF.sampleLabel}</td></tr>
              <tr><th scope="row">경쟁률</th><td>3.0:1 ${LF.sampleLabel}</td></tr>
            </tbody></table>
          </section>
        </div>
      </div>`;
    if (selectedDepartment) renderDepartmentLabs();
  }

  function renderDepartmentLabs() {
    const view = byId("admin-dashboard-view");
    const list = view.querySelector("#department-labs");
    list.hidden = !selectedDepartment;
    if (!selectedDepartment) return;
    const query = view.querySelector("#department-lab-search").value.trim().normalize("NFKC").toLowerCase();
    const items = departments.get(selectedDepartment);
    const visible = items.filter(lab => [lab.name, lab.professor, lab.contact].some(value => String(value ?? "").normalize("NFKC").toLowerCase().includes(query)));
    view.querySelector("#department-labs-title").textContent = selectedDepartment;
    view.querySelector("#department-lab-count").textContent = `${visible.length}/${items.length}곳`;
    view.querySelector("#department-labs-rows").innerHTML = visible.length
      ? visible.map(lab => `<tr><th scope="row">${esc(lab.name)}</th><td>${esc(lab.professor || "미기재")}</td><td class="${publicContacts.has(lab.contact) ? "status-pass" : ""}">${esc(lab.contact)}</td></tr>`).join("")
      : '<tr><td colspan="3">일치하는 연구실이 없습니다.</td></tr>';
  }

  byId("admin-dashboard-view").addEventListener("click", event => {
    const button = event.target.closest("button[data-department]");
    if (!button) return;
    selectedDepartment = selectedDepartment === button.dataset.department ? "" : button.dataset.department;
    byId("admin-dashboard-view").querySelectorAll("[data-department]").forEach(item =>
      item.setAttribute("aria-expanded", String(item.dataset.department === selectedDepartment)));
    const search = byId("department-lab-search");
    if (search) search.value = "";
    renderDepartmentLabs();
    if (selectedDepartment) byId("department-labs").scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
  byId("admin-dashboard-view").addEventListener("input", event => {
    if (event.target.id === "department-lab-search") renderDepartmentLabs();
  });

  function conditionText(conditions) {
    if (!conditions) return "—";
    const parts = [];
    if (conditions.fromProfile) parts.push(`학사 정보(이수 ${conditions.courses.length})`);
    else if (conditions.courses.length) parts.push(conditions.courses.join(", "));
    if (conditions.hours != null) parts.push(`주 ${conditions.hours}시간`);
    if (conditions.days?.length) parts.push(conditions.days.join("·") + "요일");
    if (conditions.lab) parts.push(LF.tasksByLab.get(conditions.lab)?.[0].professor + " 교수");
    if (conditions.topics?.length) parts.push("주제 " + conditions.topics.join("·"));
    if (conditions.requirement === "none") parts.push("요건 없음");
    if (conditions.requirement === "specified") parts.push("요건 있음");
    return parts.join(" · ") || "조건 없음";
  }

  function renderLog() {
    const view = byId("admin-log-view");
    const logs = LF.state.logs;
    const evaluation = LF.evaluation;
    view.innerHTML = `
      <div class="view-bar"><h1>조회 기록</h1><span class="muted small">이 브라우저에 저장 · SQLite ${esc(LF.sqliteVersion)}</span>${logs.length ? '<button type="button" class="text-button" data-clear-log>비우기</button>' : ""}</div>
      ${logs.length ? `<div class="table-wrap"><table class="log-table">
        <thead><tr><th scope="col">시각</th><th scope="col">입력</th><th scope="col">적용 조건</th><th scope="col">결과</th><th scope="col">근거</th></tr></thead>
        <tbody>${logs.map((entry, index) => `<tr>
          <td class="nowrap">${esc(LF.timeLabel(entry.at))}</td>
          <td>${esc(entry.text)}</td>
          <td>${entry.intent ? `<span class="muted">${esc(entry.intent)}</span>` : esc(conditionText(entry.conditions))}</td>
          <td class="nowrap">${entry.count == null ? "—" : entry.count + "건"}${entry.ms != null ? `<div class="muted small">${entry.ms}ms</div>` : ""}</td>
          <td>${entry.params ? `<button type="button" class="text-button" data-sql="${index}">조회 근거</button>` : "-"}</td>
        </tr>`).join("")}</tbody></table></div>`
        : '<p class="empty">학생 화면의 과제 찾기에서 조회하면 이곳에 쌓입니다.</p>'}
      ${evaluation ? `<section class="eval">
        <h2 class="section-title">조건 추출 검증 <span class="muted small">${esc(evaluation.date)} · 시험 세트 ${evaluation.total}문항</span></h2>
        <dl class="kpis small-kpis">
          <div><dt>조건 추출 일치</dt><dd>${evaluation.conditionMatch}/${evaluation.total}</dd></div>
          <div><dt>결과 목록 일치</dt><dd>${evaluation.resultMatch}/${evaluation.total}</dd></div>
          <div><dt>응답 시간 중앙값</dt><dd>${evaluation.medianMs}ms</dd></div>
        </dl>
        ${evaluation.dev ? `<p class="muted small">개발 세트 ${evaluation.dev.total}문항 1차 측정: 조건 ${evaluation.dev.conditionMatch}/${evaluation.dev.total} · 결과 ${evaluation.dev.resultMatch}/${evaluation.dev.total}. 틀린 유형을 고친 뒤 새로 쓴 시험 세트로 다시 측정했습니다.</p>` : ""}
        <div class="table-wrap"><table><thead><tr><th scope="col">유형</th><th scope="col">문항</th><th scope="col">조건 일치</th><th scope="col">결과 일치</th></tr></thead>
          <tbody>${evaluation.byType.map(row => `<tr><th scope="row">${esc(row.type)}</th><td>${row.total}</td><td>${row.conditionMatch}</td><td>${row.resultMatch}</td></tr>`).join("")}</tbody></table></div>
        ${evaluation.misses?.length ? `<details><summary>틀린 문항 ${evaluation.misses.length}건</summary><ul class="plain-list small">${evaluation.misses.map(item => `<li>${esc(item.text)} <span class="muted">· ${esc(item.reason)}</span></li>`).join("")}</ul></details>` : ""}
      </section>` : ""}`;
  }

  byId("admin-log-view").addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-clear-log")) {
      LF.state.logs = [];
      LF.emit("logs");
      return;
    }
    if (button.dataset.sql != null) {
      const entry = LF.state.logs[Number(button.dataset.sql)];
      if (!entry?.params) return;
      const statement = entry.sql || LF.sql;
      const dialog = LF.openDialog("modal", `
        <div class="modal-head"><h2 id="modal-title">조회 근거</h2>
          <button type="button" class="close" data-close aria-label="닫기">×</button></div>
        <div class="modal-body sql-detail">
          <dl class="query-explanation">
            <div><dt>입력</dt><dd>${esc(entry.text)}</dd></div>
            <div><dt>적용 조건</dt><dd>${esc(conditionText(entry.conditions))}</dd></div>
            <div><dt>결과</dt><dd>${entry.count == null ? "-" : esc(entry.count) + "건"}${entry.ms != null ? " · " + esc(entry.ms) + "ms" : ""}</dd></div>
          </dl>
          <details><summary>${entry.sql ? "실행 SQL" : "현재 SQL 틀"}</summary>
            <button type="button" class="text-button sql-copy" data-copy-sql>복사</button>
            <pre class="code">${esc(statement.trim())}</pre>
          </details>
          <details><summary>기록된 바인딩 값</summary>
            <pre class="code">${esc(JSON.stringify(entry.params, null, 2))}</pre>
          </details>
        </div>`);
      dialog.querySelector("[data-copy-sql]").addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(statement.trim());
          LF.toast("SQL을 복사했습니다");
        } catch {
          const range = document.createRange();
          range.selectNodeContents(dialog.querySelector(".code"));
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
        }
      });
    }
  });

  function renderData() {
    const view = byId("admin-data-view");
    const counts = new Map();
    for (const record of LF.directory) {
      const key = record.college;
      if (!counts.has(key)) counts.set(key, { lab: 0, institute: 0, photo: 0 });
      const item = counts.get(key);
      item[record.kind]++;
      if (record.photo) item.photo++;
    }
    const labCount = LF.directory.filter(record => record.kind === "lab").length;
    const sources = [
      ["공대 연구인턴십 사업 공고", "2025~2026 회차", "기간, 최소 시간, 지원금", LF.links.engineering],
      ["학부별 접수 공지", "컴퓨터·전기정보·화학생물", "마감, 제출처", LF.links.proposal],
      ["동계 과제 제안표", `전기정보 ${LF.tasksByLab.size}곳 · ${LF.tasks.length}건`, "과제명, 선이수, 담당조교", LF.links.proposal],
      ["공대 연구실 창구 조사", `9개 학부·학과 ${LF.labs.length}곳`, "학부생 연락 창구", ""],
      ["서울대 연구실 목록", `연구실 ${labCount.toLocaleString("ko-KR")}곳 · 연구기관 ${(LF.directory.length - labCount).toLocaleString("ko-KR")}곳`, "연구실명, 교수, 홈페이지, 사진", ""],
    ];
    const plans = [
      ["D1", "연구인턴십 신청·선발 집계", "공대 학생지원·학부 행정실", "과제별 지원자 수, 경쟁률", "집계값만"],
      ["D2", "학과별 제안표 원본", "학부 행정실", "PDF 추출 없이 공대 전체 과제", "공개 범위 협의"],
      ["D3", "학생 이수 과목·성적", "학사 시스템", "로그인만으로 요건 자동 대조", "본인 화면에서만"],
      ["D4", "학부 홈페이지 연구실 목록", "정보화지원실", "학기마다 자동 갱신", "공개 정보"],
      ["D5", "SNU 통합 로그인", "본부 정보화", "학생·연구실·관리자 권한 분리", "계정 식별자만"],
    ];
    view.innerHTML = `
      <div class="view-bar"><h1>데이터</h1></div>
      <section><h2 class="section-title">공개 자료</h2>
        <div class="table-wrap"><table><thead><tr><th scope="col">자료</th><th scope="col">수집 범위</th><th scope="col">가져오는 값</th></tr></thead>
        <tbody>${sources.map(([name, scope, value, url]) => `<tr><th scope="row">${url ? LF.link(name, url) : esc(name)}</th><td>${esc(scope)}</td><td>${esc(value)}</td></tr>`).join("")}</tbody></table></div>
      </section>
      <section><h2 class="section-title">공과대학 데이터 연결</h2>
        <div class="table-wrap"><table><thead><tr><th scope="col"></th><th scope="col">데이터</th><th scope="col">보유 예상</th><th scope="col">연결하면</th><th scope="col">개인정보</th></tr></thead>
        <tbody>${plans.map(row => `<tr><th scope="row">${row[0]}</th>${row.slice(1).map(cell => `<td>${esc(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
      </section>
      <section><h2 class="section-title">대학별 수록 현황</h2>
        <div class="table-wrap"><table><thead><tr><th scope="col">대학·기관</th><th scope="col">연구실</th><th scope="col">연구기관</th><th scope="col">사진</th></tr></thead>
        <tbody>${[...counts].sort((a, b) => (b[1].lab + b[1].institute) - (a[1].lab + a[1].institute)).map(([college, item]) =>
          `<tr><th scope="row">${esc(college)}</th><td>${item.lab}</td><td>${item.institute}</td><td>${item.photo}</td></tr>`).join("")}</tbody></table></div>
      </section>`;
  }

  LF.on("logs", () => { renderLog(); renderDashboard(); });
  LF.on("questions", renderDashboard);
  LF.on("card", renderDashboard);
  LF.on("ready", renderLog);

  LF.admin = { render() { renderDashboard(); renderLog(); renderData(); } };
})();
