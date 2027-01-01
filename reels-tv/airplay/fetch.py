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
change("renderer/VideoRenderer.kt", ("private val pipeline", "val pipeline", 1))
change("renderer/VideoPipeline.kt",
    ("    fun start() = synchronized(lock) {", """    @Volatile private var turned = 0
    @Volatile private var filling = false
    fun fill(on: Boolean) = synchronized(lock) { filling = on; displayDirty = true; lock.notifyAll() }
    private val mvp = FloatArray(16)
    private var uMvp = 0
    fun turn(degrees: Int) = synchronized(lock) { turned = degrees; displayDirty = true; lock.notifyAll() }

    fun start() = synchronized(lock) {""", 1),
    ("        GLES20.glUniformMatrix4fv(uTexMatrix, 1, false, texMatrix, 0)\n", """        GLES20.glUniformMatrix4fv(uTexMatrix, 1, false, texMatrix, 0)
        // whole picture visible, turned with the monitor
        val side = turned % 180 != 0
        val w = (if (side) videoH else videoW).coerceAtLeast(1).toFloat()
        val h = (if (side) videoW else videoH).coerceAtLeast(1).toFloat()
        // filling cuts a little off; a picture lying across the monitor would lose most of itself, so that one stays whole
        val k = if (filling && (w > h) == (winW > winH)) maxOf(winW / w, winH / h) else minOf(winW / w, winH / h)
        Matrix.setIdentityM(mvp, 0)
        Matrix.scaleM(mvp, 0, w * k / winW, h * k / winH, 1f)
        Matrix.rotateM(mvp, 0, -turned.toFloat(), 0f, 0f, 1f)
        GLES20.glUniformMatrix4fv(uMvp, 1, false, mvp, 0)
""", 1),
    ("        uTexMatrix = GLES20", "        uMvp = GLES20.glGetUniformLocation(program, \"uMvp\")\n        uTexMatrix = GLES20", 1),
    ('"uniform mat4 uTexMatrix;\\n" +', '"uniform mat4 uTexMatrix;\\n" +\n            "uniform mat4 uMvp;\\n" +', 1),
    ("gl_Position = vec4(aPos, 0.0, 1.0);", "gl_Position = uMvp * vec4(aPos, 0.0, 1.0);", 1))
print("AirPlay receiver ready")
