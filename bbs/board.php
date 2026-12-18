<?php // 옛 게시판 주소(board.php?tbl=bbs51..54) → 새 Board 페이지. 카페24 서버에서만 동작합니다.
$map = array('bbs51' => 'notice', 'bbs52' => 'activity', 'bbs53' => 'news', 'bbs54' => 'news');
$tbl = isset($_GET['tbl']) ? $_GET['tbl'] : '';
$tab = isset($map[$tbl]) ? $map[$tbl] : 'notice';
header('Location: ../board.html?tab=' . $tab, true, 301);
exit;
