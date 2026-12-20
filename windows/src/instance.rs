// Версия: 1.0 (20.12) — одно окно на пользователя (PLAN_WINDOWS.md, этапы 1 и 3). С треем приложение живёт после закрытия окна, поэтому второй запуск
// (ярлык, автозапуск) не должен создавать второй процесс со вторым планировщиком напоминаний и вторым значком: он находит уже работающий и просит его
// показать окно. Замок — локальный TCP-порт 127.0.0.1 (только std, без системных вызовов): кто занял порт, тот первый; второй стучится на порт и
// получает ответ «LT-OK». Если порт занят чужой программой (ответа нет), приложение работает как раньше — без замка.
// Сеть наружу не затрагивается: порт слушает только петлевой адрес.

use std::io::{Read, Write};
use std::net::{SocketAddr, TcpListener, TcpStream};
use std::time::{Duration, Instant};

/// Порт замка (локальный). Если когда-нибудь займётся чужой программой — приложение просто не получит замок.
pub const PORT: u16 = 47653;
const HELLO_SHOW: &[u8] = b"LT-SHOW\n";
const HELLO_PING: &[u8] = b"LT-PING\n";
const REPLY: &[u8] = b"LT-OK\n";

pub enum Role {
    /// Мы первые: держим порт, его нужно слушать (`serve`).
    Primary(TcpListener),
    /// Уже работает другой экземпляр, он оповещён; этому процессу пора завершиться.
    Secondary,
    /// Замка нет (порт занят не нами или не удалось открыть): работаем без него.
    NoLock,
}

pub fn local_addr(port: u16) -> SocketAddr {
    SocketAddr::from(([127, 0, 0, 1], port))
}

/// Пробует занять адрес. Занят — Err.
pub fn try_primary(addr: SocketAddr) -> std::io::Result<TcpListener> {
    TcpListener::bind(addr)
}

/// Стучится в уже работающий экземпляр. `show` — просить показать окно (запуск вручную); без него — только убедиться, что он есть (автозапуск в трей).
/// true — на другом конце наше приложение и оно ответило.
pub fn signal_existing(addr: SocketAddr, show: bool) -> bool {
    let Ok(mut s) = TcpStream::connect_timeout(&addr, Duration::from_millis(700)) else { return false };
    let _ = s.set_read_timeout(Some(Duration::from_millis(1500)));
    let _ = s.set_write_timeout(Some(Duration::from_millis(700)));
    if s.write_all(if show { HELLO_SHOW } else { HELLO_PING }).is_err() {
        return false;
    }
    let mut buf = [0u8; 16];
    let mut got = 0;
    while got < buf.len() {
        match s.read(&mut buf[got..]) {
            Ok(0) => break,
            Ok(n) => {
                got += n;
                if buf[..got].contains(&b'\n') {
                    break;
                }
            }
            Err(_) => break,
        }
    }
    &buf[..got] == REPLY
}

/// Определяет роль этого процесса. `retry` > 0 (запуск сразу после обновления: старый экземпляр ещё закрывается) — ждём освобождения порта до этого времени.
pub fn acquire(addr: SocketAddr, show: bool, retry: Duration) -> Role {
    let deadline = Instant::now() + retry;
    loop {
        match try_primary(addr) {
            Ok(l) => return Role::Primary(l),
            Err(_) => {
                if retry.is_zero() {
                    return if signal_existing(addr, show) { Role::Secondary } else { Role::NoLock };
                }
                if Instant::now() >= deadline {
                    return Role::NoLock; // старый экземпляр так и не закрылся: лучше работать без замка, чем не запуститься
                }
                std::thread::sleep(Duration::from_millis(300));
            }
        }
    }
}

/// Слушает порт в фоновом потоке. `on_show` вызывается, когда второй запуск попросил показать окно.
pub fn serve(listener: TcpListener, on_show: impl Fn() + Send + 'static) {
    let _ = std::thread::Builder::new().name("single-instance".to_string()).spawn(move || {
        for conn in listener.incoming() {
            let Ok(mut s) = conn else { continue };
            let _ = s.set_read_timeout(Some(Duration::from_millis(1000)));
            let mut buf = [0u8; 16];
            let mut got = 0;
            while got < buf.len() {
                match s.read(&mut buf[got..]) {
                    Ok(0) => break,
                    Ok(n) => {
                        got += n;
                        if buf[..got].contains(&b'\n') {
                            break;
                        }
                    }
                    Err(_) => break,
                }
            }
            let hello = &buf[..got];
            if hello == HELLO_SHOW || hello == HELLO_PING {
                let _ = s.write_all(REPLY);
                if hello == HELLO_SHOW {
                    on_show();
                }
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;

    fn free_addr() -> SocketAddr {
        // порт 0: система выберет свободный; адрес берём у слушателя
        let l = TcpListener::bind(local_addr(0)).unwrap();
        let a = l.local_addr().unwrap();
        drop(l);
        a
    }

    #[test]
    fn first_is_primary_second_is_told_to_exit() {
        let addr = free_addr();
        let Role::Primary(listener) = acquire(addr, true, Duration::ZERO) else { panic!("первый должен занять порт") };
        let shown = Arc::new(AtomicUsize::new(0));
        let counter = Arc::clone(&shown);
        serve(listener, move || {
            counter.fetch_add(1, Ordering::SeqCst);
        });
        assert!(matches!(acquire(addr, true, Duration::ZERO), Role::Secondary));
        assert!(matches!(acquire(addr, false, Duration::ZERO), Role::Secondary), "запуск в трей окно не показывает");
        std::thread::sleep(Duration::from_millis(200));
        assert_eq!(shown.load(Ordering::SeqCst), 1);
    }

    #[test]
    fn foreign_listener_does_not_block_start() {
        let addr = free_addr();
        let foreign = TcpListener::bind(addr).unwrap(); // чужая программа: принимает, но молчит
        let _keep = std::thread::spawn(move || {
            for c in foreign.incoming() {
                drop(c);
            }
        });
        assert!(matches!(acquire(addr, true, Duration::ZERO), Role::NoLock));
    }

    #[test]
    fn waits_for_old_instance_after_update() {
        let addr = free_addr();
        let old = TcpListener::bind(addr).unwrap();
        let closer = std::thread::spawn(move || {
            std::thread::sleep(Duration::from_millis(400));
            drop(old);
        });
        let role = acquire(addr, true, Duration::from_secs(5));
        closer.join().unwrap();
        assert!(matches!(role, Role::Primary(_)), "после закрытия старого экземпляра порт достаётся новому");
    }

    #[test]
    fn nobody_listening_means_not_signalled() {
        assert!(!signal_existing(free_addr(), true));
    }
}
