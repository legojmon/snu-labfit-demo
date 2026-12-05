(() => {
  "use strict";

  const LF = window.LF;
  const { esc, byId } = LF;
  const logNode = byId("chat-log");
  const form = byId("chat-form");
  const input = byId("chat-input");
  const sendButton = byId("chat-send");
  const filterButton = byId("chat-filter");
  const filterDialog = byId("chat-filter-modal");
  const filterForm = byId("chat-filter-form");
  const weekdays = ["월", "화", "수", "목", "금", "토", "일"];
  const pageSize = 6;
  let current = null;
  let latest = null;
  let counter = 0;
  let busy = false;

  const noticeRows = () => LF.demo.학부_접수_공지 || [];
  const deadline = new Date("2026-10-29T18:00:00+09:00");

  function suggestions() {
    return LF.state.signedIn && LF.state.useProfile
      ? ["지원 가능한 과제", "선이수 요건 없는 과제", "반도체 관련 과제만", "어디에 언제까지 내요?"]
      : ["전자회로와 반도체소자를 들었고 주 10시간 가능해요. 이수연 교수님 연구실 과제 있나요?",
        "선이수 요건 없는 과제", "로봇 관련 과제 있나요?", "어디에 언제까지 내요?"];
  }

  function startConditions() {
    const base = LF.emptyConditions();
    const mine = LF.profileConditions();
    return mine ? { ...base, ...mine, fromProfile: true } : base;
  }

  function renderEmpty() {
    const signedIn = LF.state.signedIn;
    logNode.innerHTML = `<div class="chat-empty">
      <ul class="suggestions">${suggestions().map(text => `<li><button type="button" data-suggest="${esc(text)}">${esc(text.length > 46 ? "이수 과목과 시간으로 찾기" : text)}</button></li>`).join("")}</ul>
      ${signedIn ? "" : '<button type="button" class="text-button" data-action="login">가상 학생으로 로그인</button>'}
    </div>`;
    byId("chat-reset").hidden = true;
  }

  function renderProfileBar() {
    const bar = byId("chat-profile");
    const me = LF.profile();
    if (!me) { bar.innerHTML = ""; return; }
    if (me.provider === "google") {
      bar.innerHTML = '<span>SNU Google · 학사 정보 -</span>';
      return;
    }
    const applied = current || me;
    bar.innerHTML = LF.state.useProfile
      ? current && !current.fromProfile
        ? '<span>직접 입력한 조건 반영</span><button type="button" class="text-button" data-profile-toggle>학사 정보 끄기</button>'
        : `<span>가상 학사 정보 반영 · 이수 ${applied.courses.length}과목${applied.pending.length ? ` · 수강 중 ${applied.pending.length}` : ""}${applied.hours != null ? ` · 주 ${applied.hours}시간` : ""}</span>
         <button type="button" class="text-button" data-profile-toggle>빼고 찾기</button>`
      : `<span>학사 정보 미반영</span><button type="button" class="text-button" data-profile-toggle>반영하기</button>`;
  }

  function add(role, html) {
    if (logNode.querySelector(".chat-empty")) logNode.innerHTML = "";
    const node = document.createElement("div");
    node.className = "msg msg-" + role;
    node.innerHTML = html;
    logNode.append(node);
    byId("chat-reset").hidden = false;
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
    node.scrollIntoView({ block: role === "bot" ? "start" : "end", behavior });
    return node;
  }

  /* ---------- 조건 칩 ---------- */
  function chips(conditions, editable) {
    const items = [];
    const x = key => editable ? `<button type="button" class="chip-x" data-drop="${esc(key)}" aria-label="조건 빼기">×</button>` : "";
    if (conditions.fromProfile && conditions.courses.length) {
      items.push(`<span class="chip chip-profile">학사 정보 · 이수 ${conditions.courses.length}과목${x("courses")}</span>`);
    } else {
      for (const course of conditions.courses) items.push(`<span class="chip">${esc(course)}${x("course:" + course)}</span>`);
    }
    if (conditions.hours != null) items.push(`<span class="chip">주 ${conditions.hours}시간${x("hours")}</span>`);
    if (conditions.days.length) items.push(`<span class="chip">${conditions.days.join("·")}요일${x("days")}</span>`);
    if (conditions.lab) {
      const task = LF.tasksByLab.get(conditions.lab)?.[0];
      items.push(`<span class="chip">${esc(task?.professor || "")} 교수 연구실${x("lab")}</span>`);
    }
    for (const topic of conditions.topics) items.push(`<span class="chip">${esc(topic)}${x("topic:" + topic)}</span>`);
    if (conditions.requirement === "none") items.push(`<span class="chip">선이수 요건 없음${x("requirement")}</span>`);
    if (conditions.requirement === "specified") items.push(`<span class="chip">선이수 요건 있음${x("requirement")}</span>`);
    return items.length ? `<div class="chips">${items.join("")}</div>` : "";
  }

  function drop(conditions, key) {
    const next = { ...conditions, courses: [...conditions.courses], days: [...conditions.days], topics: [...conditions.topics] };
    if (key === "courses") Object.assign(next, { courses: [], pending: [], grades: null, fromProfile: false });
    else if (key.startsWith("course:")) next.courses = next.courses.filter(course => course !== key.slice(7));
    else if (key === "hours") next.hours = null;
    else if (key === "days") next.days = [];
    else if (key === "lab") next.lab = "";
    else if (key.startsWith("topic:")) next.topics = next.topics.filter(topic => topic !== key.slice(6));
    else if (key === "requirement") next.requirement = "all";
    return next;
  }

  /* ---------- 결과 ---------- */
  function ordered(matches, conditions) {
    const interests = LF.interestTopics();
    const rank = { pass: 0, unknown: 1, fail: 2 };
    const score = task => LF.interestScore(task, interests);
    return matches.map(task => ({ task, result: LF.evaluateTask(task, conditions) }))
      .sort((a, b) => rank[a.result.status] - rank[b.result.status] || score(b.task) - score(a.task) || a.task.id - b.task.id);
  }

  function announcementSummary() {
    const notice = noticeRows().find(row => /전기.*정보/.test(row.학부));
    if (!notice) return "";
    const closed = Date.now() > deadline.getTime();
    const room = notice.제출.match(/\d+\s*동\s*\d+\s*호/)?.[0] || notice.제출;
    return `<section class="answer-announcement" aria-label="전기정보공학부 2026 동계 인턴십 공고">
      <dl class="announcement-facts">
        <div><dt>2026 동계</dt><dd>${closed ? "접수 종료" : "접수 중"}</dd></div>
        <div><dt>마감</dt><dd>${esc(notice.마감)}</dd></div>
        <div><dt>제출처</dt><dd>${esc(room)}</dd></div>
        <div><dt>공통 시간</dt><dd>주 ${LF.minimumHours}시간 이상</dd></div>
      </dl>
      ${LF.link("공고 원문", LF.links.proposal)}
    </section>`;
  }

  function taskContact(task) {
    const contact = task.contactWindow;
    if (contact?.name) {
      const role = contact.role || "담당조교";
      const source = contact.url && LF.link(contact.page ? `공고 · 붙임 2 ${contact.page}쪽` : "공고", contact.url);
      return `<span class="task-contact">${esc(role)} <strong>${esc(contact.name)}</strong>${source ? ` · ${source}` : ""}</span>`;
    }
    return `<span class="task-contact">담당 창구 ${task.taPublic ? LF.link("공고의 붙임 2에서 확인", LF.links.proposal) : "-"}</span>`;
  }

  function taskRow({ task, result }) {
    const table = result.rows.map(item => `<tr><th scope="row">${esc(item.label)}</th><td>${esc(item.requirement)}</td>
      <td>${esc(item.actual)}</td><td>${LF.statusText(item.status)}${item.detail ? `<small>${esc(item.detail)}</small>` : ""}</td></tr>`).join("");
    const inCompare = LF.state.compare.includes(task.lab);
    const requirement = task.requirementType === "미기재" ? "-" : task.requirementText || "-";
    const time = result.rows.find(item => item.label === "주당 시간");
    const day = result.rows.find(item => item.label === "대면 요일");
    return `<li class="task-item">
      <button type="button" class="task-row" data-toggle-task aria-expanded="false">
        <span class="task-head"><span class="task-lab">${esc(task.professor)} · ${esc(task.lab)}</span>
        <span class="task-title">${esc(task.title)}</span>
        <span class="task-conditions">
          <span class="task-rule">${task.recommendationOnly ? "권장" : "선이수"} ${esc(requirement)}</span>
          <span class="task-hours">${esc(time.requirement)}</span>
          ${day ? `<span class="task-day">${esc(day.actual)} 대면 ${LF.statusText(day.status)}</span>` : ""}
        </span></span>
        <span class="task-result">${window.LabFitUI.fitStrip(result)}${LF.statusText(result.status)}</span>
      </button>
      <div class="task-more" hidden>
        <div class="table-wrap"><table class="judge-table"><thead><tr><th scope="col">요건</th><th scope="col">제안표</th><th scope="col">내 조건</th><th scope="col">판정</th></tr></thead><tbody>${table}</tbody></table></div>
        <div class="row-actions">
          <button type="button" data-compare-lab="${esc(task.lab)}" aria-pressed="${inCompare}">${inCompare ? "비교함에서 빼기" : "비교에 담기"}</button>
        </div>
      </div>
      <div class="task-shortcuts">${taskContact(task)}
        <button type="button" class="text-button" data-open-task="${task.id}" aria-label="${esc(task.title)} 과제 카드">과제 카드</button>
      </div>
    </li>`;
  }

  function zero(conditions) {
    const tries = [];
    const attempt = (label, key, options) => {
      const relaxed = key ? drop(conditions, key) : conditions;
      const count = LF.runLookup(relaxed, options).matches.length;
      if (count) tries.push({ label, key, count, options });
    };
    if (conditions.lab) attempt("연구실 조건 빼기", "lab");
    for (const topic of conditions.topics) attempt(topic + " 빼기", "topic:" + topic);
    if (conditions.hours != null) attempt("주당 시간 빼기", "hours");
    if (conditions.requirement !== "all") attempt("요건 조건 빼기", "requirement");
    attempt("과목 대조 빼기", "", { checkCourses: false });
    const near = LF.runLookup(conditions, { checkCourses: false, checkHours: false }).matches;
    const reasons = near.map(task => {
      const result = LF.evaluateTask(task, conditions);
      const failures = result.rows.filter(item => item.status === "fail");
      return failures.length ? `<li><div class="reason-head"><span class="task-title">${esc(task.title)}</span>${window.LabFitUI.fitStrip(result)}</div><span class="status-fail">${failures.map(item => esc(item.detail)).join(" · ")}</span></li>` : "";
    }).filter(Boolean).slice(0, 5);
    return `${reasons.length ? `<ul class="reason-list">${reasons.join("")}</ul>` : ""}
      ${tries.length ? `<div class="relax">${tries.map((item, index) => `<button type="button" data-relax="${index}">${esc(item.label)} → ${item.count}건</button>`).join("")}</div>` : ""}`;
  }

  function answerHtml(conditions, limit = pageSize, matches = LF.runLookup(conditions).matches) {
    const rows = ordered(matches, conditions);
    const passing = rows.filter(row => row.result.status === "pass").length;
    const lead = rows.length
      ? `<p class="answer-lead"><strong>${rows.length}건</strong>${passing && passing < rows.length ? ` · 요건 충족 ${passing}건` : ""}</p>`
      : `<p class="answer-lead"><strong>0건</strong> 조건에 맞는 과제가 없습니다.</p>`;
    const list = rows.length
      ? `${announcementSummary()}<ol class="task-list">${rows.slice(0, limit).map(taskRow).join("")}</ol>
         ${rows.length > limit ? `<button type="button" class="text-button more" data-more>${rows.length - limit}건 더 보기</button>` : ""}`
      : zero(conditions);
    return lead + chips(conditions, true) + list;
  }

  function failureSummary(conditions) {
    const scope = LF.runLookup(conditions, { checkCourses: false, checkHours: false }).matches;
    const counts = {};
    for (const task of scope) {
      for (const item of LF.evaluateTask(task, conditions).rows) {
        if (item.status !== "fail") continue;
        const key = item.label === "주당 시간" ? "주당 시간" : item.requirement;
        counts[key] = (counts[key] || 0) + 1;
      }
    }
    return counts;
  }

  function show(conditions, text, { replace = false } = {}) {
    current = conditions;
    renderProfileBar();
    const id = ++counter;
    const { matches, params, ms } = LF.runLookup(conditions);
    const html = answerHtml(conditions, pageSize, matches);
    if (replace && latest) {
      latest.innerHTML = html;
      latest.dataset.msg = id;
    } else {
      latest?.querySelectorAll(".chip-x").forEach(button => button.remove());
      latest = add("bot", html);
      latest.dataset.msg = id;
    }
    LF.log({
      text, count: matches.length, ms: Math.round(ms * 10) / 10, params, sql: LF.sql,
      conditions: { lab: conditions.lab, courses: conditions.courses, pending: conditions.pending || [], hours: conditions.hours,
        days: conditions.days, requirement: conditions.requirement, topics: conditions.topics, fromProfile: Boolean(conditions.fromProfile) },
      failures: failureSummary(conditions),
    });
  }

  function filterCheckboxes(name, values, selected) {
    return values.map(value => `<label class="check"><input type="checkbox" name="${name}" value="${esc(value)}"${selected.includes(value) ? " checked" : ""}> ${esc(value)}</label>`).join("");
  }

  function openFilter() {
    if (!LF.ready || busy || filterDialog.open) return;
    const conditions = current || startConditions();
    const { elements } = filterForm;
    elements.lab.innerHTML = '<option value="">전체 연구실</option>' + LF.researchLabs.map(lab =>
      `<option value="${esc(lab.lab)}">${esc(lab.professor)} 교수 · ${esc(lab.lab)}</option>`).join("");
    elements.lab.value = conditions.lab;
    elements.courses.value = conditions.courses.join(", ");
    elements.hours.value = conditions.hours ?? "";
    elements.requirement.value = conditions.requirement;
    byId("chat-filter-days").innerHTML = filterCheckboxes("days", weekdays, conditions.days);
    byId("chat-filter-topics").innerHTML = filterCheckboxes("topics", LF.topicLabels, conditions.topics);
    filterDialog.showModal();
  }

  filterButton.addEventListener("click", openFilter);
  filterDialog.addEventListener("click", event => {
    if (event.target === filterDialog || event.target.closest("[data-close-filter]")) filterDialog.close();
  });
  filterForm.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(filterForm);
    const courses = LF.normalizeCourses(data.get("courses").split(/[,，\n]/));
    const previous = current || startConditions();
    const priorCourses = new Set(previous.courses.map(LF.courseKey));
    const fromProfile = Boolean(previous.fromProfile && courses.length === priorCourses.size &&
      courses.every(course => priorCourses.has(LF.courseKey(course))));
    const hours = filterForm.elements.hours.valueAsNumber;
    const conditions = {
      ...LF.emptyConditions(),
      lab: data.get("lab"),
      courses,
      pending: fromProfile ? previous.pending : [],
      grades: fromProfile ? previous.grades : null,
      hours: Number.isNaN(hours) ? null : hours,
      days: data.getAll("days"),
      requirement: data.get("requirement"),
      topics: data.getAll("topics"),
      fromProfile,
    };
    filterDialog.close();
    const text = "필터로 조회";
    add("user", `<p>${text}</p>`);
    show(conditions, text);
  });

  function noticeAnswer() {
    const closed = Date.now() > deadline.getTime();
    const mine = LF.profile()?.department;
    const rows = noticeRows().map(row => `<tr${row.학부 === mine ? ' class="row-mine"' : ""}><th scope="row">${esc(row.학부)}</th><td>${esc(row.마감)}</td><td>${esc(row.제출)}</td></tr>`).join("");
    return `<p class="answer-lead"><strong>${closed ? "2026 동계 접수 종료" : "2026 동계 접수 중"}</strong> 마감과 제출처는 학생 소속 학부 공지를 따릅니다.</p>
      <div class="table-wrap"><table><thead><tr><th scope="col">학부</th><th scope="col">마감</th><th scope="col">제출</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="answer-foot">연구 기간 2026.12.15.–2027.2.8. · 주 10시간 이상 · ${LF.link("전기정보공학부 공지", LF.links.proposal)} · ${LF.link("공과대학 공고", LF.links.engineering)}</p>`;
  }

  function merge(previous, parsed, text) {
    const base = previous || startConditions();
    const next = { ...base, courses: [...base.courses], days: [...base.days], topics: [...base.topics] };
    let recognized = false;
    if (parsed.courses.length) {
      recognized = true;
      const adding = /도\s*(?:들|이수|수강)|추가로|더\s*들/.test(text);
      next.courses = adding ? LF.normalizeCourses([...base.courses, ...parsed.courses]) : parsed.courses;
      if (!adding) Object.assign(next, { pending: [], fromProfile: false });
    }
    if (parsed.hours != null) { next.hours = parsed.hours; recognized = true; }
    const onlyDays = [...text.matchAll(/([월화수목금토일])요일\s*(?:에\s*)?만/g)].map(match => match[1]);
    const days = onlyDays.length ? weekdays.filter(day => onlyDays.includes(day)) : parsed.days;
    if (days.length) { next.days = days; recognized = true; }
    if (parsed.lab) { next.lab = parsed.lab; recognized = true; }
    else if (/(?:모든|전체|다른)\s*연구실|연구실\s*(?:상관|무관)/.test(text)) { next.lab = ""; recognized = true; }
    if (parsed.requirement !== "all") { next.requirement = parsed.requirement; recognized = true; }
    else if (/요건\s*(?:상관|무관)|전체\s*과제|모든\s*과제|다\s*보여/.test(text)) { next.requirement = "all"; recognized = true; }
    if (parsed.topics.length) { next.topics = parsed.topics; recognized = true; }
    else if (/(?:주제|분야)\s*(?:상관|무관)|모든\s*분야/.test(text)) { next.topics = []; recognized = true; }
    return { next, recognized };
  }

  function intent(text) {
    if (/^(?:처음부터|초기화|리셋|새\s*대화)/.test(text)) return "reset";
    if (/마감|제출|언제까지|어디(?:에|로)\s*(?:내|제출)|신청\s*방법|접수|지원\s*방법|신청\s*기간/.test(text) &&
        !/선이수|요건\s*(?:없|필수|미기재)|\d+(?:\.\d+)?\s*시간|(?:들었|이수했|수강했)|(?:과제|프로젝트)(?:를|만|도)?\s*(?:추천|찾|보여|있|목록)/.test(text)) return "notice";
    return "query";
  }

  async function send(text) {
    text = text.trim();
    if (!text || busy || !LF.ready) return;
    busy = true;
    sendButton.disabled = true;
    filterButton.disabled = true;
    add("user", `<p>${esc(text)}</p>`);
    input.value = "";
    autosize();
    try {
      const kind = intent(text);
      if (kind === "reset") {
        current = null;
        latest?.querySelectorAll(".chip-x").forEach(button => button.remove());
        latest = null;
        renderProfileBar();
        add("bot", '<p class="answer-lead">조건을 지웠습니다.</p>');
      } else if (kind === "notice") {
        latest?.querySelectorAll(".chip-x").forEach(button => button.remove());
        latest = null;
        add("bot", noticeAnswer());
        LF.log({ text, count: null, intent: "접수 안내", conditions: null, failures: {} });
      } else {
        const parsed = await LF.parse(text);
        const { next, recognized } = merge(current, parsed, text);
        if (!recognized && !current && !next.fromProfile) {
          add("bot", `<p class="answer-lead">들은 과목, 주당 가능 시간, 연구실이나 관심 주제를 알려 주세요.</p>
            <ul class="suggestions">${suggestions().slice(0, 3).map(item => `<li><button type="button" data-suggest="${esc(item)}">${esc(item)}</button></li>`).join("")}</ul>`);
          LF.log({ text, count: null, intent: "조건 없음", conditions: null, failures: {} });
        } else {
          show(next, text);
        }
      }
    } catch (error) {
      console.error(error);
      add("bot", '<p class="answer-lead">조회하지 못했습니다. 다시 시도해 주세요.</p>');
    } finally {
      busy = false;
      sendButton.disabled = !LF.ready;
      filterButton.disabled = !LF.ready;
      input.focus({ preventScroll: true });
    }
  }

  function autosize() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 140) + "px";
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    send(input.value);
  });
  input.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      send(input.value);
    }
  });
  input.addEventListener("input", autosize);

  byId("chat-view").addEventListener("click", event => {
    const target = event.target.closest("button");
    if (!target) return;
    if (target.dataset.suggest) return send(target.dataset.suggest);
    if (target.hasAttribute("data-profile-toggle")) {
      LF.state.useProfile = !LF.state.useProfile;
      current = null;
      latest?.querySelectorAll(".chip-x").forEach(button => button.remove());
      LF.emit("profile");
      return;
    }
    if (target.id === "chat-reset") {
      current = null;
      latest = null;
      renderEmpty();
      renderProfileBar();
      input.focus();
      return;
    }
    if (target.hasAttribute("data-toggle-task")) {
      const open = target.getAttribute("aria-expanded") !== "true";
      target.setAttribute("aria-expanded", String(open));
      target.nextElementSibling.hidden = !open;
      return;
    }
    const message = target.closest(".msg");
    if (target.dataset.drop && current && message === latest) {
      show(drop(current, target.dataset.drop), "(조건 수정)", { replace: true });
      return;
    }
    if (target.hasAttribute("data-relax") && current && message === latest) {
      const tries = [];
      const conditions = current;
      // 같은 순서로 다시 계산해 버튼 번호와 맞춘다
      const attempt = (key, options) => {
        const relaxed = key ? drop(conditions, key) : conditions;
        if (LF.runLookup(relaxed, options).matches.length) tries.push({ key, options });
      };
      if (conditions.lab) attempt("lab");
      for (const topic of conditions.topics) attempt("topic:" + topic);
      if (conditions.hours != null) attempt("hours");
      if (conditions.requirement !== "all") attempt("requirement");
      attempt("", { checkCourses: false });
      const chosen = tries[Number(target.dataset.relax)];
      if (!chosen) return;
      if (chosen.key) show(drop(conditions, chosen.key), "(조건 완화)", { replace: true });
      else {
        const rows = ordered(LF.runLookup(conditions, chosen.options).matches, conditions);
        message.querySelector(".relax")?.remove();
        message.insertAdjacentHTML("beforeend", `<p class="answer-sub">과목 대조를 빼면 ${rows.length}건</p>${announcementSummary()}<ol class="task-list">${rows.map(taskRow).join("")}</ol>`);
      }
      return;
    }
    if (target.hasAttribute("data-more")) {
      const conditions = message === latest ? current : null;
      if (!conditions) return;
      message.innerHTML = answerHtml(conditions, 99);
      return;
    }
    if (target.dataset.compareLab) {
      const added = LF.toggleCompare(target.dataset.compareLab);
      target.setAttribute("aria-pressed", String(added));
      target.textContent = added ? "비교함에서 빼기" : "비교에 담기";
      LF.toast(added ? "비교에 담았습니다" : "비교함에서 뺐습니다");
    }
  });

  LF.on("ready", () => {
    sendButton.disabled = false;
    filterButton.disabled = false;
  });
  LF.on("profile", () => {
    renderProfileBar();
    if (!latest) renderEmpty();
  });
  LF.on("card", ({ rules } = {}) => {
    if (rules && current && latest) latest.innerHTML = answerHtml(current);
  });

  LF.chat = {
    init() {
      renderEmpty();
      renderProfileBar();
    },
    ask(text) {
      location.hash = "#chat";
      send(text);
    },
    send,
    intent,
    merge,
  };
})();
