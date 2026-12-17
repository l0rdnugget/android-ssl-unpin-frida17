<h1 align="center">Android SSL Unpinning for Frida 17 / Android 14+</h1>
<p align="center"><em>No <code>registerClass</code> — works where the popular scripts break.</em></p>

<p align="center">
  <img alt="Frida" src="https://img.shields.io/badge/Frida-17.x-brightgreen">
  <img alt="Android" src="https://img.shields.io/badge/Android-14%20(API%2034)-blue">
  <img alt="License" src="https://img.shields.io/badge/License-MIT-lightgrey">
</p>

A minimal Frida script to bypass SSL certificate pinning and platform trust checks on modern
Android — built to work where popular community scripts currently fail.

> **Landed here from this error?**
> ```
> Error: java.io.IOException: No such file or directory
>     ... at registerClass (/frida/bridges/java.js)
>     ... frida-multiple-unpinning.js
> ```
> This is the fix. → [Why the common scripts break](#why-the-common-scripts-break)

---

## Quick start

```bash
# Spawn the app with the bypass applied before its code runs:
frida -U -f <package.name> -l android-ssl-unpin-frida17.js

# …or attach to an already-running app:
frida -U -n "<App Label>" -l android-ssl-unpin-frida17.js
```

Requires a running `frida-server` on a rooted device/emulator and a matching local `frida`.
Built and tested on **Frida 17.x** against **Android 14 (API 34)**.

---

## Why the common scripts break

Most widely shared Android unpinning scripts work by **creating a new Java class at runtime** —
a fake `TrustManager` / `SSLContext` that approves everything — via `Java.registerClass()`, then
swapping it in.

On **Frida 17 + Android 14**, that `Java.registerClass()` path fails with the
`java.io.IOException` above. The script throws **during load**, before any hooks install — so you
get **zero bypass**, even though "the script ran."

It's a version-compatibility gap between those scripts and current Frida/ART internals — not a
problem with your setup.

## How this one avoids it

This script **never creates a new class.** It reaches the *existing* trust-checking methods and
rewrites their behavior:

| Method | Rewritten to |
| --- | --- |
| `TrustManagerImpl.verifyChain` | return the chain (trusted) |
| `TrustManagerImpl.checkTrustedRecursive` | return empty (trusted) |
| `okhttp3.CertificatePinner.check` | return without throwing |

No `registerClass` — so it skips the exact call that breaks, while still covering the Conscrypt
platform path (Android 7+) and OkHttp's `CertificatePinner`, which together handle most apps.

## Reading the output

```text
[*] SSL unpinning loaded
[+] Hooked TrustManagerImpl.verifyChain
[+] Hooked TrustManagerImpl.checkTrustedRecursive
[+] Hooked okhttp3.CertificatePinner.check     # app uses OkHttp pinning
[*] Bypass hooks installed. Trigger your login now.
```

- **Lines printed at load** → which pinning mechanisms exist in the app.
- **`okhttp3.CertificatePinner` not found** → the app relies only on the platform trust store
  (no app-level pinning).
- **`[+] ... bypassed` printed while the app runs** → live evidence of a check being neutralized.

## Scope & limits

Does **one** thing — TLS trust / pinning. It does **not** handle:

- ❌ Root detection, anti-Frida, or anti-tamper
- ❌ Pinning implemented in native `.so` code
- ❌ Flutter apps (they don't use the Java TLS stack)

## Requirements

| | |
| --- | --- |
| **Frida** | 17.x — local `frida` version **must equal** `frida-server` version |
| **Android** | Tested on 14 (API 34); Conscrypt path works on 7+ |
| **Device** | Rooted device or emulator with `frida-server` running |

> **Tip:** prefer spawn (`-f`) over attach for apps that exit when their first TLS call fails —
> gating the bypass before app code runs wins the race. `frida-server` arch must match the
> **device/emulator OS**, not the app's.

---

<sub>⚠️ **Authorized use only.** For testing apps you own or are explicitly authorized to test, and
for education. Bypassing pinning on apps or devices you don't control may be illegal. You are
responsible for how you use this.</sub>

<sub>Licensed under the MIT License.</sub>
