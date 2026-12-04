//! The app lock on a computer (design: the lock and no-screenshots). Windows Hello asks for the person's own sign-in,
//! Windows locking tells the page to lock, and the window can be kept out of captures. Outside Windows there is no
//! lock: the page then keeps what it has.

use std::path::PathBuf;

use tauri::{AppHandle, Manager};

/// The word the page hears when Windows locks (`src/app/frame/lockDesktop.ts`).
#[cfg_attr(not(windows), allow(dead_code))]
pub const LOCK_EVENT: &str = "servos-bloquear";

/// Where the choice «no captures» is kept for the next start, so the window is made protected from its first frame.
const FILE: &str = "bloqueo.json";

/// Whether the file says captures are blocked; anything it cannot read counts as off, so a damaged file never leaves a
/// person with a window they cannot capture and no way to know why.
pub fn secure_from(json: &str) -> bool {
    serde_json::from_str::<serde_json::Value>(json)
        .ok()
        .and_then(|v| v.get("secure").and_then(|s| s.as_bool()))
        .unwrap_or(false)
}

fn file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_data_dir().ok().map(|d| d.join(FILE))
}

/// What was kept for «no captures», read before the window exists.
pub fn saved_secure(app: &AppHandle) -> bool {
    file(app).and_then(|p| std::fs::read_to_string(p).ok()).map(|t| secure_from(&t)).unwrap_or(false)
}

/// Whether the device cannot ask at all (no Windows Hello set up, none present, or policy off): a locked Servos then
/// opens, so nobody is shut out. The values are `UserConsentVerifierAvailability`: Available 0, DeviceNotPresent 1,
/// NotConfiguredForUser 2, DisabledByPolicy 3, DeviceBusy 4. A busy device is only for now, so it still asks.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn cannot_ask(availability: i32) -> bool {
    matches!(availability, 1..=3)
}

/// Whether the verification came out as `Verified` (0); every other result (cancelled, no device, locked out…) is no.
#[cfg_attr(not(windows), allow(dead_code))]
pub fn verified(result: i32) -> bool {
    result == 0
}

#[tauri::command]
pub fn lock_secure(app: AppHandle, on: bool) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_content_protected(on);
    }
    if let Some(path) = file(&app) {
        if let Some(dir) = path.parent() {
            let _ = std::fs::create_dir_all(dir);
        }
        let _ = std::fs::write(path, format!("{{\"secure\":{on}}}"));
    }
}

