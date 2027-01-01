#!/usr/bin/env python3
"""Fetches the pinned AirPlay receiver and adapts it: no screens of its own, picture turned with the monitor."""
import pathlib, shutil, subprocess
REV = "a46cca0a6a1274e9e33c0e750f0f1c1eb1d881ea"
here = pathlib.Path(__file__).resolve().parent
up = here / "upstream"
def git(*a): subprocess.run(["git", *a], check=True)
if not (up / ".git").exists():
    git("init", "-q", str(up))
    git("-C", str(up), "remote", "add", "origin", "https://github.com/jqssun/android-airplay-server")
    git("-C", str(up), "fetch", "-q", "--depth", "1", "origin", REV)
git("-C", str(up), "checkout", "-q", "-f", REV)
git("-C", str(up), "submodule", "update", "--init", "--recursive", "--depth", "1", "--force")
cpp = up / "app/src/main/cpp"
for p in sorted((cpp / "patches/UxPlay").glob("*.patch")):
    git("-C", str(cpp / "third_party/UxPlay"), "apply", "--unidiff-zero", str(p))

src = up / "app/src/main/kotlin/io/github/jqssun/airplay"
for d in ("ui", "viewmodel", "download"): shutil.rmtree(src / d)
for f in ("MainActivity.kt", "AirPlayApp.kt", "BootReceiver.kt", "SettingsReceiver.kt"): (src / f).unlink()

def change(name, *pairs):
    f = src / name; s = f.read_text()
    for old, new, n in pairs:
        assert s.count(old) == n, (name, old, s.count(old))
        s = s.replace(old, new)
    f.write_text(s)

change("Permissions.kt", ("Manifest.permission.ACCESS_LOCAL_NETWORK", '"android.permission.ACCESS_LOCAL_NETWORK"', 1))
change("service/AirPlayService.kt",
    ("import io.github.jqssun.airplay.MainActivity\n", "", 1),
    ("Intent(this, MainActivity::class.java)", "(packageManager.getLeanbackLaunchIntentForPackage(packageName) ?: packageManager.getLaunchIntentForPackage(packageName) ?: Intent())", 2),
    ("resources.configuration.orientation == Configuration.ORIENTATION_PORTRAIT", "turn % 180 != 0", 1),
    # 1080p is plenty for a phone screen and keeps a small box smooth
    ("val (rawW, rawH) = realDisplaySize()", "val (rawW, rawH) = realDisplaySize().let { (w, h) -> if (w >= h) minOf(w, 1920) to minOf(h, 1080) else minOf(w, 1080) to minOf(h, 1920) }", 1),
    ("    private fun _orientationFollowsDevice()", """    /** How the picture is turned for the monitor, clockwise: 0, 90 or 270. Keeps a running session going. */
    var turn = 0
        set(v) {
            field = v
            videoRenderer.pipeline.turn(v)
            if (nativeHandle != 0L && _serverState.value == ServerState.RUNNING) {
                val (w, h) = _displaySize()
                NativeBridge.nativeSetDisplaySize(nativeHandle, w, h, prefs[Prefs.MAX_FPS])
            }
        }

    fun fill(on: Boolean) = videoRenderer.pipeline.fill(on)

    private fun _orientationFollowsDevice()""", 1))
