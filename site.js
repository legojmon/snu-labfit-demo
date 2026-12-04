(() => {
  "use strict";

  const LF = window.LF;
  const { esc, byId } = LF;
  const roleHome = { student: "directory", lab: "lab-card", admin: "admin-dashboard" };
  const previousViews = new Map([["query", "chat"], ["dashboard", "admin-dashboard"], ["review", "lab-card"]]);
  const tabs = [...document.querySelectorAll(".tabs [data-view]")];
  const viewRole = new Map(tabs.map(tab => [tab.dataset.view, tab.dataset.for]));

  function renderAccount() {
    const node = byId("account");
    const role = LF.state.role;
    if (role === "student") {
      const me = LF.profile();
      const name = me?.name.replace(/\s*\(가상\)/, "") || "";
      const departmentSuffix = me?.department ? `(${me.department})` : "";
      const shortName = departmentSuffix && name.endsWith(departmentSuffix)
        ? name.slice(0, -departmentSuffix.length).trim() || name : name;
      const accountDetails = [me?.department, me?.year ? me.year + "학년" : "", me?.provider === "google" ? "SNU Google" : ""]
        .filter(Boolean).join(" · ");
      node.innerHTML = me
        ? `<a href="#me" class="account-name">${esc(shortName)}</a><span class="muted">${esc(accountDetails)}</span>`
        : '<button type="button" class="login-button" data-action="login">로그인</button>';
    } else if (role === "lab") {
      const task = LF.tasksByLab.get(LF.state.selectedLab)?.[0];
      node.innerHTML = `<span class="account-name">${esc(task?.professor || "")} 교수 연구실</span><span class="muted">담당조교 ${LF.sampleLabel}</span>`;
    } else {
      node.innerHTML = `<span class="account-name">공과대학 학생지원</span><span class="muted">관리자 ${LF.sampleLabel}</span>`;
    }
  }

  function renderCounts() {
    const compare = byId("compare-count");
    compare.textContent = LF.state.compare.length ? String(LF.state.compare.length) : "";
    const open = LF.lab?.openCount() || 0;
    byId("question-count").textContent = open ? String(open) : "";
  }

  function setRole(role, { navigate = true } = {}) {
    LF.state.role = role;
    document.body.dataset.role = role;
    for (const button of document.querySelectorAll(".role-switch [data-role]")) {
      button.setAttribute("aria-pressed", String(button.dataset.role === role));
    }
    for (const tab of tabs) tab.hidden = tab.dataset.for !== role;
    renderAccount();
    LF.persist();
    if (navigate) location.hash = "#" + roleHome[role];
  }

  function selectView() {
    if (location.hash === "#main") return;
    let view = location.hash.slice(1);
    view = previousViews.get(view) || view;
    if (!viewRole.has(view)) view = roleHome[LF.state.role] || "directory";
    const role = viewRole.get(view);
    if (role !== LF.state.role) setRole(role, { navigate: false });
    for (const tab of tabs) {
      const active = tab.dataset.view === view;
      const section = byId(tab.dataset.view + "-view");
      section.hidden = !active;
      section.classList.toggle("view-visible", active);
      if (active) tab.setAttribute("aria-current", "page"); else tab.removeAttribute("aria-current");
    }
    document.body.dataset.view = view;
    if (view === "chat") setTimeout(() => byId("chat-input").focus(), 0);
  }

  document.querySelector(".role-switch").addEventListener("click", event => {
    const button = event.target.closest("[data-role]");
    if (button && button.dataset.role !== LF.state.role) setRole(button.dataset.role);
  });

  document.addEventListener("click", event => {
    const target = event.target.closest("button, a");
    if (!target) return;
    const data = target.dataset;
    if (data.action === "login") return window.LabFitAuth.open();
    if (data.action === "department") return window.LabFitAuth.openDepartment();
    if (data.action === "login-confirm") return LF.student.signIn();
    if (data.action === "logout") return window.LabFitAuth.signOut();
    if (data.openTask) return LF.student.openTask(data.openTask);
    if (data.ask) return LF.student.openAsk(data.ask, data.field);
    if (data.openLab) return LF.student.openLab(data.openLab);
    if (data.openRecord) {
      const record = LF.directory.find(item => item.name === data.openRecord);
      if (record) LF.student.openLab(record);
      return;
    }
    if (data.chat) {
      LF.closeDialog("panel");
      return LF.chat.ask(data.chat);
    }
    if (data.save) {
      const added = LF.toggleSaved(data.save);
      target.setAttribute("aria-pressed", String(added));
      target.textContent = added ? "저장됨" : "저장";
      return;
    }
    if (data.compareLab && !target.closest("#chat-view")) {
      const added = LF.toggleCompare(data.compareLab);
      target.setAttribute("aria-pressed", String(added));
      target.textContent = added ? "비교함에서 빼기" : "비교에 담기";
      LF.toast(added ? "비교에 담았습니다" : "비교함에서 뺐습니다");
    }
  });

  LF.on("*", name => {
    if (["profile", "lab", "compare", "questions", "counts"].includes(name)) {
      renderAccount();
      renderCounts();
    }
  });

  window.addEventListener("hashchange", selectView);

  LF.chat.init();
  LF.lab.render();
  LF.admin.render();
  LF.student.renderCompare();
  LF.student.renderMe();
  window.LabDirectory?.init(LF.directory);
  setRole(LF.state.role || "student", { navigate: false });
  selectView();
  renderCounts();
  LF.initializeDatabase().catch(error => {
    console.error(error);
    LF.toast("조회 기능을 불러오지 못했습니다. 새로고침해 주세요.");
  });
})();
