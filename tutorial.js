(() => {
  "use strict";

  const trigger = document.getElementById("tutorial-start");
  if (!trigger) return;

  const guides = {
    student: [
      { view: "directory", target: ".directory-tools", title: "연구실 찾기", text: "소속과 학과를 고르거나 연구실·교수 이름을 검색하세요. 동계 과제가 있는 연구실만 모아 볼 수도 있습니다." },
      { view: "directory", target: "#directory-grid .lab-open", fallback: ".directory-heading", title: "연구실 상세와 자료", text: "카드를 열면 소개, 논문, 공개 연락처를 볼 수 있습니다. AI용 MD와 자료 ZIP을 내려받거나 비교에 담으세요." },
      { view: "compare", target: ".compare-toolbar", title: "연구실 비교", text: "담아 둔 연구실을 최대 세 곳까지 나란히 봅니다. 빼기를 눌러 비교할 곳을 바꿀 수 있습니다." },
      { view: "chat", target: "#chat-form", title: "문장으로 과제 찾기", text: "들은 과목, 주당 가능한 시간, 연구 주제를 적으세요. ‘그럼 주 8시간은?’처럼 바뀐 조건만 말해도 앞선 조회를 이어갑니다." },
      { view: "chat", target: "#chat-filter", title: "필터로 과제 찾기", text: "연구실, 과목, 시간, 요일, 주제를 직접 설정해 조회할 수도 있습니다." },
      { view: "chat", target: "#chat-log .task-row, #chat-log .chip", fallback: ".chat-bar", title: "결과와 9칸 판정", text: "하늘색 칸은 충족, 빨간색은 부족, 옅은 칸은 확인이 필요한 요건을 표시합니다. 조건 칩의 ×를 눌러 해당 조건을 뺄 수 있습니다." },
      { view: "me", target: ".me-summary, .signin-box", fallback: "#me-view .view-bar", title: "내 정보", text: "소속을 설정하고 저장한 연구실을 확인하세요. 데모 계정에서는 가상 학생의 이수 과목과 성적으로 조건을 비교할 수 있습니다." },
    ],
    lab: [
      { view: "lab-card", target: "#lab-card-select", fallback: "#lab-card-view .view-bar", title: "검토할 과제 고르기", text: "연구실을 고른 뒤 해당 연구실이 올린 과제를 선택하세요." },
      { view: "lab-card", target: "[data-edit-rules]", fallback: "#lab-card-view .card-progress", title: "지원 요건 편집", text: "선이수 과목, 최소 성적, 주당 시간을 편집하면 이 브라우저의 학생 조회와 판정에 바로 반영됩니다." },
      { view: "lab-card", target: "#lab-card-view [data-edit-row]", fallback: "#lab-card-view .review-table", title: "공개 항목 검토", text: "카드의 항목을 수정하고 공개할 내용과 근거를 검토합니다. 비어 있는 항목은 학생 화면에서 ‘-’로 보입니다." },
      { view: "lab-card", target: "#lab-card-view [data-open-task]", title: "학생 화면 미리 보기", text: "학생에게 보여 줄 과제 카드의 공개 항목과 판정 정보를 확인하세요." },
      { view: "lab-questions", target: "#lab-questions-view .segmented", fallback: "#lab-questions-view .view-bar", title: "학생 질문 확인", text: "답변 대기만 보거나 전체 질문을 볼 수 있습니다. 이 화면에서 입력한 내용은 시연용 브라우저에 저장됩니다." },
    ],
    admin: [
      { view: "admin-dashboard", target: "#admin-dashboard-view .coverage-bar", fallback: "#admin-dashboard-view .view-bar", title: "현황판의 연구실 목록", text: "학부·학과별 공개율을 보고, 막대를 눌러 해당 학과의 연구실과 공개 문의 창구를 확인하세요." },
      { view: "admin-dashboard", target: "#admin-dashboard-view .dashboard-side section", fallback: "#admin-dashboard-view .kpis", title: "조회와 공고 현황", text: "선이수 표기, 조회에서 부족했던 요건, 학생 질문을 확인하세요." },
      { view: "admin-log", target: "#admin-log-view [data-sql]", fallback: "#admin-log-view .view-bar", title: "조회 기록과 SQL", text: "이 브라우저의 조회 조건과 결과를 확인하세요. 실행한 SQL이 있는 기록은 보기를 눌러 열 수 있습니다." },
      { view: "admin-log", target: "#admin-log-view .eval .section-title", fallback: "#admin-log-view .view-bar", title: "조건 추출 검증", text: "시험 문항에서 조건과 검색 결과가 얼마나 일치했는지 확인합니다." },
      { view: "admin-data", target: "#admin-data-view .view-bar", fallback: "#admin-data-view h1", title: "연결 데이터 확인", text: "공개 자료와 시연용 데이터를 보고, 실제 운영에 필요한 데이터 연결 항목을 확인하세요." },
    ],
  };

  const overlay = document.createElement("div");
  overlay.className = "tutorial-overlay";
  overlay.hidden = true;
  overlay.innerHTML = `
    <div class="tutorial-curtain tutorial-top" aria-hidden="true"></div>
    <div class="tutorial-curtain tutorial-left" aria-hidden="true"></div>
    <div class="tutorial-curtain tutorial-right" aria-hidden="true"></div>
    <div class="tutorial-curtain tutorial-bottom" aria-hidden="true"></div>
    <div class="tutorial-outline" aria-hidden="true"></div>
    <section class="tutorial-tooltip" role="dialog" aria-modal="false" aria-labelledby="tutorial-title" aria-describedby="tutorial-text">
      <div class="tutorial-topline"><span class="tutorial-progress" aria-live="polite"></span><button type="button" data-tutorial="close">닫기</button></div>
      <h2 id="tutorial-title" tabindex="-1"></h2>
      <p id="tutorial-text"></p>
      <div class="tutorial-buttons"><button type="button" data-tutorial="previous">이전</button><button type="button" data-tutorial="next">다음</button></div>
    </section>`;
  document.body.append(overlay);

  const tooltip = overlay.querySelector(".tutorial-tooltip");
  const heading = overlay.querySelector("#tutorial-title");
  const next = overlay.querySelector('[data-tutorial="next"]');
  const previous = overlay.querySelector('[data-tutorial="previous"]');
  const currentRole = () => document.body.dataset.role || "student";
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let active = null;
  let highlighted = null;
  let positionFrame = 0;
  let revision = 0;
  const resize = new ResizeObserver(schedulePosition);

  function place() {
    positionFrame = 0;
    if (!active) return;
    const w = Math.min(window.innerWidth, window.visualViewport?.width || window.innerWidth);
    const h = Math.min(window.innerHeight, window.visualViewport?.height || window.innerHeight);
    const target = highlighted?.getBoundingClientRect();
    const bounds = target?.width && target?.height && target.bottom > 0 && target.top < h && target.right > 0 && target.left < w;
    const left = bounds ? Math.max(0, target.left - 6) : 0;
    const top = bounds ? Math.max(0, target.top - 6) : 0;
    const right = bounds ? Math.min(w, target.right + 6) : 0;
    const bottom = bounds ? Math.min(h, target.bottom + 6) : 0;
    const bounded = bounds && right > left && bottom > top;
    overlay.dataset.spotlight = String(Boolean(bounded));
    for (const [key, value] of Object.entries({ left, top, right, bottom })) overlay.style.setProperty(`--spot-${key}`, `${value}px`);
    tooltip.style.maxWidth = `${Math.max(0, w - 24)}px`;
    tooltip.style.maxHeight = `${Math.max(0, h - 24)}px`;

    const pad = 12;
    const width = tooltip.offsetWidth;
    const height = tooltip.offsetHeight;
    let x = bounded ? left : (w - width) / 2;
    let y = (h - height) / 2;
    if (bounded) {
      if (h - bottom >= height + 2 * pad) y = bottom + pad;
      else if (top >= height + 2 * pad) y = top - height - pad;
      else if (w - right >= width + 2 * pad) { x = right + pad; y = top; }
      else if (left >= width + 2 * pad) { x = left - width - pad; y = top; }
      else y = h - height - pad;
    }
    tooltip.style.left = `${Math.max(pad, Math.min(x, w - width - pad))}px`;
    tooltip.style.top = `${Math.max(pad, Math.min(y, h - height - pad))}px`;
  }

  function schedulePosition() {
    if (active && !positionFrame) positionFrame = requestAnimationFrame(place);
  }

  function matchTarget(selector) {
    if (!selector) return null;
    return [...document.querySelectorAll(selector)].find(node => node.getClientRects().length) || null;
  }

  function go(index) {
    if (!active) return;
    const steps = guides[active.role];
    const step = steps[index];
    if (!step) return close();
    active.index = index;
    const sequence = ++revision;
    heading.textContent = step.title;
    overlay.querySelector("#tutorial-text").textContent = step.text;
    overlay.querySelector(".tutorial-progress").textContent = `${index + 1} / ${steps.length}`;
    previous.disabled = index === 0;
    next.textContent = index === steps.length - 1 ? "완료" : "다음";
    if (highlighted) resize.unobserve(highlighted);
    highlighted = null;
    if (location.hash !== `#${step.view}`) location.hash = `#${step.view}`;

    function settle(attempt = 0) {
      if (!active || sequence !== revision) return;
      const section = document.getElementById(`${step.view}-view`);
      if (section?.hidden && attempt < 20) return requestAnimationFrame(() => settle(attempt + 1));
      highlighted = matchTarget(step.target) || matchTarget(step.fallback);
      if (highlighted) {
        highlighted.scrollIntoView({ block: "center", inline: "nearest", behavior: reducedMotion.matches ? "instant" : "smooth" });
        resize.observe(highlighted);
      }
      heading.focus({ preventScroll: true });
      schedulePosition();
    }
    requestAnimationFrame(() => settle());
    schedulePosition();
  }

  function open() {
    const role = currentRole();
    if (!guides[role]) return;
    active = { role, index: 0 };
    overlay.hidden = false;
    resize.observe(tooltip);
    go(0);
  }

  function close(restoreFocus = true) {
    if (!active) return;
    active = null;
    highlighted = null;
    resize.disconnect();
    overlay.hidden = true;
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }

  trigger.addEventListener("click", open);
  overlay.addEventListener("click", event => {
    if (!active) return;
    const action = event.target.closest("[data-tutorial]")?.dataset.tutorial;
    if (action === "close") close();
    if (action === "previous") go(active.index - 1);
    if (action === "next") go(active.index + 1);
  });
  document.addEventListener("keydown", event => {
    if (!active) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "Tab") {
      const selector = "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex='0']";
      const focusable = [...tooltip.querySelectorAll(selector), ...(highlighted?.matches(selector) ? [highlighted] : []),
        ...(highlighted ? highlighted.querySelectorAll(selector) : [])].filter(node => node.getClientRects().length);
      const index = focusable.indexOf(document.activeElement);
      const step = event.shiftKey ? -1 : 1;
      const destination = index < 0 ? (event.shiftKey ? focusable.at(-1) : focusable[0]) : focusable[(index + step + focusable.length) % focusable.length];
      if (destination) { event.preventDefault(); destination.focus(); }
    }
  }, true);
  document.addEventListener("scroll", schedulePosition, { capture: true, passive: true });
  window.addEventListener("resize", schedulePosition);
  window.visualViewport?.addEventListener("resize", schedulePosition);
  window.addEventListener("hashchange", () => {
    if (active && location.hash !== `#${guides[active.role][active.index].view}`) close(false);
  });
  const changes = new MutationObserver(() => {
    if (active && (active.role !== currentRole() || document.querySelector("dialog[open]"))) close(false);
  });
  changes.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open", "data-role"] });
})();
