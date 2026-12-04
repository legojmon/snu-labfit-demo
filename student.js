(() => {
  "use strict";

  const LF = window.LF;
  const { esc, byId } = LF;
  const defaultCompare = [20, 23, 21].map(id => LF.taskById.get(id)?.lab).filter(Boolean);
  const comparedTask = new Map();
  const researchRequests = new Map();

  function myConditions() {
    return LF.profileConditions() ? { ...LF.emptyConditions(), ...LF.profileConditions() } : null;
  }

  function photo(record, className) {
    if (!record?.photo) return "";
    return `<img class="${className}" src="./catalog/${esc(record.photo)}" alt="" loading="lazy" decoding="async">`;
  }

  function researchPath(record) {
    const path = record.packet?.research;
    return record.kind === "lab" && typeof path === "string" &&
      /^catalog\/packets\/lab-[0-9a-f]{16}\/research\.json$/.test(path) ? "./" + path : "";
  }

  function paperUrl(raw) {
    if (typeof raw !== "string") return "";
    try {
      const url = new URL(raw);
      return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password ? url.href : "";
    } catch {
      return "";
    }
  }

  function paperKeys(paper) {
    if (!paper?.title) return [];
    const title = paper.title.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    const doi = [paper.doi, paper.url, paper.source].filter(value => typeof value === "string")
      .map(value => value.match(/10\.\d{4,9}\/[\w.()%/-]+/i)?.[0]).find(Boolean)?.toLowerCase();
    return [title, doi].filter(Boolean);
  }

  function archivePapers(path) {
    if (!researchRequests.has(path)) {
      const request = fetch(path, { mode: "same-origin", redirect: "error" }).then(response => {
        if (!response.ok) throw new Error("Research packet could not be loaded");
        return response.json();
      }).then(data => {
        if (!Array.isArray(data?.papers)) throw new Error("Invalid research packet");
        return data.papers;
      }).catch(error => {
        researchRequests.delete(path);
        throw error;
      });
      researchRequests.set(path, request);
    }
    return researchRequests.get(path);
  }

  function paperNotes(paper) {
    const summary = typeof paper.summary === "string" ? paper.summary.trim() : "";
    const source = paperUrl(paper.source);
    return `${summary ? `<p>${esc(summary)}</p>` : ""}${source ? `<p class="small">${LF.link(summary ? "초록 출처" : "서지 출처", source)}</p>` : ""}`;
  }

  async function renderArchive(path, target, original, originalNotes) {
    if (!path || !target) return;
    try {
      const papers = await archivePapers(path);
      if (!target.isConnected) return;
      const originalKeys = paperKeys(original);
      const seen = new Set(originalKeys);
      const items = [];
      for (const paper of papers) {
        if (typeof paper?.title !== "string" || !paper.title.trim()) continue;
        const url = paperUrl(paper.url);
        if (!url) continue;
        const keys = paperKeys(paper);
        if (keys.some(key => seen.has(key))) {
          if (originalNotes && typeof paper.summary === "string" && paper.summary.trim() &&
              keys.some(key => originalKeys.includes(key)) && !originalNotes.hasChildNodes()) {
            originalNotes.innerHTML = paperNotes(paper);
          }
          continue;
        }
        keys.forEach(key => seen.add(key));
        const venue = typeof paper.venue === "string" ? paper.venue : "";
        const year = /^\d{4}$/.test(String(paper.year)) ? String(paper.year) : "";
        const relationship = paper.relationship === "faculty_affiliated" ? "교수 연구 실적" : "연구실 공개 논문";
        items.push(`<li><h4>${LF.link(paper.title, url)}</h4>
          <p class="muted small">${esc([venue, year, relationship].filter(Boolean).join(" · "))}</p>
          ${paperNotes(paper)}</li>`);
      }
      target.innerHTML = items.length ? `<ul class="archive-papers">${items.join("")}</ul>` : "";
      if (!items.length && !original) target.textContent = "표시할 대표 논문이 없습니다.";
    } catch {
      if (target.isConnected) target.textContent = "논문을 불러오지 못했습니다. 연구실을 다시 열면 재시도합니다.";
    }
  }

  /* ---------- 연구실 상세 (오른쪽 패널) ---------- */
  function openLab(target) {
    const record = typeof target === "string" ? LF.directoryByLab.get(target) || { name: target, kind: "lab", department: "전기정보공학부" } : target;
    const lab = typeof target === "string" ? target : LF.labForRecord(record);
    const tasks = lab ? LF.tasksByLab.get(lab) || [] : [];
    const professor = tasks[0]?.professor || record.professor;
    const contact = LF.contactFor(record.department, record.name, record.professor) ||
      (lab ? LF.contactFor("전기정보공학부", lab, professor) : null);
    const paper = LF.research[professor];
    const profile = LF.profiles[professor];
    const archive = researchPath(record);
    const conditions = myConditions();
    const saved = LF.state.saved.includes(record.name);
    const site = record.website || profile?.[1] || "";
    const taskRows = tasks.map(task => {
      const status = conditions ? LF.statusText(LF.evaluateTask(task, conditions).status) : "";
      return `<li><button type="button" class="task-row" data-open-task="${task.id}">
        <span class="task-head"><span class="task-title">${esc(task.title)}</span>
        <span class="task-lab">${esc(task.requirementType === "미기재" ? "선이수 미기재" : task.requirementType === "없음" ? "선이수 없음" : task.requirementText)} · ${esc(task.quota)}</span></span>${status}</button></li>`;
    }).join("");
    const panel = LF.openDialog("panel", `
      <div class="panel-head">
        <button type="button" class="close" data-close aria-label="닫기">×</button>
      </div>
      <div class="panel-body">
        <div class="lab-hero">
          ${photo(record, "lab-hero-photo")}
          <div>
            <p class="muted">${esc(record.department || record.college || "")}</p>
            <h2 id="panel-title">${esc(professor ? professor + " 교수" : record.name)}</h2>
            ${professor ? `<p>${esc(record.name)}</p>` : ""}
            <div class="resource-links">
              ${site ? LF.link("홈페이지", site) : ""}
              ${profile ? LF.link("교수 프로필", LF.profileLink(profile[0])) : ""}
              ${!site && record.source ? LF.link("출처", record.source) : ""}
              ${window.LabDirectory?.packetLink?.(record)?.outerHTML || ""}
            </div>
          </div>
        </div>
        <div class="panel-actions">
          <button type="button" data-save="${esc(record.name)}" aria-pressed="${saved}">${saved ? "저장됨" : "저장"}</button>
          ${tasks.length ? `<button type="button" data-compare-lab="${esc(lab)}" aria-pressed="${LF.state.compare.includes(lab)}">${LF.state.compare.includes(lab) ? "비교에서 빼기" : "비교에 추가"}</button>` : ""}
        </div>
        ${tasks.length ? `<section><h3>2026 동계 과제 ${tasks.length}건</h3>${conditions ? "" : '<p class="muted small">로그인하면 내 이수 과목으로 판정합니다.</p>'}<ul class="plain-list">${taskRows}</ul></section>` : ""}
        ${paper || archive ? `<section><h3>대표 연구</h3>
          ${paper ? `<div class="original-research">
            <p>${esc(paper.topic)}</p>
            <p class="small">${LF.link(paper.title, paper.url, ' lang="en"')}</p>
            <p class="muted small">${esc(paper.journal)}</p>
            <div data-original-notes></div>
            <div class="resource-links">${profile ? LF.link("소개 포스터", LF.profileLink(profile[0], "download") + (paper.posterSuffix || "")) : ""}${paper.preprint ? LF.link("논문 PDF", paper.preprint) : ""}</div>
          </div>` : ""}
          ${archive ? '<div class="archive-research" data-archive-research aria-live="polite">논문을 불러오는 중입니다.</div>' : ""}
        </section>` : ""}
        ${record.kind === "lab" ? `<section><h3>학부생 문의 창구</h3>
          <p>${contact ? esc(contact.contact) : '<span class="muted">조사 범위 밖</span>'}</p>
          ${contact ? `<p class="muted small">${esc(contact.verified)} 확인</p>` : ""}
          ${tasks.length ? '<p class="small">과제 카드에서 담당조교에게 질문할 수 있습니다.</p>' : ""}
        </section>` : ""}
      </div>`);
    renderArchive(archive, panel.querySelector("[data-archive-research]"), paper, panel.querySelector("[data-original-notes]"));
  }

  /* ---------- 과제 카드 (학생 화면) ---------- */
  function openTask(id) {
    const task = LF.taskById.get(Number(id));
    if (!task) return;
    const conditions = myConditions();
    const result = conditions ? LF.evaluateTask(task, conditions) : null;
    const rows = LF.card(task);
    const answers = LF.questions().filter(item => item.taskId === task.id && item.answer && item.public);
    const field = (row, index) => {
      if (row.ai) {
        return `<tr><th scope="row">${esc(LF.fieldNames[index])}</th><td><details class="ai-note"><summary>AI 추정 보기</summary>
          <p>${esc(row.value)}</p><p class="muted small">근거 ${LF.link("논문", row.url)} · “${esc(row.quote || "")}”</p></details></td>
          <td><button type="button" class="text-button" data-ask="${task.id}" data-field="${index}">질문</button></td></tr>`;
      }
      const confirmed = row.state === "승인" && row.value;
      return `<tr><th scope="row">${esc(LF.fieldNames[index])}</th>
        <td>${confirmed ? esc(row.value) + (row.source ? ` <span class="muted small">${row.url ? LF.link(row.source, row.url) : esc(row.source)}</span>` : "") : '<span class="muted">연구실 확인 전</span>'}
        ${row.sample && !confirmed ? "" : ""}${row.sample && index === 9 ? `<div class="muted small">${esc(row.sample)} ${LF.sampleLabel}</div>` : ""}</td>
        <td>${confirmed ? "" : `<button type="button" class="text-button" data-ask="${task.id}" data-field="${index}">질문</button>`}</td></tr>`;
    };
    LF.openDialog("modal", `
      <div class="modal-head">
        <div><p class="muted">${esc(task.professor)} 교수 · ${esc(task.lab)}</p><h2 id="modal-title">${esc(task.title)}</h2></div>
        <button type="button" class="close" data-close aria-label="닫기">×</button>
      </div>
      <div class="modal-body">
        ${result ? `<section><h3>내 조건 ${LF.statusText(result.status)}</h3><ul class="check-list">${result.rows.map(item =>
          `<li>${LF.statusText(item.status)} ${esc(item.label === "대면 요일" ? "대면 " + item.actual : item.requirement)}${item.detail ? ` <span class="muted">· ${esc(item.detail)}</span>` : ""}</li>`).join("")}</ul></section>` :
          `<p class="muted">로그인하면 이수 과목과 성적으로 요건을 판정합니다. <button type="button" class="text-button" data-action="login">로그인</button></p>`}
        <section><h3>과제 카드</h3>
          <div class="table-wrap"><table class="card-table"><tbody>${rows.map(field).join("")}</tbody></table></div>
        </section>
        ${answers.length ? `<section><h3>공개 답변 ${answers.length}건</h3><ul class="qa-list">${answers.map(item =>
          `<li><p class="q">${esc(item.text)}</p><p class="a">${esc(item.answer)}</p><p class="muted small">${esc(item.field)} · 담당조교</p></li>`).join("")}</ul></section>` : ""}
        <div class="row-actions">
          <button type="button" class="primary-button" data-ask="${task.id}">질문하기</button>
          <button type="button" data-compare-lab="${esc(task.lab)}" aria-pressed="${LF.state.compare.includes(task.lab)}">${LF.state.compare.includes(task.lab) ? "비교에서 빼기" : "비교에 추가"}</button>
        </div>
      </div>`);
  }

  /* ---------- 질문하기 ---------- */
  function openAsk(id, fieldIndex) {
    const task = LF.taskById.get(Number(id));
    if (!task) return;
    const fields = [4, 8, 2, 3, 5, 6].map(index => LF.fieldNames[index]);
    const chosen = fieldIndex != null ? LF.fieldNames[Number(fieldIndex)] : fields[0];
    const options = [...new Set([chosen, ...fields])];
    LF.openDialog("modal", `
      <form method="dialog" class="ask-form" id="ask-form">
        <div class="modal-head">
          <div><p class="muted">${esc(task.professor)} 교수 · ${esc(task.title)}</p><h2 id="modal-title">담당조교에게 질문</h2></div>
          <button type="button" class="close" data-close aria-label="닫기">×</button>
        </div>
        <div class="modal-body">
          <label class="field">항목<select name="field">${options.map(name => `<option${name === chosen ? " selected" : ""}>${esc(name)}</option>`).join("")}</select></label>
          <label class="field">질문<textarea name="text" rows="4" maxlength="400" required placeholder="예: 목요일에만 대면이 가능한데 지원해도 되나요?"></textarea></label>
          <p class="muted small">질문과 답변은 이 브라우저에 저장됩니다.</p>
          <div class="row-actions end"><button type="button" data-close>취소</button><button type="submit" class="primary-button">보내기</button></div>
        </div>
      </form>`);
    const form = byId("ask-form");
    form.elements.namedItem("text").focus();
    form.addEventListener("submit", event => {
      event.preventDefault();
      const data = new FormData(event.target);
      const text = String(data.get("text") || "").trim();
      if (!text) return;
      LF.askQuestion(task.id, String(data.get("field")), text);
      LF.closeDialog("modal");
      LF.toast("질문을 저장했습니다");
    });
  }

  /* ---------- 로그인 (시연) ---------- */
  function openLogin() {
    LF.openDialog("modal", `
      <div class="modal-head">
        <div><h2 id="modal-title">SNU 계정으로 로그인</h2></div>
        <button type="button" class="close" data-close aria-label="닫기">×</button>
      </div>
      <div class="modal-body">
        <p>LabFit이 학사 정보에서 다음 항목을 읽습니다.</p>
        <ul class="check-list">
          <li>소속 학부와 학년</li>
          <li>이수 과목과 성적, 이번 학기 수강 과목</li>
        </ul>
        <p class="muted small">성적은 내 화면에서 요건 대조에만 쓰고 연구실에 전달하지 않습니다. 로그아웃하면 지워집니다.</p>
        <p class="demo-note">시연용 가상 학생 계정으로 로그인합니다. ${LF.sampleLabel}</p>
        <div class="row-actions end"><button type="button" data-close>취소</button><button type="button" class="primary-button" data-action="login-confirm">동의하고 로그인</button></div>
      </div>`);
  }
  function signIn() {
    LF.state.signedIn = true;
    LF.state.useProfile = true;
    LF.closeDialog("modal");
    LF.emit("profile");
    LF.toast("학사 정보를 불러왔습니다");
  }
  function signOut() {
    Object.assign(LF.state, { signedIn: false, memo: null, hours: null, days: null });
    LF.emit("profile");
  }

  /* ---------- 비교 ---------- */
  function compareLabs() {
    const chosen = LF.state.compare.filter(lab => LF.tasksByLab.has(lab));
    for (const lab of defaultCompare) if (chosen.length < 3 && !chosen.includes(lab)) chosen.push(lab);
    return chosen.slice(0, 3);
  }

  function renderCompare() {
    const view = byId("compare-view");
    const conditions = myConditions() || LF.emptyConditions();
    const choices = compareLabs();
    const labNames = [...LF.tasksByLab.keys()];
    const selected = choices.map(lab => LF.taskById.get(comparedTask.get(lab)) || LF.tasksByLab.get(lab)[0]);
    const row = (label, cell) => `<tr><th scope="row">${label}</th>${selected.map((task, index) => `<td>${cell(task, index)}</td>`).join("")}</tr>`;
    const resources = professor => {
      const profile = LF.profiles[professor];
      const paper = LF.research[professor];
      const linksHtml = profile ? `<div class="resource-links">${LF.link("홈페이지", profile[1])} ${LF.link("교수 프로필", LF.profileLink(profile[0]))}</div>` : "";
      return paper ? `<details class="research-details"><summary>${esc(paper.topic)}</summary>
        <p>${LF.link(paper.title, paper.url, ' lang="en"')}</p><p class="muted small">${esc(paper.journal)}</p>
        <div class="resource-links">${LF.link("소개 포스터", LF.profileLink(profile[0], "download") + (paper.posterSuffix || ""))}${paper.preprint ? " " + LF.link("논문 PDF", paper.preprint) : ""}</div>
        ${linksHtml}</details>` : linksHtml;
    };
    view.innerHTML = `
      <div class="view-bar"><h1>연구실 비교</h1>${LF.state.signedIn ? "" : '<button type="button" class="text-button" data-action="login">로그인하고 내 조건으로 비교</button>'}</div>
      <div class="form-grid compare-choices">
        ${choices.map((name, index) => `<label class="field"><span class="visually-hidden">비교 연구실 ${index + 1}</span><select data-lab-slot="${index}">${labNames.map(label =>
          `<option value="${esc(label)}"${label === name ? " selected" : ""}${choices.includes(label) && label !== name ? " disabled" : ""}>${esc(LF.tasksByLab.get(label)[0].professor)} · ${esc(label)}</option>`).join("")}</select></label>`).join("")}
      </div>
      <div class="table-wrap">
        <table class="compare-table">
          <thead><tr><th scope="col"></th>${selected.map(task => {
            const record = LF.directoryByLab.get(task.lab);
            return `<th scope="col"><button type="button" class="compare-head" data-open-lab="${esc(task.lab)}">${photo(record, "compare-photo")}<span><strong>${esc(task.professor)} 교수</strong><span class="comparison-lab">${esc(task.lab)}</span></span></button></th>`;
          }).join("")}</tr></thead>
          <tbody>
            ${row("연구 자료", task => resources(task.professor))}
            ${row("과제", (task, index) => {
              const items = LF.tasksByLab.get(task.lab);
              return items.length === 1 ? `<button type="button" class="link-button" data-open-task="${task.id}">${esc(task.title)}</button>`
                : `<select aria-label="${esc(task.professor)} 교수 연구실 과제" data-task-slot="${index}">${items.map(item => `<option value="${item.id}"${item.id === task.id ? " selected" : ""}>${esc(item.title)}</option>`).join("")}</select>
                   <button type="button" class="text-button" data-open-task="${task.id}">카드 보기</button>`;
            })}
            ${row("준비 요건", task => esc(task.requirementType === "미기재" ? "미기재 · 연구실에 확인" : task.requirementText))}
            ${row("내 조건", task => {
              if (!myConditions()) return '<span class="muted">로그인 후 판정</span>';
              const result = LF.evaluateTask(task, conditions);
              return `${LF.statusText(result.status)}<ul class="compare-checks">${result.rows.filter(item => item.status !== "pass").map(item =>
                `<li>${LF.statusText(item.status)} ${esc(item.detail || item.label)}</li>`).join("")}</ul>`;
            })}
            ${row("모집 인원", task => esc(task.quota))}
            ${row("첫 주 업무", task => {
              const value = LF.card(task)[4];
              return value.state === "승인" && value.value ? esc(value.value) : `<button type="button" class="text-button" data-ask="${task.id}" data-field="4">연구실에 질문</button>`;
            })}
            ${row("대면 요일", task => {
              const value = LF.card(task)[8];
              return value.state === "승인" && value.value ? esc(value.value) : `<button type="button" class="text-button" data-ask="${task.id}" data-field="8">연구실에 질문</button>`;
            })}
          </tbody>
        </table>
      </div>`;
  }

  byId("compare-view").addEventListener("change", event => {
    const select = event.target;
    if (select.dataset.labSlot != null) {
      const choices = compareLabs();
      choices[Number(select.dataset.labSlot)] = select.value;
      LF.state.compare = choices;
      LF.emit("compare");
    } else if (select.dataset.taskSlot != null) {
      const lab = compareLabs()[Number(select.dataset.taskSlot)];
      comparedTask.set(lab, Number(select.value));
      renderCompare();
    }
  });

  /* ---------- 내 정보 ---------- */
  function renderMe() {
    const view = byId("me-view");
    const me = LF.profile();
    if (!me) {
      view.innerHTML = `<div class="view-bar"><h1>내 정보</h1></div>
        <div class="signin-box">
          <p>가상 학생의 이수 과목과 성적으로 과제 요건을 대조합니다.</p>
          <button type="button" class="primary-button" data-action="login">SNU 계정으로 로그인</button>
        </div>
        ${savedSection()}${questionSection()}`;
      return;
    }
    const required = new Set(LF.tasks.flatMap(task => task.courses).map(LF.courseKey));
    const bySemester = new Map();
    for (const row of me.transcript) {
      if (!bySemester.has(row.학기)) bySemester.set(row.학기, []);
      bySemester.get(row.학기).push(row);
    }
    const conditions = myConditions() || { ...LF.emptyConditions(), courses: me.courses, pending: me.pending, grades: me.grades, hours: me.hours, days: me.days };
    const evaluated = LF.tasks.map(task => ({ task, result: LF.evaluateTask(task, conditions) }));
    const counts = { pass: 0, unknown: 0, fail: 0 };
    for (const item of evaluated) counts[item.result.status]++;
    const interests = LF.findTopics(me.memo);
    const picks = evaluated.filter(item => item.result.status !== "fail")
      .map(item => ({ ...item, score: LF.interestScore(item.task, interests) }))
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score || (a.result.status === "pass" ? -1 : 1) || a.task.id - b.task.id).slice(0, 5);
    const days = ["월", "화", "수", "목", "금"];
    view.innerHTML = `
      <div class="view-bar"><h1>내 정보</h1><button type="button" class="text-button" data-action="logout">로그아웃</button></div>
      <div class="me-layout">
        <div>
          <section class="me-summary">
            <p><strong>${esc(me.name)}</strong> ${LF.sampleLabel}</p>
            <p class="muted">${esc(me.department)} ${esc(me.year)}학년 · 이수 ${me.credits}학점</p>
            <dl class="stat-row">
              <div><dt>지원 가능</dt><dd class="status-pass">${counts.pass}건</dd></div>
              <div><dt>확인 필요</dt><dd>${counts.unknown}건</dd></div>
              <div><dt>요건 부족</dt><dd class="status-fail">${counts.fail}건</dd></div>
            </dl>
            <button type="button" data-chat="지원 가능한 과제">과제 찾기에서 보기</button>
          </section>
          <section>
            <h2 class="section-title">성적표</h2>
            <label class="check small"><input type="checkbox" id="transcript-filter"> 과제 요건 과목만</label>
            <div class="table-wrap"><table class="transcript"><thead><tr><th scope="col">학기</th><th scope="col">과목</th><th scope="col">학점</th><th scope="col">성적</th></tr></thead>
              <tbody>${[...bySemester].map(([semester, rows]) => rows.map((row, index) => `<tr data-related="${required.has(LF.courseKey(row.course))}">
                ${index === 0 ? `<th scope="rowgroup" rowspan="${rows.length}">${esc(semester)}</th>` : ""}
                <td>${esc(row.과목)}${required.has(LF.courseKey(row.course)) ? ' <span class="tag">요건</span>' : ""}</td><td>${esc(row.학점)}</td><td>${row.성적 ? esc(row.성적) : '<span class="muted">수강 중</span>'}</td></tr>`).join("")).join("")}</tbody>
            </table></div>
            <p class="muted small">성적은 이 화면에서만 보입니다.</p>
          </section>
        </div>
        <div>
          <section>
            <h2 class="section-title">관심 연구</h2>
            <label class="field"><span class="visually-hidden">관심 연구 메모</span><textarea id="memo" rows="3" maxlength="300">${esc(me.memo)}</textarea></label>
            <p class="small">${interests.length ? interests.map(topic => `<span class="tag">${esc(topic)}</span>`).join(" ") : '<span class="muted">주제어가 없습니다</span>'}</p>
            <div class="form-grid two">
              <label class="field">주당 가능 시간<span class="unit-input"><input id="me-hours" type="number" min="0" max="40" step="1" value="${me.hours ?? ""}"><span>시간</span></span></label>
              <fieldset class="field days"><legend>대면 가능</legend>${days.map(day => `<label class="check"><input type="checkbox" value="${day}"${me.days.includes(day) ? " checked" : ""}> ${day}</label>`).join("")}</fieldset>
            </div>
          </section>
          <section>
            <h2 class="section-title">관심 주제 과제</h2>
            ${picks.length ? `<ul class="plain-list">${picks.map(({ task, result }) => `<li><button type="button" class="task-row" data-open-task="${task.id}"><span class="task-head"><span class="task-title">${esc(task.title)}</span><span class="task-lab">${esc(task.professor)} · ${esc(task.lab)}</span></span>${LF.statusText(result.status)}</button></li>`).join("")}</ul>`
              : '<p class="muted">관심 연구 메모에 주제를 적으면 맞는 과제를 보여 줍니다.</p>'}
          </section>
          ${savedSection()}${questionSection()}
        </div>
      </div>`;
  }

  function savedSection() {
    const saved = LF.state.saved;
    if (!saved.length) return "";
    return `<section><h2 class="section-title">저장한 연구실 ${saved.length}</h2><ul class="plain-list">${saved.map(name => {
      const record = LF.directory.find(item => item.name === name);
      return `<li><button type="button" class="task-row" data-open-record="${esc(name)}"><span class="task-head"><span class="task-title">${esc(record?.professor ? record.professor + " 교수" : name)}</span><span class="task-lab">${esc(name)}</span></span></button></li>`;
    }).join("")}</ul></section>`;
  }

  function questionSection() {
    const mine = LF.questions().filter(item => item.mine);
    if (!mine.length) return "";
    return `<section><h2 class="section-title">내 질문 ${mine.length}</h2><ul class="qa-list">${mine.map(item => {
      const task = LF.taskById.get(item.taskId);
      return `<li><p class="muted small">${esc(task?.title || "")} · ${esc(item.field)}</p><p class="q">${esc(item.text)}</p>
        ${item.answer ? `<p class="a">${esc(item.answer)}</p>` : '<p class="muted small">답변 대기</p>'}</li>`;
    }).join("")}</ul></section>`;
  }

  byId("me-view").addEventListener("change", event => {
    const target = event.target;
    if (target.id === "transcript-filter") {
      byId("me-view").querySelector(".transcript").classList.toggle("only-related", target.checked);
      return;
    }
    if (target.id === "me-hours") {
      LF.state.hours = target.value === "" ? null : Number(target.value);
      LF.emit("profile");
      return;
    }
    if (target.closest(".days")) {
      LF.state.days = [...byId("me-view").querySelectorAll(".days input:checked")].map(item => item.value);
      LF.emit("profile");
    }
  });
  let memoTimer;
  byId("me-view").addEventListener("input", event => {
    if (event.target.id !== "memo") return;
    clearTimeout(memoTimer);
    memoTimer = setTimeout(() => {
      LF.state.memo = event.target.value;
      const position = event.target.selectionStart;
      LF.emit("profile");
      const memo = byId("memo");
      if (memo) { memo.focus(); memo.setSelectionRange(position, position); }
    }, 600);
  });

  LF.on("profile", () => { renderMe(); renderCompare(); });
  LF.on("compare", renderCompare);
  LF.on("card", renderCompare);
  LF.on("saved", renderMe);
  LF.on("questions", renderMe);

  LF.student = { openLab, openTask, openAsk, openLogin, signIn, signOut, renderCompare, renderMe };
})();
