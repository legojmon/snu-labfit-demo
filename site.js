(() => {
  "use strict";

  const { tasks, labs, demo, directory = [] } = JSON.parse(document.getElementById("labfit-data").textContent);
  const byId = id => document.getElementById(id);
  const courseKey = text => text.normalize("NFKC").toLowerCase().replace(/[\s·ㆍ]/g, "");
  const unique = values => [...new Set(values)];
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const escapeRegex = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const labels = { pass: "충족", fail: "부족", unknown: "확인 필요" };
  const roundName = "2026 동계";
  const minimumHours = 10;
  const publishedNotice = "https://ece.snu.ac.kr/community/academics?bbsidx=58152&md=v";
  const examples = {
    target: "전자회로와 반도체소자를 들었고 주 10시간 가능해요. 이수연 교수님 연구실 과제 있나요?",
    none: "요건 없는 과제"
  };
  const courseNames = new Map(tasks.flatMap(task => task.courses).map(course => [courseKey(course), course]));
  const aliases = {
    전회: "전자회로", 반소: "반도체소자", 반도체전자소자: "반도체전자소자",
    회이: "회로이론", 신시: "신호및시스템", "신호와 시스템": "신호및시스템",
    선대: "선형대수", 선형대수학: "선형대수", 프방: "프로그래밍방법론",
    딥러닝: "딥러닝의 기초", 딥러닝기초: "딥러닝의 기초",
    ML: "머신러닝", DL: "딥러닝의 기초", "프로그래밍 방법론": "프로그래밍방법론"
  };
  for (const [alias, canonical] of Object.entries(aliases)) {
    courseNames.set(courseKey(alias), courseNames.get(courseKey(canonical)) || canonical);
  }
  const normalizeCourse = text => courseNames.get(courseKey(text)) || text.trim();
  const normalizeCourses = values => [...new Map(values.map(normalizeCourse).filter(Boolean)
    .map(course => [courseKey(course), course])).values()];
  const researchLabs = [...new Map(tasks.map(task => [task.lab, task])).values()];
  const daySymbols = ["월", "화", "수", "목", "금", "토", "일"];
  let database;
  let searchMode = "ai";
  let appliedAi = false;
  let editingAi = false;
  let isInterpreting = false;
  let searchVersion = 0;

  function normalizedRound(raw) {
    const value = raw.trim();
    const parsed = value.match(/(20\d{2})\s*(?:학년도|년도|년)?\s*(동계|하계|겨울|여름)/);
    if (parsed) return parsed[1] + " " + ({ 겨울: "동계", 여름: "하계" }[parsed[2]] || parsed[2]);
    if (["동계", "겨울", "겨울방학"].includes(value)) return roundName;
    if (["하계", "여름", "여름방학"].includes(value)) return "2026 하계";
    return value;
  }

  function readDays(text) {
    if (/평일/.test(text)) return daySymbols.slice(0, 5);
    if (/주말/.test(text)) return daySymbols.slice(5);
    const days = [...text.matchAll(/([월화수목금토일])요일/g)].map(match => match[1]);
    const lists = text.matchAll(/(?:^|[^가-힣\d])([월화수목금토일](?:\s*[,·/\- ]\s*[월화수목금토일])+)(?=요일|만|에|\s|[,.!?]|$)/g);
    for (const [, group] of lists) days.push(...group.match(/[월화수목금토일]/g));
    const short = text.trim().match(/^([월화수목금토일])$/);
    if (short) days.push(short[1]);
    return daySymbols.filter(day => days.includes(day));
  }

  function readQuestion(text) {
    const normalized = text.normalize("NFKC");
    const compact = courseKey(normalized);
    const searchLab = [...researchLabs].sort((a, b) => b.lab.length - a.lab.length).find(task =>
      compact.includes(courseKey(task.lab)) || compact.includes(courseKey(task.professor)));
    const alternateLab = searchLab || researchLabs.find(task =>
      task.professor.includes("(") && normalized.includes(task.professor.split("(")[0]));
    let courseText = normalized;
    if (alternateLab) {
      courseText = courseText.replace(alternateLab.lab, " ").replace(alternateLab.professor, " ");
    }
    courseText = courseKey(courseText).replace(/(?:수강|이수)(?:하지않|안했)|(?:듣지않|안들었)/g, "!");
    const found = [];
    const alternatives = [...courseNames.entries()].sort(([a], [b]) => b.length - a.length);
    for (const [alias, name] of alternatives) {
      const position = courseText.indexOf(alias);
      if (position < 0) continue;
      const following = courseText.slice(position + alias.length);
      if (alias.length <= 2 && following &&
          !/^(?:[\s.,!()?]|와|과|을|를|은|는|도|만|랑|이나|하고|및|이랑|이수|듣|들|수강|[a-z]+\b)/i.test(following)) continue;
      if (!/^(?:을|를|은|는|도)?(?:아직)?(?:못|안|미이수|!)/.test(following)) found.push(name);
      courseText = courseText.replace(new RegExp(escapeRegex(alias), "g"), " ");
    }
    const hours = normalized.match(/(?:주당|매주|주)\s*(\d+(?:\.\d+)?)\s*(?:시간|h\b)/i) ||
      normalized.match(/(\d+(?:\.\d+)?)\s*시간\s*(?:\/주|씩|가능)/);
    const round = normalized.match(/20\d{2}\s*(?:학년도|년도|년)?\s*(?:동계|하계|겨울|여름)/)?.[0] ??
      normalized.match(/동계|하계|겨울|여름/)?.[0];
    return {
      round: round ? normalizedRound(round) : roundName,
      lab: alternateLab?.lab || "",
      courses: normalizeCourses(found),
      hours: hours ? Number(hours[1]) : null,
      days: readDays(normalized),
      requirement: /(?:요건|조건|선이수|필수\s*과목)\s*(?:이|은|은\s*전혀)?\s*없|(?:선이수|요건)\s*불필요/.test(normalized) ? "none" : "all"
    };
  }

  function getConditions() {
    const hours = byId("hours");
    return {
      round: normalizedRound(byId("round").value),
      lab: byId("lab").value,
      courses: normalizeCourses(byId("courses").value.split(/[,，;\n]/)),
      hours: hours.value === "" ? null : hours.valueAsNumber,
      days: readDays(byId("days").value),
      requirement: byId("requirement").value
    };
  }

  function loadConditions(conditions) {
    byId("round").value = conditions.round;
    byId("lab").value = conditions.lab;
    byId("courses").value = conditions.courses.join(", ");
    byId("hours").value = conditions.hours ?? "";
    byId("days").value = conditions.days.join(", ");
    byId("requirement").value = conditions.requirement;
    byId("condition-note").textContent = "AI가 읽은 조건";
    document.dispatchEvent(new Event("labfit:conditions"));
  }

  function validateAiConditions(plan, canonicalLab) {
    const name = courseKey((plan.professor || "").replace(/\s*교수(?:님)?$/, ""));
    const lab = researchLabs.find(task => name && [task.professor, task.lab, task.professor.split("(")[0]]
      .some(term => courseKey(term) === name))?.lab;
    const validCourses = normalizeCourses(plan.courses.filter(value => value.length <= 60))
      .filter(value => courseNames.has(courseKey(value)));
    const hours = plan.hours === null || plan.hours < 0 || plan.hours > 168 ? null : plan.hours;
    const round = normalizedRound(plan.round || roundName);
    return {
      round: /^20\d{2} (동계|하계)$/.test(round) ? round : roundName,
      lab: lab || canonicalLab || "",
      courses: validCourses,
      hours: hours === null ? null : Math.round(hours * 10) / 10,
      days: readDays(plan.days.join(", ")),
      requirement: plan.requirement === "specified" ? "specified" : plan.none ? "none" : "all"
    };
  }

  function setSearchMode(mode) {
    if (searchMode !== mode) searchVersion++;
    searchMode = mode;
    for (const button of document.querySelectorAll("[data-search-mode]")) {
      button.setAttribute("aria-pressed", String(button.dataset.searchMode === mode));
    }
    byId("ai-controls").hidden = mode !== "ai";
    byId("conditions-form").hidden = mode === "ai" && !editingAi;
    byId("edit-ai").hidden = !appliedAi;
    byId("edit-ai").setAttribute("aria-expanded", String(editingAi));
    byId("condition-note").textContent = mode === "ai" && appliedAi ? "AI가 읽은 조건" : "";
  }

  async function searchNaturalLanguage() {
    const question = byId("question").value.trim();
    const status = byId("ai-status");
    if (!question) {
      status.textContent = "질문을 입력해 주세요.";
      byId("question").focus();
      return;
    }
    if (isInterpreting) return;
    isInterpreting = true;
    const version = ++searchVersion;
    const button = byId("parse-button");
    button.disabled = true;
    const hints = readQuestion(question);
    const faculty = researchLabs.find(task => task.lab === hints.lab);
    status.textContent = "문장에서 조건을 읽는 중…";
    try {
      const plan = await window.LabFitCompactNlp.parse(question, {
        professor: faculty?.professor || undefined,
        courses: hints.courses,
        courseAliases: Array.from(courseNames, ([alias, name]) => ({ alias, name })),
        currentRound: roundName
      }, message => {
        if (version === searchVersion) status.textContent = message;
      });
      if (version !== searchVersion) return;
      const conditions = validateAiConditions(plan, hints.lab);
      appliedAi = true;
      editingAi = false;
      setSearchMode("ai");
      loadConditions(conditions);
      const professor = researchLabs.find(task => task.lab === conditions.lab)?.professor;
      status.textContent = [professor, ...conditions.courses,
        conditions.hours !== null ? "주 " + conditions.hours + "시간" : "",
        conditions.days.length ? conditions.days.join("·") + "요일" : "",
        conditions.requirement === "none" ? "선이수 요건 없음" :
          conditions.requirement === "specified" ? "선이수 요건 있음" : ""].filter(Boolean).join(" · ");
      if (database) showResults(conditions);
    } catch (error) {
      if (version === searchVersion) {
        status.textContent = "AI 검색을 완료하지 못했습니다. 필터 검색을 이용할 수 있습니다.";
        console.warn("LabFit AI model", error);
      }
    } finally {
      isInterpreting = false;
      button.disabled = false;
      if (version !== searchVersion && status.textContent.includes("중")) status.textContent = "";
    }
  }

  function evaluateTask(task, conditions) {
    const { courses, hours, days } = conditions;
    const unspecifiedCourses = !courses.length && conditions.requirement === "specified";
    const enrolled = new Set(courses.map(courseKey));
    const has = course => enrolled.has(courseKey(course));
    const rows = [];
    const row = (label, requirement, actual, status, detail) =>
      rows.push({ label, requirement, actual, status, detail });
    const actualCourses = courses.length ? courses.join(", ") : "입력 없음";
    if (task.requirementType === "없음") {
      row("선이수", "없음", actualCourses, "pass", "");
    } else if (task.requirementType === "미기재") {
      row("선이수", "제안표 미기재", actualCourses, "unknown", "연구실에 확인");
    } else if (task.recommendationOnly) {
      row("지원 권장", task.requirementText, "필수 요건 없음", "pass", "");
    } else {
      const required = task.minCourses ? task.requiredCourses : task.courses;
      for (const course of required) {
        const status = has(course) ? "pass" : unspecifiedCourses || (task.id === 30 && courses.length) ? "unknown" : "fail";
        const detail = status === "pass" ? "" : unspecifiedCourses ? "이수 과목 입력 필요" :
          status === "unknown" ? "동등 과목은 연구실에 확인" : course + " 남음";
        row("선이수", course, has(course) ? "이수" : actualCourses, status, detail);
      }
      if (task.minCourses) {
        const options = task.courses.filter(course => !task.requiredCourses.includes(course));
        const matching = options.filter(has);
        const needed = task.minCourses - matching.length;
        row("선이수 선택", options.join(" · ") + " 중 " + task.minCourses + "과목",
          matching.length ? matching.join(", ") : "일치 과목 없음",
          needed <= 0 ? "pass" : unspecifiedCourses ? "unknown" : "fail",
          unspecifiedCourses ? "이수 과목 입력 필요" : needed > 0 ? needed + "과목 더 필요" : "");
      }
      if (task.extraReview && task.id !== 30) {
        row("추가 요건", task.extraReview, "미확인", "unknown", "연구실에 확인");
      }
    }
    const timeStatus = hours === null ? "unknown" : hours < minimumHours ? "fail" : "pass";
    const shortfall = timeStatus === "fail" ? (minimumHours - hours).toLocaleString("ko-KR", { maximumFractionDigits: 1 }) : "";
    row("공통 시간", "주 10시간 이상", hours === null ? "입력 없음" : "주 " + hours + "시간",
      timeStatus, shortfall ? "공통 최소 시간 " + shortfall + "시간 부족" : "");
    if (days.length) row("대면 요일", "공개 제안표 미기재", days.join(", ") + "요일", "unknown", "연구실에 확인");
    const relevant = rows.filter(item => item.label !== "대면 요일");
    const status = relevant.some(item => item.status === "fail") ? "fail" :
      relevant.some(item => item.status === "unknown") ? "unknown" : "pass";
    return { status, rows };
  }

  const sql = `WITH 이수_입력 AS (
  SELECT value AS 과목 FROM json_each(:courses)
),
후보 AS (
  SELECT 과제.id, 과제.과제명, 연구실.이름 AS 연구실명,
         과제.요건_유형, 사업_회차.최소시간,
         (SELECT COUNT(*) FROM 과제_요건 q
          WHERE q.과제_id = 과제.id AND q.필수 = 1
            AND q.과목 NOT IN (SELECT 과목 FROM 이수_입력)) AS 미충족_필수,
         (SELECT COUNT(*) FROM 과제_요건 q
          WHERE q.과제_id = 과제.id AND q.필수 = 0
            AND q.과목 IN (SELECT 과목 FROM 이수_입력)) AS 이수_선택,
         과제.최소_선택, 과제.동등_과목
  FROM 과제
  JOIN 연구실 ON 연구실.id = 과제.연구실_id
  JOIN 사업_회차 ON 사업_회차.id = 과제.회차_id
  JOIN 학부_공지 ON 학부_공지.회차_id = 사업_회차.id
  WHERE (:round = '' OR 사업_회차.이름 = :round)
    AND (:lab = '' OR 연구실.이름 = :lab)
    AND (:requirement <> 'none' OR 과제.요건_유형 = '없음')
    AND (:requirement <> 'specified' OR
         (과제.요건_유형 IN ('과목', '개수') AND 과제.권장_전용 = 0))
    AND (:checkDays = 0 OR json_array_length(:days) = 0
         OR 과제.대면_요일 IS NULL OR EXISTS (
           SELECT 1 FROM json_each(:days)
           WHERE instr(과제.대면_요일, value) > 0))
)
SELECT id, 과제명, 연구실명 FROM 후보
WHERE (:checkHours = 0 OR :hours IS NULL OR :hours >= 최소시간)
  AND (:checkCourses = 0 OR (
        (미충족_필수 = 0 OR (동등_과목 = 1 AND json_array_length(:courses) > 0))
        AND 이수_선택 >= 최소_선택))
ORDER BY id;`;

  function addRows(statementSql, rows) {
    const statement = database.prepare(statementSql);
    try { for (const row of rows) statement.run(row); }
    finally { statement.free(); }
  }

  function runLookup(conditions, {
    checkHours = true, checkCourses = conditions.requirement !== "specified" || conditions.courses.length > 0, checkDays = true
  } = {}) {
    const params = {
      ":round": conditions.round, ":lab": conditions.lab,
      ":courses": JSON.stringify(conditions.courses.map(courseKey)), ":hours": conditions.hours,
      ":days": JSON.stringify(conditions.days), ":requirement": conditions.requirement,
      ":checkHours": +checkHours, ":checkCourses": +checkCourses, ":checkDays": +checkDays
    };
    const statement = database.prepare(sql);
    const matches = [];
    try {
      statement.bind(params);
      while (statement.step()) matches.push(tasks[statement.get()[0] - 1]);
    } finally {
      statement.free();
    }
    return { matches, params };
  }

  function statusText(status) {
    return '<span class="status-' + status + '">' + labels[status] + "</span>";
  }

  function resultCard(task, conditions) {
    const { rows, status } = evaluateTask(task, conditions);
    const detail = rows.map(item => `<tr><th scope="row">${escapeHtml(item.label)}</th>
      <td>${escapeHtml(item.requirement)}</td><td>${escapeHtml(item.actual)}</td>
      <td>${statusText(item.status)}${item.detail ? `<small>${escapeHtml(item.detail)}</small>` : ""}</td></tr>`).join("");
    return `<article class="result-card" data-task="${task.id}"><header>
      <div><p>${escapeHtml(task.lab)} · ${escapeHtml(task.professor)} 교수</p>
      <h3>${escapeHtml(task.title)}</h3></div>${statusText(status)}</header>
      <div class="table-wrap"><table aria-label="과제 요건 판정"><thead><tr>
        <th scope="col">요건</th><th scope="col">제안표 및 공고</th><th scope="col">내 조건</th><th scope="col">판정</th>
      </tr></thead><tbody>${detail}</tbody></table></div>
      <p class="source-text">선이수 원문 ${escapeHtml(task.requirementText || "미기재")}</p></article>`;
  }

  function emptyResults(conditions) {
    const relaxations = [];
    const add = (label, updated, options) => relaxations.push([label, runLookup(updated, options).matches.length]);
    if (conditions.round) add("사업 회차", { ...conditions, round: "" });
    if (conditions.lab) add("연구실", { ...conditions, lab: "" });
    add("선이수 과목 대조", conditions, { checkCourses: false });
    if (conditions.hours !== null) add("주당 가능 시간", conditions, { checkHours: false });
    if (conditions.days.length) add("대면 요일", conditions, { checkDays: false });
    if (conditions.requirement !== "all") add("선이수 표기", { ...conditions, requirement: "all" });
    const reasons = runLookup(conditions, { checkCourses: false, checkHours: false }).matches;
    const reasonRows = reasons.map(task => {
      const failures = evaluateTask(task, conditions).rows.filter(item => item.status === "fail");
      return failures.length ? `<tr><th scope="row">${escapeHtml(task.title)}</th><td>
        ${failures.map(item => escapeHtml(item.detail)).join(" · ")}
      </td></tr>` : "";
    }).filter(Boolean);
    return `
      <p class="empty-message">조회 조건을 충족하거나 확인할 과제가 없습니다.</p>
      <div class="zero-grid">
        <div><h3>해당 조건에서 부족한 항목</h3>
          ${reasonRows.length ? `<div class="table-wrap"><table><thead><tr><th scope="col">과제</th><th scope="col">이유</th></tr></thead>
            <tbody>${reasonRows.join("")}</tbody></table></div>` : '<p class="muted">선택한 회차와 연구실에 해당하는 과제가 없습니다.</p>'}
        </div>
        <div><h3>조건을 하나씩 빼면</h3>
          <div class="table-wrap"><table><thead><tr><th scope="col">제외할 조건</th><th scope="col">조회 결과</th></tr></thead>
            <tbody>${relaxations.map(([label, n]) => `<tr><th scope="row">${label}</th><td>${n}건</td></tr>`).join("")}</tbody>
          </table></div>
        </div>
      </div>`;
  }

  function showResults(conditions) {
    const { matches, params } = runLookup(conditions);
    byId("result-count").textContent = matches.length + "건";
    byId("result-body").innerHTML = matches.length ?
      matches.map(task => resultCard(task, conditions)).join("") : emptyResults(conditions);
    byId("sql-panel").hidden = false;
    byId("sql-panel").open = false;
    byId("sql-code").textContent = sql;
    byId("sql-params").textContent = JSON.stringify(params, null, 2);
  }

  async function initializeDatabase() {
    const sqlite = await initSqlJs();
    database = new sqlite.Database();
    database.run(`PRAGMA foreign_keys=ON;
      CREATE TABLE 사업_회차(id INTEGER PRIMARY KEY, 이름 TEXT NOT NULL, 최소시간 INTEGER NOT NULL);
      CREATE TABLE 연구실(id INTEGER PRIMARY KEY, 이름 TEXT NOT NULL, 교수 TEXT NOT NULL);
      CREATE TABLE 과제(id INTEGER PRIMARY KEY, 연구실_id INTEGER REFERENCES 연구실(id),
        회차_id INTEGER REFERENCES 사업_회차(id), 과제명 TEXT NOT NULL, 요건_원문 TEXT, 요건_유형 TEXT,
        최소_선택 INTEGER, 동등_과목 INTEGER, 권장_전용 INTEGER, 대면_요일 TEXT);
      CREATE TABLE 과제_요건(과제_id INTEGER REFERENCES 과제(id), 과목 TEXT NOT NULL,
        필수 INTEGER NOT NULL, PRIMARY KEY (과제_id, 과목));
      CREATE TABLE 학부_공지(회차_id INTEGER PRIMARY KEY REFERENCES 사업_회차(id), 학부 TEXT, 원문_URL TEXT);`);
    database.run("INSERT INTO 사업_회차 VALUES (1, ?, ?)", [roundName, minimumHours]);
    database.run("INSERT INTO 학부_공지 VALUES (1, ?, ?)", ["전기정보공학부", publishedNotice]);
    const ids = new Map(researchLabs.map((task, index) => [task.lab, index + 1]));
    addRows("INSERT INTO 연구실 VALUES (?, ?, ?)", researchLabs.map(task => [ids.get(task.lab), task.lab, task.professor]));
    addRows("INSERT INTO 과제 VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, NULL)", tasks.map(task =>
      [task.id, ids.get(task.lab), task.title, task.requirementText, task.requirementType, task.minCourses,
        +(task.id === 30), +task.recommendationOnly]));
    addRows("INSERT INTO 과제_요건 VALUES (?, ?, ?)", tasks.filter(task => !task.recommendationOnly)
      .flatMap(task => task.courses.map(course =>
        [task.id, courseKey(course), +(!task.minCourses || task.requiredCourses.includes(course))])));
    byId("sqlite-version").textContent = "브라우저 메모리 · SQLite " + database.exec("SELECT sqlite_version()")[0].values[0][0];
    byId("lookup-button").disabled = false;
    byId("parse-button").disabled = false;
  }

  function selectView() {
    const links = [...document.querySelectorAll("[data-view]")];
    if (location.hash === "#main") return;
    const selected = links.find(link => link.getAttribute("href") === location.hash)?.dataset.view || "directory";
    byId("project-footer").hidden = selected === "directory";
    for (const link of links) {
      const active = link.dataset.view === selected;
      byId(link.dataset.view + "-view").hidden = !active;
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
  }

  for (const task of researchLabs) byId("lab").add(new Option(task.lab + " · " + task.professor, task.lab));
  for (const button of document.querySelectorAll("[data-example]")) {
    button.addEventListener("click", () => {
      byId("question").value = examples[button.dataset.example];
      byId("question").focus();
    });
  }
  for (const button of document.querySelectorAll("[data-search-mode]")) {
    button.addEventListener("click", () => setSearchMode(button.dataset.searchMode));
  }
  byId("edit-ai").addEventListener("click", () => {
    editingAi = !editingAi;
    setSearchMode("ai");
  });
  byId("parse-button").addEventListener("click", searchNaturalLanguage);
  byId("question").addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      byId("parse-button").click();
    }
  });
  byId("conditions-form").addEventListener("change", () => {
    document.dispatchEvent(new Event("labfit:conditions"));
  });
  byId("conditions-form").addEventListener("submit", event => {
    event.preventDefault();
    if (database) showResults(getConditions());
  });
  window.addEventListener("hashchange", selectView);
  selectView();
  window.LabDirectory?.init(directory);
  window.LabFitViews?.init({ tasks, labs, demo, getConditions, evaluateTask, escapeHtml });
  initializeDatabase().catch(error => {
    byId("result-count").textContent = "조회 기능을 불러오지 못했습니다. 새로고침해 주세요.";
    console.error(error);
  });
})();
