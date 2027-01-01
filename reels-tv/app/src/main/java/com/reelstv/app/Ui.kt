package com.reelstv.app

import android.app.Activity
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.StateListDrawable
import android.view.Gravity
import android.view.ViewGroup
import android.widget.TextView
import java.util.concurrent.Executors

val ACCENT = Color.parseColor("#FF7A59")
val PANEL = Color.parseColor("#1F1F29")
val RAISED = Color.parseColor("#34343F")
val DIM = Color.parseColor("#B4B6C2")
val GLASS = Color.parseColor("#E6101014")
const val MATCH = ViewGroup.LayoutParams.MATCH_PARENT
const val WRAP = ViewGroup.LayoutParams.WRAP_CONTENT

fun Context.dp(v: Int) = (v * resources.displayMetrics.density).toInt()
fun Context.box(color: Int, radius: Int = 10, stroke: Int = 0) = GradientDrawable().apply {
    setColor(color); cornerRadius = dp(radius).toFloat()
    if (stroke != 0) setStroke(dp(3), stroke)
}
fun Context.text(s: String, size: Float = 16f, color: Int = Color.WHITE, bold: Boolean = false) = TextView(this).apply {
    text = s; textSize = size; setTextColor(color)
    if (bold) typeface = Typeface.DEFAULT_BOLD
}
fun Context.button(s: String, onClick: (TextView) -> Unit) = text(s, 18f).apply {
    background = StateListDrawable().apply {
        addState(intArrayOf(android.R.attr.state_focused), box(RAISED, 10, ACCENT))
        addState(intArrayOf(android.R.attr.state_pressed), box(RAISED, 10, ACCENT))
        addState(intArrayOf(), box(PANEL))
    }
    isFocusable = true; isClickable = true
    gravity = Gravity.CENTER_VERTICAL
    setPadding(dp(22), dp(13), dp(22), dp(13))
    setOnClickListener { onClick(this) }
}
val io = Executors.newCachedThreadPool()!!
fun Activity.ui(f: () -> Unit) = runOnUiThread { if (!isFinishing && !isDestroyed) f() }
