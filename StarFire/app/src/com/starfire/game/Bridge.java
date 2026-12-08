package com.starfire.game;

import android.content.Context;
import android.os.Vibrator;
import android.webkit.JavascriptInterface;

public class Bridge {
    private final MainActivity act;
    public Bridge(MainActivity a) { act = a; }

    @JavascriptInterface
    public void exit() { act.runOnUiThread(act); }

    @JavascriptInterface
    public void vibrate(int ms) {
        try {
            Vibrator v = (Vibrator) act.getSystemService(Context.VIBRATOR_SERVICE);
            if (v != null) v.vibrate(ms);
        } catch (Exception e) { }
    }
}
