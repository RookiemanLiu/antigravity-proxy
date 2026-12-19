' 零闪窗静默运行防掉皮肤守护脚本（供 Windows 计划任务调用）
Dim fso, dir, ps1, shell, cmd
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
ps1 = fso.BuildPath(dir, "watch-skins-guard.ps1")
Set shell = CreateObject("WScript.Shell")
cmd = "powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File """ & ps1 & """"
shell.Run cmd, 0, False
