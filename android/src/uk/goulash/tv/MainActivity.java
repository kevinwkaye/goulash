package uk.goulash.tv;

import android.app.Activity;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.view.KeyEvent;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.Toast;
import java.util.Locale;

/** The telly screen, full screen on a Fire Stick. It loads the live page, so new versions of the game need no reinstall. */
public class MainActivity extends Activity {
  static final String HOME = "https://kevinwkaye.github.io/goulash/tv.html";
  WebView web; TextToSpeech tts; volatile boolean canTalk; long lastBack;

  @Override public void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    try {
      tts = new TextToSpeech(this, s -> { try { if (s == TextToSpeech.SUCCESS) { tts.setLanguage(Locale.UK); canTalk = true; } } catch (Exception e) { } });
    } catch (Exception e) { }
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    web.setBackgroundColor(0xFF050505);
    web.addJavascriptInterface(new Voice(), "GoulashApp");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        return !r.getUrl().toString().startsWith("https://kevinwkaye.github.io/goulash/");
      }
      @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
        if (r.isForMainFrame()) {
          v.loadDataWithBaseURL(null, "<body style='background:#050505;color:#f3f0e8;font:bold 28px sans-serif;display:grid;place-content:center;height:90vh;text-align:center'>No internet. Check the wifi.<br>Trying again in a few seconds.", "text/html", "utf-8", null);
          v.postDelayed(() -> v.loadUrl(HOME), 6000);
        }
      }
    });
    setContentView(web);
    web.requestFocus();
    web.loadUrl(HOME);
  }

  class Voice {
    @JavascriptInterface public void say(String t) { if (canTalk && t != null) tts.speak(t.substring(0, Math.min(300, t.length())), TextToSpeech.QUEUE_FLUSH, null, "g"); }
    @JavascriptInterface public void hush() { if (canTalk) tts.stop(); }
  }

  @Override public boolean dispatchKeyEvent(KeyEvent e) {
    int k = e.getKeyCode();
    boolean down = e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0;
    if (k == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE || k == KeyEvent.KEYCODE_MENU) { if (down) js("pause"); return true; }
    if (k == KeyEvent.KEYCODE_MEDIA_FAST_FORWARD) { if (down) js("skip"); return true; }
    if (k == KeyEvent.KEYCODE_BACK) {
      if (down) {
        long n = System.currentTimeMillis();
        if (n - lastBack < 3000) finish();
        else { lastBack = n; Toast.makeText(this, "Press back again to leave", Toast.LENGTH_SHORT).show(); }
      }
      return true;
    }
    return super.dispatchKeyEvent(e);
  }
  void js(String c) { web.evaluateJavascript("window.remote&&remote('" + c + "')", null); }

  @Override protected void onDestroy() { if (tts != null) tts.shutdown(); if (web != null) web.destroy(); super.onDestroy(); }
}
