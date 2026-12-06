export const default_support_terms_version = "builtin-v1";
// Public static document. Keep the original API route available for compatibility and rollback.
export const default_support_terms_url = "https://www.shiftmate.co.kr/support-board-terms";
export const default_support_terms_route = "/support-board/terms";

// Update the version whenever the terms text changes so users can review it again.
export const default_support_terms_html = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>게시판 이용규칙 | ShiftMate</title>
  <style>
    :root { color-scheme: light dark; }
    body {
      margin: 0;
      background: Canvas;
      color: CanvasText;
      font: 1rem/1.75 system-ui, sans-serif;
      word-break: keep-all;
      overflow-wrap: anywhere;
    }
    main { max-inline-size: 42rem; margin-inline: auto; padding: clamp(1.25rem, 5vw, 3rem); }
    h1 { font-size: 1.75rem; line-height: 1.25; margin: 0 0 2rem; }
    h2 { font-size: 1.125rem; line-height: 1.4; margin: 1.75rem 0 0.5rem; }
    p, ul { margin: 0 0 0.75rem; }
    ul { padding-inline-start: 1.25rem; }
    li + li { margin-block-start: 0.375rem; }
  </style>
</head>
<body>
  <main>
    <h1>ShiftMate 게시판 이용규칙</h1>
    <h2>문의의 공개 범위</h2>
    <p>게시판은 ShiftMate 오류 신고, 기능 문의, 개선 제안에 이용할 수 있습니다. 비공개 문의는 작성자와 운영자가 볼 수 있습니다. 공개를 요청한 글은 운영자가 승인하면 로그인 사용자에게 익명으로 표시됩니다. 추가 설명은 비공개이며, 공식 답변은 운영자가 공개로 지정한 경우에 공개 글에 표시됩니다.</p>
    <h2>올릴 수 없는 내용</h2>
    <ul>
      <li>전화번호, 비밀번호, 환자 정보 등 본인이나 타인의 개인정보와 민감정보</li>
      <li>위협, 괴롭힘, 혐오 표현, 성적으로 노골적인 내용, 불법 콘텐츠</li>
      <li>관련 없는 광고와 반복 도배</li>
    </ul>
    <h2>신고와 운영 조치</h2>
    <p>공개 글과 답변을 신고하고 작성자를 숨길 수 있습니다. 운영자는 신고와 규칙 위반을 검토해 글이나 답변을 숨기거나 글쓰기를 제한할 수 있습니다. 작성자는 내 문의에서 글을 철회할 수 있습니다.</p>
    <h2>회원 탈퇴</h2>
    <p>회원 탈퇴가 완료되면 작성자 계정과 문의의 연결을 제거합니다. 이미 공개된 글과 공개 답변은 익명으로 표시되며, 비공개 문의와 대화에는 기존 공개 범위가 적용됩니다.</p>
  </main>
</body>
</html>`;
