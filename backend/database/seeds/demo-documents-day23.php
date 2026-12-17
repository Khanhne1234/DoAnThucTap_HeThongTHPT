<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli' || getenv('THPT_SEED_DEMO') !== '1') exit(1);
require_once __DIR__ . '/demo-target.php';
$db = demoTarget();
try {
    $db->exec("SET time_zone='+07:00'");
    $db->beginTransaction();
    if (!$db->query('SELECT id FROM school_operation_lock WHERE id=1 FOR UPDATE')->fetchColumn()) {
        throw new RuntimeException('School operation lock unavailable');
    }
    $marker = 'demo23:documents-and-leave-v1';
    $check = $db->prepare('SELECT 1 FROM catalog_seed_state WHERE id=?');
    $check->execute([$marker]);
    if ($check->fetchColumn()) {
        $db->commit();
        echo "Day 23 demo: existing documents, forms and edits preserved.\n";
        exit(0);
    }
    $actor = $db->query("SELECT u.id FROM users u JOIN user_roles ur ON ur.user_id=u.id
        JOIN roles r ON r.id=ur.role_id AND r.code='ACADEMIC_AFFAIRS'
        WHERE u.username='demo.academic' AND u.is_active=1 LIMIT 1")->fetchColumn();
    if (!$actor) throw new RuntimeException('Active demo academic actor missing');
    $now = (new DateTimeImmutable('now', new DateTimeZone('Asia/Ho_Chi_Minh')))->format('Y-m-d H:i:s');
    $doc = $db->prepare('INSERT INTO administrative_documents(created_by) VALUES(?)');
    $version = $db->prepare("INSERT INTO administrative_document_versions
        (document_id,version,title,type,audience,content,state,created_by,updated_by,published_by,published_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)");
    $doc->execute([$actor]);
    $rules = (int)$db->lastInsertId();
    $version->execute([$rules,1,'Nội quy học sinh — Mẫu minh họa','rules','family',
        'Mẫu minh họa hư cấu: học sinh và gia đình phối hợp với nhà trường, tôn trọng giờ học và giữ gìn môi trường học tập.',
        'published',$actor,$actor,$actor,$now]);
    $version->execute([$rules,2,'Nội quy học sinh — Mẫu minh họa','rules','family',
        'Bản nháp hư cấu để minh họa lịch sử phiên bản; chưa áp dụng.',
        'draft',$actor,$actor,null,null]);
    $doc->execute([$actor]);
    $staff = (int)$db->lastInsertId();
    $version->execute([$staff,1,'Hướng dẫn nhân sự — Mẫu minh họa','administrative','staff',
        'Tài liệu nội bộ hư cấu để kiểm thử đối tượng phát hành.',
        'published',$actor,$actor,$actor,$now]);
    $templateCount = (int)$db->query('SELECT COUNT(*) FROM leave_form_versions')->fetchColumn();
    if ($templateCount === 0) {
        $db->prepare('INSERT INTO leave_form_versions(revision,title,instructions,created_by) VALUES(1,?,?,?)')
            ->execute(['Đơn xin nghỉ học — Mẫu minh họa','Nhập khoảng ngày và lý do. Đơn được tiếp nhận không đồng nghĩa đã được phê duyệt.',$actor]);
    }
    $db->prepare('INSERT INTO catalog_seed_state(id) VALUES (?)')->execute([$marker]);
    $db->commit();
    echo "Day 23 demo: two documents and " . ($templateCount === 0 ? 'one new' : 'existing') . " form template; no submissions created.\n";
} catch (Throwable $error) {
    if ($db->inTransaction()) $db->rollBack();
    fwrite(STDERR, 'Day 23 demo failed: ' . ($error instanceof PDOException ? 'database operation' : $error->getMessage()) . PHP_EOL);
    exit(1);
}
