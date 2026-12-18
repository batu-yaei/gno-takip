"""Gradle'sız APK derlemesi.  Kullanım: python build.py <build-tools dizini> <android.jar> <JDK dizini>"""
import os, shutil, subprocess, sys, tempfile, zipfile
from pathlib import Path

tools, android_jar, jdk = (Path(a).resolve() for a in sys.argv[1:4])
root = Path(__file__).resolve().parent
# aapt2 Türkçe karakterli yolları (örn. "tasarım") açamıyor: geçici ASCII klasörde derle
work = Path(tempfile.mkdtemp(prefix="gno-apk-"))
src, out = work / "android", work / "build"
shutil.copytree(root / "android", src)
(out / "classes").mkdir(parents=True)

env = dict(os.environ, JAVA_HOME=str(jdk))
java = str(jdk / "bin" / "java")


def run(*cmd):
    subprocess.run([str(c) for c in cmd], check=True, env=env)


run(tools / "aapt2.exe", "compile", "--dir", src / "res", "-o", out / "res.zip")
run(tools / "aapt2.exe", "link", "-o", out / "unsigned.apk", "-I", android_jar,
    "--manifest", src / "AndroidManifest.xml", "-A", src / "assets", out / "res.zip")
run(jdk / "bin" / "javac", "-encoding", "utf-8", "-source", "8", "-target", "8", "-Xlint:-options",
    "-bootclasspath", android_jar, "-d", out / "classes", *(src / "src").rglob("*.java"))
run(java, "-cp", tools / "lib" / "d8.jar", "com.android.tools.r8.D8", "--release", "--min-api", "26",
    "--lib", android_jar, "--output", out, *(out / "classes").rglob("*.class"))

with zipfile.ZipFile(out / "unsigned.apk", "a", zipfile.ZIP_DEFLATED) as z:
    z.write(out / "classes.dex", "classes.dex")
run(tools / "zipalign.exe", "-f", "-p", "4", out / "unsigned.apk", out / "aligned.apk")

key = root / "gno-takip.keystore"   # güncellemelerin üstüne kurulabilmesi için saklanmalı
if not key.exists():
    run(jdk / "bin" / "keytool", "-genkeypair", "-keystore", key, "-storepass", "android", "-keypass", "android",
        "-alias", "gno", "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000", "-dname", "CN=GNO Takip")
apk = out / "GNO-Takip.apk"
signer = tools / "lib" / "apksigner.jar"
run(java, "-jar", signer, "sign", "--ks", key, "--ks-pass", "pass:android", "--ks-key-alias", "gno",
    "--v4-signing-enabled", "false", "--out", apk, out / "aligned.apk")
run(java, "-jar", signer, "verify", "--verbose", apk)
run(tools / "aapt2.exe", "dump", "badging", apk)
final = root / "GNO-Takip.apk"
shutil.copyfile(apk, final)
shutil.rmtree(work, ignore_errors=True)
print("OK", final, final.stat().st_size, "bayt")
