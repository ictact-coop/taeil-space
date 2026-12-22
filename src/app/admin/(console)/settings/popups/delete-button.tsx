"use client";

/** 삭제 전에 한 번 더 묻는 제출 버튼 */
export function DeleteButton() {
  return (
    <button
      type="submit"
      className="btn-secondary mt-3 border-danger text-danger"
      onClick={(e) => {
        if (!window.confirm("이 팝업을 삭제할까요? 되돌릴 수 없습니다.")) e.preventDefault();
      }}
    >
      삭제
    </button>
  );
}