change("renderer/VideoRenderer.kt",
    ("private val pipeline", "val pipeline", 1),
    ("    var enforceSdr = true\n", """    // Some boxes' own decoders give nothing, or a picture GL cannot read. The phone sends a whole picture only once, so
    // until something has really been seen every frame is kept, and played again to Android's software decoder if needed.
    private val kept = ArrayList<Pair<ByteArray, Long>>()
    private var keptBytes = 0
    private var settled = false
    private var codecAt = 0L
    @Volatile var software = false
    @Volatile var seen = false; private set
    @Volatile var blank = false; private set      // both decoders agree: the phone itself sends an empty picture
    @Volatile var lost = false; private set       // decoding broke off and only a new connection brings a whole picture
    @Volatile var trouble = ""; private set

    private fun keep(data: ByteArray, t: Long, key: Boolean) {
        if (settled) return
        if (key) { kept.clear(); keptBytes = 0 }
        kept += data to t; keptBytes += data.size
        if (keptBytes > 32_000_000) settle()
    }
    private fun settle() { settled = true; kept.clear(); keptBytes = 0 }

    private var replaying = false
    private fun toSoftware(why: String): Boolean {
        if (software || settled || kept.isEmpty()) return false
        trouble = why; software = true
        Log.w(TAG, "using the software decoder: $why")
        stopCodec()
        replaying = true
        return try { startCodec(currentH265); for ((d, t) in kept.toList()) { if (codec == null) break; _feedToCodec(d, t); drainOutput() }; codec != null }
        catch (e: Exception) { trouble = "$why / $e"; stopCodec(); false }
        finally { replaying = false; lock.notifyAll() }
    }

    /** Called a few times a second, never on the main thread: a still phone screen sends no frames, yet its one picture must come out. */
    fun check() = synchronized(lock) {
        if (codec == null || replaying) return@synchronized
        try { drainOutput() } catch (e: Exception) { broke(e); return@synchronized }
        if (pipeline.seen) { seen = true; blank = false; settle(); return@synchronized }
        if (settled || System.currentTimeMillis() - codecAt < 4000) return@synchronized
        if (pipeline.arrived in 1..2 && System.currentTimeMillis() - codecAt < 8000) return@synchronized
        if (pipeline.arrived == 0 && frameCount < 8 && System.currentTimeMillis() - codecAt < 10_000) return@synchronized
        if (!toSoftware(if (pipeline.arrived == 0) "no picture came out" else "empty picture")) { blank = pipeline.arrived > 0; codecAt = System.currentTimeMillis() }
    }
    private fun broke(e: Exception) {
        Log.w(TAG, "Codec error", e)
        if (toSoftware("$e")) return
        trouble = "$e"; lost = true; stopCodec()
    }

    fun report() = "$codecName  ${videoWidth}x$videoHeight  gelen $frameCount  çıkan ${pipeline.arrived}  kayıp $droppedFrames  ${if (seen) "görüntü var" else "görüntü yok"}  $trouble"

    var enforceSdr = true
""", 1),
    ("        videoHeight = h\n        pipeline", "        videoHeight = h\n        kept.clear(); keptBytes = 0\n        pipeline", 1),
    ("fun startSession() = synchronized(lock) { _resetStats() }", "fun startSession() = synchronized(lock) { _resetStats(); settled = false; seen = false; blank = false; lost = false; trouble = \"\"; kept.clear(); keptBytes = 0 }", 1),
    ("""            if (codec == null || isH265 != currentH265) {""", """            while (replaying) lock.wait(50)
            val key = _isKeyframe(data, isH265)
            keep(data, ntpTimeNs, key)
            if (codec == null || isH265 != currentH265) {""", 1),
    ("if (!_isKeyframe(data, isH265)) {", "if (!key) {", 1),
    ("                stopCodec()\n            }\n\n            try {", "                stopCodec(); lost = false\n            }\n\n            try {", 1),
    ("""                Log.w(TAG, "Codec error, resetting", e)
                stopCodec()
""", "                broke(e)\n", 1),
    ("        val info = (if (h265) hevcDecoder else avcDecoder) ?: error", "        pipeline.fresh(); codecAt = System.currentTimeMillis()\n        pipeline.pretendBlank = pretendBroken && !software\n        val info = (if (software) selector.software(mime, videoWidth, videoHeight) else null) ?: (if (h265) hevcDecoder else avcDecoder) ?: error", 1),
    # dropping a frame spoils every later one, and the first one is never sent again: wait instead, and let the phone slow down
    ("        val retries = if (firstFrameQueued) FEED_RETRIES else FIRST_FEED_RETRIES\n        repeat(retries) {\n            val idx = c.dequeueInputBuffer(FEED_WAIT_US)",
     "        val until = System.currentTimeMillis() + 4000\n        while (System.currentTimeMillis() < until) {\n            if (codec !== c) return\n            val idx = c.dequeueInputBuffer(0)", 1),
    ("""                return
            }
            drainOutput()
        }
        droppedFrames++
        Log.w(TAG, "Decoder input queue full; dropping frame. drops=$droppedFrames")""", """                return
            }
            drainOutput()
            lock.wait(4)     // lets the screen and the remote in meanwhile
        }
        droppedFrames++
        error("decoder stopped taking frames")""", 1),
    ("    var benchmarkLog = false\n", "    var benchmarkLog = false\n    var pretendBroken = false   // tests only\n", 1))
