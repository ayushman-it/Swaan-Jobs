<?php
declare(strict_types=1);
if (!defined('SWAAN_API')) { http_response_code(404); exit; }

function storage(): string {
    $root=getenv('SWAAN_PRIVATE_DIR');
    if (!$root) {
        $public=__DIR__;
        while (basename($public)!=='public_html' && dirname($public)!==$public) $public=dirname($public);
        if (basename($public)!=='public_html') respond(503,['error'=>'Private storage unavailable']);
        $root=dirname($public).'/swaan-private';
    }
    if (!is_dir($root) && !mkdir($root,0700,true) && !is_dir($root)) respond(503,['error'=>'Storage unavailable']);
    $real=realpath($root);
    if (!$real || str_starts_with($real,realpath($_SERVER['DOCUMENT_ROOT']).DIRECTORY_SEPARATOR)
        || $real===realpath($_SERVER['DOCUMENT_ROOT'])) respond(503,['error'=>'Invalid storage path']);
    return $real;
}

function db(): PDO {
    static $pdo;
    if ($pdo) return $pdo;
    $pdo=new PDO('sqlite:'.storage().'/swaan.sqlite',null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
    $pdo->exec('PRAGMA busy_timeout=4000');
    $pdo->exec('CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY, email TEXT UNIQUE, password_hash TEXT NOT NULL,
        state TEXT, revision INTEGER NOT NULL DEFAULT 0, updated_at TEXT)');
    $pdo->exec('CREATE TABLE IF NOT EXISTS courses (
        id TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL,
        kind TEXT NOT NULL, bytes INTEGER NOT NULL, created TEXT DEFAULT CURRENT_TIMESTAMP,
        archived INTEGER NOT NULL DEFAULT 0, FOREIGN KEY(owner) REFERENCES accounts(id))');
    if(PHP_SAPI==='cli-server' && getenv('SWAAN_TEST_MAILBOX')==='1' && in_array($_SERVER['REMOTE_ADDR']??'', ['127.0.0.1','::1'],true)) $pdo->prepare('INSERT OR IGNORE INTO accounts(id,email,password_hash) VALUES (?,?,?)')
        ->execute(['demo','demo@swaanjobs.test','$2y$12$j0bqcuaf8lywNp.fD9uo7OgWQcC.I6Q8TRT2AKzx85coaEew0b3da']);
    return $pdo;
}

function courses(string $owner,string $method): never {
    $db=db();
    $id=$_GET['id']??'';
    if (!is_string($id) || ($id!=='' && !preg_match('/^[a-f0-9]{32}$/D',$id))) respond(400,['error'=>'Invalid course']);
    if ($id!=='') {
        $q=$db->prepare('SELECT * FROM courses WHERE owner=? AND id=?');
        $q->execute([$owner,$id]);
        $row=$q->fetch(PDO::FETCH_ASSOC);
        if (!$row) respond(404,['error'=>'Course not found']);
        if ($method==='GET' && !$row['archived']) {
            $path=storage().'/'.$id.'.bin';
            if (!is_file($path)) respond(404,['error'=>'Material unavailable']);
            session_write_close();
            header('Content-Type: application/octet-stream');
            header('Content-Disposition: attachment; filename="lesson.'.$row['kind'].'"');
            header('Content-Length: '.$row['bytes']);
            readfile($path);
            exit;
        }
        if (!in_array($method,['DELETE','PUT'],true)) respond(405,['error'=>'Unsupported operation']);
        $db->prepare('UPDATE courses SET archived=? WHERE owner=? AND id=?')->execute([(int)($method==='DELETE'),$owner,$id]);
    } elseif ($method==='POST') {
        $title=is_string($_POST['title']??null)?trim($_POST['title']):'';
        $description=is_string($_POST['description']??null)?trim($_POST['description']):'';
        $file=$_FILES['material']??null;
        if (!$title || strlen($title)>180 || strlen($description)>2000 || !preg_match('//u',$title.$description))
            respond(422,['error'=>'Enter a short course title and description']);
        if (!$file || $file['error']!==UPLOAD_ERR_OK || $file['size']<1 || $file['size']>20*1024*1024 || !is_uploaded_file($file['tmp_name']))
            respond(422,['error'=>'Choose a PDF or MP4 up to 20 MB within the hosting limit']);
        $type=(new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
        $ext=['application/pdf'=>'pdf','video/mp4'=>'mp4'][$type]??'';
        if (!$ext || strtolower(pathinfo($file['name'],PATHINFO_EXTENSION))!==$ext)
            respond(415,['error'=>'Only PDF or MP4 material is accepted']);
        $db->exec('BEGIN IMMEDIATE');
        $quota=$db->prepare('SELECT COALESCE(SUM(bytes),0) AS used,COUNT(*) AS total FROM courses WHERE owner=?');
        $quota->execute([$owner]);
        $usage=$quota->fetch(PDO::FETCH_ASSOC);
        if ($usage['used']+$file['size']>100*1024*1024 || $usage['total']>=100) respond(409,['error'=>'Storage limit reached']);
        $id=bin2hex(random_bytes(16));
        $path=storage().'/'.$id.'.bin';
        if (!move_uploaded_file($file['tmp_name'],$path)) respond(503,['error'=>'Upload failed']);
        try {
            $db->prepare('INSERT INTO courses(id,owner,title,description,kind,bytes) VALUES(?,?,?,?,?,?)')
                ->execute([$id,$owner,$title,$description,$ext,$file['size']]);
            $db->exec('COMMIT');
        } catch (Throwable $e) { unlink($path); throw $e; }
    } elseif ($method!=='GET') respond(405,['error'=>'Unsupported operation']);
    $q=$db->prepare('SELECT id,title,description,kind,bytes,created,archived FROM courses WHERE owner=? ORDER BY created DESC');
    $q->execute([$owner]);
    respond(200,['courses'=>$q->fetchAll(PDO::FETCH_ASSOC)]);
}
