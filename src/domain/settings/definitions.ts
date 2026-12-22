import { z } from "zod";
import {
  boolean,
  date,
  enumeration,
  integer,
  list,
  monthDay,
  percent,
  refundTiers,
  text,
  time,
  type AnySettingDefinition,
  type SettingDefinition,
} from "./define";

/**
 * 설정 항목 목록 (계획서 4장 카탈로그).
 * 공간(B)·휴관 규칙(C)·요금표와 감면(E)·시점별 환불률표(F)는 전용 테이블과 화면으로 단계 1에서 만든다.
 * 여기에는 단일 값으로 표현되는 설정만 둔다.
 */

const notificationChannel = (label: string, defaultValue: "both" | "email" | "lms" | "off", refs?: string[]) =>
  enumeration({
    group: "notification",
    label,
    refs: ["P-13", ...(refs ?? [])],
    defaultValue,
    options: [
      { value: "both", label: "이메일 + 문자(LMS)" },
      { value: "email", label: "이메일만" },
      { value: "lms", label: "문자(LMS)만" },
      { value: "off", label: "보내지 않음" },
    ],
  });

export const settingDefinitions = {
  // ─── A. 운영 기본 ───
  "operation.paidRentalStartDate": date({
    group: "operation",
    label: "유료 대관 전환일",
    description: "이 날짜 이후 이용일부터 유료 대관 규정을 적용합니다.",
    refs: ["[요구] 3장"],
    defaultValue: "2026-10-29",
  }),
  "operation.dayStart": time({
    group: "operation",
    label: "대관 시작 시각",
    refs: ["[요구] 11장"],
    defaultValue: "10:00",
  }),
  "operation.dayEnd": time({
    group: "operation",
    label: "주간 대관 종료 시각",
    description: "이 시각 이후는 야간 대관입니다.",
    refs: ["[요구] 11장"],
    defaultValue: "18:00",
  }),
  "operation.nightEnabled": boolean({
    group: "operation",
    label: "야간 대관",
    defaultValue: true,
    trueLabel: "받음",
    falseLabel: "받지 않음",
  }),
  "operation.nightOnWeekends": boolean({
    group: "operation",
    label: "토·일요일 야간 대관",
    description: "받지 않음이면 토·일요일은 주간 대관 종료 시각까지만 신청할 수 있습니다.",
    defaultValue: false,
    trueLabel: "받음",
    falseLabel: "받지 않음",
  }),
  "operation.nightEnd": time({
    group: "operation",
    label: "야간 대관 종료 시각",
    refs: ["[요구] 11장"],
    defaultValue: "21:00",
  }),
  "operation.winterStart": monthDay({
    group: "operation",
    label: "동절기 시작일",
    refs: ["[요구] 11장", "G-9"],
    defaultValue: "11-01",
  }),
  "operation.winterEnd": monthDay({
    group: "operation",
    label: "동절기 종료일",
    description: "시작일보다 앞선 날짜면 다음 해로 봅니다(예: 11월 1일 ~ 2월 28일).",
    defaultValue: "02-28",
  }),
  "operation.winterViewingClose": time({
    group: "operation",
    label: "동절기 관람 종료 시각",
    description: "대관 시간과 별개로 안내 문구에 사용합니다.",
    defaultValue: "17:30",
  }),
  "operation.reviewPeriodText": text({
    group: "operation",
    label: "예상 심사기간 안내",
    description: "신청 완료 화면과 접수 알림에 표시합니다.",
    refs: ["[요구] 21장"],
    defaultValue: "3~7일",
    maxLength: 30,
    required: true,
  }),

  // ─── C. 교육실 접수기간 ───
  "schedule.bookingWindowMode": enumeration({
    group: "schedule",
    label: "접수기간 공개 방식",
    description: "신청기한 대신 접수기간으로 받는 공간(교육실)에 적용합니다.",
    refs: ["P-08", "AT-04"],
    requiredBeforeOpen: true,
    editPermission: "schedule.manage",
    defaultValue: "manual",
    options: [
      { value: "manual", label: "담당자가 직접 공개" },
      { value: "auto", label: "자동(오늘부터 N일)" },
    ],
  }),
  "schedule.bookingWindowAutoDays": integer({
    group: "schedule",
    label: "자동 공개 기간",
    description: "자동 방식일 때 오늘부터 며칠 뒤까지 신청을 받을지 정합니다.",
    refs: ["P-08"],
    editPermission: "schedule.manage",
    defaultValue: 14,
    min: 1,
    max: 90,
    unit: "일",
  }),
  "schedule.bookingWindowExtendDays": integer({
    group: "schedule",
    label: "연장 버튼 단위",
    description: "접수기간 화면의 연장 버튼을 누를 때 늘어나는 일수입니다.",
    editPermission: "schedule.manage",
    defaultValue: 7,
    min: 1,
    max: 30,
    unit: "일",
  }),

  // ─── D. 신청 규칙 ───
  "application.maxAdvanceMonths": integer({
    group: "application",
    label: "신청 가능 기간(최대 몇 개월 뒤까지)",
    description: "오늘부터 이 기간 안의 날짜만 신청할 수 있습니다. 예: 6이면 11월 24일에는 다음 해 5월 24일 이용분까지. 0이면 제한하지 않습니다. 이미 들어온 신청에는 영향이 없습니다.",
    defaultValue: 6,
    min: 0,
    max: 36,
    unit: "개월",
  }),
  "application.orgRegNoRequired": boolean({
    group: "application",
    label: "고유번호·사업자등록번호 입력",
    description: "필수가 아니면 번호 없는 신청은 단체 중복 여부를 심사자가 직접 확인합니다.",
    refs: ["P-03", "계획서 2.5"],
    defaultValue: false,
    trueLabel: "필수",
    falseLabel: "선택",
  }),
  "application.onePerOrgPerDay": boolean({
    group: "application",
    label: "같은 단체 같은 날 1건 제한",
    refs: ["BR-03"],
    defaultValue: true,
  }),
  "application.halfYearLimitEnabled": boolean({
    group: "application",
    label: "6개월 이용 횟수 제한",
    refs: ["P-03", "BR-04"],
    defaultValue: false,
  }),
  "application.halfYearLimitCount": integer({
    group: "application",
    label: "6개월 최대 횟수",
    refs: ["P-03", "BR-04"],
    defaultValue: 4,
    min: 1,
    max: 100,
    unit: "회",
  }),
  "application.halfYearLimitMethod": enumeration({
    group: "application",
    label: "6개월 산정 방식",
    refs: ["P-03"],
    defaultValue: "rolling",
    options: [
      { value: "rolling", label: "이용일 기준 최근 6개월" },
      { value: "calendarHalf", label: "반기(1~6월 / 7~12월)" },
    ],
  }),
  "application.halfYearLimitTarget": enumeration({
    group: "application",
    label: "횟수에 세는 대상",
    refs: ["P-03"],
    defaultValue: "confirmed",
    options: [
      { value: "submitted", label: "결제 완료된 신청(심사중 포함)" },
      { value: "confirmed", label: "예약확정·이용완료 건만" },
    ],
  }),
  "application.attachmentExtensions": list({
    group: "application",
    label: "첨부 허용 확장자",
    refs: ["[요구] 15장"],
    defaultValue: ["pdf", "hwp", "hwpx", "docx", "jpg", "png"],
    placeholder: "pdf, hwp, docx",
    item: z.string().regex(/^[a-z0-9]{1,10}$/, "확장자는 영문 소문자·숫자로 입력하세요(점 제외)."),
    normalize: (s) => s.replace(/^\./, "").toLowerCase(),
  }),
  "application.attachmentMaxMb": integer({
    group: "application",
    label: "첨부 파일당 최대 크기",
    defaultValue: 10,
    min: 1,
    max: 50,
    unit: "MB",
  }),
  "application.attachmentMaxCount": integer({
    group: "application",
    label: "첨부 최대 개수",
    defaultValue: 3,
    min: 0,
    max: 10,
    unit: "개",
  }),
  "application.revisionDeadlineDays": integer({
    group: "application",
    label: "보완 제출 기한",
    description: "기한이 지나면 신청을 종료하고 전액 환불합니다.",
    refs: ["P-14"],
    defaultValue: 3,
    min: 1,
    max: 30,
    unit: "일",
  }),

  // ─── F. 결제·환불 ───
  "payment.method": enumeration({
    requiredBeforeOpen: true,
    group: "payment",
    label: "결제 방식",
    description:
      "PG 연동 전에는 계좌이체로 운영합니다(신청 → 입금 → 담당자 입금 확인 → 심사·승인). 온라인 결제(PG)와 '신청자가 선택'은 토스페이먼츠 연동 키를 설정한 뒤 고를 수 있습니다. '신청자가 선택'이면 결제 화면에 카드 결제와 입금 계좌가 함께 나오고, 입금 기한은 계좌이체 입금 기한을 따릅니다.",
    refs: ["P-09"],
    defaultValue: "bankTransfer",
    options: [
      { value: "pg", label: "온라인 결제(PG)" },
      { value: "bankTransfer", label: "계좌이체(담당자 입금 확인)" },
      { value: "choice", label: "신청자가 선택(카드 결제·계좌이체)" },
    ],
  }),
  "payment.pgHoldMinutes": integer({
    // PG는 나중에 붙이므로 오픈 필수 항목에서 뺀다(PG 전환 때 확인)
    group: "payment",
    label: "결제 유효시간(PG)",
    description: "이 시간 안에 결제하지 않으면 신청을 취소하고 일정을 다시 엽니다.",
    refs: ["P-05"],
    defaultValue: 30,
    min: 5,
    max: 180,
    unit: "분",
  }),
  "payment.bankTransferHoldHours": integer({
    requiredBeforeOpen: true,
    group: "payment",
    label: "입금 기한(계좌이체)",
    refs: ["P-05"],
    defaultValue: 24,
    min: 1,
    max: 168,
    unit: "시간",
  }),
  "payment.bankAccountInfo": text({
    // 계좌이체가 기본이므로 오픈 전에 꼭 채운다(비어 있으면 이용자에게 "따로 안내"로 보인다)
    requiredBeforeOpen: true,
    group: "payment",
    label: "입금 계좌 안내",
    description: "계좌이체 방식일 때 신청자에게 보여줍니다. 예: ○○은행 000-000000-00 (예금주 전태일재단)",
    defaultValue: "",
    multiline: true,
    maxLength: 300,
  }),
  "payment.depositorNameGuide": text({
    group: "payment",
    label: "입금자명 안내 문구",
    description: "계좌이체 입금 화면·입금 안내 메일·나의 대관에 보여줍니다. {신청번호} {담당자} {단체명}은 신청 내용으로 바뀝니다.",
    defaultValue: "입금자명에 신청하신 분 이름을 적어주세요. (입금자명과 신청하신 분 이름이 다르면 확인이 어렵습니다.)",
    multiline: true,
    maxLength: 300,
  }),
  "payment.withdrawRefundPercent": percent({
    requiredBeforeOpen: true,
    group: "payment",
    label: "승인 전 철회 환불률",
    description: "결제 후 승인 전에 신청자가 철회할 때 돌려주는 비율입니다.",
    refs: ["P-15"],
    defaultValue: 100,
  }),
  "payment.refundTiers": refundTiers({
    group: "payment",
    label: "확정 후 취소 시점별 환불률",
    description: "예약확정 후 신청자가 취소할 때, 이용일까지 남은 기간에 따라 돌려주는 비율입니다. 어느 구간에도 들지 않으면 환불하지 않습니다. 이용자가 결제 전에 동의하는 규정입니다.",
    refs: ["P-06", "AT-09"],
    requiredBeforeOpen: true,
    // 취소·환불 정책: 이용예정일 전날까지 취소하면 전액, 당일 취소는 환불 없음
    defaultValue: [{ daysBefore: 1, percent: 100 }],
  }),
  "payment.postConfirmRefundMode": enumeration({
    group: "payment",
    label: "확정 후 취소 환불 처리",
    description: "반려·보완기한 만료에 따른 환불은 이 설정과 상관없이 항상 자동입니다.",
    refs: ["P-10"],
    defaultValue: "manual",
    options: [
      { value: "manual", label: "담당자 확인 후 환불" },
      { value: "auto", label: "자동 환불" },
    ],
  }),
  "payment.reviewDelayWarningDays": integer({
    group: "payment",
    label: "심사 지연 경고",
    description: "결제 후 이 기간이 지나도록 심사하지 않은 신청을 대시보드에 강조합니다.",
    defaultValue: 5,
    min: 1,
    max: 30,
    unit: "일",
  }),

  // ─── G. 알림 ───
  "notification.submitted": notificationChannel("신청 접수(입금 안내·입금 확인)", "both"),
  "notification.revisionRequested": notificationChannel("보완 요청", "both"),
  "notification.rejected": notificationChannel("반려·환불", "email"),
  "notification.approved": notificationChannel("승인·예약확정", "both"),
  "notification.cancelled": notificationChannel("취소·환불 결과", "both"),
  "notification.paymentDeadline": notificationChannel("입금 기한 임박(계좌이체)", "both"),
  "notification.preUse": notificationChannel("이용 전 안내", "email"),
  "notification.paymentDeadlineHours": integer({
    group: "notification",
    label: "입금 기한 임박 알림 시점",
    description: "입금 기한 몇 시간 전에 알릴지 정합니다.",
    defaultValue: 3,
    min: 1,
    max: 72,
    unit: "시간 전",
  }),
  "notification.preUseDays": integer({
    group: "notification",
    label: "이용 전 안내 시점",
    defaultValue: 2,
    min: 1,
    max: 14,
    unit: "일 전",
  }),
  "notification.staffEmails": list({
    group: "notification",
    label: "담당자 알림 수신 주소",
    description: "신청 접수·취소 알림을 받을 담당자 이메일입니다.",
    defaultValue: [],
    placeholder: "rental@taeil.org, staff@taeil.org",
    item: z.email("이메일 형식이 아닙니다."),
    normalize: (s) => s.toLowerCase(),
  }),

  // ─── H. 개인정보 ───
  "privacy.applicationRetentionYears": integer({
    group: "privacy",
    label: "신청 개인정보 보존기간",
    description: "기간이 지나면 신청자 개인정보를 삭제하거나 비식별화합니다. 법정 보존기간을 확인하고 정하세요.",
    refs: ["P-11"],
    defaultValue: 3,
    min: 1,
    max: 10,
    unit: "년",
  }),
  "privacy.attachmentRetentionYears": integer({
    group: "privacy",
    label: "첨부파일 보존기간",
    refs: ["P-11"],
    defaultValue: 1,
    min: 1,
    max: 10,
    unit: "년",
  }),
  "privacy.paymentRetentionYears": integer({
    group: "privacy",
    label: "결제·환불 기록 보존기간",
    description: "전자상거래 관련 법정 보존기간 이상으로 정하세요.",
    refs: ["P-11"],
    defaultValue: 5,
    min: 1,
    max: 10,
    unit: "년",
  }),

  // ─── 안내·규정 문구 ([요구] 11·12장) ───
  "content.heroHtml": text({
    group: "content",
    label: "첫 페이지 상단 안내 상자(HTML)",
    description:
      "첫 페이지 그림 위 흰 상자에 들어가는 내용입니다. 태그(<p> <h1> <span> <br> 등)와 class는 그대로 두고 글자만 고치면 됩니다. 허용하지 않는 태그·속성(script, style, onclick 등)은 화면에 넣을 때 자동으로 지워집니다. 비우면 상자를 숨깁니다.",
    defaultValue: "<p class=\"text-xs font-semibold tracking-[0.2em] text-brick\">SPACE RENTAL · 2026</p>\n<h1 class=\"mt-3 font-serif text-4xl leading-tight text-navy-deep sm:text-5xl\">모임의 뜻이<br><span class=\"text-brick-dark\">이어지는 공간</span></h1>\n<p class=\"mt-4 text-ink\">전태일기념관의 공간과 일정을 확인하고 온라인으로 대관을 신청하세요. 신청은 입금 후 담당자 심사를 거쳐 확정됩니다.</p>",
    multiline: true,
    maxLength: 3000,
  }),
  "content.guideNotice": text({
    group: "content",
    label: "대관 안내 추가 문구",
    description: "대관 안내 화면 상단에 표시합니다. 빈 줄로 문단을 나눕니다.",
    defaultValue: "귀중품과 물품의 분실·파손 책임은 이용 단체에 있습니다.",
    multiline: true,
    maxLength: 2000,
  }),
  "content.reviewMessageTemplates": text({
    group: "content",
    label: "반려·보완 요청 문구 모음",
    description:
      "신청 상세의 반려 사유·보완 요청 칸에서 골라 넣는 문구입니다. 문구 사이는 ---만 있는 줄로 나누고, 각 문구의 첫 줄은 목록에 보일 이름입니다. {일자} {공간} {신청번호} {단체명} {담당자}는 신청 내용으로 바뀝니다.",
    defaultValue: [
      "일정 중복",
      "안녕하세요, 전태일기념관입니다.",
      "",
      "먼저 저희 기념관에 관심을 갖고 신청해 주셔서 감사드립니다.",
      "안타깝게도 신청하신 일자({일자})는 다른 예약 일정과 중복되어 이용이 어려움을 안내해 드립니다.",
      "---",
      "운영 기준 변경(유료 대관 전환)",
      "안녕하세요, 전태일기념관입니다.",
      "신청하신 대관 건은 운영 기준 변경으로 인해 반려되었음을 안내해 드립니다.",
      "현재 기념관은 10월 15일 이용 건까지만 무료 대관 승인을 진행하고 있으며, 10월 15일부터는 '유료 대관'으로 전환되어 운영될 예정입니다.",
      "10월 15일 이후 대관은 결제시스템 구축 이후 신청 가능합니다.",
      "홈페이지를 통해 안내드리겠습니다.",
      "---",
      "회신 요청",
      "신청하신 {일자} {공간} 대관 신청 건으로 연락드렸으니 회신 부탁드립니다.",
      "회신이 늦어질 시 대관 신청이 취소될 수 있습니다.",
      "---",
      "신청 기한(7일 전) 미준수",
      "본 시설은 원활한 일정 조율과 행정 처리를 위해 이용일 기준 최소 7일 전까지 대관 신청을 완료해 주셔야 합니다.",
      "7일 이내에 임박하여 신청하실 경우, 담당자 확인 및 승인 처리가 불가하여 공간 이용이 어려울 수 있으니 이 점 양해 부탁드립니다.",
      "이용에 불이익이 없도록 반드시 일정을 확인하시어 기한 내에 신청해 주시기를 바랍니다. 감사합니다.",
    ].join("\n"),
    multiline: true,
    maxLength: 10000,
  }),
  "content.submitNotices": text({
    group: "content",
    label: "신청 전 확인 안내(팝업)",
    description: "신청서에서 '신청하기'를 누르면 뜨는 팝업의 안내 문구입니다. 한 줄에 한 항목씩 쓰고, 신청자가 확인 체크를 해야 신청됩니다. {입금기한}은 정책 설정의 입금 기한(예: 24시간)으로 바뀝니다. 비우면 팝업 없이 바로 신청됩니다.",
    defaultValue: [
      "1. 24시간 안에 입금하시면 담당자가 확인한 뒤 심사합니다. 반려되면 입금액 전액을 돌려드립니다.",
      "2. 신청하신 분과 입금자가 다른 경우, 입금자명을 신청하신 분 이름으로 입금해주세요.",
      "3. 담당자의 심사 후 반려될 수 있습니다.",
    ].join("\n"),
    multiline: true,
    maxLength: 2000,
  }),
  "content.homePopup": text({
    group: "content",
    label: "첫 페이지 알림 팝업",
    description: "대관 안내(첫 페이지)를 열면 뜨는 알림 창의 문구입니다. 빈 줄로 문단을 나눕니다. 첫 페이지를 열 때마다 뜹니다. 비우면 띄우지 않습니다.",
    defaultValue: "※ 계좌이체 외 결제방식(카드 등)은 테스트 중으로 이용할 수 없습니다. 계좌이체를 선택해 주세요.",
    multiline: true,
    maxLength: 2000,
  }),
  "content.submitExtraPopup": text({
    group: "content",
    label: "신청 시 추가 알림 팝업",
    description: "신청서에서 '신청 전 확인 안내' 팝업을 확인한 뒤, 신청이 제출되기 전에 한 번 더 뜨는 알림 창의 문구입니다. 비우면 띄우지 않습니다.",
    defaultValue: "※ 계좌이체 외 결제방식(카드 등)은 테스트 중으로 이용할 수 없습니다. 계좌이체를 선택해 주세요.",
    multiline: true,
    maxLength: 2000,
  }),
  "content.cardPaidPopup": text({
    group: "content",
    label: "카드 결제 완료 화면 알림 팝업",
    description: "카드(온라인) 결제를 마치고 '결제가 완료되어 신청이 접수되었습니다' 화면으로 돌아왔을 때 뜨는 알림 창의 문구입니다. 비우면 띄우지 않습니다.",
    defaultValue:
      "※ 계좌이체 외 결제방식(카드 등)으로 진행할 경우 본 신청접수 페이지에 \"결제가 완료되어 신청이 접수되었습니다\"로 표기되지만 실제로 결제는 되지 않으니 주의 바랍니다.",
    multiline: true,
    maxLength: 2000,
  }),
  "content.smsConsent": text({
    group: "content",
    label: "문자 수신 동의 안내",
    description: "신청서의 '문자(SMS) 수신 동의(선택)' 항목을 펼치면 보이는 설명입니다.",
    defaultValue: "대관 신청 접수, 입금 안내, 심사 결과, 이용 안내를 신청서에 적은 휴대전화로 문자(SMS·LMS)로 보내 드립니다.\n동의하지 않아도 신청할 수 있으며, 안내는 이메일로 받습니다.",
    multiline: true,
    maxLength: 2000,
  }),
  "content.privacyPolicy": text({
    group: "content",
    label: "개인정보 수집·이용 동의 전문",
    refs: ["[요구] 12·24장"],
    defaultValue:
      "수집 항목: 단체명, 고유번호·사업자등록번호, 담당자 이름·휴대전화·이메일, 행사 정보, 첨부파일\n이용 목적: 대관 신청 접수·심사, 결제·환불, 이용 안내\n보유 기간: 대관 종료 후 설정된 보존기간(법정 보존 자료는 관련 법령에 따름)\n동의를 거부할 수 있으나, 거부하면 대관 신청을 할 수 없습니다.",
    multiline: true,
    maxLength: 5000,
    required: true,
  }),
  "content.operationRules": text({
    group: "content",
    label: "대관 운영규정 전문",
    refs: ["[요구] 12장"],
    defaultValue:
      "1. 귀중품 및 물품의 분실·파손 책임은 이용 단체에 있습니다.\n2. PC·HDMI 등 장비를 임의로 변경하지 않습니다.\n3. 허가받지 않은 장비를 반입·변경하지 않습니다.\n4. 음식물(식사류)은 먹을 수 없습니다.\n5. 신청 내용과 다르게 사용하면 이용이 제한될 수 있습니다.",
    multiline: true,
    maxLength: 5000,
    required: true,
  }),
  "content.nightRules": text({
    group: "content",
    label: "야간 출입문 관리 규정 전문",
    refs: ["[요구] 11·12장"],
    defaultValue:
      "1. 야간 대관은 출입문 관리 담당자를 지정해야 합니다.\n2. 18:00 이전에 사용·철수 방법을 인계받아야 합니다.\n3. 종료 후 다른 이용자가 없으면 해당 층 전체 조명을 끕니다.",
    multiline: true,
    maxLength: 5000,
    required: true,
  }),
  "content.hallRules": text({
    group: "content",
    label: "공연장 이용 규정 전문",
    refs: ["[요구] 9·12장"],
    defaultValue: "1. 공연장 이용 전·후에 대표번호(02-318-0903~4)로 연락합니다.\n2. 무대 조명·음향 장비는 안내받은 방법으로만 사용합니다.\n3. 현수막은 500×90cm 규격만 걸 수 있습니다.",
    multiline: true,
    maxLength: 5000,
    required: true,
  }),

  // ─── 사업자 정보·약관 (결제대행사 심사: 사이트 아래쪽 사업자 정보와 약관·방침 공개) ───
  "business.name": text({ group: "business", label: "상호", defaultValue: "전태일기념관", maxLength: 100, required: true }),
  "business.representative": text({ group: "business", label: "대표자", defaultValue: "전순옥", maxLength: 50, required: true }),
  "business.regNo": text({ group: "business", label: "사업자등록번호", defaultValue: "214-82-72434", maxLength: 20, required: true }),
  "business.mailOrderNo": text({
    group: "business",
    label: "통신판매업 신고번호",
    description: "신고증에 적힌 번호(예: 제2026-서울종로-0000호)를 넣습니다. 비우면 표시하지 않습니다.",
    defaultValue: "제2026-서울종로-1552호",
    maxLength: 50,
  }),
  "business.address": text({ group: "business", label: "사업장 주소", defaultValue: "서울특별시 종로구 청계천로 105(관수동)", maxLength: 200, required: true }),
  "business.phone": text({ group: "business", label: "대표 전화", defaultValue: "02-318-0903~4", maxLength: 50, required: true }),
  "business.email": text({ group: "business", label: "대표 이메일", description: "비우면 표시하지 않습니다.", defaultValue: "taeil@taeil.org", maxLength: 100 }),
  "business.privacyOfficer": text({
    group: "business",
    label: "개인정보 보호책임자",
    description: "성명·직책·연락처를 적습니다. 개인정보처리방침의 {보호책임자} 자리에 들어갑니다.",
    defaultValue: "남두희(홍보담당) · 02-318-0903~4 · taeil@taeil.org",
    maxLength: 200,
    required: true,
  }),
  "business.terms": text({
    group: "business",
    label: "이용약관",
    description: "사이트 아래쪽 '이용약관' 화면에 표시합니다. 빈 줄로 문단을 나눕니다.",
    defaultValue: '제1조(목적)\n이 약관은 전태일기념관(이하 "기념관")이 운영하는 대관 신청 사이트(이하 "사이트")에서 기념관의 공간을 빌려 쓰는 서비스(이하 "대관")를 신청·결제·이용하는 데 필요한 조건과 절차를 정합니다.\n\n제2조(정의)\n1. "신청자"는 이 약관에 따라 사이트에서 대관을 신청하는 단체 또는 개인을 말합니다.\n2. "대관료"는 사이트에 공개한 요금표에 따라 정해지는 공간 이용 요금(부가가치세 포함)을 말합니다.\n3. "예약 확정"은 대관료 납부와 기념관의 심사 승인을 모두 마친 상태를 말합니다.\n\n제3조(약관의 게시와 변경)\n1. 기념관은 이 약관을 사이트 아래쪽 \'이용약관\'에 게시합니다.\n2. 기념관은 관련 법령을 어기지 않는 범위에서 약관을 바꿀 수 있으며, 바꾼 약관은 시행일 7일 전부터 사이트에 알립니다.\n\n제4조(대관 신청)\n1. 신청자는 사이트에서 공간·일시를 고르고 신청서를 작성해 대관을 신청합니다.\n2. 신청자는 신청서에 사실대로 적어야 하며, 사실과 다르게 적어 생긴 불이익은 신청자가 집니다.\n3. 신청은 정책 설정에서 정한 기간 안의 날짜에 대해서만 할 수 있습니다.\n\n제5조(대관료와 결제)\n1. 대관료는 사이트의 \'공간과 요금\'에 공개한 금액으로 하며, 감면 대상은 증빙을 확인한 뒤 감면합니다.\n2. 신청자는 신청 후 안내한 기한 안에 대관료를 결제(또는 입금)해야 하며, 기한 안에 결제하지 않으면 신청이 자동으로 취소됩니다.\n3. 현금영수증·세금계산서는 신청서에서 요청하면 발행합니다.\n\n제6조(심사와 예약 확정)\n1. 기념관은 결제가 확인된 신청을 심사해 승인하거나 반려합니다.\n2. 신청 목적이 기념관의 설립 취지에 어긋나거나, 일정이 겹치거나, 운영규정을 지킬 수 없다고 판단되는 경우 반려할 수 있습니다.\n3. 반려된 신청의 대관료는 전액 환불합니다.\n\n제7조(취소와 환불)\n신청 철회, 예약 확정 후 취소, 기념관 사정에 따른 취소의 환불 기준은 사이트 아래쪽 \'취소·환불 정책\'에 따릅니다.\n\n제8조(이용자의 의무)\n1. 이용자는 대관 운영규정과 공간별 이용 규정을 지켜야 합니다.\n2. 이용자는 승인받은 목적·시간·인원 범위 안에서만 공간을 사용해야 합니다.\n3. 이용자의 잘못으로 시설·장비가 훼손되면 이용자가 원상복구하거나 손해를 배상해야 합니다.\n\n제9조(이용 제한)\n기념관은 이용자가 신청 내용과 다르게 공간을 쓰거나 운영규정을 어긴 경우 이용을 중지하거나 이후 신청을 제한할 수 있습니다.\n\n제10조(책임의 제한)\n1. 천재지변, 정전, 감염병 확산에 따른 행정명령 등 기념관이 막을 수 없는 사유로 대관을 할 수 없게 된 경우 기념관은 대관료를 전액 환불하며, 그 밖의 손해는 책임지지 않습니다.\n2. 이용자가 가져온 귀중품과 물품의 분실·파손 책임은 이용자에게 있습니다.\n\n제11조(개인정보 보호)\n기념관은 대관 신청에 필요한 최소한의 개인정보만 수집하며, 사이트 아래쪽 \'개인정보처리방침\'에 따라 처리합니다.\n\n제12조(분쟁 해결)\n이 약관과 대관에 관한 분쟁은 대한민국 법을 따르며, 소송이 필요한 경우 민사소송법에 따른 관할 법원에서 해결합니다.\n\n부칙\n이 약관은 사이트에 게시한 날부터 시행합니다.',
    multiline: true,
    maxLength: 20000,
    required: true,
  }),
  "business.privacyPolicy": text({
    group: "business",
    label: "개인정보처리방침",
    description:
      "사이트 아래쪽 '개인정보처리방침' 화면에 표시합니다. {상호} {보호책임자} {신청보존기간} {첨부보존기간} {결제보존기간}은 이 화면과 개인정보 설정의 값으로 바뀝니다.",
    defaultValue: '{상호}(이하 "기념관")은 「개인정보 보호법」에 따라 대관 신청자의 개인정보를 보호하고 관련 고충을 원활하게 처리하기 위해 다음과 같이 개인정보처리방침을 둡니다.\n\n1. 처리 목적\n대관 신청 접수와 심사, 대관료 결제·환불, 현금영수증·세금계산서 발행, 이용 안내와 연락, 분쟁 처리와 법령상 의무 이행\n\n2. 처리 항목\n- 필수: 단체명, 고유번호·사업자등록번호, 담당자 이름·휴대전화·이메일, 행사명·목적·예상 인원, 나의 대관 비밀번호(암호화 저장)\n- 선택: 첨부파일(감면 증빙 등), 현금영수증 번호, 세금계산서 발행 정보(사업자등록번호·상호·대표자·이메일·주소), 문자 수신 동의\n- 자동 수집: 접속 IP, 브라우저 정보, 처리 기록\n- 온라인 결제 시: 결제 승인번호 등 결제 기록(카드번호는 결제대행사가 처리하며 기념관은 저장하지 않습니다)\n\n3. 보유 기간\n- 신청 개인정보: 대관 종료 후 {신청보존기간}\n- 첨부파일: 대관 종료 후 {첨부보존기간}\n- 결제·환불 기록: {결제보존기간}(「전자상거래 등에서의 소비자보호에 관한 법률」에 따른 보존 기간 이상)\n보유 기간이 지나면 지체 없이 파기하거나 알아볼 수 없게 처리합니다.\n\n4. 제3자 제공\n기념관은 법령에 근거가 있거나 정보주체가 동의한 경우 외에는 개인정보를 제3자에게 제공하지 않습니다.\n\n5. 처리 위탁\n- 서버 운영·이메일 발송: Amazon Web Services\n- 온라인 결제 처리(온라인 결제를 이용하는 경우): 토스페이먼츠 주식회사\n위탁 계약 시 개인정보가 안전하게 관리되도록 필요한 사항을 정하고 감독합니다.\n\n6. 파기 절차와 방법\n보유 기간이 지난 개인정보는 자동 처리로 삭제하거나 비식별화하며, 종이 문서는 분쇄하거나 소각합니다.\n\n7. 정보주체의 권리\n정보주체는 언제든지 자신의 개인정보 열람·정정·삭제·처리정지를 요구할 수 있으며, \'나의 대관\'에서 신청 내용을 확인하거나 아래 연락처로 요청할 수 있습니다.\n\n8. 안전성 확보 조치\n관리자 2단계 인증과 권한별 접근 통제, 비밀번호 암호화 저장, 전송 구간 암호화(HTTPS), 접근·처리 기록 보관, 내려받는 파일 암호 설정\n\n9. 개인정보 보호책임자\n{보호책임자}\n\n10. 권익 침해 구제\n개인정보분쟁조정위원회(1833-6972), 개인정보침해신고센터(118), 대검찰청(1301), 경찰청(182)에 분쟁 해결이나 상담을 신청할 수 있습니다.\n\n11. 시행일\n이 개인정보처리방침은 사이트에 게시한 날부터 적용합니다.',
    multiline: true,
    maxLength: 20000,
    required: true,
  }),
  "business.refundPolicyExtra": text({
    group: "business",
    label: "취소·환불 정책 추가 안내(선택)",
    description: "'취소·환불 정책' 화면 맨 아래 '추가 안내'에 표시합니다. 비우면 표시하지 않습니다.",
    defaultValue: "",
    multiline: true,
    maxLength: 5000,
  }),
} satisfies Record<string, AnySettingDefinition>;

export type SettingKey = keyof typeof settingDefinitions;
export type SettingValue<K extends SettingKey> =
  (typeof settingDefinitions)[K] extends SettingDefinition<infer T> ? T : never;
export type SettingValues = { [K in SettingKey]: SettingValue<K> };

export const settingKeys = Object.keys(settingDefinitions) as SettingKey[];

export function isSettingKey(key: string): key is SettingKey {
  return Object.hasOwn(settingDefinitions, key);
}

export function getDefinition<K extends SettingKey>(key: K): SettingDefinition<SettingValue<K>> {
  return settingDefinitions[key] as unknown as SettingDefinition<SettingValue<K>>;
}
