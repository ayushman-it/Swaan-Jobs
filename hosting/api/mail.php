<?php
declare(strict_types=1);
if (!defined('SWAAN_API')) { http_response_code(404); exit; }

/**
 * Loads private SMTP settings from swaan-private/mail.json (outside public_html).
 * Never commit mail.json or expose credentials in Expo public config.
 */
function mailConfig(): ?array {
    static $cached = false;
    static $config = null;
    if ($cached) return $config;
    $cached = true;
    $path = storage().'/mail.json';
    if (!is_file($path) || !is_readable($path)) return null;
    $raw = file_get_contents($path);
    if ($raw === false) return null;
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        error_log('Swaan Jobs mail.json is invalid JSON');
        return null;
    }
    $host = is_string($data['host'] ?? null) ? strtolower(trim($data['host'])) : '';
    $port = isset($data['port']) ? (int)$data['port'] : 465;
    $username = is_string($data['username'] ?? null) ? trim($data['username']) : '';
    $password = is_string($data['password'] ?? null) ? $data['password'] : '';
    $from = is_string($data['from'] ?? null) && trim($data['from']) !== '' ? trim($data['from']) : $username;
    $fromName = is_string($data['fromName'] ?? null) && trim($data['fromName']) !== '' ? trim($data['fromName']) : 'Swaan Jobs';
    $encryption = is_string($data['encryption'] ?? null) ? strtolower(trim($data['encryption'])) : ($port === 465 ? 'ssl' : 'tls');
    if (in_array($host, ['smtp.gmail.com', 'smtp.googlemail.com'], true)) {
        $password = preg_replace('/\s+/', '', $password) ?? '';
    }
    if (!$host || !preg_match('/^[a-z0-9.-]+$/D', $host) || $port < 1 || $port > 65535 ||
        !$username || !$password || !filter_var($from, FILTER_VALIDATE_EMAIL) ||
        !in_array($encryption, ['ssl', 'tls'], true)) {
        error_log('Swaan Jobs mail.json is incomplete');
        return null;
    }
    $config = [
        'host' => $host,
        'port' => $port,
        'encryption' => $encryption,
        'username' => $username,
        'password' => $password,
        'from' => $from,
        'fromName' => str_replace(["\r", "\n"], '', $fromName),
    ];
    return $config;
}

function smtpRead($socket): array {
    $lines = [];
    while (($line = fgets($socket, 2048)) !== false) {
        $lines[] = $line;
        if (preg_match('/^\d{3} /', $line)) break;
    }
    $last = end($lines);
    $code = is_string($last) && strlen($last) >= 3 ? (int)substr($last, 0, 3) : 0;
    return [$code, implode('', $lines)];
}

function smtpCommand($socket, string $command, array $expected): bool {
    if (fwrite($socket, $command."\r\n") === false) return false;
    [$code] = smtpRead($socket);
    return in_array($code, $expected, true);
}

function smtpHeaderText(string $value): string {
    $clean = str_replace(["\r", "\n"], ' ', $value);
    if (preg_match('/[^\x20-\x7e]/', $clean)) {
        return '=?UTF-8?B?'.base64_encode($clean).'?=';
    }
    return $clean;
}

function sendSmtpMail(array $cfg, string $to, string $subject, string $body): bool {
    $to = trim(str_replace(["\r", "\n"], '', $to));
    if (!filter_var($to, FILTER_VALIDATE_EMAIL)) return false;
    $host = $cfg['host'];
    $remote = ($cfg['encryption'] === 'ssl' ? 'ssl://' : 'tcp://').$host.':'.$cfg['port'];
    $context = stream_context_create([
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
            'peer_name' => $host,
        ],
    ]);
    $socket = @stream_socket_client($remote, $errno, $errstr, 10, STREAM_CLIENT_CONNECT, $context);
    if (!$socket) {
        error_log('Swaan Jobs SMTP connect failed (code '.$errno.')');
        return false;
    }
    stream_set_timeout($socket, 10);
    try {
        [$greet] = smtpRead($socket);
        if ($greet !== 220) {
            error_log('Swaan Jobs SMTP bad greeting');
            return false;
        }
        $ehloHost = preg_replace('/[^a-zA-Z0-9.-]/', '', (string)($_SERVER['SERVER_NAME'] ?? 'localhost')) ?: 'localhost';
        if (!smtpCommand($socket, 'EHLO '.$ehloHost, [250])) {
            error_log('Swaan Jobs SMTP EHLO failed');
            return false;
        }
        if ($cfg['encryption'] === 'tls') {
            if (!smtpCommand($socket, 'STARTTLS', [220])) {
                error_log('Swaan Jobs SMTP STARTTLS failed');
                return false;
            }
            if (!stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                error_log('Swaan Jobs SMTP TLS handshake failed');
                return false;
            }
            if (!smtpCommand($socket, 'EHLO '.$ehloHost, [250])) {
                error_log('Swaan Jobs SMTP post-TLS EHLO failed');
                return false;
            }
        }
        if (!smtpCommand($socket, 'AUTH LOGIN', [334]) ||
            !smtpCommand($socket, base64_encode($cfg['username']), [334]) ||
            !smtpCommand($socket, base64_encode($cfg['password']), [235])) {
            error_log('Swaan Jobs SMTP authentication failed');
            return false;
        }
        if (!smtpCommand($socket, 'MAIL FROM:<'.$cfg['from'].'>', [250]) ||
            !smtpCommand($socket, 'RCPT TO:<'.$to.'>', [250, 251]) ||
            !smtpCommand($socket, 'DATA', [354])) {
            error_log('Swaan Jobs SMTP envelope rejected');
            return false;
        }
        $domain = substr(strrchr($cfg['from'], '@') ?: '@swaanjobs.local', 1);
        $fromHeader = smtpHeaderText($cfg['fromName']).' <'.$cfg['from'].'>';
        $normalized = str_replace(["\r\n", "\r"], "\n", $body);
        $stuffed = preg_replace('/^\./m', '..', $normalized) ?? $normalized;
        $crlfBody = str_replace("\n", "\r\n", $stuffed);
        $message = implode("\r\n", [
            'From: '.$fromHeader,
            'To: <'.$to.'>',
            'Subject: '.smtpHeaderText($subject),
            'Date: '.date(DATE_RFC2822),
            'Message-ID: <'.bin2hex(random_bytes(16)).'@'.$domain.'>',
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: 8bit',
            '',
            $crlfBody,
            '.',
        ]);
        if (!smtpCommand($socket, $message, [250])) {
            error_log('Swaan Jobs SMTP message rejected');
            return false;
        }
        @fwrite($socket, "QUIT\r\n");
        return true;
    } finally {
        fclose($socket);
    }
}
