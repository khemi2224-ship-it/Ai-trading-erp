!include "nsProcess.nsh"
!include "LogicLib.nsh"

; Uninstaller fallback: Electron may close its window while the bundled server
; remains as a child process. Terminate only the ERP application image tree.
!macro customUnInstall
  DetailPrint "Closing lingering AI TRADING ERP processes..."
  nsExec::ExecToLog 'taskkill.exe /F /T /IM "AI TRADING ERP.exe"'
  Pop $0
  Sleep 1200
!macroend