#[cfg(windows)]
mod win {
    use super::*;
    use tauri::Emitter;
    use windows::core::{factory, HSTRING};
    use windows::Security::Credentials::UI::{
        UserConsentVerificationResult, UserConsentVerifier, UserConsentVerifierAvailability,
    };
    use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
    use windows::Win32::System::RemoteDesktop::{
        WTSRegisterSessionNotification, WTSUnRegisterSessionNotification, NOTIFY_FOR_THIS_SESSION,
    };
    use windows::Win32::System::WinRT::{IUserConsentVerifierInterop, RoInitialize, RO_INIT_MULTITHREADED};
    use windows_future::IAsyncOperation;
    use windows::Win32::UI::Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass};
    use windows::Win32::UI::WindowsAndMessaging::{WM_DESTROY, WM_WTSSESSION_CHANGE, WTS_SESSION_LOCK};

    const SUBCLASS_ID: usize = 0x5E12_0500;

    /// The blocking threads of the runtime have no WinRT yet; a second call on a thread already set up is harmless.
    fn winrt() {
        unsafe {
            let _ = RoInitialize(RO_INIT_MULTITHREADED);
        }
    }

    pub fn available() -> bool {
        winrt();
        UserConsentVerifier::CheckAvailabilityAsync()
            .and_then(|op| op.join())
            .map(|a| a == UserConsentVerifierAvailability::Available)
            .unwrap_or_else(|e| {
                eprintln!("lock: Windows Hello availability failed: {e}");
                false
            })
    }

    pub fn ask(hwnd: isize, reason: &str) -> bool {
        winrt();
        // Hello gone since the lock went up (PIN removed, policy): never lock someone out. A failed check counts too.
        match UserConsentVerifier::CheckAvailabilityAsync().and_then(|op| op.join()) {
            Ok(a) if super::cannot_ask(a.0) => return true,
            Ok(_) => {}
            Err(e) => {
                eprintln!("lock: Windows Hello availability failed while asking: {e}");
                return true;
            }
        }
        let run = || -> windows::core::Result<bool> {
            let interop = factory::<UserConsentVerifier, IUserConsentVerifierInterop>()?;
            let op: IAsyncOperation<UserConsentVerificationResult> =
                unsafe { interop.RequestVerificationForWindowAsync(HWND(hwnd as _), &HSTRING::from(reason))? };
            Ok(super::verified(op.join()?.0))
        };
        run().unwrap_or_else(|e| {
            eprintln!("lock: Windows Hello request failed: {e}");
            false
        })
    }

    unsafe extern "system" fn proc(hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM, _id: usize, data: usize) -> LRESULT {
        if msg == WM_WTSSESSION_CHANGE && wparam.0 as u32 == WTS_SESSION_LOCK {
            let app = &*(data as *const AppHandle);
            let _ = app.emit(LOCK_EVENT, ());
        } else if msg == WM_DESTROY {
            let _ = WTSUnRegisterSessionNotification(hwnd);
            let _ = RemoveWindowSubclass(hwnd, Some(proc), SUBCLASS_ID);
            drop(Box::from_raw(data as *mut AppHandle));
        }
        DefSubclassProc(hwnd, msg, wparam, lparam)
    }

    /// Asks Windows to tell the window when the session locks, and hears it by subclassing the window (main thread).
    pub fn watch_session(app: &AppHandle, hwnd: isize) {
        let hwnd = HWND(hwnd as _);
        let data = Box::into_raw(Box::new(app.clone())) as usize;
        unsafe {
            if WTSRegisterSessionNotification(hwnd, NOTIFY_FOR_THIS_SESSION).is_err()
                || !SetWindowSubclass(hwnd, Some(proc), SUBCLASS_ID, data).as_bool()
            {
                drop(Box::from_raw(data as *mut AppHandle));
            }
        }
    }
}

#[tauri::command]
pub async fn lock_available() -> bool {
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(win::available).await.unwrap_or(false)
    }
    #[cfg(not(windows))]
    {
        false
    }
}

#[tauri::command]
pub async fn lock_ask(app: AppHandle, reason: String) -> bool {
    #[cfg(windows)]
    {
        let Some(hwnd) = app.get_webview_window("main").and_then(|w| w.hwnd().ok()) else {
            return false;
        };
        let hwnd = hwnd.0 as isize;
        tauri::async_runtime::spawn_blocking(move || win::ask(hwnd, &reason)).await.unwrap_or(false)
    }
    #[cfg(not(windows))]
    {
        let _ = (app, reason);
        false
    }
}

/// Hooks the window to Windows locking; nothing elsewhere.
pub fn watch_session(app: &AppHandle) {
    #[cfg(windows)]
    if let Some(Ok(hwnd)) = app.get_webview_window("main").map(|w| w.hwnd()) {
        win::watch_session(app, hwnd.0 as isize);
    }
    #[cfg(not(windows))]
    let _ = app;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn solo_verificado_pasa() {
        assert!(verified(0));
        #[cfg(windows)]
        assert!(verified(windows::Security::Credentials::UI::UserConsentVerificationResult::Verified.0));
        for other in 1..=7 {
            assert!(!verified(other));
        }
    }

    #[test]
    fn sin_hello_se_abre_y_ocupado_pregunta() {
        for gone in 1..=3 {
            assert!(cannot_ask(gone));
        }
        assert!(!cannot_ask(0));
        assert!(!cannot_ask(4));
        #[cfg(windows)]
        {
            use windows::Security::Credentials::UI::UserConsentVerifierAvailability as A;
            assert!(cannot_ask(A::DeviceNotPresent.0));
            assert!(cannot_ask(A::NotConfiguredForUser.0));
            assert!(cannot_ask(A::DisabledByPolicy.0));
            assert!(!cannot_ask(A::DeviceBusy.0));
        }
    }

    #[test]
    fn lee_sin_capturas_y_se_equivoca_hacia_apagado() {
        assert!(secure_from("{\"secure\":true}"));
        assert!(!secure_from("{\"secure\":false}"));
        assert!(!secure_from(""));
        assert!(!secure_from("not json"));
        assert!(!secure_from("{\"secure\":\"yes\"}"));
        assert!(!secure_from("{}"));
    }
}
