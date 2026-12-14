package app.mydeck.personal;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        openShared(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        openShared(intent);
    }

    /** Something shared to MyDeck from another app's Share menu: open Capture with it. */
    private void openShared(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        String title = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        if (text == null && title == null) return;
        String base = getBridge().getServerUrl();
        if (base == null || base.isEmpty()) base = getBridge().getAppUrl();
        if (base.endsWith("/")) base = base.substring(0, base.length() - 1);
        Uri.Builder share = Uri.parse(base + "/share").buildUpon();
        if (title != null) share.appendQueryParameter("title", title);
        if (text != null) share.appendQueryParameter("text", text);
        String target = share.build().toString();
        getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(target));
        setIntent(new Intent(Intent.ACTION_MAIN));
    }
}
