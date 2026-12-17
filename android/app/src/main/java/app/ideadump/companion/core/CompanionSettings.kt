package app.ideadump.companion.core

import android.content.Context
import androidx.datastore.preferences.core.*
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.map

private val Context.companionPreferences by preferencesDataStore("companion_settings")

data class SettingsSnapshot(
    val lyricsEnabled: Boolean = false,
    val financeEnabled: Boolean = false,
    val offsetMs: Int = 0,
    val mappings: Map<String, String> = emptyMap(),
)
class CompanionSettings(private val context: Context) {
    companion object {
        const val RYT = "my.rytbank.app"
        private const val SOURCE_PREFIX = "source."
        private val lyrics = booleanPreferencesKey("lyrics")
        private val finance = booleanPreferencesKey("finance")
        private val offset = intPreferencesKey("offset_ms")
    }
    val flow = context.companionPreferences.data.map { data ->
        val mappings = data.asMap().mapNotNull { (key, value) ->
            if (key.name.startsWith(SOURCE_PREFIX) && value is String) key.name.removePrefix(SOURCE_PREFIX) to value
            else null
        }.toMap()
        SettingsSnapshot(data[lyrics] ?: false, data[finance] ?: false, data[offset] ?: 0, mappings)
    }
    suspend fun lyrics(enabled: Boolean) { context.companionPreferences.edit { it[lyrics] = enabled } }
    suspend fun finance(enabled: Boolean) { context.companionPreferences.edit { it[finance] = enabled } }
    suspend fun offset(value: Int) { context.companionPreferences.edit { it[offset] = value.coerceIn(-5000,5000) / 100 * 100 } }
    suspend fun mapSource(pkg: String, sourceId: String?) {
        val key = stringPreferencesKey(SOURCE_PREFIX + pkg)
        context.companionPreferences.edit {
            if (sourceId == null) it.remove(key)
            else it[key] = sourceId
        }
    }
    suspend fun clearMappings() {
        context.companionPreferences.edit { data ->
            data.asMap().keys.filter { it.name.startsWith(SOURCE_PREFIX) }.forEach { data.remove(it) }
            data[finance] = false
        }
    }
}
