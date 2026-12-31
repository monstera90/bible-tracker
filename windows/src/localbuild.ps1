# localbuild.ps1 — локальная сборка на Windows 11 ARM (вкладка «Сборка»).
# Версия: 1.1 (31.12) — проверки репозитория и исходников, ход git, UTF-8 для встроенного Python, файлы сборки не попадают в коммит. Откат: localbuild.ps1 1.0.
param([string]$action)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$R = "$env:LOCALAPPDATA\LifeTrackerBuild"; $T = "$R\tools"; $S = "$R\src"; $OUT = "$R\dist"
New-Item -ItemType Directory -Force $T, "$R\dl", $OUT | Out-Null
$env:JAVA_HOME = "$T\jdk"; $env:ANDROID_HOME = "$T\sdk"; $env:GRADLE_USER_HOME = "$R\gradle-home"
$env:RUSTUP_HOME = "$T\rustup"; $env:CARGO_HOME = "$T\cargo"; $env:PYTHONUTF8 = '1'
$env:PATH = "$T\git\cmd;$T\cargo\bin;$T\jdk\bin;$env:PATH"

function Run($exe) {
  $ErrorActionPreference = 'Continue'
  & $exe @args
  if ($LASTEXITCODE -ne 0) { throw "$exe завершился с кодом $LASTEXITCODE" }
}
function Get-File($url, $name) {
  $f = "$R\dl\$name"
  if (-not (Test-Path $f)) { Run curl.exe -L --fail -sS -C - -o "$f.part" $url; Move-Item "$f.part" $f }
  $f
}
# strip = 1, если в архиве есть лишняя внешняя папка
function Unpack($zip, $dir, $strip) {
  Remove-Item -Recurse -Force $dir -ErrorAction SilentlyContinue
  New-Item -ItemType Directory -Force $dir | Out-Null
  Run tar.exe -xf $zip -C $dir --strip-components $strip
}
function Done($id) { Set-Content "$T\$id.ok" 'ok'; Write-Host "Готово: $id" }
function Build-Args {
  $n = 0
  if (-not [int]::TryParse($env:LTB_BUILD, [ref]$n)) { throw 'Укажите номер сборки' }
}
function Prepare {
  if (-not (Test-Path "$S\.git")) { throw 'Сначала скачайте «Исходники»' }
  Set-Location $S
  $o = "$R\prep.txt"; Remove-Item $o -ErrorAction SilentlyContinue
  $env:GITHUB_OUTPUT = $o
  Run "$T\python\python.exe" -X utf8 tools/android_prepare.py
  $script:ver = ((Get-Content $o | Where-Object { $_ -like 'version_name=*' }) -split '=')[1]
}
function Gradle($code) {
  Set-Location "$S\android"
  Run "$T\gradle\bin\gradle.bat" --no-daemon --max-workers=1 "-Dorg.gradle.jvmargs=-Xmx1280m -Dfile.encoding=UTF-8" "-Pkotlin.compiler.execution.strategy=in-process" :app:assembleRelease "-PversionCode=$code" "-PversionName=$ver"
}

