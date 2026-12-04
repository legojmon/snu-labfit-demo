(() => {
  "use strict";

  const pageSize = 20;
  const collator = new Intl.Collator("ko-KR");
  const byId = id => document.getElementById(id);
  const compact = value => String(value || "").normalize("NFKC").toLowerCase().replace(/[\s·ㆍ().-]/g, "");
  const sortNames = values => [...new Set(values.filter(Boolean))].sort(collator.compare);

  function media(path, alt, className) {
    const image = new Image();
    image.src = "./catalog/" + path;
    image.alt = alt;
    image.className = className;
    image.decoding = "async";
    image.loading = "lazy";
    image.addEventListener("error", () => image.remove(), { once: true });
    return image;
  }

  function element(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value) node.textContent = value;
    return node;
  }

  function packetLink(record) {
    const { path, filename } = record.packet || {};
    if (record.kind !== "lab" || typeof path !== "string" || typeof filename !== "string" ||
        !/^catalog\/packets\/(?:[\w-]+\/)*[\w.-]+\.md$/i.test(path) || !filename.trim()) return null;
    const link = element("a", "", "AI용 MD 다운로드");
    link.href = "./" + path;
    link.download = filename;
    link.setAttribute("aria-label", `${record.name} AI용 MD 다운로드`);
    return link;
  }

  function card(record) {
    const item = element("article", "lab-card");
    item.dataset.kind = record.kind;
    const open = element("button", "lab-open");
    open.type = "button";
    open.setAttribute("aria-label", `${record.professor ? record.professor + " 교수 " : ""}${record.name} 자세히`);
    open.addEventListener("click", () => window.LF?.student?.openLab(record));
    const visual = element("div", "lab-visual");
    if (record.photo) {
      visual.append(media(record.photo, record.professor ? `${record.professor} 교수` : "", "lab-portrait"));
    }
    if (record.logo) {
      let logoClass = record.photo ? "lab-logo" : "lab-logo lab-logo-only";
      if (record.logoBackground === "dark") logoClass += " lab-logo-dark";
      visual.append(media(record.logo, `${record.name} 로고`, logoClass));
    }
    if (!record.photo && !record.logo) visual.classList.add("lab-visual-empty");
    const details = element("div", "lab-meta");
    const lead = record.professor || record.name;
    const sub = record.professor ? record.name : "";
    details.append(element("p", "lab-department", record.department || record.college),
      element("h2", "lab-name", lead));
    if (sub) details.append(element("p", "lab-group", sub));
    const lab = window.LF?.labForRecord(record);
    const count = lab ? window.LF.tasksByLab.get(lab)?.length : 0;
    if (count) details.append(element("p", "lab-open-tasks", `동계 과제 ${count}건`));
    const footer = element("div", "lab-links");
    const url = record.website || record.source;
    if (url) {
      const linkNames = { profile: "교수 프로필", directory: "학과 목록", "department-lab": "학과 연구실" };
      const label = record.website
        ? linkNames[record.websiteType] || "홈페이지"
        : "출처";
      const link = element("a", "", label);
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.setAttribute("aria-label", `${record.name} ${label}`);
      footer.append(link);
    }
    const download = packetLink(record);
    if (download) footer.append(download);
    details.append(footer);
    open.append(visual);
    item.append(open, details);
    details.querySelector(".lab-name").addEventListener("click", () => open.click());
    return item;
  }

  function setOptions(select, options, placeholder) {
    const old = select.value;
    const nodes = options.map(value => new Option(value, value));
    select.replaceChildren(new Option(placeholder, ""), ...nodes);
    if (options.includes(old)) select.value = old;
  }

  function orderLabs(records, group) {
    const imageTier = row => row.photo ? (row.logo ? 0 : 1) : row.logo ? 2 : 3;
    const ordered = records.slice().sort((a, b) => imageTier(a) - imageTier(b) ||
      collator.compare(a.professor || a.name, b.professor || b.name));
    if (!group) return ordered;
    const result = [];
    for (const tier of [0, 1, 2, 3]) {
      const groups = new Map();
      for (const row of ordered) {
        if (imageTier(row) !== tier) continue;
        if (!groups.has(row.college)) groups.set(row.college, []);
        groups.get(row.college).push(row);
      }
      const buckets = Array.from(groups.values()).sort((a, b) => b.length - a.length);
      const depth = Math.max(0, ...buckets.map(bucket => bucket.length));
      for (let index = 0; index < depth; index++) {
        for (const bucket of buckets) if (bucket[index]) result.push(bucket[index]);
      }
    }
    return result;
  }

  window.LabDirectory = {
    packetLink,
    init(records) {
      const grid = byId("directory-grid");
      const search = byId("directory-search");
      const college = byId("directory-college");
      const department = byId("directory-department");
      const tabs = [...document.querySelectorAll("[data-directory-kind]")];
      const pager = byId("directory-pages");
      let kind = "lab";
      let page = 0;
      const catalog = records.map(record => ({
        ...record,
        tokens: compact([record.name, record.professor, record.department, record.college].join(" "))
      }));
      byId("directory-switch").hidden = !catalog.some(record => record.kind === "institute");
      const withinKind = () => catalog.filter(record => record.kind === kind);
      const withinCollege = () => withinKind().filter(record => !college.value || record.college === college.value);

      function render() {
        const terms = search.value.replace(/교수(?:님)?(?=\s|$)/g, "").trim()
          .split(/\s+/).map(compact).filter(Boolean);
        const onlyOpen = byId("directory-open").checked;
        const matches = withinCollege().filter(record => (!department.value || record.department === department.value) &&
          (!onlyOpen || window.LF?.labForRecord(record)) &&
          terms.every(term => record.tokens.includes(term)));
        const sorted = orderLabs(matches, !college.value && !department.value && !terms.length && !onlyOpen);
        const pages = Math.ceil(sorted.length / pageSize);
        page = Math.max(0, Math.min(page, pages - 1));
        const label = kind === "lab" ? "연구실" : "연구기관";
        byId("directory-count").textContent = `${label} ${matches.length.toLocaleString("ko-KR")}곳`;
        const current = sorted.slice(page * pageSize, (page + 1) * pageSize);
        grid.replaceChildren(...(current.length ? current.map(card) : [
          element("p", "directory-empty", "검색 결과가 없습니다.")
        ]));
        pager.hidden = pages < 2;
        byId("directory-page-label").textContent = `${page + 1} / ${Math.max(pages, 1)}`;
        pager.querySelector("[data-directory-page=previous]").disabled = page === 0;
        pager.querySelector("[data-directory-page=next]").disabled = page >= pages - 1;
      }

      function refreshDepartments() {
        setOptions(department, sortNames(withinCollege().map(row => row.department)), "모든 학과");
      }

      function refreshColleges() {
        setOptions(college, sortNames(withinKind().map(row => row.college)), "모든 대학");
        refreshDepartments();
      }

      function resetPage() {
        page = 0;
        render();
      }

      for (const button of tabs) button.addEventListener("click", () => {
        kind = button.dataset.directoryKind;
        tabs.forEach(tab => tab.setAttribute("aria-pressed", String(tab === button)));
        refreshColleges();
        resetPage();
      });
      search.addEventListener("input", resetPage);
      college.addEventListener("change", () => {
        refreshDepartments();
        resetPage();
      });
      department.addEventListener("change", resetPage);
      byId("directory-open").addEventListener("change", resetPage);
      pager.addEventListener("click", event => {
        const move = event.target.closest("[data-directory-page]")?.dataset.directoryPage;
        if (!move) return;
        page += move === "next" ? 1 : -1;
        render();
        byId("directory-count").scrollIntoView({ block: "start" });
      });
      refreshColleges();
      render();
    }
  };
})();
