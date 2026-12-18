<?php // 옛 홈페이지 주소(Alumni) → 새 페이지. 카페24 서버에서만 동작합니다.
header('Location: ../member.html?tab=alumni', true, 301);
exit;
