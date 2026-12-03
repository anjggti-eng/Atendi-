Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

$root = [System.Windows.Automation.AutomationElement]::RootElement
$procId = (Get-Process electron | Where-Object { $_.MainWindowTitle -like "Ateendi*" } | Select-Object -First 1).Id

$cond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ProcessIdProperty, $procId)
$win = $root.FindFirst([System.Windows.Automation.TreeScope]::Children, $cond)
if (-not $win) { Write-Output "JANELA_NAO_ENCONTRADA"; exit 1 }

Write-Output "Janela: $($win.Current.Name)"

$all = $win.FindAll(
  [System.Windows.Automation.TreeScope]::Descendants,
  [System.Windows.Automation.Condition]::TrueCondition
)

Write-Output "Elementos: $($all.Count)"
foreach ($e in $all) {
  $ct = $e.Current.ControlType.ProgrammaticName
  $name = $e.Current.Name
  if (-not $name) { continue }
  if ($ct -notmatch "Button|Edit|Text|Hyperlink|TabItem|ListItem|Document") { continue }
  $r = $e.Current.BoundingRectangle
  if ($r.Width -le 0 -or $r.Height -le 0) { continue }
  $short = $name
  if ($short.Length -gt 70) { $short = $short.Substring(0, 70) }
  Write-Output ("{0,-12} [{1},{2} {3}x{4}] {5}" -f $ct.Replace('ControlType.', ''), [int]$r.X, [int]$r.Y, [int]$r.Width, [int]$r.Height, $short)
}
