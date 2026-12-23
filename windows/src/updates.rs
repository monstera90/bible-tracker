// Версия: 1.1 (23.12) — `setCloudOff`: при отключённой синхронизации через интернет веб-часть сама не проверяется.
// Версия: 1.0 (20.12) — методы моста LifeTrackerWin, связанные с обновлениями: обновление веб-части (webupdate.rs) и самого exe (selfupdate.rs).
// Имена методов повторяют Android-мост (NativeBridge.kt): appReady, getWebUpdateState, checkWebUpdateNow, restartForWebUpdate,
// apkGetState, apkCheckNow, apkInstall — «apk*» здесь означает обновление самого приложения (exe), чтобы вкладка «Проверка обновлений»
// в my.js работала на Windows теми же строками и кнопками, что и в Android.
// В отличие от Android, ответы приходят объектами JSON (мост асинхронный), а не строками; переходник в my.js превращает их обратно в строки.

use std::sync::Arc;

use serde_json::{json, Value};

use crate::bridge::Call;
use crate::selfupdate::SelfUpdater;
use crate::webupdate::Updater;

/// Что оболочке надо сделать после ответа странице.
#[derive(Debug, PartialEq)]
pub enum UpdEffect {
    None,
    /// Применить ожидающую версию веб-части и перезагрузить страницу (аналог recreate() Activity в Android).
    Reload,
}

pub fn is_update_method(method: &str) -> bool {
    matches!(
        method,
        "appReady" | "getWebUpdateState" | "checkWebUpdateNow" | "restartForWebUpdate" | "apkGetState" | "apkCheckNow" | "apkInstall" | "setCloudOff"
    )
}

/// Исполняет вызов обновления. `on_applied` вызывается из фонового потока, когда новая сборка exe уже на месте и пора перезапуститься.
pub fn handle(
    call: &Call,
    web: &Arc<Updater>,
    app: &Arc<SelfUpdater>,
    on_applied: &Arc<dyn Fn() + Send + Sync>,
) -> (Result<Value, String>, UpdEffect) {
    match call.method.as_str() {
        "appReady" => {
            let version = call.args.first().and_then(|v| v.as_str()).unwrap_or("");
            (Ok(json!(web.confirm(version))), UpdEffect::None)
        }
        "getWebUpdateState" => (Ok(web.describe()), UpdEffect::None),
        "checkWebUpdateNow" => {
            web.check_in_background(true);
            (Ok(Value::Null), UpdEffect::None)
        }
        "setCloudOff" => {
            web.set_cloud_off(call.args.first().and_then(|v| v.as_bool()).unwrap_or(false));
            (Ok(Value::Null), UpdEffect::None)
        }
        "restartForWebUpdate" => (Ok(json!(true)), UpdEffect::Reload),
        "apkGetState" => (Ok(app.describe()), UpdEffect::None),
        "apkCheckNow" => {
            app.check_in_background();
            (Ok(Value::Null), UpdEffect::None)
        }
        "apkInstall" => match app.start_install(Arc::clone(on_applied)) {
            Ok(()) => (Ok(json!("ok")), UpdEffect::None),
            Err(e) => (Ok(json!(format!("ошибка: {e}"))), UpdEffect::None),
        },
        other => (Err(format!("метод не поддерживается на Windows: {other}")), UpdEffect::None),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recognises_update_methods() {
        for m in ["appReady", "getWebUpdateState", "checkWebUpdateNow", "restartForWebUpdate", "apkGetState", "apkCheckNow", "apkInstall", "setCloudOff"] {
            assert!(is_update_method(m), "{m}");
        }
        for m in ["ping", "getAppInfo", "openExternal", "apkSetPeer", "claudeSend"] {
            assert!(!is_update_method(m), "{m}");
        }
    }
}