try {
  switch ($action) {
    'git' {
      $rel = Invoke-RestMethod 'https://api.github.com/repos/git-for-windows/git/releases/latest'
      $a = $rel.assets | Where-Object { $_.name -match '^MinGit-[\d.]+-arm64\.zip$' } | Select-Object -First 1
      Unpack (Get-File $a.browser_download_url $a.name) "$T\git" 0; Done git
    }
    'python' { Unpack (Get-File 'https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-arm64.zip' 'python.zip') "$T\python" 0; Done python }
    'jdk' { Unpack (Get-File 'https://aka.ms/download-jdk/microsoft-jdk-17-windows-aarch64.zip' 'jdk.zip') "$T\jdk" 1; Done jdk }
    'gradle' { Unpack (Get-File 'https://services.gradle.org/distributions/gradle-9.6.0-bin.zip' 'gradle.zip') "$T\gradle" 1; Done gradle }
    'sdk' {
      Unpack (Get-File 'https://dl.google.com/android/repository/commandlinetools-win-13114758_latest.zip' 'cmdline.zip') "$T\sdk\cmdline-tools\latest" 1
      $m = "$T\sdk\cmdline-tools\latest\bin\sdkmanager.bat"
      $ErrorActionPreference = 'Continue'
      (1..30 | ForEach-Object { 'y' }) | & $m --licenses | Out-Null
      $ErrorActionPreference = 'Stop'
      Run $m 'platforms;android-36' 'build-tools;36.0.0'; Done sdk
    }
    'msvc' {
      $f = Get-File 'https://aka.ms/vs/17/release/vs_BuildTools.exe' 'vs_BuildTools.exe'
      $p = Start-Process $f -Verb RunAs -Wait -PassThru -ArgumentList '--passive --wait --norestart --add Microsoft.VisualStudio.Component.VC.Tools.x86.x64 --add Microsoft.VisualStudio.Component.VC.Tools.ARM64 --add Microsoft.VisualStudio.Component.Windows11SDK.22621'
      if ($p.ExitCode -ne 0 -and $p.ExitCode -ne 3010) { throw "Build Tools: код $($p.ExitCode)" }
      Done msvc
    }
    'rust' {
      $f = Get-File 'https://static.rust-lang.org/rustup/dist/aarch64-pc-windows-msvc/rustup-init.exe' 'rustup-init.exe'
      Run $f -y --no-modify-path --profile minimal --target x86_64-pc-windows-msvc; Done rust
    }
    'source' {
      if (Test-Path "$S\.git") { Run git -C $S pull --ff-only --progress }
      else {
        if (-not $env:LTB_REPO) { throw 'Заполните поле «Репозиторий»' }
        Run git clone --progress --depth 1 "https://github.com/$env:LTB_REPO.git" $S
      }
      Done source
    }
    'libs' {
      Prepare
      Set-Location "$S\windows"; Run cargo fetch
      # пробная неподписанная сборка скачивает всё, что нужно Gradle
      Gradle 1; Done libs
    }
    'apk' {
      Build-Args; Prepare
      if (-not (Test-Path $env:KEYSTORE_FILE)) { throw 'Не найден файл ключа подписи' }
      if (-not $env:KEYSTORE_PASSWORD -or -not $env:KEY_ALIAS) { throw 'Укажите алиас и пароль ключа' }
      $env:KEY_PASSWORD = $env:KEYSTORE_PASSWORD
      Gradle $env:LTB_BUILD
      Copy-Item "$S\android\app\build\outputs\apk\release\app-release.apk" "$OUT\LifeTracker-$ver-b$env:LTB_BUILD.apk" -Force
      Write-Host "APK лежит в $OUT"
    }
    'win' {
      Build-Args; Prepare
      Set-Location "$S\windows"
      $env:LT_BUILD = $env:LTB_BUILD; $env:CARGO_BUILD_JOBS = '2'
      $env:CARGO_PROFILE_RELEASE_LTO = 'false'; $env:CARGO_PROFILE_RELEASE_CODEGEN_UNITS = '16'
      Run cargo build --release --target x86_64-pc-windows-msvc
      $p = "$R\pack\LifeTracker"
      Remove-Item -Recurse -Force "$R\pack" -ErrorAction SilentlyContinue
      New-Item -ItemType Directory -Force $p | Out-Null
      Copy-Item "$S\windows\target\x86_64-pc-windows-msvc\release\LifeTracker.exe" $p
      Copy-Item -Recurse "$S\android\app\src\main\assets\www" "$p\www"
      Compress-Archive -Path $p -DestinationPath "$OUT\LifeTracker-win-x64-$ver-b$env:LTB_BUILD.zip" -Force
      Write-Host "ZIP лежит в $OUT"
    }
    'commit' {
      Set-Location $S
      if (-not $env:LTB_MESSAGE) { throw 'Напишите сообщение коммита' }
      # в репозитории нет .gitignore: результаты локальной сборки не должны попасть в коммит
      Set-Content "$S\.git\info\exclude" 'windows/target/', 'android/.gradle/', 'android/build/', 'android/app/build/', 'android/app/src/main/assets/www/', 'android/app/src/main/res/drawable-nodpi/ic_launcher_src.png', '__pycache__/'
      Run git add -A
      Run git -c user.name=LifeTracker -c user.email=lifetracker@localhost commit -m $env:LTB_MESSAGE
      Run git push
    }
    'open' { Start-Process explorer.exe $R }
  }
  Write-Host '=== Завершено ==='
} catch {
  Write-Host "ОШИБКА: $($_.Exception.Message)"
  exit 1
}
