; Версия: 1.0 (20.12) — установщик Windows-клиента LifeTracker (Inno Setup 6), PLAN_WINDOWS.md, этап 4.
;
; Что делает:
;  - ставит программу в папку ТЕКУЩЕГО пользователя (%LOCALAPPDATA%\Programs\LifeTracker), права администратора не нужны. Это важно:
;    самообновление exe (selfupdate.rs) переименовывает LifeTracker.exe и заменяет www\ прямо в папке программы, в Program Files у него не было бы прав;
;  - кладёт LifeTracker.exe и www\ (то же, что в zip), ярлык в меню «Пуск», по желанию — ярлык на рабочем столе и автозапуск (--tray);
;  - если нет Microsoft Edge WebView2 Runtime — ставит его из вложенного загрузчика (workflow кладёт его, если смог скачать), иначе предупреждает;
;  - перед установкой и удалением закрывает запущенный LifeTracker.exe (он живёт в трее, обычное закрытие окна его не завершает);
;  - при удалении убирает программу, автозапуск и идентификатор тостов; ДАННЫЕ приложения (%LOCALAPPDATA%\LifeTracker\webview и web) не трогает.
; Обновления по-прежнему идут из zip (selfupdate.rs, win-version.json), установщик нужен для первой установки и переустановки.
; Параметры (из windows.yml через /D): AppVersion, BuildNumber, SourceDir (папка с LifeTracker.exe и www\), OutDir, OutName, необязательно WebView2Bootstrapper.

#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif
#ifndef BuildNumber
  #define BuildNumber "0"
#endif
#ifndef SourceDir
  #define SourceDir "..\..\pack\LifeTracker"
#endif
#ifndef OutDir
  #define OutDir "..\..\installer-out"
#endif
#ifndef OutName
  #define OutName "LifeTracker-Setup"
#endif

