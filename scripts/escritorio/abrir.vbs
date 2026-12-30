' Lanza abrir.mjs sin ventana de consola y avisa si algo falla.
Set shell = CreateObject("WScript.Shell")
folder = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
code = 1
On Error Resume Next
code = shell.Run("node """ & folder & "\abrir.mjs""", 0, True)
If code <> 0 Then MsgBox "No se ha podido abrir souldew. Comprueba que Node.js esta instalado.", 16, "souldew"
