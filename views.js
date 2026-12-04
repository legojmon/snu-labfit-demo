(() => {
  'use strict';

  const engineeringNotice = 'https://eng.snu.ac.kr/communication/notice/notice?bbsidx=8423&md=v';
  const proposalNotice = 'https://ece.snu.ac.kr/community/academics?bbsidx=58152&md=v';
  const profiles = {
    곽정훈: ['p834', 'http://aone.snu.ac.kr'],
    김영민: ['p833', 'https://3d.snu.ac.kr/'],
    김진수: ['p896', 'https://sites.google.com/snu.ac.kr/jkim'],
    문태섭: ['p870', 'https://mindlab-snu.github.io'],
    박재형: ['p897', 'https://sites.google.com/view/3doelab'],
    신형철: ['p059', 'http://snudrl.snu.ac.kr'],
    오정석: ['p823', 'http://wfl.snu.ac.kr'],
    이경한: ['p841', 'https://nxc.snu.ac.kr'],
    이규섭: ['p898', 'https://sites.google.com/view/snupsl'],
    이수연: ['p835', 'https://sites.google.com/view/snu-acelab/home'],
    '이종호(B)': ['p077', 'http://list.snu.ac.kr'],
    이진호: ['p877', 'https://aisys.snu.ac.kr/'],
    이철호: ['p881', 'https://sites.google.com/view/leegroupinsnu'],
    이현주: ['p923', 'http://bmm-lab.com'],
    전세영: ['p869', 'https://icl.snu.ac.kr/'],
    정규원: ['p905', 'https://sdla.snu.ac.kr/'],
    최완: ['p839', 'http://wcisl.snu.ac.kr'],
    최우영: ['p874', 'https://sites.google.com/view/snutidl'],
    한승용: ['p818', 'http://asl.snu.ac.kr'],
    홍용택: ['p066', 'http://axel.snu.ac.kr'],
  };
  const research = {
    이수연: {
      topic: '신축성 디스플레이 화소 보상 회로',
      title: 'A New Pixel Circuit Compensating for Strain-Induced Luminance Reduction in Stretchable Active-Matrix Organic Light Emitting Diode Displays',
      journal: 'IEEE Electron Device Letters · 2021',
      url: 'https://doi.org/10.1109/LED.2021.3097125',
    },
    '이종호(B)': {
      topic: 'MRI 정량자화율지도와 QSMnet',
      title: 'Quantitative Susceptibility Mapping using Deep Neural Network: QSMnet',
      journal: 'NeuroImage · 2018',
      url: 'https://doi.org/10.1016/j.neuroimage.2018.06.030',
      preprint: 'https://arxiv.org/pdf/1803.05627',
    },
    이철호: {
      topic: '저전력 뉴로모픽 반도체 소자',
      title: 'Heterosynaptic MoS₂ Memtransistors Emulating Biological Neuromodulation for Energy-Efficient Neuromorphic Electronics',
      journal: 'Advanced Materials · 2023',
      url: 'https://doi.org/10.1002/adma.202211525',
      posterSuffix: '&filetype=extra',
    },
  };
  const fieldNames = [
    '연구 분야와 키워드', '최근 논문 세 편과 주제', '연계 교과목과 선수 지식',
    '도구와 개발 환경', '학부 인턴이 맡는 일', '멘토와 지도 방식',
    '주당 참여 시간', '학점 및 지원금', '대면 요일과 장소', '지도교수, 연구실명, 위치',
    '모집 여부', '모집 인원', '모집 기간과 마감', '지원 방법과 제출 서류',
  ];
  const studentQuestions = [
    '목요일에만 대면이 가능한데 지원해도 되나요?',
    '첫 주에는 화소 회로 시뮬레이션부터 시작하나요?',
    '반도체소자를 이번 학기에 수강 중이면 선이수로 인정되나요?',
  ];
  const judgments = { pass: '충족', fail: '부족', unknown: '확인 필요' };
  const publicContacts = new Set(['동계 과제 담당조교 공개', '연구실 창구 공개']);
  const sampleLabel = '<span class="sample-label">예시 데이터</span>';

  function profileLink(id, action = 'view') {
    return `https://ece.snu.ac.kr/research-faculty/faculty/full-time?md=${action}&profid=${id}`;
  }

  function init({ tasks, labs, demo, getConditions, evaluateTask, escapeHtml }) {
    const esc = escapeHtml;
    const taskById = new Map(tasks.map(task => [String(task.id), task]));
    const tasksByLab = new Map();
    for (const task of tasks) {
      if (!tasksByLab.has(task.lab)) tasksByLab.set(task.lab, []);
      tasksByLab.get(task.lab).push(task);
    }
    const labNames = [...tasksByLab.keys()];
    const compare = document.getElementById('compare-view');
    const review = document.getElementById('review-view');
    const dashboard = document.getElementById('dashboard-view');

    function externalLink(label, url, language = '') {
      return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer"${language ? ` lang="${language}"` : ''}>${esc(label)}</a>`;
    }

    function options(values, current, label, disabled = []) {
      return values.map(value => {
        const selected = value === current ? ' selected' : '';
        const unavailable = disabled.includes(value) ? ' disabled' : '';
        return `<option value="${esc(value)}"${selected}${unavailable}>${esc(label(value))}</option>`;
      }).join('');
    }

    const initialTasks = [20, 23, 21].map(id => taskById.get(String(id)));
    const choices = initialTasks.every(Boolean)
      ? initialTasks.map(task => task.lab)
      : labNames.slice(0, 3);
    const comparedTasks = new Map(initialTasks.filter(Boolean).map(task => [task.lab, String(task.id)]));

    function researchResources(professor) {
      const profile = profiles[professor];
      if (!profile) return '<span class="muted">연구실에 확인</span>';
      const [id, website] = profile;
      const links = `<div class="resource-links">${externalLink('연구실 홈페이지', website)} ${externalLink('교수 프로필', profileLink(id))}</div>`;
      const paper = research[professor];
      if (!paper) return links;
      return `<details class="research-details">
        <summary>${esc(paper.topic)}</summary>
        <p>${externalLink(paper.title, paper.url, 'en')}</p>
        <p class="muted">${esc(paper.journal)}</p>
        <div class="resource-links">${externalLink('소개 포스터', profileLink(id, 'download') + (paper.posterSuffix || ''))}
          ${paper.preprint ? externalLink('공개 논문 PDF', paper.preprint) : ''}</div>
        ${links}
      </details>`;
    }

    function renderCompare() {
      const conditions = getConditions();
      const selected = choices.map(name => {
        const available = tasksByLab.get(name);
        return taskById.get(comparedTasks.get(name)) || available[0];
      });
      const subjects = conditions.courses.join(', ') || '미입력';
      const hours = conditions.hours == null ? '미입력' : `주 ${conditions.hours}시간`;
      const days = conditions.days.length ? ` · 대면 ${conditions.days.join(', ')}` : '';
      const row = (label, cell) => `<tr><th scope="row">${label}</th>${selected.map((task, index) => `<td>${cell(task, index)}</td>`).join('')}</tr>`;
      const requirement = task => task.requirementType === '미기재'
        ? '미기재 · 연구실에 확인'
        : task.requirementText;

      compare.innerHTML = `
        <div class="view-heading"><h2>연구실 비교</h2><p>동계 과제 ${tasks.length}건을 제안한 연구실 ${labNames.length}곳 중 세 곳을 비교합니다.</p></div>
        <div class="form-grid compare-choices">
          ${choices.map((name, index) => `<label class="field">비교 연구실 ${index + 1}<select data-lab-slot="${index}">${options(labNames, name, label => `${tasksByLab.get(label)[0].professor} · ${label}`, choices.filter(other => other !== name))}</select></label>`).join('')}
        </div>
        <p class="muted comparison-conditions">내 조건 · 수강 과목 ${esc(subjects)} · 참여 시간 ${esc(hours + days)}</p>
        <div class="table-wrap">
          <table class="compare-table" aria-label="선택한 연구실 세 곳 비교">
            <thead><tr><th scope="col">비교 항목</th>${selected.map(task => `<th scope="col"><strong>${esc(task.professor)} 교수</strong><span class="comparison-lab">${esc(task.lab)}</span></th>`).join('')}</tr></thead>
            <tbody>
              ${row('연구 자료', task => researchResources(task.professor))}
              ${row('과제', (task, index) => {
                const ids = tasksByLab.get(task.lab).map(item => String(item.id));
                return ids.length === 1
                  ? esc(task.title)
                  : `<select aria-label="${esc(task.professor)} 교수 연구실의 과제" data-task-slot="${index}">${options(ids, String(task.id), id => taskById.get(id).title)}</select>`;
              })}
              ${row('준비 요건', task => esc(requirement(task)))}
              ${row('내 조건과 대조', task => {
                const result = evaluateTask(task, conditions);
                const remarks = result.rows.map(check => `<li><span class="status-${check.status}">${judgments[check.status]}</span> ${esc(check.detail || check.label)}</li>`);
                return `<strong class="status-${result.status}">${judgments[result.status]}</strong><ul class="compare-checks">${remarks.join('')}</ul>`;
              })}
              ${row('첫 주 업무', () => '<span class="muted">연구실에 확인</span>')}
              ${row('대면 요일', () => '<span class="muted">연구실에 확인</span>')}
            </tbody>
          </table>
        </div>`;
    }

    compare.addEventListener('change', event => {
      const select = event.target;
      const slot = select.dataset.labSlot ?? select.dataset.taskSlot;
      if (slot == null) return;
      const selector = select.dataset.labSlot == null ? 'data-task-slot' : 'data-lab-slot';
      if (select.dataset.labSlot == null) comparedTasks.set(choices[Number(slot)], select.value);
      else choices[Number(slot)] = select.value;
      renderCompare();
      compare.querySelector(`[${selector}="${slot}"]`)?.focus();
    });

    let currentTask = taskById.get('20') || tasks[0];
    const reviewStore = new Map();
    let reviewMessage = '';

    function reviewRows(task) {
      if (reviewStore.has(task.id)) return reviewStore.get(task.id);
      const sourceRow = (value, source, url, emptyState = false) => ({
        value, source, url, state: value && !emptyState ? '승인' : '비어 있음',
      });
      const professorProfile = profiles[task.professor];
      const website = professorProfile?.[1];
      const paper = research[task.professor];
      const room = demo.연구실_위치_예시?.find(item => item.연구실 === task.lab);
      const rows = [
        sourceRow(esc(task.title), '제안표 원문', proposalNotice),
        sourceRow(paper ? externalLink(paper.topic, paper.url) + ' · 공개 참고 논문 1편' : '', '홈페이지', website),
        sourceRow(esc(task.requirementText || '—'), '제안표 원문', proposalNotice, task.requirementType === '미기재'),
        sourceRow('', '홈페이지', website),
        sourceRow('', '', ''),
        sourceRow('', '', ''),
        sourceRow('주 10시간 이상 · 공통 기준', '공대 공고', engineeringNotice),
        sourceRow('지원금 80만 원 · 학점 미기재', '공대 공고', engineeringNotice),
        sourceRow('', '', ''),
        sourceRow(`${esc(task.professor)} 교수 · ${esc(task.lab)}`, '제안표 원문', proposalNotice),
        sourceRow('2026 동계 접수 종료', '학부 공지', proposalNotice),
        sourceRow(task.quota ? esc(task.quota) : '', '제안표 원문', proposalNotice),
        sourceRow('10월 29일 18시 마감 · 연구 기간 2026.12.15.–2027.2.8.', '학부 공지', proposalNotice),
        sourceRow('담당조교에게 참여 여부 확인 후 교수 서명을 받은 신청서를 301동 319호에 제출합니다.', '학부 공지', proposalNotice),
      ];
      if (room) rows[9].sampleValue = esc([room.건물, room.호실]
        .map(part => part.replace(/^\(예시\)\s*/, ''))
        .join(' '));
      if (String(task.id) === '20') {
        rows[0] = sourceRow('신축성 디스플레이, 화소 보상 회로, 산화물 반도체', '홈페이지', website);
        rows[4] = {
          value: '화소 회로 시뮬레이션 결과 정리와 측정 데이터 비교',
          source: 'AI 추정', url: paper.url, state: '검토 필요', sample: true,
        };
      }
      reviewStore.set(task.id, rows);
      return rows;
    }

    function renderReview() {
      const rows = reviewRows(currentTask);
      const approved = rows.filter(row => row.state === '승인').length;
      const questions = String(currentTask.id) === '20' ? studentQuestions : [];
      review.innerHTML = `
        <div class="view-heading"><h2>담당조교 카드 검토</h2><p>과제 카드의 공개 근거를 확인하고 14개 항목을 검토합니다.</p></div>
        <div class="toolbar review-toolbar">
          <label class="field">검토할 과제<select id="review-task">${options([...taskById.keys()], String(currentTask.id), id => {
            const task = taskById.get(id);
            return `${task.professor} · ${task.title}`;
          })}</select></label>
          <p><strong>${approved}/14</strong> 승인</p>
        </div>
        <p class="muted">수정·승인은 현재 브라우저 탭에서만 시연됩니다.</p>
        <p class="review-message" role="status">${esc(reviewMessage)}</p>
        <div class="review-layout">
          <div class="table-wrap">
            <table class="review-table" aria-label="과제 카드 14개 검토 항목">
              <thead><tr><th scope="col">항목</th><th scope="col">값</th><th scope="col">근거</th><th scope="col">상태</th><th scope="col">검토</th></tr></thead>
              <tbody>${rows.map((field, index) => `<tr${field.source === 'AI 추정' ? ' class="ai-review"' : ''}>
                <th scope="row">${fieldNames[index]}</th>
                <td>${field.value || '<span class="muted">—</span>'}${field.sample ? ` ${sampleLabel}` : ''}${field.sampleValue ? `<div class="muted">${field.sampleValue} ${sampleLabel}</div>` : ''}</td>
                <td>${field.url ? externalLink(field.source, field.url) : esc(field.source || '—')}</td>
                <td>${esc(field.state)}</td>
                <td><div class="row-actions"><button class="text-button" type="button" data-edit-row="${index}" aria-label="${fieldNames[index]} 수정">수정</button><button type="button" data-approve-row="${index}" aria-label="${fieldNames[index]} 승인"${field.value && field.state === '검토 필요' ? '' : ' disabled'}>승인</button></div></td>
              </tr>`).join('')}</tbody>
            </table>
          </div>
          <aside class="review-questions" aria-label="과제 학생 질문">
            <h3 class="section-heading">학생 질문 ${questions.length}건</h3>
            ${questions.length ? `<ul>${questions.map(question => `<li><p>${esc(question)}</p>${sampleLabel}</li>`).join('')}</ul>` : '<p class="muted">등록된 예시 질문이 없습니다.</p>'}
          </aside>
        </div>
        <dialog class="local-dialog" id="edit-review-value" aria-labelledby="edit-review-title">
          <form method="dialog">
            <h3 id="edit-review-title">항목 수정</h3>
            <label class="field" for="edit-review-text">값</label>
            <textarea id="edit-review-text" name="value" rows="4" autofocus></textarea>
            <div class="row-actions"><button value="cancel" type="submit">취소</button><button value="save" type="submit">저장</button></div>
          </form>
        </dialog>`;
    }

    review.addEventListener('change', event => {
      if (event.target.id !== 'review-task') return;
      currentTask = taskById.get(event.target.value);
      reviewMessage = '';
      renderReview();
      review.querySelector('#review-task').focus();
    });

    review.addEventListener('click', event => {
      const button = event.target.closest('button[data-edit-row], button[data-approve-row]');
      if (!button) return;
      const index = Number(button.dataset.editRow ?? button.dataset.approveRow);
      const field = reviewRows(currentTask)[index];
      if (button.hasAttribute('data-approve-row')) {
        field.state = '승인';
        reviewMessage = `${fieldNames[index]} 항목을 승인했습니다.`;
        renderReview();
        review.querySelector(`[data-edit-row="${index}"]`).focus();
        return;
      }
      const dialog = review.querySelector('#edit-review-value');
      const textarea = dialog.querySelector('textarea');
      const valueNode = document.createElement('span');
      valueNode.innerHTML = field.value;
      textarea.value = field.state === '비어 있음' ? '' : valueNode.textContent;
      dialog.returnValue = '';
      dialog.querySelector('#edit-review-title').textContent = `${fieldNames[index]} 수정`;
      dialog.addEventListener('close', () => {
        if (dialog.returnValue !== 'save') return;
        const value = textarea.value.trim();
        field.value = esc(value);
        field.source = value ? '담당조교 수정' : '';
        field.url = '';
        field.state = value ? '검토 필요' : '비어 있음';
        field.sample = Boolean(value);
        delete field.sampleValue;
        reviewMessage = `${fieldNames[index]} 항목을 저장했습니다.`;
        renderReview();
        review.querySelector(`[data-edit-row="${index}"]`).focus();
      }, { once: true });
      dialog.showModal();
    });

    const departments = new Map();
    for (const lab of labs) {
      if (!departments.has(lab.department)) departments.set(lab.department, []);
      departments.get(lab.department).push(lab);
    }
    const departmentStats = [...departments].map(([department, items]) => ({
      department, total: items.length, open: items.filter(lab => publicContacts.has(lab.contact)).length,
    })).sort((first, second) => second.total - first.total || first.department.localeCompare(second.department, 'ko'));

    let selectedDepartment = '';

    function renderDepartmentLabs() {
      const search = dashboard.querySelector('#department-lab-search');
      const query = search.value.trim().normalize('NFKC').toLowerCase();
      const items = departments.get(selectedDepartment);
      const visible = items.filter(lab => [lab.name, lab.professor, lab.contact].some(value =>
        String(value ?? '').normalize('NFKC').toLowerCase().includes(query)
      ));
      dashboard.querySelector('#department-labs-title').textContent = `${selectedDepartment} 연구실`;
      dashboard.querySelector('#department-lab-count').textContent = `${visible.length}/${items.length}곳`;
      dashboard.querySelector('#department-labs-rows').innerHTML = visible.length
        ? visible.map(lab => `<tr><th scope="row">${esc(lab.name)}</th><td>${esc(lab.professor || '미기재')}</td><td>${esc(lab.contact)}</td></tr>`).join('')
        : '<tr><td colspan="3">검색어와 일치하는 연구실이 없습니다.</td></tr>';
    }

    function renderDashboard() {
      const totalOpen = departmentStats.reduce((sum, department) => sum + department.open, 0);
      const percent = Math.round(100 * totalOpen / labs.length);
      const missing = tasks.filter(task => task.requirementType === '미기재').length;
      const none = tasks.filter(task => task.requirementType === '없음').length;
      const tangible = tasks.length - missing - none;
      const sample = demo.연구인턴십_신청선발_예시?.[0];
      const applicants = sample?.지원자수 ?? 39;
      const ratio = sample?.선발수 > 0 ? `${(applicants / sample.선발수).toFixed(1)}:1` : '—';

      dashboard.innerHTML = `
        <div class="view-heading"><h2>공대 현황판</h2><p>공개 자료에서 확인한 ${departmentStats.length}개 학부·학과의 연구실 ${labs.length}곳을 집계했습니다.</p></div>
        <div class="dashboard-layout">
          <section aria-labelledby="coverage-title">
            <h3 class="section-heading" id="coverage-title">학부생 연락 창구 공개율</h3>
            <p class="metric"><strong>${totalOpen}/${labs.length}곳 · ${percent}%</strong></p>
            <p class="muted">담당조교 또는 연구실 문의 창구를 공개한 비율입니다. 막대를 누르면 소속 연구실 목록이 열립니다.</p>
            <div class="coverage-chart" aria-label="학부·학과별 공개율">
              ${departmentStats.map(({ department, total, open }) => {
                const share = 100 * open / total;
                return `<button class="coverage-bar" type="button" data-department="${esc(department)}" aria-expanded="false" aria-controls="department-labs">
                  <span>${esc(department)}</span><span class="coverage-track" aria-hidden="true"><span class="coverage-fill" style="width:${share}%"></span></span><span>${open}/${total} · ${Math.round(share)}%</span>
                </button>`;
              }).join('')}
            </div>
          </section>
          <div class="dashboard-details">
            <section aria-labelledby="requirement-count-title">
              <h3 class="section-heading" id="requirement-count-title">제안표 선이수 요건 표기</h3>
              <p class="muted">전기정보공학부 동계 과제 ${tasks.length}건</p>
              <table class="compact-table" aria-label="선이수 요건 표기별 과제 수">
                <tbody><tr><th scope="row">구체</th><td>${tangible}건</td></tr><tr><th scope="row">없음</th><td>${none}건</td></tr><tr><th scope="row">미기재</th><td>${missing}건</td></tr></tbody>
              </table>
            </section>
            <section aria-labelledby="campus-data-title">
              <h3 class="section-heading" id="campus-data-title">공대 데이터 연결 시</h3>
              <p class="muted">공과대학 정보화 데이터 연결 필요</p>
              <table class="compact-table" aria-label="연결 후 표시될 집계 예시">
                <tbody>
                  <tr><th scope="row">지원자 수</th><td>${esc(applicants)}명 ${sampleLabel}</td></tr>
                  <tr><th scope="row">경쟁률</th><td>${esc(ratio)} ${sampleLabel}</td></tr>
                  <tr><th scope="row">미충족 요건 상위 과목</th><td>반도체소자, 전자회로 ${sampleLabel}</td></tr>
                </tbody>
              </table>
            </section>
          </div>
        </div>
        <section class="department-labs" id="department-labs" aria-labelledby="department-labs-title" hidden>
          <h3 class="section-heading" id="department-labs-title"></h3>
          <div class="toolbar"><label class="field">연구실 검색<input id="department-lab-search" type="search" placeholder="연구실, 지도교수, 창구 유형"></label><p id="department-lab-count" role="status"></p></div>
          <div class="table-wrap"><table aria-labelledby="department-labs-title"><thead><tr><th scope="col">연구실</th><th scope="col">지도교수</th><th scope="col">학부생 창구 유형</th></tr></thead><tbody id="department-labs-rows"></tbody></table></div>
        </section>`;

      dashboard.querySelector('#department-lab-search').addEventListener('input', renderDepartmentLabs);
    }

    dashboard.addEventListener('click', event => {
      const button = event.target.closest('button[data-department]');
      if (!button) return;
      const list = dashboard.querySelector('#department-labs');
      const opening = selectedDepartment !== button.dataset.department;
      selectedDepartment = opening ? button.dataset.department : '';
      dashboard.querySelectorAll('[data-department]').forEach(item => {
        item.setAttribute('aria-expanded', String(item.dataset.department === selectedDepartment));
      });
      list.hidden = !opening;
      if (opening) {
        dashboard.querySelector('#department-lab-search').value = '';
        renderDepartmentLabs();
        list.scrollIntoView({ block: 'nearest' });
      }
    });

    document.addEventListener('labfit:conditions', renderCompare);
    renderCompare();
    renderReview();
    renderDashboard();
    return { renderCompare };
  }

  window.LabFitViews = { init };
})();
