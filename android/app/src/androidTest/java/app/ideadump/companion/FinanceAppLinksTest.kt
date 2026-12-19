package app.ideadump.companion

import androidx.compose.foundation.layout.Column
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import app.ideadump.companion.finance.FinanceAppLinks
import app.ideadump.companion.finance.FinanceSource
import app.ideadump.companion.finance.InstalledFinanceApp
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test

class FinanceAppLinksTest {
    @get:Rule val compose = createComposeRule()

    @Test fun searchAndLinkAnInstalledAppThenChangeOrUnlinkItsSource() {
        val wallet = InstalledFinanceApp("my.example.wallet", "Example Wallet")
        val mappings = mutableStateOf(emptyMap<String, String>())
        compose.setContent {
            Column {
                FinanceAppLinks(
                    installedApps = listOf(wallet, InstalledFinanceApp("my.example.other", "Example Bank")),
                    mappings = mappings.value,
                    sources = listOf(FinanceSource("daily", "Daily account"), FinanceSource("travel", "Travel account")),
                    enabled = true,
                    onLink = { pkg, source -> mappings.value = if (source == null) mappings.value - pkg else mappings.value + (pkg to source) },
                    onAddSource = {},
                )
            }
        }
        compose.onNodeWithText("Link an app").performClick()
        compose.onNodeWithText("Find app").performTextInput("wallet")
        compose.onNodeWithText("Example Bank").assertDoesNotExist()
        compose.onNodeWithText("Example Wallet").performClick()
        compose.onNodeWithText("Link app").assertIsNotEnabled()
        compose.onNodeWithText("Daily account").performClick()
        compose.runOnIdle { assertEquals(emptyMap<String, String>(), mappings.value) }
        compose.onNodeWithText("Link app").performClick()
        compose.runOnIdle { assertEquals(mapOf(wallet.packageName to "daily"), mappings.value) }

        compose.onNodeWithText("Daily account").performClick()
        compose.onNodeWithText("Travel account").performClick()
        compose.onNodeWithText("Save").performClick()
        compose.runOnIdle { assertEquals(mapOf(wallet.packageName to "travel"), mappings.value) }

        compose.onNodeWithText("Travel account").performClick()
        compose.onNodeWithText("Unlink app").performClick()
        compose.onNodeWithText("No apps linked").assertExists()
        compose.runOnIdle { assertEquals(emptyMap<String, String>(), mappings.value) }
    }
}
