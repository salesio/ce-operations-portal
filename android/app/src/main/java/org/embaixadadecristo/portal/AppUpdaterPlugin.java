package org.embaixadadecristo.portal;

import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.security.MessageDigest;

/**
 * Minimal self-update plugin: downloads an APK with DownloadManager into the
 * app-specific external files dir ("updates/"), verifies its SHA-256, and
 * opens the Android installer. Android always shows its confirmation screen
 * for sideloaded apps — silent install is not possible outside MDM.
 */
@CapacitorPlugin(name = "AppUpdater")
public class AppUpdaterPlugin extends Plugin {

    private DownloadManager downloadManager;
    private Long lastDownloadId;

    @Override
    public void load() {
        downloadManager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
    }

    private File updatesDir() {
        File dir = new File(getContext().getExternalFilesDir(null), "updates");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }

    @PluginMethod
    public void canInstallPackages(PluginCall call) {
        boolean ok = getContext().getPackageManager().canRequestPackageInstalls();
        JSObject ret = new JSObject();
        ret.put("value", ok);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestInstallPermission(PluginCall call) {
        Intent intent = new Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:" + getContext().getPackageName())
        );
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void startDownload(PluginCall call) {
        String url = call.getString("url");
        String fileName = call.getString("fileName", "update.apk");
        String title = call.getString("title", "CE Ops Portal update");
        if (url == null || url.isEmpty()) {
            call.reject("url is required");
            return;
        }
        File target = new File(updatesDir(), fileName);
        if (target.exists()) target.delete();

        DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
        request.setTitle(title);
        request.setDescription("Christ Embassy Mozambique Portal");
        request.setMimeType("application/vnd.android.package-archive");
        request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE);
        // Defence in depth: never let a proxy/server gzip the APK (breaks resume
        // accounting in DownloadManager), and allow downloads while roaming.
        request.addRequestHeader("Accept-Encoding", "identity");
        request.setAllowedOverRoaming(true);
        request.setDestinationInExternalFilesDir(getContext(), "updates", fileName);
        long id = downloadManager.enqueue(request);
        lastDownloadId = id;

        JSObject ret = new JSObject();
        // Return as string: JS numbers can lose/alter type over the bridge
        // (and PluginCall.getLong only accepts JSON Long, not Integer).
        ret.put("downloadId", String.valueOf(id));
        call.resolve(ret);
    }

    @PluginMethod
    public void getDownloadStatus(PluginCall call) {
        // PluginCall.getLong() only returns a value for JSON Longs; JS numbers
        // arrive as Integer (small ids) and get dropped. Parse defensively.
        Long id = call.getLong("downloadId");
        if (id == null) {
            Integer intId = call.getInt("downloadId");
            if (intId != null) id = intId.longValue();
        }
        if (id == null) {
            String s = call.getString("downloadId");
            if (s != null) {
                try { id = Long.parseLong(s.trim()); } catch (Exception ignored) {}
            }
        }
        if (id == null) id = lastDownloadId;
        if (id == null) {
            call.reject("downloadId is required");
            return;
        }
        JSObject ret = new JSObject();
        DownloadManager.Query query = new DownloadManager.Query().setFilterById(id);
        Cursor cursor = null;
        try {
            cursor = downloadManager.query(query);
            if (cursor != null && cursor.moveToFirst()) {
                int statusIdx = cursor.getColumnIndex(DownloadManager.COLUMN_STATUS);
                int downloadedIdx = cursor.getColumnIndex(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR);
                int totalIdx = cursor.getColumnIndex(DownloadManager.COLUMN_TOTAL_SIZE_BYTES);
                int reasonIdx = cursor.getColumnIndex(DownloadManager.COLUMN_REASON);
                ret.put("status", statusIdx >= 0 ? cursor.getInt(statusIdx) : -1);
                ret.put("downloadedBytes", downloadedIdx >= 0 ? cursor.getLong(downloadedIdx) : 0);
                ret.put("totalBytes", totalIdx >= 0 ? cursor.getLong(totalIdx) : -1);
                ret.put("reason", reasonIdx >= 0 ? cursor.getInt(reasonIdx) : 0);
            } else {
                ret.put("status", -1);
            }
        } catch (Exception e) {
            ret.put("status", -1);
            ret.put("error", String.valueOf(e.getMessage()));
        } finally {
            if (cursor != null) cursor.close();
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void getDownloadedFileSize(PluginCall call) {
        String fileName = call.getString("fileName", "update.apk");
        File file = new File(updatesDir(), fileName);
        JSObject ret = new JSObject();
        ret.put("size", file.exists() ? file.length() : 0L);
        call.resolve(ret);
    }

    @PluginMethod
    public void verifyDownload(PluginCall call) {
        String fileName = call.getString("fileName", "update.apk");
        String expected = call.getString("sha256", "");
        File file = new File(updatesDir(), fileName);
        JSObject ret = new JSObject();
        if (!file.exists()) {
            ret.put("ok", false);
            ret.put("error", "downloaded file not found");
            call.resolve(ret);
            return;
        }
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            FileInputStream in = new FileInputStream(file);
            byte[] buffer = new byte[8192];
            int read;
            while ((read = in.read(buffer)) != -1) digest.update(buffer, 0, read);
            in.close();
            StringBuilder hex = new StringBuilder();
            for (byte b : digest.digest()) hex.append(String.format("%02x", b));
            String actual = hex.toString();
            ret.put("ok", actual.equalsIgnoreCase(expected.trim()));
            ret.put("actualSha256", actual);
        } catch (Exception e) {
            ret.put("ok", false);
            ret.put("error", String.valueOf(e.getMessage()));
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void installDownloaded(PluginCall call) {
        String fileName = call.getString("fileName", "update.apk");
        File file = new File(updatesDir(), fileName);
        JSObject ret = new JSObject();
        if (!file.exists()) {
            ret.put("ok", false);
            ret.put("error", "downloaded file not found");
            call.resolve(ret);
            return;
        }
        try {
            String authority = getContext().getPackageName() + ".fileprovider";
            Uri uri = FileProvider.getUriForFile(getContext(), authority, file);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getContext().startActivity(intent);
            ret.put("ok", true);
        } catch (Exception e) {
            ret.put("ok", false);
            ret.put("error", String.valueOf(e.getMessage()));
        }
        call.resolve(ret);
    }
}
