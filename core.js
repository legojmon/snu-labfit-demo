(() => {
  "use strict";

  const { tasks, labs, demo, directory = [], evaluation = null, googleClientId = "" } = JSON.parse(document.getElementById("labfit-data").textContent);
  const byId = id => document.getElementById(id);
  const courseKey = text => String(text ?? "").normalize("NFKC").toLowerCase().replace(/[\s·ㆍ]/g, "");
  const nameKey = text => String(text ?? "").normalize("NFKC").toLowerCase().replace(/[\s·ㆍ().,\-]/g, "");
  const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const escapeRegex = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const roundName = "2026 동계";
  const minimumHours = 10;
  const daySymbols = ["월", "화", "수", "목", "금", "토", "일"];
  const links = {
    proposal: "https://ece.snu.ac.kr/community/academics?bbsidx=58152&md=v",
    engineering: "https://eng.snu.ac.kr/communication/notice/notice?bbsidx=8423&md=v",
  };
  const judgments = { pass: "충족", fail: "부족", unknown: "확인 필요" };

  /* ---------- 과목 이름 정규화 ---------- */
  const courseNames = new Map(tasks.flatMap(task => task.courses).map(course => [courseKey(course), course]));
  const aliases = {
    전회: "전자회로", 반소: "반도체소자", 반도체전자소자: "반도체전자소자",
    회이: "기초회로이론 및 실험", 회로이론: "기초회로이론 및 실험", 기초회로이론: "기초회로이론 및 실험",
    신시: "신호 및 시스템", "신호와 시스템": "신호 및 시스템", 신호및시스템: "신호 및 시스템",
    선대: "선형대수", 선형대수학: "선형대수", 프방: "프로그래밍방법론", "프로그래밍 방법론": "프로그래밍방법론",
    딥러닝: "딥러닝의 기초", 딥러닝기초: "딥러닝의 기초", DL: "딥러닝의 기초", ML: "머신러닝",
    전자기학: "기초전자기학 및 연습", 기전: "기초전자기학 및 연습", 확통: "확률변수 및 확률과정의 기초",
    확률과정: "확률변수 및 확률과정의 기초", 컴구: "컴퓨터 구조", 운체: "운영체제", 로봇공학: "로봇공학개론",
    제어공학: "제어공학개론", 통기: "통신의 기초", 데통: "데이터 통신망의 기초",
  };
  for (const [alias, canonical] of Object.entries(aliases)) {
    courseNames.set(courseKey(alias), courseNames.get(courseKey(canonical)) || canonical);
  }
  const originalCourseNames = new Map(courseNames);
  const normalizeCourse = text => courseNames.get(courseKey(text)) || String(text).trim();
  const normalizeCourses = values => [...new Map(values.map(normalizeCourse).filter(Boolean)
    .map(course => [courseKey(course), course])).values()];

  /* ---------- 연구실·과제 연결 ---------- */
  const researchLabs = [...new Map(tasks.map(task => [task.lab, task])).values()];
  const tasksByLab = new Map();
  for (const task of tasks) {
    if (!tasksByLab.has(task.lab)) tasksByLab.set(task.lab, []);
    tasksByLab.get(task.lab).push(task);
  }
  const taskById = new Map(tasks.map(task => [task.id, task]));
  const originalTasks = new Map(tasks.map(task => [task.id, { ...task }]));
  const professorKey = name => nameKey(name);
  const labByProfessor = new Map(researchLabs.map(task => [professorKey(task.professor), task.lab]));
  const directoryByLab = new Map();
  for (const record of directory) {
    if (record.kind !== "lab" || !/전기|정보/.test(record.department)) continue;
    const lab = labByProfessor.get(professorKey(record.professor));
    if (lab && !directoryByLab.has(lab)) directoryByLab.set(lab, record);
  }
  const labForRecord = record => record.kind === "lab" && /전기|정보/.test(record.department)
    ? labByProfessor.get(professorKey(record.professor)) || "" : "";
  const contactFor = (department, name, professor) => labs.find(lab =>
    (!department || lab.department === department) &&
    (nameKey(lab.name) === nameKey(name) || (professor && nameKey(lab.professor) === nameKey(professor))));

  const profiles = {
    곽정훈: ["p834", "http://aone.snu.ac.kr"], 김영민: ["p833", "https://3d.snu.ac.kr/"],
    김진수: ["p896", "https://sites.google.com/snu.ac.kr/jkim"], 문태섭: ["p870", "https://mindlab-snu.github.io"],
    박재형: ["p897", "https://sites.google.com/view/3doelab"], 신형철: ["p059", "http://snudrl.snu.ac.kr"],
    오정석: ["p823", "http://wfl.snu.ac.kr"], 이경한: ["p841", "https://nxc.snu.ac.kr"],
    이규섭: ["p898", "https://sites.google.com/view/snupsl"], 이수연: ["p835", "https://sites.google.com/view/snu-acelab/home"],
    "이종호(B)": ["p077", "http://list.snu.ac.kr"], 이진호: ["p877", "https://aisys.snu.ac.kr/"],
    이철호: ["p881", "https://sites.google.com/view/leegroupinsnu"], 이현주: ["p923", "http://bmm-lab.com"],
    전세영: ["p869", "https://icl.snu.ac.kr/"], 정규원: ["p905", "https://sdla.snu.ac.kr/"],
    최완: ["p839", "http://wcisl.snu.ac.kr"], 최우영: ["p874", "https://sites.google.com/view/snutidl"],
    한승용: ["p818", "http://asl.snu.ac.kr"], 홍용택: ["p066", "http://axel.snu.ac.kr"],
  };
  const profileLink = (id, action = "view") =>
    `https://ece.snu.ac.kr/research-faculty/faculty/full-time?md=${action}&profid=${id}`;
  const research = {
    이수연: {
      topic: "신축성 디스플레이 화소 보상 회로",
      title: "A New Pixel Circuit Compensating for Strain-Induced Luminance Reduction in Stretchable Active-Matrix Organic Light Emitting Diode Displays",
      journal: "IEEE Electron Device Letters · 2021", url: "https://doi.org/10.1109/LED.2021.3097125",
    },
    "이종호(B)": {
      topic: "MRI 정량자화율지도와 QSMnet",
      title: "Quantitative Susceptibility Mapping using Deep Neural Network: QSMnet",
      journal: "NeuroImage · 2018", url: "https://doi.org/10.1016/j.neuroimage.2018.06.030",
      preprint: "https://arxiv.org/pdf/1803.05627",
    },
    이철호: {
      topic: "저전력 뉴로모픽 반도체 소자",
      title: "Heterosynaptic MoS₂ Memtransistors Emulating Biological Neuromodulation for Energy-Efficient Neuromorphic Electronics",
      journal: "Advanced Materials · 2023", url: "https://doi.org/10.1002/adma.202211525", posterSuffix: "&filetype=extra",
    },
  };

  /* ---------- 주제어 ---------- */
  const topics = [
    { label: "반도체", words: ["반도체", "소자", "트랜지스터", "메모리"], keys: ["반도체", "소자", "메모리", "dram", "nand", "유전체"] },
    { label: "디스플레이", words: ["디스플레이", "화소", "oled", "발광"], keys: ["화소", "발광", "디스플레이"] },
    { label: "메모리", words: ["메모리", "dram", "nand", "플래시"], keys: ["메모리", "dram", "nand"] },
    { label: "뇌·의료", words: ["뇌", "뇌영상", "mri", "의료", "바이오", "초음파"], keys: ["뇌", "의료", "초음파", "바이오"] },
    { label: "로봇", words: ["로봇", "로보틱스", "보행", "웨어러블"], keys: ["로봇", "보행", "트레드밀", "낙상", "웨어러블"] },
    { label: "AI", words: ["ai", "인공지능", "머신러닝", "강화학습", "언어모델", "llm", "생성모델", "기계학습"], keys: ["ai", "인공지능", "학습", "언어 모델", "디코딩", "어텐션", "확산", "생성"] },
    { label: "통신", words: ["통신", "무선", "6g", "네트워크", "안테나", "위성"], keys: ["통신", "무선", "6g", "네트워크", "송수신", "안테나", "채널", "프로토콜", "위성"] },
    { label: "전력·에너지", words: ["전력", "에너지", "초전도", "핵융합"], keys: ["전력", "에너지", "초전도", "핵융합"] },
    { label: "광학", words: ["광학", "포토닉스", "레이저", "ar", "글래스", "양자"], keys: ["광학", "포토닉스", "양자", "글래스", "광나노"] },
    { label: "영상·비전", words: ["비전", "영상", "이미지", "그래픽스", "3차원", "컴퓨터비전"], keys: ["비전", "영상", "이미지", "3차원", "동작", "계산영상"] },
    { label: "컴퓨터 시스템", words: ["gpu", "컴퓨터구조", "시스템소프트웨어", "서빙", "가속기"], keys: ["gpu", "컴퓨팅", "캐시", "서빙", "가속화"] },
  ];
  const taskText = task => [task.title, task.lab, research[task.professor]?.topic || ""].join(" ").toLowerCase();
  const topicLabels = topics.map(topic => topic.label);

  function findTopics(text) {
    let rest = text.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
    const names = [...courseNames.keys()].sort((a, b) => b.length - a.length);
    const courseMention = /^(?:와|과|을|를|은|는|도|만|다|랑|이랑|이나|하고|및|,|·|\/|들|이수|수강|안|못|[abcdf][+0-]?|성적|\)|$)/;
    for (const name of names) {
      let from = 0;
      for (let at = rest.indexOf(name, from); at >= 0; at = rest.indexOf(name, from)) {
        const following = rest.slice(at + name.length, at + name.length + 3);
        if (courseMention.test(following)) rest = rest.slice(0, at) + " " + rest.slice(at + name.length);
        else from = at + name.length;
      }
    }
    for (const task of researchLabs) {
      rest = rest.split(nameKey(task.lab)).join(" ").split(nameKey(task.professor)).join(" ");
    }
    const hits = [];
    for (const topic of topics) {
      for (const word of topic.words) {
        const w = word.replace(/\s+/g, "");
        const pattern = /^[a-z0-9]+$/.test(w) ? new RegExp("(?<![a-z0-9])" + w + "(?![a-z0-9])", "g") : new RegExp(escapeRegex(w), "g");
        for (const match of rest.matchAll(pattern)) hits.push({ label: topic.label, start: match.index, end: match.index + w.length });
      }
    }
    // '뇌영상'처럼 긴 주제어 안에 든 짧은 주제어('영상')는 버린다
    const kept = hits.filter(hit => !hits.some(other => other.label !== hit.label &&
      other.start <= hit.start && other.end >= hit.end && other.end - other.start > hit.end - hit.start));
    return topics.map(topic => topic.label).filter(label => kept.some(hit => hit.label === label));
  }

  /* ---------- 저장 상태 ---------- */
  const storageKey = "labfit.v2";
  const listeners = new Map();
  const state = {
    role: "student", signedIn: false, identity: null, useProfile: true, memo: null, hours: null, days: null,
    saved: [], compare: [], questions: [], reviews: {}, rules: {}, logs: [], selectedLab: "차세대 박막소자 및 회로 연구실",
  };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (saved && typeof saved === "object") Object.assign(state, saved);
  } catch { /* 저장소를 쓸 수 없으면 기본값 */ }
  function persist() {
    const snapshot = state.identity?.provider === "google"
      ? { ...state, signedIn: false, identity: null, memo: null, hours: null, days: null }
      : state;
    try { localStorage.setItem(storageKey, JSON.stringify(snapshot)); } catch { /* 무시 */ }
  }
  function on(name, fn) {
    if (!listeners.has(name)) listeners.set(name, []);
    listeners.get(name).push(fn);
  }
  function emit(name, detail) {
    persist();
    for (const fn of listeners.get(name) || []) fn(detail);
    for (const fn of listeners.get("*") || []) fn(name, detail);
  }

  /* ---------- 학생 학사 정보 (가상) ---------- */
  const student = demo.학생_이수과목_예시 || {};
  const transcript = (student.성적표 || []).map(row => ({ ...row, course: normalizeCourse(row.과목) }));
  const departmentKey = value => nameKey(String(value ?? "").replace(/^서울(?:대학교|대)\s+/, ""));
  const knownDepartments = new Map([student.학과, ...labs.map(lab => lab.department), ...directory.map(item => item.department)]
    .filter(Boolean).map(department => [departmentKey(department), department]));
  const departmentOptions = [...knownDepartments.values()].sort((a, b) => a.localeCompare(b, "ko"));
  const canonicalDepartment = department => knownDepartments.get(departmentKey(department)) || "";
  const demoName = student.학생 || "학생 A (가상)";
  const demoDepartment = canonicalDepartment(student.학과);

  function inferDepartment(displayName) {
    const name = String(displayName ?? "").normalize("NFKC").trim();
    const bracketed = [...name.matchAll(/[\[(]([^()[\]]+)[\])]/g)].map(match => match[1]).reverse();
    const suffixes = [...name.matchAll(/[\s:/,|]+/g)].map(match => name.slice(match.index + match[0].length));
    return [...bracketed, ...suffixes].map(canonicalDepartment).find(Boolean) || "";
  }

  function setIdentity(provider, { name = "", department = "" } = {}) {
    if (provider !== "demo" && provider !== "google") return;
    const displayName = String(name).normalize("NFKC").replace(/\s+/g, " ").trim().slice(0, 80);
    const resolvedDepartment = canonicalDepartment(department) || inferDepartment(displayName);
    Object.assign(state, {
      identity: {
        provider,
        name: displayName || (provider === "demo" ? demoName : "서울대 Google 계정"),
        department: resolvedDepartment || (provider === "demo" ? demoDepartment : ""),
      },
      signedIn: true, useProfile: provider === "demo", memo: null, hours: null, days: null,
    });
    emit("profile");
  }

  function setDefaultDepartment(value) {
    if (!state.signedIn) return false;
    const department = canonicalDepartment(value);
    if (value && !department) return false;
    state.identity = { provider: state.identity?.provider || "demo", name: state.identity?.name || demoName, department };
    emit("profile");
    return true;
  }

  function clearIdentity() {
    Object.assign(state, { signedIn: false, identity: null, useProfile: false, memo: null, hours: null, days: null });
    emit("profile");
  }

  if (state.identity?.provider === "google") {
    Object.assign(state, { signedIn: false, identity: null, useProfile: false, memo: null, hours: null, days: null });
  }
  const gradePoints = { "A+": 4.3, A0: 4.0, "A-": 3.7, "B+": 3.3, B0: 3.0, "B-": 2.7, "C+": 2.3, C0: 2.0, "C-": 1.7, "D+": 1.3, D0: 1.0, "D-": 0.7, F: 0 };
  const ruleGrades = Object.keys(gradePoints).filter(grade => grade !== "F");
  const ruleTypes = { all: "과목", choice: "개수", none: "없음", unknown: "미기재", recommendation: "과목" };
  const ruleSource = "연구실 입력 · 이 브라우저 시연";

  function originalGrade(task) {
    const match = (task.requirementText + " " + task.extraReview).match(/([ABC][+0-]?)\s*이상/);
    return match?.[1] || "";
  }

  function sourceRule(task) {
    const type = task.recommendationOnly ? "recommendation" : task.requirementType === "없음" ? "none" :
      task.requirementType === "미기재" ? "unknown" : task.minCourses ? "choice" : "all";
    const grade = originalGrade(task);
    return {
      type,
      required: type === "all" ? task.courses : type === "choice" ? task.requiredCourses : [],
      options: type === "choice" ? task.courses.filter(course => !task.requiredCourses.includes(course)) : [],
      count: task.minCourses,
      grade: grade.length === 1 ? grade + "0" : grade,
      hours: minimumHours,
    };
  }

  function taskRule(taskId) {
    const original = originalTasks.get(taskId);
    const saved = state.rules[taskId];
    const rule = saved || sourceRule(original);
    return { ...rule, required: [...rule.required], options: [...rule.options],
      originalType: sourceRule(original).type, edited: Boolean(saved) };
  }

  function validateTaskRule(raw, original) {
    const { type, hours } = raw;
    if (!Object.hasOwn(ruleTypes, type) || (type === "recommendation" && !original.recommendationOnly)) {
      throw new Error("선이수 요건 유형을 골라 주세요.");
    }
    if (!Number.isFinite(hours) || hours < minimumHours || hours > 168 || !Number.isInteger(hours * 10)) {
      throw new Error("주당 최소 시간은 10~168시간 사이에서 소수 첫째 자리까지 입력해 주세요.");
    }
    const normalize = values => {
      if (!Array.isArray(values) || values.length > 30 || values.some(value => typeof value !== "string" || value.length > 80)) {
        throw new Error("과목은 항목마다 80자, 목록마다 30개까지 입력할 수 있습니다.");
      }
      return normalizeCourses(values);
    };
    const required = type === "all" || type === "choice" ? normalize(raw.required) : [];
    const options = type === "choice" ? normalize(raw.options) : [];
    const count = type === "choice" ? raw.count : 0;
    if (type === "all" && !required.length) throw new Error("필수 과목을 한 과목 이상 입력해 주세요.");
    if (type === "choice" && (!Number.isInteger(count) || count < 1 || count > options.length)) {
      throw new Error("최소 선택 수는 1 이상이고 선택 과목 수 이하여야 합니다.");
    }
    const mandatory = new Set(required.map(courseKey));
    if (options.some(course => mandatory.has(courseKey(course)))) {
      throw new Error("필수와 선택에 같은 과목을 넣을 수 없습니다.");
    }
    const grade = type === "all" || type === "choice" ? raw.grade : "";
    if (grade !== "" && !ruleGrades.includes(grade)) throw new Error("성적 기준을 확인해 주세요.");
    return { type, required, options, count, grade, hours };
  }

  function effectiveTask(original, rule) {
    const baseline = { ...original, minimumHours, equivalentCourse: original.id === 30, ruleGrade: "", editedRules: false };
    if (!rule) return baseline;
    const weekly = { ...baseline, minimumHours: rule.hours, editedRules: true };
    const source = { ...sourceRule(original), hours: rule.hours };
    if (JSON.stringify(rule) === JSON.stringify(source)) return weekly;
    const text = [];
    if (rule.required.length) text.push("필수 과목 " + rule.required.join(", "));
    if (rule.options.length) text.push(`${rule.options.join(", ")} 중 ${rule.count}과목 이상`);
    if (rule.grade) text.push(`관련 이수 과목 중 하나 ${rule.grade} 이상`);
    return {
      ...weekly,
      requirementType: ruleTypes[rule.type],
      requirementText: text.join(" · ") || (rule.type === "none" ? "없음" : ""),
      courses: [...rule.required, ...rule.options],
      minCourses: rule.count,
      requiredCourses: rule.required,
      recommendationOnly: rule.type === "recommendation",
      extraReview: "",
      equivalentCourse: false,
      ruleGrade: rule.grade,
    };
  }

  function updateCourseNames() {
    courseNames.clear();
    for (const [key, course] of originalCourseNames) courseNames.set(key, course);
    for (const task of tasks) {
      for (const course of task.courses) {
        const key = courseKey(course);
        if (!courseNames.has(key)) courseNames.set(key, course);
      }
    }
  }

  const savedRules = state.rules;
  state.rules = {};
  for (const task of tasks) {
    if (!savedRules?.[task.id]) continue;
    const original = originalTasks.get(task.id);
    try {
      const rule = validateTaskRule(savedRules[task.id], original);
      Object.assign(task, effectiveTask(original, rule));
      state.rules[task.id] = rule;
    } catch { /* 현재 편집 형식과 맞지 않으면 공고 기준으로 표시한다. */ }
  }
  updateCourseNames();

  function setTaskRule(taskId, value) {
    const task = taskById.get(taskId);
    if (state.role !== "lab" || !task || task.lab !== state.selectedLab) {
      throw new Error("선택한 연구실의 과제만 편집할 수 있습니다.");
    }
    const original = originalTasks.get(taskId);
    const rule = value === null ? null : validateTaskRule(value, original);
    const next = effectiveTask(original, rule);
    if (database) replaceTaskRuleRows(next);
    Object.assign(task, next);
    if (rule) state.rules[taskId] = rule;
    else delete state.rules[taskId];
    updateCourseNames();
    emit("card", { taskId, rules: true });
  }

  function profile() {
    if (!state.signedIn) return null;
    const { provider, name, department } = state.identity || { provider: "demo", name: demoName, department: demoDepartment };
    if (provider === "google") return {
      provider, name, department, year: null, transcript: [], courses: [], pending: [], grades: new Map(),
      credits: null, memo: state.memo ?? "", hours: state.hours, days: state.days ?? [],
    };
    const completed = transcript.filter(row => row.성적 && row.성적 !== "F");
    const pending = transcript.filter(row => !row.성적);
    return {
      provider: "demo", name, department, year: student.학년,
      transcript, courses: normalizeCourses(completed.map(row => row.course)),
      pending: normalizeCourses(pending.map(row => row.course)),
      grades: new Map(completed.map(row => [courseKey(row.course), row.성적])),
      credits: completed.reduce((sum, row) => sum + Number(row.학점 || 0), 0),
      memo: state.memo ?? student.관심 ?? "",
      hours: state.hours ?? student.주당시간 ?? null,
      days: state.days ?? student.대면요일 ?? [],
    };
  }
  function profileConditions() {
    const me = profile();
    if (!me || !state.useProfile) return null;
    if (me.provider === "google" && me.hours == null && !me.days.length) return null;
    return { courses: me.courses, pending: me.pending, grades: me.grades, hours: me.hours, days: me.days };
  }
  function interestTopics() {
    const me = profile();
    return me ? findTopics(me.memo) : [];
  }
  /* 관심 주제를 여러 개 맞출수록 앞에 둔다 */
  function interestScore(task, labels = interestTopics()) {
    const text = taskText(task);
    let score = 0;
    for (const topic of topics.filter(item => labels.includes(item.label))) {
      const hits = topic.keys.filter(key => text.includes(key)).length;
      if (hits) score += 10 + hits;
    }
    return score;
  }

  /* ---------- 요건 판정 ---------- */
  function emptyConditions() {
    return { round: roundName, lab: "", courses: [], pending: [], grades: null, hours: null, days: [], requirement: "all", topics: [] };
  }

  function evaluateTask(task, conditions) {
    const { courses, hours, days } = conditions;
    const pending = conditions.pending || [];
    const grades = conditions.grades;
    const noCourses = !courses.length && !pending.length && conditions.requirement === "specified";
    const enrolled = new Set(courses.map(courseKey));
    const enrolling = new Set(pending.map(courseKey));
    const has = course => enrolled.has(courseKey(course));
    const taking = course => enrolling.has(courseKey(course));
    const rows = [];
    const row = (label, requirement, actual, status, detail) => rows.push({ label, requirement, actual, status, detail });
    const listed = courses.length ? (courses.length > 3 ? `${courses.slice(0, 3).join(", ")} 외 ${courses.length - 3}과목` : courses.join(", ")) : "입력 없음";
    const gradeOf = course => grades?.get(courseKey(course));
    if (task.requirementType === "없음") {
      row("선이수", "없음", listed, "pass", "");
    } else if (task.requirementType === "미기재") {
      row("선이수", "-", listed, "unknown", "");
    } else if (task.recommendationOnly) {
      row("지원 권장", task.requirementText, "필수 요건 없음", "pass", "");
    } else {
      const required = task.minCourses ? task.requiredCourses : task.courses;
      for (const course of required) {
        const equivalent = task.equivalentCourse ?? task.id === 30;
        const status = has(course) ? "pass" : taking(course) ? "unknown" : noCourses || (equivalent && courses.length) ? "unknown" : "fail";
        const detail = status === "pass" || taking(course) ? "" : noCourses ? "이수 과목 입력 필요" :
          status === "unknown" ? "동등 과목 여부 미확인" : course + " 남음";
        const grade = has(course) && gradeOf(course);
        row("선이수", course, has(course) ? "이수" + (grade ? " · " + grade : "") : taking(course) ? "수강 중" : listed, status, detail);
      }
      if (task.minCourses) {
        const options = task.courses.filter(course => !task.requiredCourses.includes(course));
        const matching = options.filter(has);
        const needed = task.minCourses - matching.length;
        const takingOption = options.some(taking);
        row("선이수 선택", options.join(" · ") + " 중 " + task.minCourses + "과목",
          matching.length ? matching.join(", ") : "일치 과목 없음",
          needed <= 0 ? "pass" : noCourses || takingOption ? "unknown" : "fail",
          noCourses ? "이수 과목 입력 필요" : needed > 0 ? (takingOption ? "수강 중 과목 인정 여부 미확인" : needed + "과목 더 필요") : "");
      }
      const gradeRule = task.ruleGrade || originalGrade(task);
      if (gradeRule) {
        const floor = gradePoints[gradeRule.length === 1 ? gradeRule + "0" : gradeRule];
        const eligible = task.courses.filter(has).map(course => [course, gradeOf(course)]);
        const best = eligible.filter(([, grade]) => Object.hasOwn(gradePoints, grade))
          .sort((a, b) => gradePoints[b[1]] - gradePoints[a[1]])[0];
        const passing = best && gradePoints[best[1]] >= floor;
        const incomplete = task.ruleGrade && (eligible.some(([, grade]) => !Object.hasOwn(gradePoints, grade)) ||
          task.courses.some(course => !has(course) && taking(course)));
        if (best && (passing || !incomplete)) row("성적 요건", gradeRule + " 이상", best[0] + " " + best[1],
          passing ? "pass" : "fail", passing ? "학사 정보 성적 기준" : "성적 기준 미달");
        else row("성적 요건", gradeRule + " 이상", "성적 정보 없음", "unknown", "관련 과목 성적 확인 필요");
      } else if (task.extraReview && task.id !== 30) {
        row("추가 요건", task.extraReview, "-", "unknown", "");
      }
    }
    const requiredHours = task.minimumHours ?? minimumHours;
    const timeStatus = hours == null ? "unknown" : hours < requiredHours ? "fail" : "pass";
    const shortfall = timeStatus === "fail" ? (requiredHours - hours).toLocaleString("ko-KR", { maximumFractionDigits: 1 }) : "";
    row("주당 시간", `주 ${requiredHours}시간 이상`, hours == null ? "입력 없음" : "주 " + hours + "시간",
      timeStatus, shortfall ? shortfall + "시간 부족" : hours == null ? "가능 시간 입력 필요" : "");
    if (days.length) row("대면 요일", "-", days.join("·") + "요일", "unknown", "");
    const relevant = rows.filter(item => item.label !== "대면 요일");
    const status = relevant.some(item => item.status === "fail") ? "fail" :
      relevant.some(item => item.status === "unknown") ? "unknown" : "pass";
    return { status, rows };
  }

  /* ---------- SQLite ---------- */
  let database = null;
  const sql = `WITH 이수_입력 AS (
  SELECT value AS 과목 FROM json_each(:courses)
),
성적_입력 AS (
  SELECT key AS 과목, value AS 점수 FROM json_each(:grades)
),
후보 AS (
  SELECT 과제.id, 과제.과제명, 연구실.이름 AS 연구실명,
         과제.요건_유형, MAX(사업_회차.최소시간, 과제.최소시간) AS 최소시간, 과제.최소_성적,
         (SELECT COUNT(*) FROM 과제_요건 q
          WHERE q.과제_id = 과제.id AND q.필수 = 1
            AND q.과목 NOT IN (SELECT 과목 FROM 이수_입력)) AS 미충족_필수,
         (SELECT COUNT(*) FROM 과제_요건 q
          WHERE q.과제_id = 과제.id AND q.필수 = 0
            AND q.과목 IN (SELECT 과목 FROM 이수_입력)) AS 이수_선택,
         과제.최소_선택, 과제.동등_과목,
         (SELECT MAX(g.점수) FROM 과제_요건 q JOIN 성적_입력 g ON q.과목 = g.과목
          WHERE q.과제_id = 과제.id) AS 최고_성적,
         EXISTS (SELECT 1 FROM 과제_요건 q JOIN 성적_입력 g ON q.과목 = g.과목
                 WHERE q.과제_id = 과제.id AND g.점수 IS NULL) AS 성적_미확인
  FROM 과제
  JOIN 연구실 ON 연구실.id = 과제.연구실_id
  JOIN 사업_회차 ON 사업_회차.id = 과제.회차_id
  JOIN 학부_공지 ON 학부_공지.회차_id = 사업_회차.id
  WHERE (:round = '' OR 사업_회차.이름 = :round)
    AND (:lab = '' OR 연구실.이름 = :lab)
    AND (:requirement <> 'none' OR 과제.요건_유형 = '없음')
    AND (:requirement <> 'specified' OR
         (과제.요건_유형 IN ('과목', '개수') AND 과제.권장_전용 = 0))
    AND (json_array_length(:topics) = 0 OR EXISTS (
           SELECT 1 FROM json_each(:topics)
           WHERE instr(과제.검색어, value) > 0))
)
SELECT id FROM 후보
WHERE (:checkHours = 0 OR :hours IS NULL OR :hours >= 최소시간)
  AND (:checkCourses = 0 OR (
        (미충족_필수 = 0 OR (동등_과목 = 1 AND json_array_length(:courses) > 0))
        AND 이수_선택 >= 최소_선택
        AND (최소_성적 IS NULL OR 최고_성적 IS NULL OR 성적_미확인 = 1 OR 최고_성적 >= 최소_성적)))
ORDER BY id;`;

  function addRows(statementSql, rows) {
    const statement = database.prepare(statementSql);
    try { for (const row of rows) statement.run(row); } finally { statement.free(); }
  }

  function taskRuleValues(task) {
    return [task.requirementText, task.requirementType, task.minCourses, +(task.equivalentCourse ?? task.id === 30),
      +task.recommendationOnly, task.minimumHours ?? minimumHours, gradePoints[task.ruleGrade] ?? null];
  }

  function taskCourseRows(task) {
    if (task.recommendationOnly) return [];
    return task.courses.map(course =>
      [task.id, courseKey(course), +(!task.minCourses || task.requiredCourses.includes(course))]);
  }

  function replaceTaskRuleRows(task) {
    database.run("BEGIN");
    try {
      database.run(`UPDATE 과제 SET 요건_원문 = ?, 요건_유형 = ?, 최소_선택 = ?, 동등_과목 = ?,
        권장_전용 = ?, 최소시간 = ?, 최소_성적 = ? WHERE id = ?`, [...taskRuleValues(task), task.id]);
      database.run("DELETE FROM 과제_요건 WHERE 과제_id = ?", [task.id]);
      addRows("INSERT INTO 과제_요건 VALUES (?, ?, ?)", taskCourseRows(task));
      database.run("COMMIT");
    } catch (error) {
      database.run("ROLLBACK");
      throw error;
    }
  }

  async function initializeDatabase() {
    const sqlite = await initSqlJs();
    database = new sqlite.Database();
    database.run(`PRAGMA foreign_keys=ON;
      CREATE TABLE 사업_회차(id INTEGER PRIMARY KEY, 이름 TEXT NOT NULL, 최소시간 INTEGER NOT NULL);
      CREATE TABLE 연구실(id INTEGER PRIMARY KEY, 이름 TEXT NOT NULL, 교수 TEXT NOT NULL);
      CREATE TABLE 과제(id INTEGER PRIMARY KEY, 연구실_id INTEGER REFERENCES 연구실(id),
        회차_id INTEGER REFERENCES 사업_회차(id), 과제명 TEXT NOT NULL, 요건_원문 TEXT, 요건_유형 TEXT,
        최소_선택 INTEGER, 동등_과목 INTEGER, 권장_전용 INTEGER, 최소시간 REAL NOT NULL, 최소_성적 REAL, 검색어 TEXT);
      CREATE TABLE 과제_요건(과제_id INTEGER REFERENCES 과제(id), 과목 TEXT NOT NULL,
        필수 INTEGER NOT NULL, PRIMARY KEY (과제_id, 과목));
      CREATE TABLE 학부_공지(회차_id INTEGER PRIMARY KEY REFERENCES 사업_회차(id), 학부 TEXT, 원문_URL TEXT);`);
    database.run("INSERT INTO 사업_회차 VALUES (1, ?, ?)", [roundName, minimumHours]);
    database.run("INSERT INTO 학부_공지 VALUES (1, ?, ?)", ["전기정보공학부", links.proposal]);
    const ids = new Map(researchLabs.map((task, index) => [task.lab, index + 1]));
    addRows("INSERT INTO 연구실 VALUES (?, ?, ?)", researchLabs.map(task => [ids.get(task.lab), task.lab, task.professor]));
    addRows("INSERT INTO 과제 VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)", tasks.map(task =>
      [task.id, ids.get(task.lab), task.title, ...taskRuleValues(task), taskText(task)]));
    addRows("INSERT INTO 과제_요건 VALUES (?, ?, ?)", tasks.flatMap(taskCourseRows));
    api.sqliteVersion = database.exec("SELECT sqlite_version()")[0].values[0][0];
    emit("ready");
  }

  function topicKeys(labels) {
    return [...new Set(labels.flatMap(label => topics.find(topic => topic.label === label)?.keys || []))];
  }

  function runLookup(conditions, { checkHours = true, checkCourses, checkTopics = true } = {}) {
    const all = [...conditions.courses, ...(conditions.pending || [])];
    checkCourses ??= conditions.requirement !== "specified" || all.length > 0;
    const params = {
      ":round": conditions.round, ":lab": conditions.lab,
      ":courses": JSON.stringify(all.map(courseKey)), ":hours": conditions.hours,
      ":requirement": conditions.requirement,
      ":topics": JSON.stringify(checkTopics ? topicKeys(conditions.topics || []) : []),
      ":checkHours": +checkHours, ":checkCourses": +checkCourses,
    };
    const started = performance.now();
    const statement = database.prepare(sql);
    const matches = [];
    try {
      // 성적은 SQLite 조회에만 바인딩하고 브라우저 조회 기록에는 남기지 않는다.
      const grades = Object.create(null);
      for (const course of conditions.pending || []) grades[courseKey(course)] = null;
      for (const course of conditions.courses) {
        const key = courseKey(course);
        grades[key] = gradePoints[conditions.grades?.get(key)] ?? null;
      }
      statement.bind({ ...params, ":grades": JSON.stringify(grades) });
      while (statement.step()) matches.push(taskById.get(statement.get()[0]));
    } finally {
      statement.free();
    }
    return { matches, params, ms: performance.now() - started };
  }

  /* ---------- 문장 → 조건 ---------- */
  function readDays(text) {
    if (/평일/.test(text)) return daySymbols.slice(0, 5);
    if (/주말/.test(text)) return daySymbols.slice(5);
    const days = [...text.matchAll(/([월화수목금토일])요일/g)].map(match => match[1]);
    const lists = text.matchAll(/(?:^|[^가-힣\d])([월화수목금토일](?:\s*[,·/\- ]\s*[월화수목금토일])+)(?=요일|만|에|\s|[,.!?]|$)/g);
    for (const [, group] of lists) days.push(...group.match(/[월화수목금토일]/g));
    return daySymbols.filter(day => days.includes(day));
  }

  function findLab(text) {
    const normalized = text.normalize("NFKC");
    const compact = nameKey(normalized);
    const exact = [...researchLabs].sort((a, b) => b.lab.length - a.lab.length).find(task =>
      compact.includes(nameKey(task.lab)) || compact.includes(nameKey(task.professor)));
    return exact || researchLabs.find(task => task.professor.includes("(") && normalized.includes(task.professor.split("(")[0])) || null;
  }

  function hintCourses(text, lab) {
    let courseText = text.normalize("NFKC");
    if (lab) courseText = courseText.replace(lab.lab, " ").replace(lab.professor, " ");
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
    return normalizeCourses(found);
  }

  /* 과목 언급마다 바로 뒤 구절에서 이수·미이수 표현을 읽는다. 판단이 안 서면 분류 모델 결과를 쓴다. */
  const conjunction = /^(?:랑|이랑|와|과|하고|및|,|·|\/|그리고|또|또는|이나|나)$/;
  const negative = /미이수|안들|못들|안했|수강안|안수강|듣지않|듣지못|들을예정|예정|아직|수강중|듣는중|듣고있|이번학기에/;
  const affirmative = /들었|이수|수강했|수강완료|완료|마쳤|들은|이수함|땄/;
  function courseStatuses(text) {
    let compact = courseKey(text);
    for (const task of researchLabs) {
      for (const name of [task.lab, task.professor, task.professor.split("(")[0]]) {
        compact = compact.split(courseKey(name)).join("#".repeat(courseKey(name).length));
      }
    }
    const taken = new Array(compact.length).fill(false);
    const mentions = [];
    for (const [alias, name] of [...courseNames.entries()].sort(([a], [b]) => b.length - a.length)) {
      for (let at = compact.indexOf(alias); at >= 0; at = compact.indexOf(alias, at + 1)) {
        if (taken.slice(at, at + alias.length).some(Boolean)) continue;
        taken.fill(true, at, at + alias.length);
        mentions.push({ start: at, end: at + alias.length, name });
      }
    }
    mentions.sort((a, b) => a.start - b.start);
    const statuses = new Map();
    let group = [];
    mentions.forEach((mention, index) => {
      group.push(mention);
      const segment = compact.slice(mention.end, mentions[index + 1]?.start ?? compact.length).replace(/^(?:은|는|을|를|도|만)/, "");
      if (index + 1 < mentions.length && conjunction.test(segment)) return;
      const status = negative.test(segment) ? false : affirmative.test(segment) ? true : null;
      for (const item of group) if (status !== null) statuses.set(courseKey(item.name), status);
      group = [];
    });
    return { mentions, statuses };
  }

  const freeRequirement = /(?:선이수|선수|요건|조건|과목|수강|수업|자격).{0,8}(?:없는|없이|없어도|필요없|불필요|안들어도)/;
  const keepRequirement = /(?:없는|없이).{0,6}(?:걸러|빼|제외)|(?:요건|조건|과목)(?:이|가)?(?:있는|정해진)/;

  async function parse(text) {
    const lab = findLab(text);
    const hints = hintCourses(text, lab);
    const plan = await window.LabFitCompactNlp.parse(text, {
      professor: lab?.professor || undefined,
      courses: hints,
      courseAliases: Array.from(courseNames, ([alias, name]) => ({ alias, name })),
      currentRound: roundName,
    });
    const name = nameKey((plan.professor || "").replace(/\s*교수(?:님)?$/, ""));
    const planLab = researchLabs.find(task => name && [task.professor, task.lab, task.professor.split("(")[0]]
      .some(term => nameKey(term) === name))?.lab;
    const modelCourses = normalizeCourses(plan.courses.filter(value => value.length <= 60))
      .filter(value => courseNames.has(courseKey(value)));
    const { mentions, statuses } = courseStatuses(text);
    const courses = normalizeCourses([
      ...modelCourses.filter(course => statuses.get(courseKey(course)) !== false),
      ...mentions.filter(item => statuses.get(courseKey(item.name)) === true).map(item => item.name),
    ]);
    const hours = plan.hours === null || plan.hours < 0 || plan.hours > 168 ? null : Math.round(plan.hours * 10) / 10;
    const compact = text.normalize("NFKC").replace(/\s+/g, "");
    let requirement = plan.requirement === "specified" ? "specified" : plan.none ? "none" : "all";
    if (requirement === "all" && freeRequirement.test(compact) && !keepRequirement.test(compact)) requirement = "none";
    return {
      lab: planLab || lab?.lab || "",
      courses,
      hours,
      days: readDays(plan.days.join(", ")),
      requirement,
      topics: findTopics(text),
    };
  }

  /* ---------- 과제 카드 14개 항목 ---------- */
  const fieldNames = [
    "연구 분야와 키워드", "최근 논문 세 편과 주제", "연계 교과목과 선수 지식",
    "도구와 개발 환경", "학부 인턴이 맡는 일", "멘토와 지도 방식",
    "주당 참여 시간", "학점 및 지원금", "대면 요일과 장소", "지도교수, 연구실명, 위치",
    "모집 여부", "모집 인원", "모집 기간과 마감", "지원 방법과 제출 서류",
  ];
  const ruleCardFields = [2, 6];

  function baseCard(task) {
    const source = (value, from, url, empty = false) => ({ value, source: from, url, state: value && !empty ? "승인" : "비어 있음" });
    const website = profiles[task.professor]?.[1] || directoryByLab.get(task.lab)?.website || "";
    const paper = research[task.professor];
    const room = demo.연구실_위치_예시?.find(item => item.연구실 === task.lab);
    const rows = [
      source(task.title, "제안표 원문", links.proposal),
      source(paper ? paper.topic + " · 대표 논문 1편" : "", "홈페이지", website),
      source(task.requirementText, "제안표 원문", links.proposal, task.requirementType === "미기재"),
      source("", "홈페이지", website),
      source("", "", ""),
      source("", "", ""),
      source(`주 ${minimumHours}시간 이상 · 공통 기준`, "공대 공고", links.engineering),
      source("지원금 80만 원 · 학점 미기재", "공대 공고", links.engineering),
      source("", "", ""),
      source(`${task.professor} 교수 · ${task.lab}`, "제안표 원문", links.proposal),
      source("2026 동계 접수 종료", "학부 공지", links.proposal),
      source(task.quota || "", "제안표 원문", links.proposal),
      source("10월 29일 18시 마감 · 연구 기간 2026.12.15.–2027.2.8.", "학부 공지", links.proposal),
      source("담당조교에게 참여 여부 확인 후 교수 서명을 받은 신청서를 301동 319호에 제출", "학부 공지", links.proposal),
    ];
    if (room) rows[9].sample = [room.건물, room.호실].map(part => part.replace(/^\(예시\)\s*/, "")).join(" ");
    if (task.id === 20) {
      rows[0] = source("신축성 디스플레이, 화소 보상 회로, 산화물 반도체", "홈페이지", website);
      rows[4] = { value: "화소 회로 시뮬레이션 결과 정리와 측정 데이터 비교", source: "AI 추정", url: paper.url, state: "검토 필요", ai: true,
        quote: "pixel circuit … compensating for strain-induced luminance reduction" };
    }
    if (task.id === 21) {
      rows[4] = { value: "영상 재구성 결과 비교와 정량 지표 정리", source: "AI 추정", url: research["이종호(B)"].url, state: "검토 필요", ai: true,
        quote: "QSMnet … deep neural network for quantitative susceptibility mapping" };
    }
    if (task.editedRules) {
      const original = originalTasks.get(task.id);
      if (task.requirementText !== original.requirementText || task.requirementType !== original.requirementType) {
        rows[2] = source(task.requirementText, ruleSource, "", task.requirementType === "미기재");
      }
      if (task.minimumHours !== minimumHours) {
        rows[6] = source(`주 ${task.minimumHours}시간 이상`, ruleSource, "");
      }
    }
    return rows;
  }
  function card(task) {
    const rows = baseCard(task);
    const edits = state.reviews[task.id] || {};
    return rows.map((row, index) => !ruleCardFields.includes(index) && edits[index]
      ? { ...row, ...edits[index], sample: edits[index].value ? undefined : row.sample }
      : row);
  }
  function updateCard(taskId, index, change) {
    if (ruleCardFields.includes(index)) return;
    state.reviews[taskId] ??= {};
    state.reviews[taskId][index] = { ...(state.reviews[taskId][index] || {}), ...change };
    emit("card", { taskId, index });
  }

  /* ---------- 질문 ---------- */
  function questions() {
    const seeded = (demo.학생_질문_예시 || []).map((item, index) => ({
      id: "s" + index, taskId: item.과제, field: item.항목, text: item.질문, sample: true, at: "",
    }));
    const answered = new Map(state.questions.filter(item => item.seedId).map(item => [item.seedId, item]));
    return [
      ...state.questions.filter(item => !item.seedId),
      ...seeded.map(item => answered.has(item.id) ? { ...item, ...answered.get(item.id), id: item.id } : item),
    ];
  }
  function askQuestion(taskId, field, text) {
    state.questions.unshift({ id: "q" + Date.now(), taskId, field, text, at: new Date().toISOString(), mine: true });
    emit("questions");
  }
  function answerQuestion(id, answer, isPublic) {
    const existing = state.questions.find(item => item.id === id || item.seedId === id);
    const change = { answer, public: isPublic, answeredAt: new Date().toISOString() };
    if (existing) Object.assign(existing, change);
    else state.questions.push({ seedId: id, ...change });
    emit("questions");
  }

  /* ---------- 공통 UI ---------- */
  function link(label, url, attrs = "") {
    return url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer"${attrs}>${esc(label)}</a>` : esc(label);
  }
  function statusText(status) {
    return `<span class="status status-${status}">${judgments[status]}</span>`;
  }
  const sampleLabel = '<span class="sample-label">예시</span>';
  function openDialog(id, html, onClose) {
    const dialog = byId(id);
    dialog.innerHTML = html;
    if (!dialog.open) dialog.showModal();
    dialog.onclose = () => { dialog.innerHTML = ""; onClose?.(); };
    return dialog;
  }
  function closeDialog(id) {
    const dialog = byId(id);
    if (dialog.open) dialog.close();
  }
  for (const id of ["panel", "modal"]) {
    byId(id).addEventListener("click", event => {
      if (event.target === event.currentTarget || event.target.closest("[data-close]")) closeDialog(id);
    });
  }
  let toastTimer;
  function toast(message) {
    const node = byId("toast");
    node.textContent = message;
    node.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove("show"), 2200);
  }
  function timeLabel(iso) {
    if (!iso) return "";
    const date = new Date(iso);
    return `${date.getMonth() + 1}.${date.getDate()}. ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  }

  function log(entry) {
    state.logs.unshift({ ...entry, at: new Date().toISOString() });
    state.logs = state.logs.slice(0, 200);
    emit("logs");
  }

  function toggleCompare(lab) {
    const index = state.compare.indexOf(lab);
    if (index >= 0) state.compare.splice(index, 1);
    else {
      state.compare.push(lab);
      if (state.compare.length > 3) state.compare.shift();
    }
    emit("compare");
    return index < 0;
  }
  function toggleSaved(name) {
    const index = state.saved.indexOf(name);
    if (index >= 0) state.saved.splice(index, 1); else state.saved.push(name);
    emit("saved");
    return index < 0;
  }

  const api = window.LF = {
    tasks, labs, demo, directory, evaluation, googleClientId, state, byId, esc, courseKey, nameKey, normalizeCourse, normalizeCourses,
    researchLabs, tasksByLab, taskById, directoryByLab, labForRecord, contactFor, profiles, profileLink, research,
    topics, topicLabels, findTopics, links, roundName, minimumHours, judgments, fieldNames, sql,
    persist, on, emit, profile, profileConditions, interestTopics, interestScore, emptyConditions, evaluateTask,
    demoName, demoDepartment, departmentOptions, inferDepartment, setIdentity, setDefaultDepartment, clearIdentity,
    initializeDatabase, runLookup, parse, card, updateCard, ruleCardFields, ruleGrades, taskRule, setTaskRule, questions, askQuestion, answerQuestion,
    link, statusText, sampleLabel, openDialog, closeDialog, toast, timeLabel, log, toggleCompare, toggleSaved,
    get ready() { return Boolean(database); }, sqliteVersion: "",
  };
})();
