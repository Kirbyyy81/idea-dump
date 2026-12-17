package app.ideadump.companion.finance

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager

internal data class InstalledFinanceApp(val packageName: String, val label: String)

private val androidPackage = Regex("[A-Za-z][A-Za-z0-9_]*(\\.[A-Za-z][A-Za-z0-9_]*)+")

internal fun installedFinanceApps(context: Context): List<InstalledFinanceApp> {
    val manager = context.packageManager
    val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    return manager.queryIntentActivities(launcher, PackageManager.ResolveInfoFlags.of(0))
        .map { it.activityInfo.applicationInfo }
        .filter { it.packageName != context.packageName && it.packageName.length <= 255 && androidPackage.matches(it.packageName) }
        .distinctBy { it.packageName }
        .map { InstalledFinanceApp(it.packageName, it.loadLabel(manager).toString().ifBlank { it.packageName }) }
        .sortedWith(compareBy(String.CASE_INSENSITIVE_ORDER) { it.label })
}
