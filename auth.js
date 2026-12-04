(() => {
  "use strict";

  const LF = window.LF;
  const { byId, esc } = LF;
  const universityDomain = "snu.ac.kr";
  const googleScript = "https://accounts.google.com/gsi/client";
  const userInfoUrl = "https://openidconnect.googleapis.com/v1/userinfo";
  let googleLoader;

  function departmentOptions(selected, placeholder) {
    return `<option value="">${placeholder}</option>` + LF.departmentOptions.map(department =>
      `<option value="${esc(department)}"${department === selected ? " selected" : ""}>${esc(department)}</option>`).join("");
  }

  function loadGoogle() {
    const oauth = window.google?.accounts?.oauth2;
    if (oauth) return Promise.resolve(oauth);
    googleLoader ??= new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = googleScript;
      script.async = true;
      script.addEventListener("load", () => {
        const client = window.google?.accounts?.oauth2;
        if (client) resolve(client);
        else reject(new Error("Google Identity Services unavailable"));
      }, { once: true });
      script.addEventListener("error", () => {
        script.remove();
        reject(new Error("Google Identity Services unavailable"));
      }, { once: true });
      document.head.append(script);
    }).catch(error => {
      googleLoader = null;
      throw error;
    });
    return googleLoader;
  }

  function googleLogin(form) {
    const button = byId("google-login");
    const status = byId("google-login-status");
    const active = () => byId("modal").open && form.isConnected;
    const fail = message => {
      if (!active()) return;
      status.textContent = message;
      status.hidden = false;
      button.disabled = false;
    };
    loadGoogle().then(oauth => {
      if (!active()) return;
      const client = oauth.initTokenClient({
        client_id: LF.googleClientId,
        scope: "openid email profile",
        hd: universityDomain,
        prompt: "select_account",
        include_granted_scopes: false,
        error_callback: () => fail("Google 로그인 창을 열거나 연결하지 못했습니다."),
        callback: async response => {
          if (!active()) return;
          if (!response?.access_token || response.error) {
            fail("Google 로그인에 실패했습니다.");
            return;
          }
          try {
            const result = await fetch(userInfoUrl, {
              headers: { Authorization: `Bearer ${response.access_token}` },
              credentials: "omit",
              cache: "no-store",
              redirect: "error",
              signal: AbortSignal.timeout(10000),
            });
            if (!result.ok) throw new Error("Google UserInfo unavailable");
            const info = await result.json();
            if (!active()) return;
            if (info?.email_verified !== true || info.hd !== universityDomain ||
                typeof info.sub !== "string" || !info.sub) {
              fail("인증된 서울대 Google 계정을 선택해 주세요.");
              return;
            }
            LF.setIdentity("google", { name: typeof info.name === "string" ? info.name : "" });
            LF.closeDialog("modal");
            LF.toast("서울대 Google 계정으로 로그인했습니다");
          } catch {
            fail("Google 계정 정보를 확인하지 못했습니다.");
          }
        },
      });
      status.hidden = true;
      button.disabled = false;
      button.addEventListener("click", () => {
        button.disabled = true;
        status.hidden = true;
        try { client.requestAccessToken(); }
        catch { fail("Google 로그인 창을 열지 못했습니다."); }
      });
    }).catch(() => {
      if (!active()) return;
      status.textContent = "Google 로그인을 불러오지 못했습니다.";
      status.hidden = false;
    });
  }

  function open() {
    const configured = Boolean(LF.googleClientId);
    LF.openDialog("modal", `
      <form id="demo-login-form">
        <div class="modal-head">
          <h2 id="modal-title">로그인</h2>
          <button type="button" class="close" data-close aria-label="닫기">×</button>
        </div>
        <div class="modal-body form-grid">
          <label class="field">데모 표시 이름
            <input name="displayName" type="text" maxlength="80" placeholder="${esc(LF.demoName)}" autocomplete="off">
          </label>
          <label class="field">기본 소속 학부·학과
            <select name="department">${departmentOptions("", "표시 이름에서 찾기")}</select>
          </label>
          <p class="muted small">이름과 소속은 이 브라우저에 저장되며 성적표는 가상 예시를 사용합니다.</p>
          <div class="row-actions"><button type="submit" class="primary-button">데모로 로그인</button></div>
          <div class="row-actions"><button type="button" id="google-login" disabled>서울대 Google로 로그인</button></div>
          <p id="google-login-status" class="muted small" role="status">${configured ? "Google 로그인 준비 중" : "Google 로그인이 아직 설정되지 않았습니다."}</p>
        </div>
      </form>`);
    const form = byId("demo-login-form");
    let selectedManually = false;
    const sync = () => {
      if (!selectedManually) form.elements.department.value = LF.inferDepartment(form.elements.displayName.value);
    };
    form.elements.displayName.addEventListener("input", sync);
    form.elements.department.addEventListener("change", () => {
      selectedManually = Boolean(form.elements.department.value);
      sync();
    });
    form.addEventListener("submit", event => {
      event.preventDefault();
      const { displayName, department } = form.elements;
      LF.setIdentity("demo", { name: displayName.value, department: department.value });
      LF.closeDialog("modal");
      LF.toast("데모 계정으로 로그인했습니다");
    });
    if (configured) googleLogin(form);
  }

  function openDepartment() {
    const profile = LF.profile();
    if (!profile) return open();
    LF.openDialog("modal", `
      <form id="default-department-form">
        <div class="modal-head">
          <h2 id="modal-title">기본 소속 학부·학과</h2>
          <button type="button" class="close" data-close aria-label="닫기">×</button>
        </div>
        <div class="modal-body form-grid">
          <label class="field">학부·학과
            <select name="department">${departmentOptions(profile.department, "선택 안 함")}</select>
          </label>
          <div class="row-actions end"><button type="submit" class="primary-button">저장</button></div>
        </div>
      </form>`);
    byId("default-department-form").addEventListener("submit", event => {
      event.preventDefault();
      if (LF.setDefaultDepartment(event.target.elements.department.value)) {
        LF.closeDialog("modal");
        LF.toast("기본 소속을 저장했습니다");
      }
    });
  }

  function signOut() {
    LF.clearIdentity();
    LF.toast("로그아웃했습니다");
  }

  window.LabFitAuth = { open, openDepartment, signOut };
})();
