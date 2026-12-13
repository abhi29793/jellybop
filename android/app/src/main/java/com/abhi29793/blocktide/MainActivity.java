package com.abhi29793.blocktide;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Let the game handle the system back button; on the home screen it falls through to Android.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() == null || getBridge().getWebView() == null) {
                    finishFallback(this);
                    return;
                }
                final OnBackPressedCallback self = this;
                getBridge().getWebView().evaluateJavascript(
                    "(window.__btBack && window.__btBack()) ? 'y' : 'n'",
                    value -> {
                        if (value == null || !value.contains("y")) finishFallback(self);
                    });
            }
        });
    }

    private void finishFallback(OnBackPressedCallback cb) {
        cb.setEnabled(false);
        getOnBackPressedDispatcher().onBackPressed();
        cb.setEnabled(true);
    }
}
