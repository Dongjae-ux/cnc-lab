<?php // 옛 홈페이지 주소(Papers) → 새 페이지. 카페24 서버에서만 동작합니다.
header('Location: ../publication.html?tab=journal', true, 301);
exit;
