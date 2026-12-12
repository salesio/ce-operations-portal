package org.embaixadadecristo.portal;

import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;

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

    // Resumable downloader (preferred path): keeps partial bytes on disk and
    // resumes with Range after network drops or process death, instead of
    // relying on the system DownloadManager + id polling.
    private final ExecutorService downloadExecutor = Executors.newSingleThreadExecutor();
    private volatile boolean downloadInProgress = false;
    private OkHttpClient httpClient;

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

    private String sha256File(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        FileInputStream in = new FileInputStream(file);
        byte[] buffer = new byte[8192];
        int read;
        while ((read = in.read(buffer)) != -1) digest.update(buffer, 0, read);
        in.close();
        StringBuilder hex = new StringBuilder();
        for (byte b : digest.digest()) hex.append(String.format("%02x", b));
        return hex.toString();
    }

    private void notifyProgress(long downloaded, long total) {
        JSObject data = new JSObject();
        data.put("downloadedBytes", downloaded);
        data.put("totalBytes", total);
        notifyListeners("downloadProgress", data);
    }

    private void notifyDownloadComplete(String fileName) {
        JSObject data = new JSObject();
        data.put("fileName", fileName);
        notifyListeners("downloadComplete", data);
    }

    private void notifyDownloadFailed(String error) {
        JSObject data = new JSObject();
        data.put("error", error);
        notifyListeners("downloadFailed", data);
    }

    /**
     * Resumable APK download. Bytes accumulate in `<fileName>.part`; every
     * retry resumes with a Range request, so network drops and process death
     * never lose progress. On completion the SHA-256 (when provided) is
     * verified and the file is promoted to `<fileName>`. Progress/completion
     * are reported as "downloadProgress" / "downloadComplete" /
     * "downloadFailed" events.
     */
    @PluginMethod
    public void startResumableDownload(PluginCall call) {
        final String url = call.getString("url");
        final String fileName = call.getString("fileName", "update.apk");
        final String expectedSha = call.getString("sha256", "");
        if (url == null || url.isEmpty()) {
            call.reject("url is required");
            return;
        }
        if (downloadInProgress) {
            JSObject ret = new JSObject();
            ret.put("started", false);
            ret.put("reason", "already-running");
            call.resolve(ret);
            return;
        }
        downloadInProgress = true;
        if (httpClient == null) {
            httpClient = new OkHttpClient.Builder()
                .connectTimeout(20, TimeUnit.SECONDS)
                .readTimeout(60, TimeUnit.SECONDS)
                .retryOnConnectionFailure(true)
                .build();
        }
        downloadExecutor.execute(() -> {
            PowerManager.WakeLock wakeLock = null;
            try {
                PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "CEPortal:ApkDownload");
                    wakeLock.acquire(2 * 60 * 60 * 1000L);
                }
            } catch (Exception ignored) {}
            try {
                runResumableDownload(url, fileName, expectedSha);
            } catch (Exception e) {
                notifyDownloadFailed(String.valueOf(e.getMessage()));
            } finally {
                downloadInProgress = false;
                try { if (wakeLock != null && wakeLock.isHeld()) wakeLock.release(); } catch (Exception ignored) {}
            }
        });
        JSObject ret = new JSObject();
        ret.put("started", true);
        call.resolve(ret);
    }

    private void runResumableDownload(String url, String fileName, String expectedSha) throws Exception {
        File dir = updatesDir();
        File part = new File(dir, fileName + ".part");
        File dest = new File(dir, fileName);

        // Already completed in a previous session?
        if (dest.exists() && (expectedSha == null || expectedSha.isEmpty() || sha256File(dest).equalsIgnoreCase(expectedSha.trim()))) {
            notifyProgress(dest.length(), dest.length());
            notifyDownloadComplete(fileName);
            return;
        }

        long total = -1;
        int attempt = 0;
        while (attempt < 15) {
            attempt++;
            long downloaded = part.exists() ? part.length() : 0;
            Request.Builder rb = new Request.Builder().url(url);
            if (downloaded > 0) rb.header("Range", "bytes=" + downloaded + "-");
            Response resp = null;
            try {
                resp = httpClient.newCall(rb.build()).execute();
                int code = resp.code();
                if (code == 416) { // range not satisfiable: partial is complete
                    break;
                }
                if (code == 200 && downloaded > 0) {
                    // Server ignored Range: restart from scratch.
                    part.delete();
                    downloaded = 0;
                }
                if (!resp.isSuccessful()) {
                    resp.close();
                    sleepBackoff(attempt);
                    continue;
                }
                long contentLength = resp.body() != null ? resp.body().contentLength() : -1;
                total = code == 206 ? (contentLength > 0 ? downloaded + contentLength : -1) : contentLength;
                boolean append = code == 206 && downloaded > 0;
                try (InputStream in = resp.body().byteStream();
                     FileOutputStream out = new FileOutputStream(part, append)) {
                    byte[] buf = new byte[8192];
                    int read;
                    long lastNotify = 0;
                    while ((read = in.read(buf)) != -1) {
                        out.write(buf, 0, read);
                        downloaded += read;
                        long now = System.currentTimeMillis();
                        if (now - lastNotify > 300) {
                            lastNotify = now;
                            notifyProgress(downloaded, total);
                        }
                    }
                    out.flush();
                }
                if (total <= 0 || part.length() >= total) break;
                // Short read / dropped connection: loop resumes from part length.
            } catch (Exception e) {
                sleepBackoff(attempt);
            } finally {
                if (resp != null) resp.close();
            }
        }

        if (!part.exists()) {
            notifyDownloadFailed("download produced no data");
            return;
        }
        if (expectedSha != null && !expectedSha.isEmpty()) {
            String actual = sha256File(part);
            if (!actual.equalsIgnoreCase(expectedSha.trim())) {
                part.delete();
                notifyDownloadFailed("SHA-256 mismatch");
                return;
            }
        }
        if (dest.exists()) dest.delete();
        if (!part.renameTo(dest)) {
            // Fallback: copy.
            try (FileInputStream in = new FileInputStream(part);
                 FileOutputStream out = new FileOutputStream(dest)) {
                byte[] buf = new byte[8192];
                int read;
                while ((read = in.read(buf)) != -1) out.write(buf, 0, read);
            }
            part.delete();
        }
        notifyProgress(dest.length(), dest.length());
        notifyDownloadComplete(fileName);
    }

    private void sleepBackoff(int attempt) {
        long ms = Math.min(30000L, 1000L * (1L << Math.min(attempt, 5)));
        try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }

    @PluginMethod
    public void getDownloadedFileSize(PluginCall call) {
        String fileName = call.getString("fileName", "update.apk");
        File file = new File(updatesDir(), fileName);
        File part = new File(updatesDir(), fileName + ".part");
        long size = 0;
        if (file.exists()) size = Math.max(size, file.length());
        if (part.exists()) size = Math.max(size, part.length());
        JSObject ret = new JSObject();
        ret.put("size", size);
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
