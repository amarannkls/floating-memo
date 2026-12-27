package com.localmemo.overlay

import android.content.Context
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object TokenCleaner {
    const val DEFAULT_START = "vk1"
    const val DEFAULT_END = "&"
    const val KEEP_START = true

    fun extract(
        rawInput: String,
        startMarker: String = DEFAULT_START,
        endMarker: String = DEFAULT_END,
        keepStart: Boolean = KEEP_START
    ): String {
        val raw = rawInput.trim()
        if (raw.isEmpty() || startMarker.isEmpty()) return raw

        val startIndex = raw.indexOf(startMarker, ignoreCase = true)
        if (startIndex == -1) return raw

        val sliceStart = if (keepStart) startIndex else startIndex + startMarker.length
        val afterStart = raw.substring(sliceStart)

        val endIndex = if (endMarker.isNotEmpty()) {
            afterStart.indexOf(endMarker, ignoreCase = true)
        } else {
            -1
        }

        val fallbackEnd = if (endIndex == -1 && endMarker != "\n") {
            afterStart.indexOfFirst { it == '\n' || it == '\r' }
        } else {
            -1
        }

        val finalEnd = when {
            endIndex != -1 -> endIndex
            fallbackEnd != -1 -> fallbackEnd
            else -> -1
        }

        return if (finalEnd != -1) {
            afterStart.substring(0, finalEnd).trim()
        } else {
            afterStart.trim()
        }
    }

    fun buildLine(number: String, password: String, token: String): String {
        return "${number.trim()}:${password.trim()}:${token.trim()}"
    }

    fun todayKey(): String {
        return SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
    }

    fun pagesDir(context: Context): File {
        val dir = File(context.filesDir, "pages")
        if (!dir.exists()) dir.mkdirs()
        return dir
    }

    fun appendToday(context: Context, line: String): String {
        val day = todayKey()
        val file = File(pagesDir(context), "$day.txt")
        val existing = if (file.exists()) file.readText().trimEnd('\n', '\r') else ""
        val next = if (existing.isEmpty()) line else "$existing\n$line"
        file.writeText("$next\n")
        return day
    }

    fun listPageFiles(context: Context): List<File> {
        return pagesDir(context)
            .listFiles { f -> f.isFile && f.name.endsWith(".txt") }
            ?.sortedByDescending { it.name }
            ?: emptyList()
    }
}
