package com.myvt.doraemonfood;

import android.content.Intent;
import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        handleShareIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleShareIntent(intent);
    }

    // Đọc link chia sẻ (vd: từ app TikTok) và gửi sang ứng dụng React trong WebView (an toàn cho cả cold start)
    private void handleShareIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        String type = intent.getType();

        if (Intent.ACTION_SEND.equals(action) && type != null && type.startsWith("text/")) {
            String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
            if (sharedText == null || sharedText.trim().isEmpty()) return;

            final String quoted = JSONObject.quote(sharedText.trim());
            final String js =
                "(function(){" +
                "var val=" + quoted + ";" +
                "if(window.__MYVT_LAST_HANDLED_SHARE__===val)return;" +
                "window.__MYVT_LAST_HANDLED_SHARE__=val;" +
                "window.__MYVT_PENDING_SHARE__=val;" +
                "window.dispatchEvent(new CustomEvent('myvt-shared-text',{detail:val}));" +
                "})();";

            dispatchJsToWebView(js, 0);
            // Bổ sung 1 nhịp trễ ngắn để đảm bảo cold start đã tải xong bundle React
            dispatchJsToWebView(js, 900);
        }
    }

    private void dispatchJsToWebView(String js, long delayMs) {
        if (this.bridge == null) return;
        WebView webView = this.bridge.getWebView();
        if (webView == null) return;

        Runnable task = () -> webView.evaluateJavascript(js, null);
        if (delayMs > 0) {
            webView.postDelayed(task, delayMs);
        } else {
            webView.post(task);
        }
    }
}
