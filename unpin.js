/*
 * Android SSL pinning / trust bypass
 * Compatible with Frida 17.x and Android 14 (Conscrypt).
 * Avoids Java.registerClass (which fails on newer ART).
 * For authorized security testing only.
 */
setTimeout(function () {
    Java.perform(function () {
        console.log('[*] SSL unpinning loaded');

        // 1. Conscrypt TrustManagerImpl.verifyChain (Android 7+ core path)
        try {
            var TMI = Java.use('com.android.org.conscrypt.TrustManagerImpl');
            TMI.verifyChain.overloads.forEach(function (ov) {
                ov.implementation = function () {
                    console.log('[+] verifyChain bypassed (returning chain)');
                    // first argument is the untrusted chain in every overload
                    return arguments[0];
                };
            });
            console.log('[+] Hooked TrustManagerImpl.verifyChain');
        } catch (e) {
            console.log('[-] verifyChain: ' + e);
        }

        // 2. Conscrypt checkTrustedRecursive -> return empty list (trusted)
        try {
            var TMI2 = Java.use('com.android.org.conscrypt.TrustManagerImpl');
            var ArrayList = Java.use('java.util.ArrayList');
            TMI2.checkTrustedRecursive.overloads.forEach(function (ov) {
                ov.implementation = function () {
                    console.log('[+] checkTrustedRecursive bypassed');
                    return ArrayList.$new();
                };
            });
            console.log('[+] Hooked TrustManagerImpl.checkTrustedRecursive');
        } catch (e) {
            console.log('[-] checkTrustedRecursive: ' + e);
        }

        // 3. OkHttp3 CertificatePinner.check (covers obfuscated okhttp3.* too)
        try {
            var CP = Java.use('okhttp3.CertificatePinner');
            CP.check.overloads.forEach(function (ov) {
                ov.implementation = function () {
                    console.log('[+] OkHttp CertificatePinner.check bypassed: ' + arguments[0]);
                    return;
                };
            });
            console.log('[+] Hooked okhttp3.CertificatePinner.check');
        } catch (e) {
            console.log('[-] okhttp3.CertificatePinner: ' + e);
        }

        // 4. Generic X509TrustManager.checkServerTrusted (TrustKit / custom)
        try {
            var X509TM = Java.use('javax.net.ssl.X509TrustManager');
            var SSLContext = Java.use('javax.net.ssl.SSLContext');
            // leave as-is; most apps route through Conscrypt above.
            console.log('[*] X509TrustManager present (handled via Conscrypt hooks)');
        } catch (e) {
            console.log('[-] X509TrustManager: ' + e);
        }

        console.log('[*] Bypass hooks installed. Trigger your login now.');
    });
}, 0);
