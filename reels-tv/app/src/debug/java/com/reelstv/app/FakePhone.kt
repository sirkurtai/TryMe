package com.reelstv.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.io.File

/** Test builds only: hands the receiver an iPhone-shaped picture the way its network part does. */
class FakePhone : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val s = MainActivity.instance ?: return
        running = i.getBooleanExtra("on", false)
        if (!running) return
        s.videoRenderer.pretendBroken = i.getBooleanExtra("broken", false)
        val once = i.getBooleanExtra("once", false)
        val w = i.getIntExtra("w", 498); val h = i.getIntExtra("h", 1080)
        val b = File(c.filesDir, i.getStringExtra("file") ?: return).readBytes()
        // one piece per frame, cut at the access unit delimiters
        val cuts = ArrayList<Int>(); for (x in 0 until b.size - 5) if (b[x] == 0.toByte() && b[x + 1] == 0.toByte() && b[x + 2] == 0.toByte() && b[x + 3] == 1.toByte() && b[x + 4].toInt() and 31 == 9) cuts += x
        cuts += b.size
        // like a real phone: the one whole picture comes first and is not repeated

        Thread {
            s.onConnectionInit(); s.onVideoSize(w.toFloat(), h.toFloat(), w.toFloat(), h.toFloat()); s.onMirrorRunning(true)
            var n = 0L
            while (running) for (k in 0 until cuts.size - 1) { if (!running) break
                if (!once || n < 12) s.onVideoData(b.copyOfRange(cuts[k], cuts[k + 1]), n++ * 33_333_333L, false); Thread.sleep(33) }
            s.onMirrorRunning(false); s.onConnectionDestroy()
        }.start()
    }
    companion object { @Volatile var running = false }
}
