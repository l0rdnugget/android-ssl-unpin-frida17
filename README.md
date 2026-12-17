Android SSL Unpinning for Frida 17 / Android 14+ (no registerClass)

A minimal Frida script to bypass SSL certificate pinning and platform trust checks on modern Android, built to work where popular community scripts currently break.

If you landed here from an error like:

Error: java.io.IOException: No such file or directory
    ... at registerClass (/frida/bridges/java.js)
    ... frida-multiple-unpinning.js

…this is the fix. Jump to Why the common scripts break.

TL;DR
bash
# Spawn the app with the bypass applied before its code runs:
frida -U -f <package.name> -l android-ssl-unpin-frida17.js

# Or attach to a running app:
frida -U -n "<App Label>" -l android-ssl-unpin-frida17.js

Requires a running frida-server on a rooted device/emulator and a matching local frida (this was built/tested on Frida 17.x against Android 14, API 34).

Why the common scripts break

Most widely shared Android unpinning scripts work by creating a new Java class at runtime - a fake TrustManager / SSLContext that approves everything - via Java.registerClass(), then swapping it in.

On Frida 17 + Android 14, that Java.registerClass() path fails (the java.io.IOException above). The script throws during load, before any of its hooks install, so you get zero bypass even though "the script ran."

It's a version compatibility gap between those scripts and current Frida/ART internals.

How this one avoids it.....

This script never creates a new class. Instead it reaches the existing trust checking methods and rewrites their behavior:

com.android.org.conscrypt.TrustManagerImpl.verifyChain → returns the chain (trusted)
com.android.org.conscrypt.TrustManagerImpl.checkTrustedRecursive → returns empty (trusted)
okhttp3.CertificatePinner.check → returns without throwing

No registerClass, so it skips the exact call that breaks - while still covering the Conscrypt platform path (Android 7+) and OkHttp's CertificatePinner, which together handle most apps.

Reading the output
[*] SSL unpinning loaded
[+] Hooked TrustManagerImpl.verifyChain
[+] Hooked TrustManagerImpl.checkTrustedRecursive
[+] Hooked okhttp3.CertificatePinner.check     # app uses OkHttp pinning
[*] Bypass hooks installed. Trigger your login now.
Lines printed at load = which mechanisms exist in the app.
okhttp3.CertificatePinner reported not found = the app relies only on the platform trust store (no app-level pinning).
[+] ... bypassed lines printed while the app runs = live evidence of a check being neutralized.
Scope / limits

Does one thing, TLS trust/pinning. It does not handle:

Root detection, anti-Frida, or anti-tamper
Pinning implemented in native .so code
Flutter apps

Requirements
	
Frida	17.x (local frida version must equal frida-server version)
Android	tested on 14 (API 34); Conscrypt path works 7+
Device	rooted device or emulator with frida-server running


⚠️ Authorized use only

For security testing of applications you own or are explicitly authorized to test, and for education. Bypassing certificate pinning on apps or devices you don't control may be illegal and is against these projects' intent. You are responsible for how you use it.
