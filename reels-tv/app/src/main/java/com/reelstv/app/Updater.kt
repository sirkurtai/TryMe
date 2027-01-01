package com.reelstv.app

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.os.Build
import org.json.JSONObject
import java.io.File
import java.security.MessageDigest

/** Finds, fetches and installs new versions. Android itself refuses an APK not signed with our key. */
object Updater {
    class Version(val code: Long, val name: String, val url: String, val sha256: String, val size: Long, val notes: String)
    @Volatile var found: Version? = null; private set
    @Volatile var checked = false; private set

    private fun open(url: String, timeout: Int) = (java.net.URL(url).openConnection() as java.net.HttpURLConnection).apply {
        connectTimeout = timeout; readTimeout = timeout; useCaches = false
        if (responseCode != 200) throw java.io.IOException("HTTP $responseCode")
    }

    private fun info(c: Context) = c.packageManager.getPackageInfo(c.packageName, 0)
    @Suppress("DEPRECATION")
    private fun code(c: Context) = if (Build.VERSION.SDK_INT >= 28) info(c).longVersionCode else info(c).versionCode.toLong()
    fun current(c: Context): String = info(c).versionName ?: ""

    /** The newer version, or null when this one is the newest. */
    fun check(c: Context): Version? {
        val j = JSONObject(open(BuildConfig.UPDATE_URL + "?t=" + System.currentTimeMillis(), 12_000).inputStream.bufferedReader().use { it.readText() })
        checked = true
        val v = Version(j.getLong("versionCode"), j.getString("versionName"), j.getString("url"), j.getString("sha256"), j.getLong("size"), j.optString("notes"))
        found = if (v.code > code(c)) v else null
        if (found == null) c.cacheDir.listFiles { f -> f.name.startsWith("update-") }?.forEach { it.delete() }
        return found
    }

    private fun file(c: Context, v: Version) = File(c.cacheDir, "update-${v.code}.apk")
    fun downloaded(c: Context, v: Version) = file(c, v).exists()   // gets this name only after the checksum matched

    @Synchronized fun download(c: Context, v: Version, progress: (Int) -> Unit) {
        val f = file(c, v)
        if (f.exists()) return
        val part = File(f.path + ".part"); val sha = MessageDigest.getInstance("SHA-256")
        open(v.url, 30_000).inputStream.use { i -> part.outputStream().use { o ->
            val b = ByteArray(65_536); var total = 0L
            while (true) { val n = i.read(b); if (n < 0) break; o.write(b, 0, n); sha.update(b, 0, n); total += n; progress((total * 100 / v.size.coerceAtLeast(1)).toInt().coerceAtMost(100)) }
        } }
        if (sha.digest().joinToString("") { "%02x".format(it) } != v.sha256) { part.delete(); throw java.io.IOException("damaged download") }
        part.renameTo(f)
    }

    @Volatile var result: ((String?) -> Unit)? = null

    fun install(c: Context, v: Version, done: (String?) -> Unit) {
        result = done
        val installer = c.packageManager.packageInstaller
        val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
        params.setAppPackageName(c.packageName)
        if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
        val id = installer.createSession(params)
        installer.openSession(id).use { s ->
            val f = file(c, v)
            s.openWrite("app", 0, f.length()).use { o -> f.inputStream().use { it.copyTo(o) }; s.fsync(o) }
            val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
            s.commit(PendingIntent.getBroadcast(c, id, Intent(c, InstallReceiver::class.java), flags).intentSender)
        }
    }
}

class InstallReceiver : BroadcastReceiver() {
    @Suppress("DEPRECATION")
    override fun onReceive(c: Context, i: Intent) {
        when (i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION ->
                i.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)?.let { c.startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
            PackageInstaller.STATUS_SUCCESS -> Updater.result?.invoke(null)
            PackageInstaller.STATUS_FAILURE_ABORTED -> Updater.result?.invoke(null)   // the person said no
            PackageInstaller.STATUS_FAILURE_STORAGE -> Updater.result?.invoke("Cihazda yer yok. Biraz yer açıp tekrar dene.")
            else -> Updater.result?.invoke("Güncelleme kurulamadı. Tekrar dene.")
        }
    }
}
