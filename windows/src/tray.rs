// Версия: 2.0 (24.12) — галочка «Плавающие часы» в меню значка (замена кнопки «Выключить» из уведомления Android). Откат: tray.rs 1.2.
// Версия: 1.2 (21.12) — значок в области уведомлений (PLAN_WINDOWS.md, этап 3): закрытие окна прячет его в трей, приложение остаётся для напоминаний и опроса группы.
// Меню значка: «Открыть», «Запускать вместе с Windows» (галочка), «Выход». Левый клик по значку — показать окно.
// Значок рисуется кодом (фиолетовый круг цвета приложения): файла иконки в репозитории пока нет (иконка exe — этап 0).
// События значка и меню приходят из потока оконных сообщений; наружу они выходят одним способом — `on_action` (main.rs превращает их в события цикла окна).
// Сами элементы меню остаются в главном потоке (они не Send), поэтому галочку автозапуска переключает main.rs через `Tray::set_autostart_checked`.

use std::sync::Arc;

use tray_icon::menu::{CheckMenuItem, Menu, MenuEvent, MenuId, MenuItem, PredefinedMenuItem};
use tray_icon::{Icon, MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum TrayAction {
    Show,
    ToggleAutostart,
    ToggleClock,
    Quit,
}

pub struct Tray {
    _icon: TrayIcon,
    autostart: CheckMenuItem,
    clock: CheckMenuItem,
}

pub use crate::icon::icon_rgba;

impl Tray {
    /// Создаёт значок. None — не получилось (нет области уведомлений и т. п.): тогда окно закрывается по-настоящему, чтобы приложение не стало недоступным.
    pub fn build(autostart_on: bool, clock_on: bool, on_action: Arc<dyn Fn(TrayAction) + Send + Sync>) -> Option<Tray> {
        let open = MenuItem::new("Открыть LifeTracker", true, None);
        let autostart = CheckMenuItem::new("Запускать вместе с Windows", true, autostart_on, None);
        let clock = CheckMenuItem::new("Плавающие часы", true, clock_on, None);
        let quit = MenuItem::new("Выход", true, None);
        let menu = Menu::new();
        menu.append(&open).ok()?;
        menu.append(&autostart).ok()?;
        menu.append(&clock).ok()?;
        menu.append(&PredefinedMenuItem::separator()).ok()?;
        menu.append(&quit).ok()?;

        let (open_id, autostart_id, quit_id): (MenuId, MenuId, MenuId) = (open.id().clone(), autostart.id().clone(), quit.id().clone());
        let clock_id = clock.id().clone();
        let menu_cb = Arc::clone(&on_action);
        MenuEvent::set_event_handler(Some(move |e: MenuEvent| {
            if e.id == open_id {
                menu_cb(TrayAction::Show);
            } else if e.id == autostart_id {
                menu_cb(TrayAction::ToggleAutostart);
            } else if e.id == clock_id {
                menu_cb(TrayAction::ToggleClock);
            } else if e.id == quit_id {
                menu_cb(TrayAction::Quit);
            }
        }));
        let click_cb = Arc::clone(&on_action);
        TrayIconEvent::set_event_handler(Some(move |e: TrayIconEvent| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                click_cb(TrayAction::Show);
            }
        }));

        // значок приложения из ресурса exe; нарисованный круг — только если ресурса нет
        let fallback = || Icon::from_rgba(icon_rgba(32), 32, 32);
        #[cfg(windows)]
        let icon = Icon::from_resource(1, Some((32, 32))).or_else(|_| fallback()).ok()?;
        #[cfg(not(windows))]
        let icon = fallback().ok()?;
        let tray = TrayIconBuilder::new()
            .with_menu(Box::new(menu))
            .with_menu_on_left_click(false)
            .with_tooltip("LifeTracker")
            .with_icon(icon)
            .build()
            .ok()?;
        Some(Tray { _icon: tray, autostart, clock })
    }

    pub fn set_autostart_checked(&self, on: bool) {
        self.autostart.set_checked(on);
    }

    pub fn set_clock_checked(&self, on: bool) {
        self.clock.set_checked(on);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn icon_has_expected_shape() {
        let px = icon_rgba(32);
        assert_eq!(px.len(), 32 * 32 * 4);
        let at = |x: usize, y: usize| &px[(y * 32 + x) * 4..(y * 32 + x) * 4 + 4];
        assert_eq!(at(0, 0)[3], 0, "углы прозрачны");
        assert_eq!(at(16, 16), [0xF3, 0xEF, 0xFA, 0xFF], "в центре светлая точка");
        assert_eq!(at(16, 4)[..3], [0x8F, 0x7F, 0xB8], "кольцо цвета приложения");
        assert_eq!(at(16, 4)[3], 0xFF);
    }
}
