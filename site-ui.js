(() => {
  "use strict";

  function fitStrip(result) {
    const rows = (result?.rows || []).filter(row =>
      row.label !== "대면 요일" && !/^(?:없음|-)$|미기재|미공개/.test(row.requirement));
    const total = rows.length;
    const pass = rows.filter(row => row.status === "pass").length;
    const fail = rows.filter(row => row.status === "fail").length;
    const pending = total - pass - fail;
    const label = total
      ? "요건 " + total + "개 중 " + pass + "개 충족, " + fail + "개 부족, " + pending + "개 확인 전"
      : "공개 요건 판정 전";
    const filled = total ? Math.floor(pass * 9 / total) : 0;
    const missing = fail ? Math.max(1, Math.round(fail * 9 / total)) : 0;
    const cells = Array.from({ length: 9 }, (_, index) => {
      const state = index < filled ? "fit-done" : index >= 9 - missing ? "fit-short" : "fit-empty";
      return '<i class="' + state + '"></i>';
    }).join("");
    return '<span class="fit-strip" role="img" aria-label="' + label + '" title="' + label + '">' +
      '<span class="fit-cells" aria-hidden="true">' + cells + '</span>' +
      '<span class="fit-count" aria-hidden="true">' + (pass || fail ? filled + "/9칸" : "-") + '</span></span>';
  }

  window.LabFitUI = { fitStrip };
})();
