package com.localmemo.overlay

import android.Manifest
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.HorizontalScrollView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import java.io.File

class MainActivity : Activity() {
    private lateinit var memoText: TextView
    private lateinit var pageTitle: TextView
    private lateinit var daysContainer: LinearLayout
    private var selectedDay: String = ""
    private var pendingAutoStartOverlay: Boolean = false

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun bg(fill: String, stroke: String? = null, radiusDp: Int = 12): GradientDrawable {
        return GradientDrawable().apply {
            cornerRadius = dp(radiusDp).toFloat()
            setColor(Color.parseColor(fill))
            if (stroke != null) setStroke(dp(1), Color.parseColor(stroke))
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        selectedDay = TokenCleaner.todayKey()

        if (Build.VERSION.SDK_INT >= 33) {
            if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 200)
            }
        }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(Color.parseColor("#07090E"))
            setPadding(dp(16), dp(22), dp(16), dp(16))
        }

        val topRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(14))
        }

        val appIcon = ImageView(this).apply {
            setImageResource(R.mipmap.ic_launcher_round)
            scaleType = ImageView.ScaleType.CENTER_CROP
            layoutParams = LinearLayout.LayoutParams(dp(30), dp(30)).apply {
                marginEnd = dp(8)
            }
        }
        topRow.addView(appIcon)

        val title = TextView(this).apply {
            text = "VK Iid"
            textSize = 19f
            setTypeface(null, Typeface.BOLD)
            setTextColor(Color.WHITE)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        topRow.addView(title)

        val startBtn = Button(this).apply {
            text = "تشغيل العائم"
            isAllCaps = false
            textSize = 12f
            setTypeface(null, Typeface.BOLD)
            setTextColor(Color.parseColor("#07090E"))
            background = bg("#10B981", radiusDp = 10)
            setPadding(dp(14), dp(6), dp(14), dp(6))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply {
                marginEnd = dp(6)
            }
            setOnClickListener {
                getSharedPreferences(FloatingOverlayService.PREFS, Context.MODE_PRIVATE)
                    .edit()
                    .putBoolean(FloatingOverlayService.KEY_OVERLAY_ENABLED, true)
                    .apply()
                if (!Settings.canDrawOverlays(this@MainActivity)) {
                    pendingAutoStartOverlay = true
                    val intent = Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:$packageName")
                    )
                    startActivity(intent)
                    Toast.makeText(
                        this@MainActivity,
                        "فعّل صلاحية الظهور فوق التطبيقات",
                        Toast.LENGTH_LONG
                    ).show()
                } else {
                    startFloatingOverlay(minimizeApp = true)
                }
            }
        }
        topRow.addView(startBtn)

        val stopBtn = Button(this).apply {
            text = "إيقاف"
            isAllCaps = false
            textSize = 12f
            setTextColor(Color.parseColor("#CBD5E1"))
            background = bg("#10141D", "#242D40", 10)
            setPadding(dp(12), dp(6), dp(12), dp(6))
            setOnClickListener {
                pendingAutoStartOverlay = false
                getSharedPreferences(FloatingOverlayService.PREFS, Context.MODE_PRIVATE)
                    .edit()
                    .putBoolean(FloatingOverlayService.KEY_OVERLAY_ENABLED, false)
                    .apply()
                stopService(Intent(this@MainActivity, FloatingOverlayService::class.java))
                Toast.makeText(this@MainActivity, "تم الإيقاف", Toast.LENGTH_SHORT).show()
            }
        }
        topRow.addView(stopBtn)
        root.addView(topRow)

        daysContainer = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
        }
        val daysScroll = HorizontalScrollView(this).apply {
            addView(daysContainer)
            setPadding(0, 0, 0, dp(10))
        }
        root.addView(daysScroll)

        pageTitle = TextView(this).apply {
            textSize = 12f
            setTextColor(Color.parseColor("#94A3B8"))
            setPadding(0, 0, 0, dp(6))
        }
        root.addView(pageTitle)

        memoText = TextView(this).apply {
            textSize = 12.5f
            typeface = Typeface.MONOSPACE
            setTextColor(Color.parseColor("#ECFDF5"))
            layoutDirection = View.LAYOUT_DIRECTION_LTR
            setTextIsSelectable(true)
            background = bg("#10141D", "#1E2534", 14)
            setPadding(dp(14), dp(14), dp(14), dp(14))
        }
        val scroll = ScrollView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
            addView(memoText)
        }
        root.addView(scroll)

        val actions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(12), 0, 0)
        }

        val lpAct = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
            marginEnd = dp(8)
        }
        val copyBtn = Button(this).apply {
            text = "نسخ الصفحة"
            isAllCaps = false
            setTypeface(null, Typeface.BOLD)
            setTextColor(Color.parseColor("#07090E"))
            background = bg("#10B981", radiusDp = 12)
            layoutParams = lpAct
            setOnClickListener {
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("accounts", currentPageContent()))
                Toast.makeText(this@MainActivity, "تم نسخ صفحة $selectedDay", Toast.LENGTH_SHORT).show()
            }
        }
        actions.addView(copyBtn)

        val shareBtn = Button(this).apply {
            text = "مشاركة"
            isAllCaps = false
            setTextColor(Color.parseColor("#E2E8F0"))
            background = bg("#151A26", "#242D40", 12)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 0.7f)
            setOnClickListener {
                val text = currentPageContent()
                if (text.isEmpty()) return@setOnClickListener
                val sendIntent = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_SUBJECT, "$selectedDay.txt")
                    putExtra(Intent.EXTRA_TEXT, text)
                }
                startActivity(Intent.createChooser(sendIntent, "مشاركة صفحة $selectedDay"))
            }
        }
        actions.addView(shareBtn)
        root.addView(actions)

        setContentView(root)
    }

    override fun onResume() {
        super.onResume()
        renderPages()
        val overlayEnabled = getSharedPreferences(FloatingOverlayService.PREFS, Context.MODE_PRIVATE)
            .getBoolean(FloatingOverlayService.KEY_OVERLAY_ENABLED, false)
        if (pendingAutoStartOverlay && Settings.canDrawOverlays(this)) {
            pendingAutoStartOverlay = false
            startFloatingOverlay(minimizeApp = true)
        } else if (overlayEnabled && Settings.canDrawOverlays(this)) {
            startFloatingOverlay(minimizeApp = false)
        }
    }

    private fun startFloatingOverlay(minimizeApp: Boolean) {
        val svc = Intent(this, FloatingOverlayService::class.java)
        startForegroundService(svc)
        if (minimizeApp) {
            Toast.makeText(this, "الزر العائم يعمل الآن فوق كل التطبيقات", Toast.LENGTH_SHORT).show()
            moveTaskToBack(true)
        }
    }

    private fun currentPageContent(): String {
        val pageFile = File(TokenCleaner.pagesDir(this), "$selectedDay.txt")
        return if (pageFile.exists()) pageFile.readText().trim() else ""
    }

    private fun renderPages() {
        val today = TokenCleaner.todayKey()
        val files = TokenCleaner.listPageFiles(this)
        val keys = linkedSetOf(today)
        files.forEach { keys.add(it.name.removeSuffix(".txt")) }
        if (!keys.contains(selectedDay)) selectedDay = today

        daysContainer.removeAllViews()
        for (day in keys) {
            val active = day == selectedDay
            val btn = Button(this).apply {
                text = if (day == today) "اليوم" else day.takeLast(5)
                isAllCaps = false
                textSize = 12f
                setTextColor(Color.parseColor(if (active) "#34D399" else "#94A3B8"))
                background = bg(if (active) "#0B2922" else "#10141D", if (active) "#10B981" else "#1E2534", 10)
                setPadding(dp(14), dp(6), dp(14), dp(6))
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
                ).apply {
                    marginEnd = dp(8)
                }
                setOnClickListener {
                    selectedDay = day
                    renderPages()
                }
            }
            daysContainer.addView(btn)
        }

        val content = currentPageContent()
        val count = if (content.isEmpty()) 0 else content.lines().count { it.isNotBlank() }
        pageTitle.text = "$selectedDay.txt  ·  $count حساب"
        memoText.text = if (content.isEmpty()) "فارغة — اضغط على الزر العائم للبدء." else content
    }
}
