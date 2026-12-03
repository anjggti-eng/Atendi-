param(
  [string]$Out = "$env:TEMP\ateendi-shot.png",
  [string]$TitleContains = "Ateendi+"
)

Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;
public class Win32Cap {
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc cb, IntPtr lp);
  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lp);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr hWnd, StringBuilder sb, int max);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT r);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int cmd);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
}
"@

$found = New-Object System.Collections.ArrayList
$cb = {
  param($h, $l)
  $sb = New-Object System.Text.StringBuilder 512
  [void][Win32Cap]::GetWindowText($h, $sb, 512)
  if ([Win32Cap]::IsWindowVisible($h) -and $sb.ToString() -like "$TitleContains*") {
    [void]$found.Add($h)
  }
  return $true
}
[void][Win32Cap]::EnumWindows($cb, [IntPtr]::Zero)
if ($found.Count -eq 0) { Write-Output "JANELA_NAO_ENCONTRADA"; exit 1 }

$hwnd = $found[0]
[void][Win32Cap]::ShowWindow($hwnd, 9)   # SW_RESTORE
[void][Win32Cap]::BringWindowToTop($hwnd)
[void][Win32Cap]::SetForegroundWindow($hwnd)
Start-Sleep -Milliseconds 700

$r = New-Object Win32Cap+RECT
[void][Win32Cap]::GetWindowRect($hwnd, [ref]$r)
$w = $r.Right - $r.Left
$h = $r.Bottom - $r.Top
if ($w -le 0 -or $h -le 0) { Write-Output "TAMANHO_INVALIDO"; exit 1 }

$bmp = New-Object System.Drawing.Bitmap($w, $h)
$gfx = [System.Drawing.Graphics]::FromImage($bmp)
$gfx.CopyFromScreen($r.Left, $r.Top, 0, 0, (New-Object System.Drawing.Size($w, $h)))
$bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
$gfx.Dispose()
$bmp.Dispose()
Write-Output "OK $Out ${w}x${h} em ($($r.Left),$($r.Top))"
