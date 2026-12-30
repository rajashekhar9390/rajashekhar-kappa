# HirePilot Android

Native Android 8+ job monitor. Replace the placeholder DASHBOARD in src/Home.java with your own HTTPS owner-private dashboard URL before building. Sign in through your phone browser. The app uses no account passwords, email access or browser cookies. It checks 13 public employer feeds while open. Enable background checks to schedule Android JobScheduler checks on unmetered networks. Background jobs may run late. Results and notification deduplication are local. Match percentages use a fixed Azure skill vocabulary in Rules.java and are independent of the cloud application task. Configure the vocabulary for the intended user.

Build with Java 21, Android SDK platform 35, Build Tools 35, zip and ECJ 3.38. Set TOOLS to the build tools directory, PLATFORM to android.jar, ECJ to the compiler JAR, KEYSTORE to a signing keystore and PASS to its password through a secure environment. Run bash build.sh on Linux. Never commit signing files or passwords.

For the nine Android-independent checks, run the following.

    java -jar "$ECJ" -proc:none -1.8 -d build/tests RulesTest.java src/Rules.java
    java -ea -cp build/tests app.hirepilot.personal.RulesTest

The checks do not exercise Android lifecycle, permissions, networking or notifications. Test on your device before relying on alerts.
