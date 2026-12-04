(() => {
  "use strict";

  const LF = window.LF;
  const { esc, byId } = LF;
  let currentTask = null;
  let filter = "open";

  function labTasks() {
    return LF.tasksByLab.get(LF.state.selectedLab) || LF.tasks.slice(0, 1);
  }
  function task() {
    const items = labTasks();
    if (!currentTask || !items.includes(currentTask)) {
      const asked = id => LF.questions().filter(item => item.taskId === id && !item.answer).length;
      currentTask = [...items].sort((a, b) => asked(b.id) - asked(a.id))[0];
    }
    return currentTask;
  }
  function labSelect(id) {
    return `<label class="lab-select"><span class="visually-hidden">연구실</span><select id="${id}">${[...LF.tasksByLab.keys()].map(lab =>
      `<option value="${esc(lab)}"${lab === LF.state.selectedLab ? " selected" : ""}>${esc(LF.tasksByLab.get(lab)[0].professor)} · ${esc(lab)}</option>`).join("")}</select></label>`;
  }
  function labQuestions() {
    const ids = new Set(labTasks().map(item => item.id));
    return LF.questions().filter(item => ids.has(item.taskId));
  }

  function renderCard() {
    const view = byId("lab-card-view");
    const current = task();
    const rows = LF.card(current);
    const approved = rows.filter(row => row.state === "승인").length;
    const asked = new Map();
    for (const item of LF.questions().filter(question => question.taskId === current.id && !question.answer)) {
      asked.set(item.field, (asked.get(item.field) || 0) + 1);
    }
    view.innerHTML = `
      <div class="view-bar"><h1>과제 카드</h1>${labSelect("lab-card-select")}</div>
      ${labTasks().length > 1 ? `<div class="segmented" role="group" aria-label="과제">${labTasks().map(item =>
        `<button type="button" data-lab-task="${item.id}" aria-pressed="${item === current}">${esc(item.title)}</button>`).join("")}</div>` : `<p class="task-name">${esc(current.title)}</p>`}
      <div class="card-progress">
        <span><strong>${approved}</strong>/14 공개</span>
        <span class="progress" aria-hidden="true"><span style="width:${approved / 14 * 100}%"></span></span>
        ${current.editedRules ? '<span class="muted small">시연 요건 적용 중</span>' : ""}
        <button type="button" class="text-button" data-edit-rules>요건 편집</button>
        <button type="button" class="text-button" data-open-task="${current.id}">학생 화면으로 보기</button>
      </div>
      <div class="table-wrap">
        <table class="review-table">
          <thead><tr><th scope="col">항목</th><th scope="col">값</th><th scope="col">근거</th><th scope="col">상태</th><th scope="col"></th></tr></thead>
          <tbody>${rows.map((row, index) => {
            const count = asked.get(LF.fieldNames[index]);
            const filled = row.state !== "비어 있음" && row.value && !/^[-—]$/.test(row.value.trim());
            const editable = !LF.ruleCardFields.includes(index);
            return `<tr${row.ai ? ' class="ai-review"' : ""}>
              <th scope="row">${esc(LF.fieldNames[index])}${count ? ` <span class="ask-count">질문 ${count}</span>` : ""}</th>
              <td>${filled ? esc(row.value) : '<span class="muted">-</span>'}${row.sample && !row.value?.includes(row.sample) ? `<div class="muted small">${esc(row.sample)} ${LF.sampleLabel}</div>` : ""}${row.ai && row.quote ? `<div class="muted small">“${esc(row.quote)}”</div>` : ""}</td>
              <td>${filled && row.url ? LF.link(row.source, row.url) : esc(filled && row.source || "-")}${row.at ? `<div class="muted small">${esc(LF.timeLabel(row.at))}</div>` : ""}</td>
              <td class="state-${row.state === "승인" ? "ok" : row.state === "검토 필요" ? "check" : "empty"}">${filled ? esc(row.state === "승인" ? "공개" : row.state) : "-"}</td>
              <td>${editable ? `<div class="row-actions"><button type="button" class="text-button" data-edit-row="${index}" aria-label="${esc(LF.fieldNames[index])} 수정">수정</button>${row.state === "검토 필요" && filled ? `<button type="button" data-approve-row="${index}">승인</button>` : ""}</div>` : ""}</td>
            </tr>`;
          }).join("")}</tbody>
        </table>
      </div>`;
  }

  function editRules() {
    const current = task();
    const rule = LF.taskRule(current.id);
    const types = [
      ["all", "필수 과목 모두 이수"],
      ["choice", "선택 과목 중 지정 수 이수"],
      ["none", "선이수 요건 없음"],
      ["unknown", "요건 미기재"],
    ];
    if (rule.originalType === "recommendation") types.push(["recommendation", "원문 권장 사항 유지"]);
    LF.openDialog("modal", `
      <form id="edit-rules-form">
        <div class="modal-head">
          <div><p class="muted">${esc(current.title)}</p><h2 id="modal-title">요건 편집</h2></div>
          <button type="button" class="close" data-close aria-label="닫기">×</button>
        </div>
        <div class="modal-body form-grid">
          <p class="muted small">이 브라우저에서 연구실 역할로 저장한 요건을 과제 조회와 카드에 반영합니다.</p>
          <label class="field">선이수 요건
            <select name="type">${types.map(([value, label]) =>
              `<option value="${value}"${rule.type === value ? " selected" : ""}>${label}</option>`).join("")}</select>
          </label>
          <label class="field" data-prerequisite>필수 과목
            <textarea name="required" rows="2" maxlength="2400" placeholder="쉼표 또는 줄바꿈으로 구분">${esc(rule.required.join(", "))}</textarea>
          </label>
          <label class="field" data-choice>선택 과목
            <textarea name="options" rows="2" maxlength="2400" placeholder="쉼표 또는 줄바꿈으로 구분">${esc(rule.options.join(", "))}</textarea>
          </label>
          <label class="field" data-choice>최소 선택 과목 수
            <input type="number" name="count" min="1" max="30" step="1" value="${rule.count || 1}">
          </label>
          <label class="field" data-prerequisite>관련 이수 과목 중 하나의 최소 성적
            <select name="grade"><option value="">성적 기준 없음</option>${LF.ruleGrades.map(grade =>
              `<option${rule.grade === grade ? " selected" : ""}>${grade}</option>`).join("")}</select>
          </label>
          <label class="field">주당 최소 시간 · 공통 ${LF.minimumHours}시간 이상
            <input type="number" name="hours" min="${LF.minimumHours}" max="168" step="0.1" value="${rule.hours}" required>
          </label>
          <p role="alert" class="status-fail small" hidden></p>
          <div class="row-actions end">
            ${rule.edited ? '<button type="button" data-reset-rules>공고 기준 복원</button>' : ""}
            <button type="button" data-close>취소</button>
            <button type="submit" class="primary-button">저장</button>
          </div>
        </div>
      </form>`);
    const form = byId("edit-rules-form");
    const error = form.querySelector("[role=alert]");
    const sync = () => {
      const type = form.elements.type.value;
      const showFields = (selector, visible) => {
        form.querySelectorAll(selector).forEach(label => {
          label.hidden = !visible;
          label.querySelector("input, select, textarea").disabled = !visible;
        });
      };
      showFields("[data-prerequisite]", type === "all" || type === "choice");
      showFields("[data-choice]", type === "choice");
      error.hidden = true;
    };
    const save = value => {
      try {
        LF.setTaskRule(current.id, value);
      } catch (issue) {
        error.textContent = issue.message;
        error.hidden = false;
        return;
      }
      LF.closeDialog("modal");
      LF.toast(value ? "시연 요건을 저장했습니다" : "공고 기준으로 복원했습니다");
      byId("lab-card-view").querySelector("[data-edit-rules]")?.focus();
    };
    const split = value => value.split(/[,，\n]/).map(part => part.trim()).filter(Boolean);
    form.elements.type.addEventListener("change", sync);
    form.querySelector("[data-reset-rules]")?.addEventListener("click", () => save(null));
    form.addEventListener("submit", event => {
      event.preventDefault();
      const { elements } = form;
      save({
        type: elements.type.value,
        required: split(elements.required.value),
        options: split(elements.options.value),
        count: elements.count.valueAsNumber,
        grade: elements.grade.value,
        hours: elements.hours.valueAsNumber,
      });
    });
    sync();
    form.elements.type.focus();
  }

  function renderQuestions() {
    const view = byId("lab-questions-view");
    const all = labQuestions();
    const open = all.filter(item => !item.answer);
    const shown = filter === "open" ? open : all;
    view.innerHTML = `
      <div class="view-bar"><h1>학생 질문</h1>${labSelect("lab-question-select")}</div>
      <div class="segmented" role="group" aria-label="질문 필터">
        <button type="button" data-filter="open" aria-pressed="${filter === "open"}">답변 대기 ${open.length}</button>
        <button type="button" data-filter="all" aria-pressed="${filter === "all"}">전체 ${all.length}</button>
      </div>
      ${shown.length ? `<ul class="question-list">${shown.map(item => {
        const current = LF.taskById.get(item.taskId);
        return `<li data-question="${esc(item.id)}">
          <p class="muted small">${esc(current.title)} · ${esc(item.field)}${item.at ? " · " + esc(LF.timeLabel(item.at)) : ""}${item.sample ? " " + LF.sampleLabel : ""}</p>
          <p class="q">${esc(item.text)}</p>
          ${item.answer ? `<p class="a">${esc(item.answer)}</p><p class="muted small">${item.public ? "공개 답변" : "질문한 학생에게만"} · <button type="button" class="text-button" data-reanswer>고치기</button></p>` : ""}
          <form class="answer-form"${item.answer ? " hidden" : ""}>
            <label class="visually-hidden" for="answer-${esc(item.id)}">답변</label>
            <textarea id="answer-${esc(item.id)}" rows="2" maxlength="500" placeholder="답변">${esc(item.answer || "")}</textarea>
            <div class="row-actions"><label class="check small"><input type="checkbox" name="public"${item.public === false ? "" : " checked"}> 같은 과제를 보는 학생에게 공개</label><button type="submit" class="primary-button">답변</button></div>
          </form>
        </li>`;
      }).join("")}</ul>` : `<p class="empty">${filter === "open" ? "답변할 질문이 없습니다." : "질문이 없습니다."}</p>`}`;
  }

  function editRow(index) {
    const current = task();
    const row = LF.card(current)[index];
    LF.openDialog("modal", `
      <form class="ask-form" id="edit-row-form">
        <div class="modal-head"><div><p class="muted">${esc(current.title)}</p><h2 id="modal-title">${esc(LF.fieldNames[index])}</h2></div>
          <button type="button" class="close" data-close aria-label="닫기">×</button></div>
        <div class="modal-body">
          <label class="field"><span class="visually-hidden">값</span><textarea name="value" rows="4" maxlength="400">${esc(row.state === "비어 있음" ? "" : row.value)}</textarea></label>
          <p class="muted small">저장하면 연구실 확인 값으로 학생에게 공개됩니다.</p>
          <div class="row-actions end"><button type="button" data-close>취소</button><button type="submit" class="primary-button">저장</button></div>
        </div>
      </form>`);
    byId("edit-row-form").addEventListener("submit", event => {
      event.preventDefault();
      const value = String(new FormData(event.target).get("value") || "").trim();
      LF.updateCard(current.id, index, value
        ? { value, source: "연구실 확인", url: "", state: "승인", ai: false, at: new Date().toISOString() }
        : { value: "", source: "", url: "", state: "비어 있음", ai: false });
      LF.closeDialog("modal");
      LF.toast("저장했습니다");
    });
  }

  function onLabChange(event) {
    if (!/^lab-(card|question)-select$/.test(event.target.id)) return;
    LF.state.selectedLab = event.target.value;
    currentTask = null;
    LF.emit("lab");
  }
  byId("lab-card-view").addEventListener("change", onLabChange);
  byId("lab-questions-view").addEventListener("change", onLabChange);

  byId("lab-card-view").addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.labTask) {
      currentTask = LF.taskById.get(Number(button.dataset.labTask));
      renderCard();
    } else if (button.hasAttribute("data-edit-rules")) {
      editRules();
    } else if (button.dataset.editRow != null) {
      editRow(Number(button.dataset.editRow));
    } else if (button.dataset.approveRow != null) {
      const index = Number(button.dataset.approveRow);
      LF.updateCard(task().id, index, { state: "승인", source: "연구실 확인", ai: false, at: new Date().toISOString() });
      LF.toast(LF.fieldNames[index] + " 공개");
    }
  });

  byId("lab-questions-view").addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.filter) {
      filter = button.dataset.filter;
      renderQuestions();
    } else if (button.hasAttribute("data-reanswer")) {
      const item = button.closest("li");
      item.querySelector(".answer-form").hidden = false;
      item.querySelector("textarea").focus();
    }
  });
  byId("lab-questions-view").addEventListener("submit", event => {
    event.preventDefault();
    const item = event.target.closest("[data-question]");
    const answer = event.target.querySelector("textarea").value.trim();
    if (!answer) return;
    LF.answerQuestion(item.dataset.question, answer, event.target.querySelector("[name=public]").checked);
    LF.toast("답변했습니다");
  });

  function openCount() {
    return labQuestions().filter(item => !item.answer).length;
  }

  const render = () => { renderCard(); renderQuestions(); LF.emit("counts"); };
  LF.on("lab", render);
  LF.on("card", renderCard);
  LF.on("questions", () => { renderQuestions(); renderCard(); });

  LF.lab = { render, openCount };
})();