[Setup]
; AppId не менять: по нему новая версия установщика находит прежнюю установку и ставится поверх неё.
AppId={{4E440EC6-385F-4C4C-B01B-E6F9E626CBDB}
AppName=LifeTracker
AppVersion={#AppVersion}
AppVerName=LifeTracker {#AppVersion}
AppPublisher=LifeTracker
VersionInfoVersion=0.0.0.{#BuildNumber}
DefaultDirName={autopf}\LifeTracker
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
MinVersion=10.0
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#OutDir}
OutputBaseFilename={#OutName}
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
UninstallDisplayName=LifeTracker
SetupIconFile=..\icon.ico
UninstallDisplayIcon={app}\LifeTracker.exe
; Запущенное приложение закрываем сами (taskkill в [Code]): оно прячется в трей, Restart Manager его не завершает.
CloseApplications=no
RestartApplications=no

[Languages]
Name: "russian"; MessagesFile: "compiler:Languages\Russian.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked
Name: "autostart"; Description: "Запускать вместе с Windows (сразу в трей)"; GroupDescription: "Запуск:"; Flags: unchecked

[InstallDelete]
; Чистая замена веб-части: файлы, которых нет в новой сборке, не должны остаться от прежней. Остатки самообновления (.old) тоже убираем.
Type: filesandordirs; Name: "{app}\www"
Type: filesandordirs; Name: "{app}\www.old"
Type: files; Name: "{app}\LifeTracker.exe.old"

[Files]
Source: "{#SourceDir}\LifeTracker.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#SourceDir}\www\*"; DestDir: "{app}\www"; Flags: ignoreversion recursesubdirs createallsubdirs
#ifdef WebView2Bootstrapper
Source: "{#WebView2Bootstrapper}"; DestDir: "{tmp}"; DestName: "MicrosoftEdgeWebview2Setup.exe"; Flags: deleteafterinstall; Check: not WebView2Installed
#endif

[Icons]
Name: "{autoprograms}\LifeTracker"; Filename: "{app}\LifeTracker.exe"
Name: "{autodesktop}\LifeTracker"; Filename: "{app}\LifeTracker.exe"; Tasks: desktopicon

[Registry]
; То же значение, что пишет сам LifeTracker (system.rs, RUN_VALUE): путь в кавычках и --tray.
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: string; ValueName: "LifeTracker"; ValueData: """{app}\LifeTracker.exe"" --tray"; Flags: uninsdeletevalue; Tasks: autostart

[Run]
#ifdef WebView2Bootstrapper
Filename: "{tmp}\MicrosoftEdgeWebview2Setup.exe"; Parameters: "/silent /install"; StatusMsg: "Установка Microsoft Edge WebView2 Runtime…"; Flags: waituntilterminated; Check: not WebView2Installed
#endif
Filename: "{app}\LifeTracker.exe"; Description: "Запустить LifeTracker"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
; Папку {app} целиком не удаляем (пользователь мог выбрать общую папку): только то, что принадлежит программе.
Type: filesandordirs; Name: "{app}\www"
Type: filesandordirs; Name: "{app}\www.old"
Type: files; Name: "{app}\LifeTracker.exe.old"

[Code]
const
  RunKey = 'Software\Microsoft\Windows\CurrentVersion\Run';
  RunValue = 'LifeTracker';
  AumidKey = 'Software\Classes\AppUserModelId\LifeTracker.App';
  WebView2Key = 'SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';

{ Microsoft Edge WebView2 Runtime: установлен на компьютер (32-битная ветка реестра) или для текущего пользователя. }
function WebView2Installed: Boolean;
var
  V: String;
begin
  Result := False;
  if RegQueryStringValue(HKLM32, WebView2Key, 'pv', V) then
    if (V <> '') and (V <> '0.0.0.0') then
      Result := True;
  if not Result then
    if RegQueryStringValue(HKCU, WebView2Key, 'pv', V) then
      if (V <> '') and (V <> '0.0.0.0') then
        Result := True;
end;

function RunValueData: String;
begin
  Result := '"' + ExpandConstant('{app}\LifeTracker.exe') + '" --tray';
end;

{ Завершает запущенный LifeTracker.exe (в трее закрытие окна процесс не останавливает). }
procedure StopApp;
var
  Code: Integer;
begin
  Exec(ExpandConstant('{sys}\taskkill.exe'), '/F /IM LifeTracker.exe', '', SW_HIDE, ewWaitUntilTerminated, Code);
  Sleep(700);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  StopApp;
  Result := '';
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Cur: String;
begin
  if CurStep = ssPostInstall then
  begin
    { Автозапуск уже был включён (из трея, из zip-версии): переписываем путь на новую папку программы. }
    if RegQueryStringValue(HKCU, RunKey, RunValue, Cur) then
      RegWriteStringValue(HKCU, RunKey, RunValue, RunValueData);
#ifndef WebView2Bootstrapper
    if not WebView2Installed then
      SuppressibleMsgBox('Не найден Microsoft Edge WebView2 Runtime, без него LifeTracker не покажет окно. Он есть в Windows 11 и в обновлённой Windows 10; скачать: https://developer.microsoft.com/microsoft-edge/webview2/', mbInformation, MB_OK, IDOK);
#endif
  end;
end;

function InitializeUninstall: Boolean;
begin
  StopApp;
  Result := True;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  Cur: String;
begin
  if CurUninstallStep = usPostUninstall then
  begin
    { Автозапуск, включённый из трея: убираем, только если он указывает на эту установку. }
    if RegQueryStringValue(HKCU, RunKey, RunValue, Cur) then
      if Pos(Lowercase(ExpandConstant('{app}\LifeTracker.exe')), Lowercase(Cur)) > 0 then
        RegDeleteValue(HKCU, RunKey, RunValue);
    RegDeleteKeyIncludingSubkeys(HKCU, AumidKey);
  end;
end;
