"""Compila dist/RutasPasto.apk con el SDK de Android ya instalado (sin Gradle ni descargas)."""
import os, shutil, subprocess, zipfile
from pathlib import Path
R = Path(__file__).resolve().parent.parent; N = R/"android"; B = N/"build"
SDK = Path(os.environ.get("ANDROID_HOME") or Path(os.environ["LOCALAPPDATA"])/"Android"/"Sdk"); BT = SDK/"build-tools"/"36.0.0"; JAR = SDK/"platforms"/"android-36"/"android.jar"
JBR = Path(r"C:\Program Files\Android\Android Studio\jbr"); ENV = {**os.environ, "JAVA_HOME": str(JBR), "PATH": str(JBR/"bin")+os.pathsep+os.environ["PATH"]}
def x(*a): subprocess.run([str(i) for i in a], check=True, env=ENV)
shutil.rmtree(B, ignore_errors=True); (B/"cls").mkdir(parents=True); (R/"dist").mkdir(exist_ok=True)
assets = B/"assets"; shutil.copytree(R/"app", assets, ignore=shutil.ignore_patterns("sw.js"))
x(BT/"aapt2.exe", "compile", "--dir", N/"res", "-o", B/"res.zip")
x(BT/"aapt2.exe", "link", "-I", JAR, "--manifest", N/"AndroidManifest.xml", "-A", assets, "-o", B/"base.apk", B/"res.zip")
x(JBR/"bin"/"javac.exe", "--release", "11", "-encoding", "utf8", "-Xlint:-options", "-cp", JAR, "-d", B/"cls", *(N/"src").rglob("*.java"))
x(JBR/"bin"/"java.exe", "-cp", BT/"lib"/"d8.jar", "com.android.tools.r8.D8", "--release", "--min-api", "26", "--lib", JAR, "--output", B, *(B/"cls").rglob("*.class"))
with zipfile.ZipFile(B/"base.apk") as a, zipfile.ZipFile(B/"junto.apk", "w") as z:  # se reescribe entero para que las cabeceras coincidan
    for i in a.infolist(): z.writestr(i.filename, a.read(i), i.compress_type)
    z.write(B/"classes.dex", "classes.dex", zipfile.ZIP_DEFLATED)
x(BT/"zipalign.exe", "-f", "-p", "4", B/"junto.apk", B/"alineado.apk")
K = N/"clave-pruebas.jks"  # clave local de pruebas; para Google Play crea una propia
if not K.exists(): x(JBR/"bin"/"keytool.exe", "-genkeypair", "-keystore", K, "-storepass", "android", "-keypass", "android", "-alias", "pruebas", "-keyalg", "RSA", "-keysize", "2048", "-validity", "10000", "-dname", "CN=Rutas Pasto pruebas")
S = R/"dist"/"RutasPasto.apk"; J = BT/"lib"/"apksigner.jar"
x(JBR/"bin"/"java.exe", "-jar", J, "sign", "--ks", K, "--ks-pass", "pass:android", "--key-pass", "pass:android", "--out", S, B/"alineado.apk")
x(JBR/"bin"/"java.exe", "-jar", J, "verify", "--verbose", S); x(BT/"aapt2.exe", "dump", "permissions", S)
S.with_suffix(".apk.idsig").unlink(missing_ok=True); shutil.rmtree(B); print(S, round(S.stat().st_size/1024), "KB")
