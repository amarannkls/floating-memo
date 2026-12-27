package com.localmemo.overlay

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.text.Editable
import android.text.TextWatcher
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.inputmethod.InputMethodManager
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import kotlin.math.abs

class FloatingOverlayService : Service() {

    companion object {
        const val ACTION_OPEN_PANEL = "com.localmemo.overlay.OPEN_PANEL"
        const val PREFS = "memo_draft_prefs"
        const val KEY_OVERLAY_ENABLED = "overlay_enabled"
    }

    private lateinit var windowManager: WindowManager
    private var bubbleView: TextView? = null
    private var panelView: LinearLayout? = null
    private lateinit var bubbleParams: WindowManager.LayoutParams
    private lateinit var panelParams: WindowManager.LayoutParams

    private var step = 1
    private var number = ""
    private var password = ""
    private var token = ""
    private var updatingText = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        loadDraft()
        startForegroundNotification()
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        initBubble()
        initPanel()
        ensureBubbleAttached()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!Settings.canDrawOverlays(this)) {
            Toast.makeText(this, "فعّل صلاحية الظهور فوق التطبيقات أولاً", Toast.LENGTH_LONG).show()
            stopSelf()
            return START_NOT_STICKY
        }

        if (intent?.action == ACTION_OPEN_PANEL) {
            showPanel()
        } else {
            ensureBubbleAttached()
        }
        return START_STICKY
    }

    private fun saveDraft() {
        getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putInt("step", step)
            .putString("number", number)
            .putString("password", password)
            .putString("token", token)
            .apply()
    }

    private fun loadDraft() {
        val prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        step = prefs.getInt("step", 1).coerceIn(1, 3)
        number = prefs.getString("number", "") ?: ""
        password = prefs.getString("password", "") ?: ""
        token = prefs.getString("token", "") ?: ""
    }

    private fun clearDraft() {
        step = 1
        number = ""
        password = ""
        token = ""
        saveDraft()
    }

    private fun startForegroundNotification() {
        val channelId = "memo_overlay_channel"
        val channel = NotificationChannel(
            channelId,
            "VK Iid",
            NotificationManager.IMPORTANCE_LOW
        )
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(channel)

        val openIntent = Intent(this, FloatingOverlayService::class.java).apply {
            action = ACTION_OPEN_PANEL
        }
        val pendingOpen = PendingIntent.getService(
            this,
            10,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = Notification.Builder(this, channelId)
            .setContentTitle("VK Iid تعمل فوق التطبيقات")
            .setContentText("اضغط هنا لفتح النافذة الصغيرة فوق أي تطبيق")
            .setSmallIcon(android.R.drawable.ic_input_add)
            .setContentIntent(pendingOpen)
            .setOngoing(true)
            .build()

        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(101, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(101, notification)
        }
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun roundedBg(fill: String, stroke: String? = null, radiusDp: Int = 14): GradientDrawable {
        return GradientDrawable().apply {
            cornerRadius = dp(radiusDp).toFloat()
            setColor(Color.parseColor(fill))
            if (stroke != null) setStroke(dp(1), Color.parseColor(stroke))
        }
    }

    private fun initBubble() {
        val sizePx = dp(46)
        val bubble = TextView(this).apply {
            text = "+"
            textSize = 20f
            gravity = Gravity.CENTER
        }
        bubbleView = bubble

        bubbleParams = WindowManager.LayoutParams(
            sizePx,
            sizePx,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = dp(10)
            y = dp(100)
        }

        var initialX = 0
        var initialY = 0
        var touchX = 0f
        var touchY = 0f
        var moved = false

        bubble.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = bubbleParams.x
                    initialY = bubbleParams.y
                    touchX = event.rawX
                    touchY = event.rawY
                    moved = false
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (event.rawX - touchX).toInt()
                    val dy = (event.rawY - touchY).toInt()
                    if (abs(dx) > 8 || abs(dy) > 8) moved = true
                    val maxX = (resources.displayMetrics.widthPixels - sizePx - dp(6)).coerceAtLeast(0)
                    val maxY = (resources.displayMetrics.heightPixels - sizePx - dp(24)).coerceAtLeast(0)
                    bubbleParams.x = (initialX + dx).coerceIn(dp(6), maxX)
                    bubbleParams.y = (initialY + dy).coerceIn(dp(24), maxY)
                    if (bubble.parent != null) {
                        try {
                            windowManager.updateViewLayout(bubble, bubbleParams)
                        } catch (_: Exception) {
                        }
                    }
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (!moved) {
                        showPanel()
                    } else {
                        val mid = resources.displayMetrics.widthPixels / 2
                        val maxX = (resources.displayMetrics.widthPixels - sizePx - dp(8)).coerceAtLeast(dp(8))
                        bubbleParams.x = if (bubbleParams.x + sizePx / 2 < mid) dp(8) else maxX
                        if (bubble.parent != null) {
                            try {
                                windowManager.updateViewLayout(bubble, bubbleParams)
                            } catch (_: Exception) {
                            }
                        }
                    }
                    true
                }
                else -> false
            }
        }
    }

    private fun ensureBubbleAttached() {
        if (!Settings.canDrawOverlays(this)) return
        updateBubbleLook()
        val bubble = bubbleView ?: return
        if (panelView?.parent != null) return
        if (bubble.parent == null) {
            try {
                windowManager.addView(bubble, bubbleParams)
            } catch (_: Exception) {
            }
        }
    }

    private fun updateBubbleLook() {
        bubbleView?.let { bubble ->
            val hasDraft = number.isNotEmpty() || password.isNotEmpty() || token.isNotEmpty()
            if (hasDraft) {
                bubble.text = "$step/3"
                bubble.textSize = 11.5f
                bubble.setTextColor(Color.parseColor("#07090E"))
                bubble.background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(Color.parseColor("#F59E0B"))
                    setStroke(dp(1), Color.parseColor("#FCD34D"))
                }
            } else {
                bubble.text = ""
                bubble.setBackgroundResource(R.mipmap.ic_launcher_round)
            }
        }
    }

    private fun initPanel() {
        val widthPx = (resources.displayMetrics.widthPixels * 0.90).toInt()
        panelParams = WindowManager.LayoutParams(
            widthPx,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = dp(60)
            softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE or
                WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE
        }
    }

    private fun readClip(): String {
        val clip = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        val primary = clip.primaryClip ?: return ""
        if (primary.itemCount == 0) return ""
        return primary.getItemAt(0).coerceToText(this)?.toString() ?: ""
    }

    private fun styleBtn(btn: Button, bg: String, textColor: String): Button {
        return btn.apply {
            setTextColor(Color.parseColor(textColor))
            background = roundedBg(bg, radiusDp = 10)
            isAllCaps = false
            textSize = 12.5f
            setPadding(dp(6), dp(8), dp(6), dp(8))
        }
    }

    private fun buildPanelUi(): LinearLayout {
        val pad = dp(12)
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setPadding(pad, pad, pad, pad)
            background = roundedBg("#10141D", "#242D40", radiusDp = 16)

            // Tap outside the compact top box -> minimize back to small floating circle
            setOnTouchListener { _, event ->
                if (event.action == MotionEvent.ACTION_OUTSIDE) {
                    hidePanel()
                    true
                } else {
                    false
                }
            }

            val headerRow = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, 0, 0, dp(8))
            }

            val title = TextView(context).apply {
                text = when (step) {
                    1 -> "الرقم  1/3"
                    2 -> "كلمة المرور  2/3"
                    else -> "التوكن  3/3"
                }
                textSize = 12.5f
                setTypeface(null, Typeface.BOLD)
                setTextColor(Color.parseColor("#F1F5F9"))
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            headerRow.addView(title)

            val pasteBtn = styleBtn(Button(context), "#1A202E", "#E2E8F0").apply {
                text = "لصق"
                textSize = 11f
            }
            headerRow.addView(pasteBtn)
            addView(headerRow)

            val input = EditText(context).apply {
                hint = when (step) {
                    1 -> "48..."
                    2 -> "كلمة المرور"
                    else -> "الصق التوكن (يُقص تلقائياً)"
                }
                setHintTextColor(Color.parseColor("#64748B"))
                setTextColor(Color.parseColor(if (step == 3) "#6EE7B7" else "#F8FAFC"))
                typeface = Typeface.MONOSPACE
                textSize = 12.5f
                background = roundedBg("#07090E", "#242D40", radiusDp = 10)
                setPadding(dp(10), dp(9), dp(10), dp(9))
                layoutDirection = View.LAYOUT_DIRECTION_LTR
                gravity = Gravity.START
                maxLines = if (step == 3) 2 else 1
                isFocusableInTouchMode = true
                setText(
                    when (step) {
                        1 -> number
                        2 -> password
                        else -> token
                    }
                )
            }
            addView(input)

            input.post {
                input.requestFocus()
                val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
                imm.showSoftInput(input, InputMethodManager.SHOW_IMPLICIT)
            }

            pasteBtn.setOnClickListener {
                val clip = readClip()
                if (clip.isEmpty()) return@setOnClickListener
                if (step == 3) {
                    val cleaned = TokenCleaner.extract(clip)
                    updatingText = true
                    input.setText(cleaned)
                    input.setSelection(cleaned.length)
                    updatingText = false
                    token = cleaned
                    saveDraft()
                } else {
                    val clean = clip.trim()
                    input.setText(clean)
                    input.setSelection(clean.length)
                }
            }

            if (step == 3) {
                input.addTextChangedListener(object : TextWatcher {
                    override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
                    override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
                    override fun afterTextChanged(s: Editable?) {
                        if (updatingText) return
                        val raw = s?.toString() ?: ""
                        val cleaned = TokenCleaner.extract(raw)
                        token = cleaned
                        if (cleaned != raw && raw.contains(TokenCleaner.DEFAULT_START, ignoreCase = true)) {
                            updatingText = true
                            input.setText(cleaned)
                            input.setSelection(cleaned.length)
                            updatingText = false
                        }
                        saveDraft()
                    }
                })
            }

            // Exact 3 Buttons Row: التالي | مؤقت | حفظ
            val buttons = LinearLayout(context).apply {
                orientation = LinearLayout.HORIZONTAL
                setPadding(0, dp(10), 0, 0)
            }

            val lp = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(6)
            }
            val lpLast = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)

            val nextBtn = styleBtn(Button(context), "#1A202E", "#F1F5F9").apply {
                text = "التالي"
                layoutParams = lp
                setOnClickListener {
                    val value = input.text.toString().trim()
                    when (step) {
                        1 -> {
                            if (value.isEmpty()) return@setOnClickListener
                            number = value
                            step = 2
                            saveDraft()
                            refreshPanel()
                        }
                        2 -> {
                            if (value.isEmpty()) return@setOnClickListener
                            password = value
                            step = 3
                            saveDraft()
                            refreshPanel()
                        }
                        else -> {
                            if (value.isEmpty()) return@setOnClickListener
                            saveAccountAndReset(value)
                        }
                    }
                }
            }
            buttons.addView(nextBtn)

            val pauseBtn = styleBtn(Button(context), "#452A07", "#FCD34D").apply {
                text = "مؤقت"
                layoutParams = lp
                setOnClickListener {
                    val value = input.text.toString().trim()
                    if (step == 1 && value.isNotEmpty()) {
                        number = value
                        step = 2
                    } else if (step == 2 && value.isNotEmpty()) {
                        password = value
                        step = 3
                    } else if (step == 3 && value.isNotEmpty()) {
                        token = TokenCleaner.extract(value)
                    }
                    saveDraft()
                    hidePanel()
                }
            }
            buttons.addView(pauseBtn)

            val saveBtn = styleBtn(Button(context), "#10B981", "#07090E").apply {
                text = "حفظ"
                setTypeface(null, Typeface.BOLD)
                layoutParams = lpLast
                setOnClickListener {
                    val value = input.text.toString().trim()
                    if (step == 1) {
                        if (value.isEmpty()) return@setOnClickListener
                        number = value
                        step = 2
                        saveDraft()
                        refreshPanel()
                    } else if (step == 2) {
                        if (value.isEmpty()) return@setOnClickListener
                        password = value
                        step = 3
                        saveDraft()
                        refreshPanel()
                    } else {
                        if (value.isEmpty()) return@setOnClickListener
                        saveAccountAndReset(value)
                    }
                }
            }
            buttons.addView(saveBtn)
            addView(buttons)
        }
    }

    private fun saveAccountAndReset(rawToken: String) {
        if (number.isEmpty() || password.isEmpty()) return
        val finalToken = TokenCleaner.extract(rawToken)
        val line = TokenCleaner.buildLine(number, password, finalToken)
        TokenCleaner.appendToday(this, line)
        Toast.makeText(this, "تم الحفظ في صفحة اليوم", Toast.LENGTH_SHORT).show()
        clearDraft()
        updateBubbleLook()
        refreshPanel()
    }

    private fun showPanel() {
        if (!Settings.canDrawOverlays(this)) return
        val panel = buildPanelUi()
        panelView = panel
        bubbleView?.let {
            if (it.parent != null) {
                try {
                    windowManager.removeView(it)
                } catch (_: Exception) {
                }
            }
        }
        if (panel.parent == null) {
            try {
                windowManager.addView(panel, panelParams)
            } catch (_: Exception) {
                Toast.makeText(this, "تعذّر إظهار النافذة فوق التطبيقات", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun hidePanel() {
        panelView?.let {
            if (it.parent != null) {
                try {
                    val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
                    imm.hideSoftInputFromWindow(it.windowToken, 0)
                    windowManager.removeView(it)
                } catch (_: Exception) {
                }
            }
        }
        ensureBubbleAttached()
    }

    private fun refreshPanel() {
        panelView?.let {
            if (it.parent != null) {
                try {
                    windowManager.removeView(it)
                } catch (_: Exception) {
                }
            }
        }
        val panel = buildPanelUi()
        panelView = panel
        try {
            windowManager.addView(panel, panelParams)
        } catch (_: Exception) {
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        bubbleView?.let {
            if (it.parent != null) {
                try {
                    windowManager.removeView(it)
                } catch (_: Exception) {
                }
            }
        }
        panelView?.let {
            if (it.parent != null) {
                try {
                    windowManager.removeView(it)
                } catch (_: Exception) {
                }
            }
        }
    }
}
