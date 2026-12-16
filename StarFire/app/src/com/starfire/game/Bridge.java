package com.starfire.game;

import android.content.Context;
import android.content.Intent;
import android.provider.Settings;
import android.os.Vibrator;
import android.webkit.JavascriptInterface;

public class Bridge {
    private final MainActivity act;
    public Bridge(MainActivity a) { act = a; }

    @JavascriptInterface
    public void exit() { act.runOnUiThread(act); }

    @JavascriptInterface
    public void openBluetooth() {
        try {
            Intent i = new Intent(Settings.ACTION_BLUETOOTH_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            act.startActivity(i);
        } catch (Exception e) { }
    }

    @JavascriptInterface
    public void vibrate(int ms) {
        try {
            Vibrator v = (Vibrator) act.getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null) v.vibrate(ms);
        } catch (Exception e) { }
    }
}
