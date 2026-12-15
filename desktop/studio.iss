[Setup]
AppId={{DC6B0D9C-242D-4CF6-81EB-2EF01E893882}
AppName=Skin Studio
AppVersion=0.6.0
AppPublisher=Skin Studio
DefaultDirName={localappdata}\Programs\Skin Studio
DefaultGroupName=Skin Studio
DisableProgramGroupPage=yes
UsePreviousTasks=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
PrivilegesRequired=lowest
OutputDir=..\release
OutputBaseFilename=Skin-Studio-0.6.0-Setup
SetupIconFile=studio.ico
UninstallDisplayIcon={app}\Skin Studio.exe
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
CloseApplications=yes
RestartApplications=no
Uninstallable=not PortableMode
CreateUninstallRegKey=not PortableMode
UsePreviousAppDir=yes

[Languages]
Name: "turkish"; MessagesFile: "compiler:Languages\Turkish.isl"

[Registry]
Root: HKCU; Subkey: "Software\Skin Studio"; ValueType: string; ValueName: "InstallDir"; ValueData: "{app}"; Flags: uninsdeletevalue uninsdeletekeyifempty; Check: not PortableMode

[Tasks]
Name: codex; Description: "Codex"; GroupDescription: "AI ajanlarına bağlan (bu kullanıcı, tüm projeler)"; Flags: unchecked
Name: claude; Description: "Claude Code"; GroupDescription: "AI ajanlarına bağlan (bu kullanıcı, tüm projeler)"; Flags: unchecked
Name: antigravity; Description: "Antigravity"; GroupDescription: "AI ajanlarına bağlan (bu kullanıcı, tüm projeler)"; Flags: unchecked
Name: cursor; Description: "Cursor"; GroupDescription: "AI ajanlarına bağlan (bu kullanıcı, tüm projeler)"; Flags: unchecked
Name: pi; Description: "Pi"; GroupDescription: "AI ajanlarına bağlan (bu kullanıcı, tüm projeler)"; Flags: unchecked
Name: kimi; Description: "Kimi Code"; GroupDescription: "AI ajanlarına bağlan (bu kullanıcı, tüm projeler)"; Flags: unchecked
Name: deepseek; Description: "DeepSeek Harness"; GroupDescription: "AI ajanlarına bağlan (bu kullanıcı, tüm projeler)"; Flags: unchecked
Name: gemini; Description: "Gemini CLI"; GroupDescription: "AI ajanlarına bağlan (bu kullanıcı, tüm projeler)"; Flags: unchecked
Name: opencode; Description: "OpenCode"; GroupDescription: "AI ajanlarına bağlan (bu kullanıcı, tüm projeler)"; Flags: unchecked
Name: desktopicon; GroupDescription: "Kısayollar"; Description: "Masaüstü kısayolu oluştur"; Flags: unchecked

[Files]
Source: "..\release\app\Skin Studio.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\release\app\node.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\release\app\*.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\release\app\*.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\release\app\setup-mcp.mjs"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\release\app\src\*.mjs"; DestDir: "{app}\src"; Flags: ignoreversion
Source: "..\dist\*"; DestDir: "{app}\dist"; Flags: ignoreversion recursesubdirs

[Icons]
Name: "{group}\Skin Studio"; Filename: "{app}\Skin Studio.exe"; Check: not PortableMode
Name: "{userdesktop}\Skin Studio"; Filename: "{app}\Skin Studio.exe"; Tasks: desktopicon; Check: not PortableMode

[UninstallRun]
Filename: "{app}\node.exe"; Parameters: """{app}\src\connect.mjs"" remove codex claude antigravity cursor pi kimi deepseek gemini opencode"; Flags: runhidden waituntilterminated skipifdoesntexist; RunOnceId: "SkinStudioMCP"

[Run]
Filename: "{app}\Skin Studio.exe"; Description: "Skin Studio"; Flags: nowait postinstall skipifsilent
[Code]
function PortableMode: Boolean;
begin
 Result := ExpandConstant('{param:PORTABLE|0}') = '1';
end;
procedure ConnectAgent(Name: String);
var Code: Integer;
begin
 if PortableMode and (GetEnv('SKIN_STUDIO_PROFILE') = '') then Exit;
 if WizardIsTaskSelected(Name) then begin
   if not Exec(ExpandConstant('{app}\node.exe'), '"'+ExpandConstant('{app}\src\connect.mjs')+'" connect '+Name,
       ExpandConstant('{app}'), SW_HIDE, ewWaitUntilTerminated, Code) or (Code <> 0) then begin
     Log('Skin Studio MCP failed for ' + Name);
     SuppressibleMsgBox(Name+' bağlantısı kurulamadı. Stüdyoda Ajanlar ekranını kontrol edin.',mbError,MB_OK,IDOK);
   end;
 end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
 if CurStep = ssPostInstall then begin
   ConnectAgent('codex');
   ConnectAgent('claude');
   ConnectAgent('antigravity');
   ConnectAgent('cursor');
   ConnectAgent('pi');
   ConnectAgent('kimi');
   ConnectAgent('deepseek');
   ConnectAgent('gemini');
   ConnectAgent('opencode');
 end;
end;


