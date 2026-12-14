package org.idiomaspuentes.servos;

import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;
import androidx.lifecycle.Lifecycle;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The app lock on the phone (design: the lock and no-screenshots). This side decides when Servos locks (it starts
 * locked, comes back after longer than the margin, or the screen went off), puts a cover of the window's own colour
 * over the WebView before anything shows, and asks for the phone's own credential. The page only draws its lock
 * screen and, once painted, tells the cover it may go ({@link #painted}).
 *
 * Native state is the truth: the page reads it with {@link #state} and writes only what the person changes.
 */
@CapacitorPlugin(name = "ServosLock")
public class LockPlugin extends Plugin {

    static final String PREFS = "servos.bloqueo";
    private static final int ALLOWED = BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL;

    private SharedPreferences prefs;
    private volatile boolean locked = false;
    /** The first start after `load()` is the app opening, not coming back. */
    private volatile boolean fresh = true;
    private volatile boolean screenWentOff = false;
    /** When Servos was left (uptime), or -1. */
    private volatile long leftAt = -1;
    /** A dialog of Servos (saving, sharing, a file picker) is open; the credential prompt is `asking`. */
    private volatile boolean dialogOpen = false;
    /** The leaving in `leftAt` was for such a dialog: coming back asks only after max(margin, grace). */
    private volatile boolean leftForDialog = false;
    /** After a dialog of Servos, the person is asked only if away longer than this (or the margin). */
    private static final long DIALOG_GRACE_MS = 60_000L;
    private volatile boolean asking = false;
    private View cover;

    private final BroadcastReceiver screenOff = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            // Only while the lock is on, so a stale mark does not lock later for nothing.
            if (!isOn()) return;
            screenWentOff = true;
            if (hasDeviceLock()) lock();
        }
    };

    @Override
    public void load() {
        prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        ContextCompat.registerReceiver(getContext(), screenOff, new IntentFilter(Intent.ACTION_SCREEN_OFF), ContextCompat.RECEIVER_NOT_EXPORTED);
        // Cold start: locked from the first frame, when the phone has its own lock to ask for.
        if (isOn() && hasDeviceLock()) {
            locked = true;
            getActivity().runOnUiThread(this::showCover);
        }
    }

    @Override
    protected void handleOnDestroy() {
        try {
            getContext().unregisterReceiver(screenOff);
        } catch (IllegalArgumentException ignored) {
        }
        asking = false;
        super.handleOnDestroy();
    }

    @Override
    protected void handleOnStop() {
        super.handleOnStop();
        // The credential prompt (Android 7 to 10 opens another activity) is not leaving; any other dialog is, with a grace time.
        if (asking) return;
        leftAt = SystemClock.elapsedRealtime();
        leftForDialog = dialogOpen;
    }

    @Override
    protected void handleOnStart() {
        super.handleOnStart();
        if (fresh) {
            fresh = false;
            return;
        }
        // A dialog of Servos has ended by the time the app is back in front, even if the page died before saying so.
        dialogOpen = false;
        long limit = leftForDialog ? Math.max(margin(), DIALOG_GRACE_MS) : margin();
        boolean away = leftAt >= 0 && SystemClock.elapsedRealtime() - leftAt > limit;
        boolean off = screenWentOff;
        leftAt = -1;
        leftForDialog = false;
        screenWentOff = false;
        if ((away || off) && isOn() && hasDeviceLock()) lock();
    }

    /** Covers the window now and tells the page. */
    private void lock() {
        locked = true;
        getActivity().runOnUiThread(this::showCover);
        notifyListeners("bloquear", new JSObject());
    }

    private void showCover() {
        if (cover != null) return;
        View view = new View(getActivity());
        view.setBackgroundColor(getContext().getSharedPreferences("servos.ventana", Context.MODE_PRIVATE).getInt("ground", Color.BLACK));
        // It takes the touches: nothing under it can be reached.
        view.setClickable(true);
        view.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        ((ViewGroup) getActivity().getWindow().getDecorView()).addView(
            view, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        cover = view;
        hideFromReaders(true);
    }

    private void hideCover() {
        if (cover == null) return;
        ((ViewGroup) getActivity().getWindow().getDecorView()).removeView(cover);
        cover = null;
        hideFromReaders(false);
    }

    /** While the cover is up, screen readers do not reach the page under it; the page's own lock view is read once it is gone. */
    private void hideFromReaders(boolean hide) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        getBridge().getWebView().setImportantForAccessibility(
            hide ? View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS : View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
    }

    private boolean isOn() {
        return prefs.getBoolean("on", false);
    }

    private long margin() {
        return prefs.getLong("margin", 60_000L);
    }

    private boolean hasDeviceLock() {
        return BiometricManager.from(getContext()).canAuthenticate(ALLOWED) == BiometricManager.BIOMETRIC_SUCCESS;
    }

    @PluginMethod
    public void available(PluginCall call) {
        JSObject out = new JSObject();
        out.put("available", hasDeviceLock());
        call.resolve(out);
    }

    /** What the native side decided: locked now, and the settings it holds. */
    @PluginMethod
    public void state(PluginCall call) {
        // A phone that lost its PIN after the lock was turned on must not be shut out.
        if (locked && !hasDeviceLock()) {
            locked = false;
            getActivity().runOnUiThread(this::hideCover);
        }
        JSObject out = new JSObject();
        out.put("locked", locked);
        out.put("on", isOn());
        out.put("margin", margin());
        out.put("secure", prefs.getBoolean("secure", false));
        call.resolve(out);
    }

    @PluginMethod
    public void setSettings(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        boolean secure = Boolean.TRUE.equals(call.getBoolean("secure", false));
        // `getLong` gives the default for a JSON integer; read the number whatever its kind, and keep only the three margins.
        long asked = call.getData().optLong("margin", 60_000L);
        long margin = (asked == 0L || asked == 60_000L || asked == 300_000L) ? asked : 60_000L;
        screenWentOff = false;
        prefs.edit().putBoolean("on", on).putLong("margin", margin).putBoolean("secure", secure).apply();
        getActivity().runOnUiThread(() -> {
            applySecure(getActivity(), secure);
            if (!on) {
                locked = false;
                hideCover();
            }
        });
        call.resolve();
    }

    /** FLAG_SECURE: no screenshots, and the recent-apps view shows nothing of the work. */
    static void applySecure(Activity activity, boolean secure) {
        Window window = activity.getWindow();
        if (secure) window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
        else window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
    }

    /** The page drew its lock screen: the cover may go (only if locked; otherwise there is none to take down). */
    @PluginMethod
    public void painted(PluginCall call) {
        if (locked) getActivity().runOnUiThread(this::hideCover);
        call.resolve();
    }

    @PluginMethod
    public void dialog(PluginCall call) {
        dialogOpen = Boolean.TRUE.equals(call.getBoolean("open", false));
        call.resolve();
    }

    @PluginMethod
    public void ask(PluginCall call) {
        JSObject out = new JSObject();
        if (!hasDeviceLock()) {
            // Nothing to ask for: never shut the person out.
            locked = false;
            getActivity().runOnUiThread(this::hideCover);
            out.put("passed", true);
            call.resolve(out);
            return;
        }
        if (asking) {
            out.put("passed", false);
            call.resolve(out);
            return;
        }
        // Stopped (after a screen-off, say): the prompt may refuse to launch and never call back, so do not start it.
        if (!getActivity().getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.STARTED)) {
            out.put("passed", false);
            call.resolve(out);
            return;
        }
        String reason = call.getString("reason", "Servos");
        // On Android 7 to 10 the credential opens another activity: that is not leaving.
        asking = true;
        getActivity().runOnUiThread(() -> {
            try {
                BiometricPrompt prompt = new BiometricPrompt((FragmentActivity) getActivity(), ContextCompat.getMainExecutor(getContext()),
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                            asking = false;
                            locked = false;
                            screenWentOff = false;
                            hideCover();
                            JSObject passed = new JSObject();
                            passed.put("passed", true);
                            call.resolve(passed);
                        }

                        // Cancel or error closes the prompt; a wrong finger (onAuthenticationFailed) does not, so it is not handled.
                        @Override
                        public void onAuthenticationError(int code, CharSequence message) {
                            asking = false;
                            JSObject failed = new JSObject();
                            failed.put("passed", false);
                            call.resolve(failed);
                        }
                    });
                // No negative button: it is not allowed together with the device credential.
                BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(reason == null || reason.isEmpty() ? "Servos" : reason)
                    .setAllowedAuthenticators(ALLOWED)
                    .build();
                prompt.authenticate(info);
            } catch (RuntimeException e) {
                asking = false;
                JSObject failed = new JSObject();
                failed.put("passed", false);
                call.resolve(failed);
            }
        });
    }
}
