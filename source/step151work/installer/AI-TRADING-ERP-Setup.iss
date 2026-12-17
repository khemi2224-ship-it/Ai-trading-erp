; AI TRADING ERP Windows installer foundation
; Compile with Inno Setup 6 on Windows. This source is not itself a compiled Setup.exe.
#define AppName "AI TRADING ERP"
#define AppVersion "1.0.0"
#define AppPublisher "AI TRADING"
#define AppDirName "AI-TRADING-ERP"

[Setup]
AppId={{A8F41C77-7E8B-4D32-9B12-6F4D0C2B7710}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
DefaultDirName={autopf}\{#AppDirName}
DefaultGroupName={#AppName}
OutputDir=..\..\..\installer-output
OutputBaseFilename=AI-TRADING-ERP-Setup
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ArchitecturesInstallIn64BitMode=x64
PrivilegesRequired=admin
Uninstallable=yes
SetupLogging=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Additional shortcuts:"; Flags: unchecked

[Files]
Source: "..\*"; DestDir: "{app}\source"; Excludes: "node_modules\*,.next\*,.git\*,.env,.env.local,installer-output\*,*.zip,*.log"; Flags: recursesubdirs ignoreversion

[Icons]
Name: "{group}\AI TRADING ERP - Setup Assistant"; Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\source\installer\FIRST-RUN-SETUP.ps1"""; WorkingDir: "{app}\source"
Name: "{group}\AI TRADING ERP - Owner Preview (TEST Mode)"; Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -NoExit -File ""{app}\source\owner-preview-tools\RUN-OWNER-PREVIEW-WINDOWS.ps1"""; WorkingDir: "{app}\source"
Name: "{commondesktop}\AI TRADING ERP - Setup Assistant"; Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\source\installer\FIRST-RUN-SETUP.ps1"""; WorkingDir: "{app}\source"; Tasks: desktopicon

[Run]
Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\source\installer\FIRST-RUN-SETUP.ps1"""; Description: "Run AI TRADING ERP Setup Assistant"; Flags: postinstall nowait

[UninstallDelete]
Type: filesandordirs; Name: "{app}\source\installer-output"