change("renderer/VideoPipeline.kt",
    ("        egl?.swap(window)\n    }\n\n    private fun _initGl", "    }\n\n    private fun _initGl", 1),
    ("""            st.updateTexImage()
            hasFrame = true
            return""", """            st.updateTexImage()
            st.getTransformMatrix(texMatrix)
            hasFrame = true
            look()
            return""", 1),
    ("        st.getTransformMatrix(texMatrix)\n        hasFrame = true\n        _render()", "        st.getTransformMatrix(texMatrix)\n        hasFrame = true\n        look()\n        _render()", 1),
    ("    private fun _releaseGl() {", "    private fun _releaseGl() {\n        probe = 0", 1),
    ("    fun start() = synchronized(lock) {", """    @Volatile private var turned = 0
    /** Pictures that came out of the decoder, and whether one of them had anything on it. */
    @Volatile var arrived = 0; private set
    @Volatile var seen = false; private set
    @Volatile var pretendBlank = false
    private var probe = 0
    private val probed = ByteBuffer.allocateDirect(32 * 32 * 4)
    fun fresh() { arrived = 0; seen = false }

    private fun look() {
        if (!seen && (arrived < 5 || arrived % 10 == 0)) probeNow()
        arrived++     // only after looking, so that a slow first look is not taken for an empty picture
    }

    private fun probeNow() {
        if (probe == 0) {
            val id = IntArray(1)
            GLES20.glGenTextures(1, id, 0); val tex = id[0]
            GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, tex)
            GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D, 0, GLES20.GL_RGBA, 32, 32, 0, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, null)
            GLES20.glGenFramebuffers(1, id, 0); probe = id[0]
            GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, probe)
            GLES20.glFramebufferTexture2D(GLES20.GL_FRAMEBUFFER, GLES20.GL_COLOR_ATTACHMENT0, GLES20.GL_TEXTURE_2D, tex, 0)
        } else GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, probe)
        Matrix.setIdentityM(mvp, 0)
        draw(32, 32)
        probed.position(0)
        GLES20.glReadPixels(0, 0, 32, 32, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, probed)
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, 0)
        // one flat colour over the whole screen, black or the green of a failed conversion, is no picture
        for (c in 0..2) {
            var lo = 255; var hi = 0
            for (i in 0 until 32 * 32) { val v = probed.get(i * 4 + c).toInt() and 255; if (v < lo) lo = v; if (v > hi) hi = v }
            if (hi - lo > 20) { seen = true; Log.i(TAG, "picture seen after ${arrived + 1} frames"); return }
        }
    }

    @Volatile private var filling = false
    fun fill(on: Boolean) = synchronized(lock) { filling = on; displayDirty = true; lock.notifyAll() }
    private val mvp = FloatArray(16)
    private var uMvp = 0
    fun turn(degrees: Int) = synchronized(lock) { turned = degrees; displayDirty = true; lock.notifyAll() }

    fun start() = synchronized(lock) {""", 1),
    ("""        GLES20.glViewport(0, 0, winW, winH)
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT)
""", """        aim()
        draw(winW, winH)
        egl?.swap(window)
    }

    private fun aim() {
        // whole picture visible, turned with the monitor
        val side = turned % 180 != 0
        val w = (if (side) videoH else videoW).coerceAtLeast(1).toFloat()
        val h = (if (side) videoW else videoH).coerceAtLeast(1).toFloat()
        // filling cuts a little off; a picture lying across the monitor would lose most of itself, so that one stays whole
        val k = if (filling && (w > h) == (winW > winH)) maxOf(winW / w, winH / h) else minOf(winW / w, winH / h)
        Matrix.setIdentityM(mvp, 0)
        Matrix.scaleM(mvp, 0, w * k / winW, h * k / winH, 1f)
        Matrix.rotateM(mvp, 0, -turned.toFloat(), 0f, 0f, 1f)
    }

    private fun draw(w: Int, h: Int) {
        GLES20.glViewport(0, 0, w, h)
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT)
        if (pretendBlank) return
""", 1),
    ("        GLES20.glUniformMatrix4fv(uTexMatrix, 1, false, texMatrix, 0)\n", "        GLES20.glUniformMatrix4fv(uTexMatrix, 1, false, texMatrix, 0)\n        GLES20.glUniformMatrix4fv(uMvp, 1, false, mvp, 0)\n", 1),
    ("        uTexMatrix = GLES20", "        uMvp = GLES20.glGetUniformLocation(program, \"uMvp\")\n        uTexMatrix = GLES20", 1),
    ('"uniform mat4 uTexMatrix;\\n" +', '"uniform mat4 uTexMatrix;\\n" +\n            "uniform mat4 uMvp;\\n" +', 1),
    ("gl_Position = vec4(aPos, 0.0, 1.0);", "gl_Position = uMvp * vec4(aPos, 0.0, 1.0);", 1))
print("AirPlay receiver ready")
