package app.ideadump.companion.finance

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp

@Composable
internal fun FinanceAppLinks(
    installedApps: List<InstalledFinanceApp>,
    mappings: Map<String, String>,
    sources: List<FinanceSource>,
    enabled: Boolean,
    onLink: (String, String?) -> Unit,
    onAddSource: () -> Unit,
) {
    var choosingApp by remember { mutableStateOf(false) }
    var editingApp by remember { mutableStateOf<InstalledFinanceApp?>(null) }
    val listedApps = installedApps.associateBy { it.packageName }

    if (mappings.isEmpty()) Text("No apps linked")
    for ((packageName, sourceId) in mappings) {
        val app = listedApps[packageName] ?: InstalledFinanceApp(packageName, packageName)
        key(packageName) {
            Column {
                Text(app.label, style = MaterialTheme.typography.titleMedium)
                OutlinedButton(enabled = enabled, onClick = { editingApp = app }) {
                    Text(sources.find { it.id == sourceId }?.name ?: "Source unavailable")
                }
            }
        }
    }
    OutlinedButton(enabled = enabled, onClick = { choosingApp = true }) { Text("Link an app") }

    if (choosingApp && enabled) {
        InstalledAppPicker(
            apps = installedApps.filterNot { it.packageName in mappings },
            onDismiss = { choosingApp = false },
            onSelect = { app -> choosingApp = false; editingApp = app },
        )
    }
    editingApp?.takeIf { enabled }?.let { app ->
        val currentSource = mappings[app.packageName]
        SourceLinkDialog(
            app = app,
            sources = sources,
            currentSource = currentSource,
            onDismiss = { editingApp = null },
            onAddSource = onAddSource,
            onLink = { sourceId -> editingApp = null; onLink(app.packageName, sourceId) },
        )
    }
}

@Composable
private fun InstalledAppPicker(apps: List<InstalledFinanceApp>, onDismiss: () -> Unit, onSelect: (InstalledFinanceApp) -> Unit) {
    var query by remember { mutableStateOf("") }
    val search = query.trim()
    val matches = apps.filter { it.label.contains(search, ignoreCase = true) || it.packageName.contains(search, ignoreCase = true) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Choose an installed app") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(query, { query = it }, Modifier.fillMaxWidth(), label = { Text("Find app") }, singleLine = true)
                if (matches.isEmpty()) Text(if (apps.isEmpty()) "No apps available to link" else "No matching apps")
                else LazyColumn(Modifier.heightIn(max = 280.dp)) {
                    items(matches, key = { it.packageName }) { app ->
                        TextButton(onClick = { onSelect(app) }, modifier = Modifier.fillMaxWidth()) {
                            Column(Modifier.fillMaxWidth()) {
                                Text(app.label)
                                Text(app.packageName, style = MaterialTheme.typography.bodySmall)
                            }
                        }
                    }
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}

@Composable
private fun SourceLinkDialog(
    app: InstalledFinanceApp,
    sources: List<FinanceSource>,
    currentSource: String?,
    onDismiss: () -> Unit,
    onAddSource: () -> Unit,
    onLink: (String?) -> Unit,
) {
    var selected by remember(app.packageName, currentSource) { mutableStateOf(currentSource) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Finance source for ${app.label}") },
        text = {
            Column {
                Text("Eligible payment notifications from this app go to the selected source.")
                if (sources.isEmpty()) TextButton(onClick = onAddSource) { Text("Add source in IdeaDump") }
                else LazyColumn(Modifier.heightIn(max = 260.dp).selectableGroup()) {
                    items(sources, key = { it.id }) { source ->
                        Row(
                            Modifier.fillMaxWidth().heightIn(min = 48.dp)
                                .selectable(selected == source.id, role = Role.RadioButton, onClick = { selected = source.id }),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            RadioButton(selected = selected == source.id, onClick = null)
                            Text(source.name)
                        }
                    }
                }
                if (currentSource != null) TextButton(onClick = { onLink(null) }) { Text("Unlink app") }
            }
        },
        confirmButton = {
            TextButton(enabled = sources.any { it.id == selected }, onClick = { onLink(selected) }) {
                Text(if (currentSource == null) "Link app" else "Save")
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } },
    )
}
