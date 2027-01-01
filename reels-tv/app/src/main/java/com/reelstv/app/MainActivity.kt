package com.reelstv.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.Gravity
import android.view.KeyEvent
import android.view.SurfaceHolder
import android.view.SurfaceView
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import io.github.jqssun.airplay.Prefs
import io.github.jqssun.airplay.service.AirPlayService
import io.github.jqssun.airplay.service.AirPlayService.ServerState

/**
 * Waits for the phone and shows its screen, turned by hand with the monitor. [turned] holds everything Android draws;
 * the phone's picture lies in a surface below it, which cannot be turned as a view, so the receiver turns it itself.
 */
class MainActivity : Activity() {
    private val prefs by lazy { getSharedPreferences("reels", MODE_PRIVATE) }
    private val handler = Handler(Looper.getMainLooper())
    private fun log(s: String) { Log.i("ReelsTV", s) }

    private lateinit var root: FrameLayout
    private lateinit var mirror: SurfaceView
    private lateinit var turned: FrameLayout
    private lateinit var home: FrameLayout
    private lateinit var status: TextView
    private lateinit var hint: TextView
    private lateinit var details: TextView
    private var turn = 0                 // what the person chose: 0, 90 or 270 degrees clockwise
    private var fill = false             // cut the edges off instead of leaving black bars
    private var mirroring = false
    private var info = false             // the lines that tell why there is no picture
    private var wasBlank = false
    private var warned = false
    private var onSince = 0L
    @Volatile private var checking = false
    private val softwareKey by lazy { "software" + Updater.current(this) }   // each new version tries the box's own decoder again
    private var resumed = false

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        turn = prefs.getInt("turn", 0); fill = prefs.getBoolean("fill", false)
        // the receiver's own settings, in place before its service first reads them
        getSharedPreferences(Prefs.NAME, Context.MODE_PRIVATE).edit()
            .putString(Prefs.SERVER_NAME.key, NAME).putBoolean(Prefs.ADVERTISE_VIDEO.key, false)
            .putString(Prefs.H265.key, Prefs.OFF)   // boxes like this one have shown H.265 as a black screen
            .putBoolean(Prefs.LAUNCH_ON_CONNECT.key, false).putBoolean(Prefs.SYNC_CLIENT_VOLUME.key, false).commit()
        build()
        setContentView(root)
        root.addOnLayoutChangeListener { _, l, t, r, bt, ol, ot, or, ob -> if (r - l != or - ol || bt - t != ob - ot) root.post { arrange() } }
        showHome()
        bindService(Intent(this, AirPlayService::class.java), connection, BIND_AUTO_CREATE)
        io.execute { try { if (Updater.check(this) != null) ui { if (!mirroring) showHome() } } catch (e: Exception) { log("UPDATE-CHECK $e") } }
    }

    override fun onResume() { super.onResume(); resumed = true; receive(); handler.removeCallbacks(tick); handler.post(tick) }
    override fun onPause() { resumed = false; super.onPause() }
    override fun onStop() { handler.removeCallbacks(tick); service?.stopServer(); watchPhone(); super.onStop() }
    override fun onDestroy() { service?.stopServer(); unbindService(connection); handler.removeCallbacksAndMessages(null); super.onDestroy() }

    // ------------------------------------------------------------ the phone's picture

    private var service: AirPlayService? = null
    private val connection = object : ServiceConnection {
        override fun onServiceConnected(n: ComponentName?, b: IBinder?) {
            service = (b as? AirPlayService.LocalBinder)?.service
            if (BuildConfig.DEBUG) instance = service
            service?.turn = turn; service?.fill(fill)
            service?.videoRenderer?.software = prefs.getBoolean(softwareKey, false)
            receive()
        }
        override fun onServiceDisconnected(n: ComponentName?) { service = null }
    }

    private fun receive() {
        val s = service ?: return
        if (!resumed || s.serverState.value == ServerState.RUNNING) return
        try { s.startServer() } catch (e: Exception) { log("MIRROR-START $e") }
        log("MIRROR-SERVER ${s.serverState.value}")
    }

    private val tick = object : Runnable { override fun run() { watchPhone(); handler.postDelayed(this, 250) } }

    private fun watchPhone() {
        val s = service
        val on = s?.mirroringActive?.value == true
        if (on != mirroring) {
            mirroring = on; wasBlank = false; warned = false; onSince = SystemClock.elapsedRealtime()
            log("MIRROR ${if (on) "on" else "off"} ${s?.videoResolution?.value}")
            mirror.visibility = if (on) View.VISIBLE else View.GONE
            turned.setBackgroundColor(if (on) Color.TRANSPARENT else BACK)
            home.visibility = if (on) View.GONE else View.VISIBLE
            if (on) say("Sağ ok: çevir   •   OK: doldur   •   Sol ok: bilgi   •   Geri: bitir", 6000) else { hint.visibility = View.GONE; showHome() }
        }
        if (on && s != null) watchPicture(s)
        details.visibility = if (info) View.VISIBLE else View.GONE
        if (info) details.text = "Sürüm ${Updater.current(this)}  •  bağlantı ${s?.connectionCount?.value}  •  ekran ${if (on) "var" else "yok"}  •  yalnızca ses ${if (s?.audioOnly?.value == true) "evet" else "hayır"}\n${s?.videoRenderer?.report()}"
        if (!on) status.text = when {
            s == null || s.serverState.value == ServerState.STOPPED -> "Hazırlanıyor…"
            s.serverState.value == ServerState.ERROR -> "Yansıtma başlatılamadı. OK'e basıp yeniden dene."
            s.audioOnly.value -> "Telefon yalnızca ses gönderiyor. Denetim Merkezi'nde Ekran Yansıtma'dan $NAME'yi seç."
            s.connectionCount.value > 0 -> "Telefon bağlanıyor…"
            else -> "Hazır. Telefon bekleniyor…"
        }
    }

    private fun watchPicture(s: AirPlayService) {
        val r = s.videoRenderer
        if (!checking) { checking = true; io.execute { try { r.check() } catch (e: Exception) { log("CHECK $e") }; checking = false } }
        if (r.blank) wasBlank = true
        // remembered only when it clearly helped, so the next connection starts with it
        if (r.software && r.seen && !wasBlank && !prefs.getBoolean(softwareKey, false)) { prefs.edit().putBoolean(softwareKey, true).apply(); log("SOFTWARE kept") }
        if (r.seen && !r.lost) { if (warned) { warned = false; hint.visibility = View.GONE }; return }
        val why = when {
            r.lost -> "Görüntü koptu. Telefonda yansıtmayı kapatıp yeniden aç."
            r.blank -> "Telefon boş görüntü gönderiyor. Telefonun ana ekranına dön; orası görünüyorsa açtığın uygulama yansıtmayı engelliyordur."
            SystemClock.elapsedRealtime() - onSince > 9000 -> "Görüntü henüz gelmedi. Sol oka bas ve çıkan yazının fotoğrafını çek."
            else -> return
        }
        if (!warned || hint.text != why) log("WARN $why")
        warned = true; say(why, 60_000)
    }

    // ------------------------------------------------------------ screen

    private fun build() {
        mirror = SurfaceView(this).apply {
            visibility = View.GONE
            holder.addCallback(object : SurfaceHolder.Callback {
                override fun surfaceCreated(h: SurfaceHolder) {}
                override fun surfaceChanged(h: SurfaceHolder, f: Int, w: Int, x: Int) { service?.setVideoSurface(h.surface) }
                override fun surfaceDestroyed(h: SurfaceHolder) { service?.clearVideoSurface(h.surface) }
            })
        }
        home = FrameLayout(this)
        status = text("", 19f, ACCENT, true)
        hint = text("", 16f).apply { background = box(GLASS, 22); setPadding(dp(22), dp(11), dp(22), dp(11)); gravity = Gravity.CENTER; visibility = View.GONE }
        details = text("", 15f).apply { background = box(GLASS, 10); setPadding(dp(16), dp(10), dp(16), dp(10)); visibility = View.GONE }
        turned = FrameLayout(this).apply {
            setBackgroundColor(BACK)
            addView(home, FrameLayout.LayoutParams(MATCH, MATCH))
            addView(hint, FrameLayout.LayoutParams(WRAP, WRAP, Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL).apply { bottomMargin = dp(34); leftMargin = dp(20); rightMargin = dp(20) })
            addView(details, FrameLayout.LayoutParams(WRAP, WRAP, Gravity.TOP or Gravity.CENTER_HORIZONTAL).apply { topMargin = dp(20); leftMargin = dp(20); rightMargin = dp(20) })
        }
        root = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK); clipChildren = false
            addView(mirror, FrameLayout.LayoutParams(MATCH, MATCH)); addView(turned, FrameLayout.LayoutParams(MATCH, MATCH, Gravity.CENTER))
        }
    }

    private val hide = Runnable { hint.visibility = View.GONE }
    private fun say(s: String, ms: Long = 2500) {
        hint.text = s; hint.visibility = View.VISIBLE
        handler.removeCallbacks(hide); handler.postDelayed(hide, ms)
    }

    private fun showHome() {
        (status.parent as? LinearLayout)?.removeView(status)
        home.removeAllViews()
        home.addView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            fun put(v: View, below: Int = 10) = addView(v, LinearLayout.LayoutParams(MATCH, WRAP).apply { bottomMargin = dp(below) })
            put(text("Telefonunu yansıt", 30f, Color.WHITE, true), 16)
            listOf("iPhone, bu kutuyla aynı Wi-Fi'de olsun.", "iPhone'da sağ üst köşeden aşağı çek.", "Ekran Yansıtma'ya dokun (üst üste iki dikdörtgen).", "Listeden $NAME'yi seç, sonra dizini aç.")
                .forEachIndexed { i, s -> put(text("${i + 1}.  $s", 19f)) }
            put(status.apply { setPadding(0, dp(8), 0, 0) }, 16)
            val first = button("Ekranı çevir") { if (service?.serverState?.value == ServerState.ERROR) receive() else rotate() }
            put(first)
            Updater.found?.let { v -> put(button("Yeni sürümü kur (${v.name})") { update(it, v) }) }
            put(text("Monitörü çevirince kumandada sağ oka bas.   Sürüm ${Updater.current(context)}", 14f, DIM), 0)
            first.post { first.requestFocus() }
        }, FrameLayout.LayoutParams(dp(490), WRAP, Gravity.CENTER))
    }

    private fun update(b: TextView, v: Updater.Version) {
        b.isEnabled = false; b.text = "İndiriliyor…"
        io.execute {
            val error = try {
                Updater.download(this, v) { p -> ui { b.text = "İndiriliyor… %$p" } }
                Updater.install(this, v) { m -> ui { b.isEnabled = true; b.text = m ?: "Yeni sürümü kur (${v.name})" } }
                null
            } catch (e: Exception) { log("UPDATE $e"); "İndirilemedi. Yeniden denemek için bas." }
            ui { b.isEnabled = true; if (error != null) b.text = error }
        }
    }

    private fun rotate() {
        turn = when (turn) { 0 -> 90; 90 -> 270; else -> 0 }
        prefs.edit().putInt("turn", turn).apply()
        service?.turn = turn
        log("TURN $turn")
        arrange()
        say(if (turn == 0) "Yatay" else "Dikey   •   ters durduysa bir kez daha sağ ok")
    }

    private fun arrange() {
        val w = root.width; val h = root.height
        if (w == 0) return
        val side = turn % 180 != 0
        turned.layoutParams = FrameLayout.LayoutParams(if (side) h else w, if (side) w else h, Gravity.CENTER)
        turned.rotation = turn.toFloat()
    }

    // ------------------------------------------------------------ remote

    override fun dispatchKeyEvent(e: KeyEvent): Boolean {
        val press = e.action == KeyEvent.ACTION_DOWN && e.repeatCount == 0
        when (e.keyCode) {
            KeyEvent.KEYCODE_DPAD_RIGHT -> { if (press) rotate(); return true }
            KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER -> if (mirroring) {
                if (press) { fill = !fill; prefs.edit().putBoolean("fill", fill).apply(); service?.fill(fill); log("FILL $fill"); say(if (fill) "Ekranı dolduruyor" else "Tamamı görünüyor") }
                return true
            }
            KeyEvent.KEYCODE_DPAD_LEFT -> { if (press) { info = !info; watchPhone() }; return true }
            KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_DPAD_DOWN -> if (mirroring) return true
            KeyEvent.KEYCODE_BACK -> if (mirroring) {
                if (press) { service?.stopServer(); watchPhone(); handler.postDelayed({ receive() }, 1200) }
                return true
            }
        }
        return super.dispatchKeyEvent(e)
    }

    companion object {
        const val NAME = "Reels TV"
        val BACK = Color.parseColor("#101014")
        /** Only set in test builds. */
        @SuppressLint("StaticFieldLeak") var instance: AirPlayService? = null
    }
}
