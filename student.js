(() => {
  "use strict";

  const LF = window.LF;
  const { esc, byId } = LF;
  const comparedTask = new Map();
  const researchRequests = new Map();
  const recordId = record => record.packet?.id || `catalog:${JSON.stringify([record.college, record.department, record.name, record.professor])}`;
  const recordsById = new Map(LF.directory.filter(record => record.kind === "lab").map(record => [recordId(record), record]));
  const missing = "-";

  function proposalLab(record) {
    const name = LF.labForRecord(record);
    const exact = LF.directoryByLab.get(name);
    return exact && recordId(exact) === recordId(record) ? name : "";
  }

  function comparisonEntry(key) {
    if (LF.tasksByLab.has(key)) {
      const task = LF.tasksByLab.get(key)[0];
      const record = LF.directoryByLab.get(key) || { name: key, kind: "lab", department: "전기정보공학부", professor: task.professor };
      return { key, record, lab: key };
    }
    const record = recordsById.get(key);
    return record ? { key, record, lab: proposalLab(record) } : null;
  }

  function comparisonButton(key) {
    const selected = LF.state.compare.includes(key);
    return `<button type="button" data-compare-lab="${esc(key)}" aria-pressed="${selected}">${selected ? "비교에서 빼기" : "비교에 담기"}</button>`;
  }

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

  function archiveData(path) {
    if (!researchRequests.has(path)) {
      const request = fetch(path, { mode: "same-origin", redirect: "error" }).then(response => {
        if (!response.ok) throw new Error("Research packet could not be loaded");
        return response.json();
      }).then(data => {
        if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid research packet");
        return data;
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

  function values(items) { return Array.isArray(items) ? items : []; }
  function presentText(value) {
    const text = typeof value === "string" ? value.trim() : "";
    return text && !/^[-–—]+$/.test(text) ? text : missing;
  }

  function officialSite(record, profile) {
    const labels = { profile: "교수 프로필", faculty: "교수 프로필", directory: "학과 목록", "department-lab": "학과 연구실" };
    const site = paperUrl(record.website);
    if (site) return { url: site, label: labels[record.websiteType] || "공식 홈페이지" };
    if (profile && paperUrl(profile[1])) return { url: paperUrl(profile[1]), label: "공식 홈페이지" };
    return { url: paperUrl(record.source), label: "공식 출처" };
  }

  function mediaLinks(items, downloadable = false) {
    const links = values(items).map(item => {
      if (typeof item?.title !== "string" || !item.title.trim() || typeof item.url !== "string") return "";
      const local = downloadable && /^catalog\/packets\/(?:[\w-]+\/)*[\w.-]+\.[a-z\d]{1,8}$/i.test(item.url);
      const url = paperUrl(item.url);
      if (!local && !url) return "";
      const source = paperUrl(item.source);
      const link = local ? `<a href="./${esc(item.url)}" download>${esc(item.title)}</a>` : LF.link(item.title, url);
      return `<li>${link}${source && source !== url ? ` <span class="small">${LF.link("출처", source)}</span>` : ""}</li>`;
    }).filter(Boolean);
    return links.length ? `<ul class="lab-media-links">${links.join("")}</ul>` : missing;
  }

  function faqList(items) {
    const rows = values(items).filter(item => typeof item?.question === "string" && item.question.trim());
    return rows.length ? `<dl class="lab-faq">${rows.map(item => {
      const source = paperUrl(item.source);
      const answer = presentText(item.answer);
      return `<div><dt>${esc(item.question)}</dt><dd>${esc(answer)}${source && answer !== missing ? ` <span class="small">${LF.link("출처", source)}</span>` : ""}</dd></div>`;
    }).join("")}</dl>` : missing;
  }

  function contactList(items) {
    const links = values(items).map(item => {
      const email = typeof item?.email === "string" ? item.email.trim() : "";
      if (!/^[\w.+-]+@[a-z\d.-]+\.[a-z]{2,}$/i.test(email)) return "";
      const address = encodeURIComponent(email).replace(/%40/g, "@");
      const label = presentText(item.label);
      const source = paperUrl(item.source);
      return `<li>${label === missing ? "" : `${esc(label)} `}<a href="mailto:${esc(address)}">${esc(email)}</a>${source ? ` <span class="small">${LF.link("출처", source)}</span>` : ""}</li>`;
    }).filter(Boolean);
    return links.length ? `<ul class="lab-contacts">${links.join("")}</ul>` : missing;
  }

  function inquiryFallback(record, lab, professor) {
    if (lab && LF.tasksByLab.has(lab)) return LF.link("동계 과제 담당조교 안내", LF.links.proposal);
    const contact = LF.contactFor(record.department, record.name, professor || record.professor);
    return contact?.contact === "연구실 창구 공개" ? esc(contact.contact) : missing;
  }

  function inquiryLinks(data, fallback) {
    const explicit = mediaLinks(data.inquiries);
    if (explicit !== missing) return explicit;
    const labContact = values(data.contacts).find(item =>
      /^(연구실 공식 문의|연구실 운영 담당 공개 업무 메일)$/.test(item?.label) && paperUrl(item.source));
    return labContact ? LF.link("연구실 연락처", paperUrl(labContact.source)) : fallback;
  }

  function paperThumbnail(paper) {
    const path = paper.thumbnail;
    if (typeof path !== "string" || !/^catalog\/packets\/lab-[0-9a-f]{16}\/paper-[0-9a-f]+\.png$/i.test(path)) return "";
    const url = `./${esc(path)}`;
    return `<a class="paper-thumb-link" href="${url}" target="_blank" rel="noopener" aria-label="${esc(paper.title)} 이미지 크게 보기"><img class="paper-thumb" src="${url}" alt="" loading="lazy" decoding="async"></a>`;
  }

  async function renderArchive(path, target, original) {
    if (!path || !target) return;
    const originalNotes = target.querySelector("[data-original-notes]");
    try {
      const data = await archiveData(path);
      if (!target.isConnected) return;
      const intro = presentText(data.intro);
      const source = paperUrl(data.introSource);
      target.querySelector("[data-research-intro]").innerHTML = `${esc(intro)}${source && intro !== missing ? ` <span class="small">${LF.link("소개 근거", source)}</span>` : ""}`;
      const inquiries = target.querySelector("[data-research-inquiries]");
      inquiries.innerHTML = inquiryLinks(data, inquiries.innerHTML);
      target.querySelector("[data-research-videos]").innerHTML = mediaLinks(data.videos);
      target.querySelector("[data-research-faq]").innerHTML = faqList(data.faq);
      target.querySelector("[data-research-contacts]").innerHTML = contactList(data.contacts);
      const files = mediaLinks(data.files, true);
      if (files !== missing) {
        const fileList = target.querySelector("[data-research-files]");
        fileList.innerHTML = files;
        fileList.closest("section").hidden = false;
      }
      const originalKeys = paperKeys(original);
      const seen = new Set(originalKeys);
      const items = [];
      for (const paper of values(data.papers)) {
        if (typeof paper?.title !== "string" || !paper.title.trim()) continue;
        const url = paperUrl(paper.url);
        if (!url) continue;
        const keys = paperKeys(paper);
        if (keys.some(key => seen.has(key))) {
          if (originalNotes && keys.some(key => originalKeys.includes(key)) && !originalNotes.hasChildNodes()) {
            originalNotes.innerHTML = paperThumbnail(paper) + paperNotes(paper);
          }
          continue;
        }
        keys.forEach(key => seen.add(key));
        const venue = typeof paper.venue === "string" ? paper.venue : "";
        const year = /^\d{4}$/.test(String(paper.year)) ? String(paper.year) : "";
        const relationship = paper.relationship === "faculty_affiliated" ? "교수 연구 실적" : "연구실 공개 논문";
        items.push(`<li class="archive-paper-item">${paperThumbnail(paper)}<details class="archive-paper"><summary>${esc(paper.title)}</summary>
          <p class="muted small">${esc([venue, year, relationship].filter(Boolean).join(" · "))}</p>
          <div class="resource-links">${LF.link("논문 원문", url)}</div>
          ${paperNotes(paper)}</details></li>`);
      }
      target.querySelector("[data-archive-research]").innerHTML = items.length ? `<ul class="archive-papers">${items.join("")}</ul>` : original ? "" : missing;
    } catch {
      if (target.isConnected) {
        target.querySelector("[data-research-intro]").textContent = missing;
        target.querySelector("[data-archive-research]").textContent = original ? "" : missing;
      }
    } finally {
      if (target.isConnected) target.removeAttribute("aria-busy");
    }
  }

  /* ---------- 연구실 상세 (오른쪽 패널) ---------- */
  function openLab(target) {
    const entry = typeof target === "string" ? comparisonEntry(target) : null;
    const record = entry?.record || (typeof target === "string" ? { name: target, kind: "lab", department: "전기정보공학부" } : target);
    const lab = entry?.lab || proposalLab(record);
    const tasks = lab ? LF.tasksByLab.get(lab) || [] : [];
    const professor = tasks[0]?.professor || record.professor;
    const paper = LF.research[professor];
    const profile = LF.profiles[professor];
    const archive = researchPath(record);
    const conditions = myConditions();
    const saved = LF.state.saved.includes(record.name);
    const site = officialSite(record, profile);
    const professorUrl = profile ? LF.profileLink(profile[0]) : "";
    const isLab = record.kind === "lab";
    const taskRows = tasks.map(task => {
      const status = conditions ? LF.statusText(LF.evaluateTask(task, conditions).status) : "";
      return `<li><button type="button" class="task-row" data-open-task="${task.id}">
        <span class="task-head"><span class="task-title">${esc(task.title)}</span>
        <span class="task-lab">${esc(task.requirementType === "미기재" ? missing : task.requirementType === "없음" ? "선이수 없음" : task.requirementText)} · ${esc(task.quota || missing)}</span></span>${status}</button></li>`;
    }).join("");
    const panel = LF.openDialog("panel", `
      <div class="panel-head">
        <button type="button" class="close" data-close aria-label="닫기">×</button>
      </div>
      <div class="panel-body"${archive ? ' data-research-profile aria-busy="true"' : ""}>
        <div class="lab-hero">
          ${photo(record, "lab-hero-photo")}
          <div>
            <p class="muted">${esc(record.department || record.college || "")}</p>
            <h2 id="panel-title">${esc(professor ? professor + " 교수" : record.name)}</h2>
            ${professor ? `<p>${esc(record.name)}</p>` : ""}
            <div class="resource-links">
              ${site.url ? LF.link(site.label, site.url) : ""}
              ${professorUrl && professorUrl !== site.url && site.label !== "교수 프로필" ? LF.link("교수 프로필", professorUrl) : ""}
              ${window.LabDirectory?.packetLink?.(record)?.outerHTML || ""}
              ${window.LabDirectory?.packetLink?.(record, "zip")?.outerHTML || ""}
            </div>
          </div>
        </div>
        <div class="panel-actions">
          <button type="button" data-save="${esc(record.name)}" aria-pressed="${saved}">${saved ? "저장됨" : "저장"}</button>
          ${isLab ? comparisonButton(lab || recordId(record)) : ""}
        </div>
        ${isLab ? `<section class="detail-section lab-inquiries"><h3>문의 창구</h3><div data-research-inquiries>${inquiryFallback(record, lab, professor)}</div></section>` : ""}
        ${isLab ? `<section class="detail-section lab-overview"><h3>AI 연구실 소개</h3><p data-research-intro>${archive ? "소개를 불러오는 중입니다." : missing}</p></section>` : ""}
        ${tasks.length ? `<section class="detail-section"><h3>2026 동계 과제 ${tasks.length}건</h3><ul class="plain-list">${taskRows}</ul></section>` : ""}
        ${isLab ? `<section class="detail-section"><h3>대표 논문</h3>
          ${paper ? `<div class="original-research">
            <p>${esc(paper.topic)}</p>
            <p class="small">${LF.link(paper.title, paper.url, ' lang="en"')}</p>
            <p class="muted small">${esc(paper.journal)}</p>
            <div data-original-notes></div>
            <div class="resource-links">${profile ? LF.link("소개 포스터", LF.profileLink(profile[0], "download") + (paper.posterSuffix || "")) : ""}${paper.preprint ? LF.link("논문 PDF", paper.preprint) : ""}</div>
          </div>` : ""}
          <div class="archive-research" data-archive-research>${paper ? "" : missing}</div>
        </section>` : ""}
        ${isLab ? `<section class="detail-section"><h3>연구실 영상</h3><div data-research-videos>${missing}</div></section>
        <section class="detail-section"><h3>자주 묻는 질문</h3><div data-research-faq>${missing}</div></section>
        <section class="detail-section" hidden><h3>추가 공개 자료</h3><div data-research-files></div></section>
        <section class="detail-section"><h3>공개 연락처</h3>
          <div data-research-contacts>${missing}</div>
        </section>` : ""}
      </div>`);
    renderArchive(archive, panel.querySelector("[data-research-profile]"), paper);
  }

  /* ---------- 과제 카드 (학생 화면) ---------- */
  function openTask(id) {
    const task = LF.taskById.get(Number(id));
    if (!task) return;
    const conditions = myConditions();
    const result = conditions ? LF.evaluateTask(task, conditions) : null;
    const rows = LF.card(task);
    const answers = LF.questions().filter(item => item.taskId === task.id && item.answer && item.public);
    const contact = task.contactWindow;
    const contactUrl = paperUrl(contact?.url);
    const contactLabel = [contact?.role, contact?.name].filter(value => typeof value === "string" && value.trim()).join(" · ");
    const page = Number(contact?.page);
    const proposalLabel = Number.isInteger(page) && page > 0 ? `공고 · 첨부 ${page}쪽` : "공식 공고";
    const field = (row, index) => {
      const confirmed = row.state === "승인" && row.value && !row.ai;
      return `<tr><th scope="row">${esc(LF.fieldNames[index])}</th>
        <td>${confirmed ? esc(row.value) + (row.source ? ` <span class="muted small">${row.url ? LF.link(row.source, row.url) : esc(row.source)}</span>` : "") : missing}</td></tr>`;
    };
    LF.openDialog("modal", `
      <div class="modal-head">
        <div><p class="muted">${esc(task.professor)} 교수 · ${esc(task.lab)}</p><h2 id="modal-title">${esc(task.title)}</h2></div>
        <button type="button" class="close" data-close aria-label="닫기">×</button>
      </div>
      <div class="modal-body">
        <section class="task-contact" data-task-contact><h3>담당 창구</h3>
          <p>${contactUrl && contactLabel ? `${esc(contactLabel)} · ${LF.link(proposalLabel, contactUrl)}` : missing}</p></section>
        ${result ? `<section><h3>내 조건 ${LF.statusText(result.status)}</h3>${window.LabFitUI?.fitStrip?.(result) || ""}<ul class="check-list">${result.rows.map(item =>
          `<li>${LF.statusText(item.status)} ${esc(item.label === "대면 요일" ? "대면 " + item.actual : item.requirement)}${item.detail ? ` <span class="muted">· ${esc(item.detail)}</span>` : ""}</li>`).join("")}</ul></section>` : ""}
        <section><h3>과제 카드</h3>
          <div class="table-wrap"><table class="card-table task-details-table"><tbody>${rows.map(field).join("")}</tbody></table></div>
        </section>
        ${answers.length ? `<section><h3>공개 답변 ${answers.length}건</h3><ul class="qa-list">${answers.map(item =>
          `<li><p class="q">${esc(item.text)}</p><p class="a">${esc(item.answer)}</p><p class="muted small">${esc(item.field)} · 담당조교</p></li>`).join("")}</ul></section>` : ""}
        <div class="row-actions">
          ${comparisonButton(task.lab)}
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
    return LF.state.compare.map(comparisonEntry).filter(Boolean).slice(0, 3);
  }

  function officialPaper(paper) {
    const url = paperUrl(paper?.url);
    return url && typeof paper.title === "string" ? LF.link(paper.title, url) : missing;
  }

  async function fillComparison(record, intro, publication, inquiries) {
    const path = researchPath(record);
    if (!path) return;
    try {
      const data = await archiveData(path);
      if (!intro.isConnected) return;
      inquiries.innerHTML = inquiryLinks(data, inquiries.innerHTML);
      intro.textContent = presentText(data.intro);
      const first = values(data.papers).find(paper => typeof paper?.title === "string" && paperUrl(paper.url));
      if (first) publication.innerHTML = officialPaper(first);
    } catch { /* 비교표의 공개 출처와 기본 표기를 유지합니다. */ }
  }

  function renderCompare() {
    const view = byId("compare-view");
    const previousFocus = [...view.querySelectorAll(".compare-remove")].indexOf(document.activeElement);
    const conditions = myConditions();
    const selected = compareLabs().map(entry => {
      const tasks = LF.tasksByLab.get(entry.lab) || [];
      return { ...entry, tasks, task: tasks.find(task => task.id === comparedTask.get(entry.key)) || tasks[0] };
    });
    const fromTask = value => entry => entry.task ? value(entry.task) : missing;
    const publishedValue = index => fromTask(task => {
      const value = LF.card(task)[index];
      return value?.state === "승인" && !value.ai ? esc(presentText(value.value)) : missing;
    });
    const fields = [
      ["소속", ({ record }) => esc(record.department || record.college || missing)],
      ["문의 창구", ({ record, lab, task }, index) => `<div data-compare-inquiry="${index}">${inquiryFallback(record, lab, task?.professor)}</div>`],
      ["AI 연구실 소개", (entry, index) => `<p data-compare-intro="${index}">${missing}</p>`],
      ["대표 논문", ({ record, task }, index) => `<span data-compare-paper="${index}">${officialPaper(LF.research[task?.professor || record.professor])}</span>`],
      ["공식 링크", ({ record, task }) => {
        const site = officialSite(record, LF.profiles[task?.professor || record.professor]);
        return site.url ? LF.link(site.label, site.url) : missing;
      }],
    ];
    if (selected.some(entry => entry.task)) {
      fields.push(["동계 과제", ({ tasks, task }, index) => {
        if (!task) return missing;
        return tasks.length === 1 ? `<button type="button" class="link-button" data-open-task="${task.id}">${esc(task.title)}</button>`
          : `<select aria-label="${esc(task.professor)} 교수 연구실 과제" data-task-slot="${index}">${tasks.map(item => `<option value="${item.id}"${item === task ? " selected" : ""}>${esc(item.title)}</option>`).join("")}</select>
             <button type="button" class="text-button" data-open-task="${task.id}">과제 카드</button>`;
      }], ["준비 요건", fromTask(task => esc(task.requirementType === "미기재" ? missing : presentText(task.requirementText)))],
      ["모집 인원", fromTask(task => esc(task.quota || missing))], ["첫 주 업무", publishedValue(4)], ["대면 요일", publishedValue(8)]);
      if (conditions) fields.push(["내 조건", fromTask(task => {
        const result = LF.evaluateTask(task, conditions);
        return window.LabFitUI?.fitStrip?.(result) || LF.statusText(result.status);
      })]);
    }
    view.innerHTML = `
      <div class="view-bar"><h1>연구실 비교</h1><div class="compare-toolbar"><span class="muted small">${selected.length}/3곳</span><a href="#directory">연구실 둘러보기</a></div></div>
      ${selected.length ? `<div class="compare-card-grid" data-columns="${selected.length}" style="--compare-rows:${fields.length + 2}">
        ${selected.map((entry, index) => `<article class="compare-card" aria-label="${esc(entry.record.name)} 비교">
          <div data-compare-portrait="${index}"></div>
          <div class="compare-card-actions"><button type="button" class="text-button compare-remove" data-compare-lab="${esc(entry.key)}" aria-label="${esc(entry.record.name)} 비교에서 빼기">빼기</button></div>
          <dl class="compare-facts">${fields.map(([label, value]) => `<div class="compare-fact"><dt>${label}</dt><dd>${value(entry, index)}</dd></div>`).join("")}</dl>
        </article>`).join("")}
      </div>` : `<p class="compare-empty">연구실 상세에서 비교할 곳을 담아 주세요.</p>`}`;
    selected.forEach(({ key, record }, index) => {
      view.querySelector(`[data-compare-portrait="${index}"]`).append(window.LabDirectory.card(record, key));
      fillComparison(record, view.querySelector(`[data-compare-intro="${index}"]`),
        view.querySelector(`[data-compare-paper="${index}"]`), view.querySelector(`[data-compare-inquiry="${index}"]`));
    });
    if (previousFocus >= 0) {
      const buttons = view.querySelectorAll(".compare-remove");
      (buttons[Math.min(previousFocus, buttons.length - 1)] || view.querySelector(".compare-toolbar a")).focus();
    }
  }

  byId("compare-view").addEventListener("change", event => {
    const select = event.target;
    const index = select.dataset.taskSlot;
    if (index == null) return;
    const selected = compareLabs()[Number(index)];
    if (!selected) return;
    comparedTask.set(selected.key, Number(select.value));
    renderCompare();
    byId("compare-view").querySelector(`[data-task-slot="${index}"]`)?.focus();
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
    if (me.provider === "google") {
      view.innerHTML = `<div class="view-bar"><h1>내 정보</h1><button type="button" class="text-button" data-action="logout">로그아웃</button></div>
        <section class="me-summary">
          <p><strong>${esc(me.name)}</strong></p>
          <p class="muted">${esc(me.department || missing)}</p>
          <button type="button" data-action="department">소속 바꾸기</button>
        </section>
        <section><h2 class="section-title">학사 정보</h2><p>${missing}</p></section>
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
