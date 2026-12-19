package app.ideadump.companion.finance

import app.ideadump.companion.core.CompanionSettings
import org.junit.Assert.*
import org.junit.Test

class NotificationFilterTest {
    private val tng = "my.com.tngdigital.ewallet"
    private val otherApp = "com.example.wallet"

    @Test fun supportedExamples() {
        assertTrue(NotificationFilter.accepts(tng,"TNG","陳 has transferred RM 12.30 to you. Tap here to check the transaction details",null,false))
        assertTrue(NotificationFilter.accepts(CompanionSettings.RYT,null,"You've sent RM 12.30 to Alex on 25 Sep 2026, 1:25pm (GMT+8) using your main account",null,false))
    }
    @Test fun rytSettlementWithoutPaymentTitle() {
        val body = "Alex has settled their balance of RM19.30 with you in “Team” Group on 08/12/2026, 9:45 AM"
        assertTrue(NotificationFilter.accepts(CompanionSettings.RYT, null, body, null, false))
        assertFalse(NotificationFilter.accepts(tng, null, body, null, false))
        assertFalse(NotificationFilter.accepts(CompanionSettings.RYT, null, "Available balance RM19.30", null, false))
    }
    @Test fun excludesPrivateAndUnrelatedContent() {
        for(body in listOf("OTP 123456 for payment RM 12.30","Your TAC is 123456. Sent RM 12.30","Payment RM 12.30 failed","Special offer payment RM 12.30","Available balance RM 12.30","Sensitive content hidden")) {
            assertFalse(body,NotificationFilter.accepts(otherApp,null,body,null,false))
        }
        assertFalse(NotificationFilter.accepts(otherApp,null,"Payment RM 12.30",null,true))
        assertFalse(NotificationFilter.accepts(otherApp,null,"Payment RM 12.30"+"a".repeat(8192),null,false))
    }
    @Test fun acceptsEligiblePaymentsFromNewApps() {
        assertTrue(NotificationFilter.accepts(otherApp, "Wallet", "Purchase of MYR 12.30 at Alex Cafe", null, false))
        assertTrue(NotificationFilter.accepts("com.uob.mightymy", "UOB", "Payment RM 12.30", null, false))
    }
    @Test fun stableIdentityAndPackageIsolation() {
        assertEquals(NotificationFilter.eventId("tng","key",1),NotificationFilter.eventId("tng","key",1))
        assertNotEquals(NotificationFilter.eventId("tng","key",1),NotificationFilter.eventId("ryt","key",1))
        assertNotEquals(NotificationFilter.eventId("tng","key",1),NotificationFilter.eventId("tng","key",2))
        assertEquals(64,NotificationFilter.hash("secret").length)
    }
}
